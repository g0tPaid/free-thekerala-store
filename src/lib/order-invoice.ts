import { prisma } from '@/lib/prisma';
import { eligibleInvoice, invoicePath } from '@/lib/invoice-access';
import { hasCurrentInvoiceLayout, renderOrderInvoice } from '@/lib/order-invoice-pdf';
import { getStoredFile } from '@/lib/uploads';

export async function getOrCreateInvoice(id: string) {
  const order = await prisma.order.findUnique({ where: { id }, include: { items: { orderBy: { id: 'asc' } }, shippingAddress: true } });
  if (!order || !eligibleInvoice(order)) return null;
  const filename = 'Invoice-' + order.number.replace(/[^a-zA-Z0-9_-]/g, '') + '.pdf';
  if (order.invoicePdf && hasCurrentInvoiceLayout(order.invoicePdf)) return { order, filename, pdf: Buffer.from(order.invoicePdf) };
  const photos: Record<string, Buffer> = {};
  // Only read locally stored catalogue images; never fetch checkout-supplied URLs.
  // Unsupported or missing assets should not prevent an invoice download.
  for (const item of order.items) {
    const match = item.imageUrl?.match(/^(?:https:\/\/thekerala\.store)?\/api\/media\/f\/([A-Za-z0-9_-]+)$/);
    if (!match) continue;
    try {
      const file = await getStoredFile(match[1]);
      if (!file || file.size > 900_000 || !['image/jpeg', 'image/png'].includes(file.mimeType)) continue;
      const bytes = Buffer.from(file.bytes);
      const png = bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
      const jpg = bytes[0] === 255 && bytes[1] === 216;
      if (png || jpg) photos[item.id] = bytes;
    } catch { /* Optional thumbnail */ }
  }
  const downloadUrl = process.env.NEXTAUTH_SECRET ? 'https://thekerala.store' + invoicePath(order.id) : undefined;
  const generated = await renderOrderInvoice(order, { photos, downloadUrl });
  await prisma.order.updateMany({ where: { id, invoicePdf: order.invoicePdf, status: { not: 'CANCELLED' } }, data: { invoicePdf: new Uint8Array(generated) } });
  const saved = await prisma.order.findUnique({ where: { id }, select: { invoicePdf: true, status: true } });
  if (!saved?.invoicePdf || saved.status === 'CANCELLED') return null;
  return { order, filename, pdf: Buffer.from(saved.invoicePdf) };
}

function phoneNumber(raw: string) {
  const n = raw.replace(/[^0-9]/g, '');
  return /^\d{10}$/.test(n) ? '91' + n : /^[1-9]\d{10,14}$/.test(n) ? n : null;
}

type StoredInvoice = NonNullable<Awaited<ReturnType<typeof getOrCreateInvoice>>>;

export function invoiceDeliveryConfigured() {
  return {
    email: Boolean(process.env.RESEND_API_KEY && process.env.INVOICE_FROM_EMAIL),
    whatsapp: Boolean(process.env.INVOICE_WHATSAPP_TOKEN && process.env.INVOICE_WHATSAPP_PHONE_ID && process.env.INVOICE_WHATSAPP_TEMPLATE && process.env.INVOICE_WHATSAPP_API_VERSION),
  };
}

async function deliverEmail(id: string, { order, pdf, filename }: StoredInvoice) {
  if (!invoiceDeliveryConfigured().email || !order.email || order.invoiceSentAt || order.invoiceDeliveryStartedAt) return;
  const claim = await prisma.order.updateMany({
    where: { id, invoiceSentAt: null, invoiceDeliveryStartedAt: null, status: { not: 'CANCELLED' } },
    data: { invoiceDeliveryStartedAt: new Date(), invoiceDeliveryChannel: 'email', invoiceDeliveryError: null },
  });
  if (!claim.count) return;
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(15000),
      headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json', 'Idempotency-Key': 'kerala-invoice-' + id },
      body: JSON.stringify({
        from: process.env.INVOICE_FROM_EMAIL, to: [order.email], subject: 'Your invoice · ' + order.number,
        text: 'Thank you for shopping at The Kerala Store. Your order ' + order.number + ' has been received. Please find your PDF invoice attached.',
        attachments: [{ filename, content: pdf.toString('base64') }],
      }),
    });
    if (!response.ok) {
      const definite = response.status >= 400 && response.status < 500 && ![408, 409, 429].includes(response.status);
      await prisma.order.update({ where: { id }, data: {
        invoiceDeliveryError: 'Email provider rejected invoice (' + response.status + ')',
        ...(definite ? { invoiceDeliveryStartedAt: null } : {}),
      } });
      return;
    }
    await prisma.order.update({ where: { id }, data: { invoiceSentAt: new Date(), invoiceDeliveryError: null } });
  } catch {
    await prisma.order.update({ where: { id }, data: { invoiceDeliveryError: 'Email outcome uncertain; verify provider before retrying.' } });
  }
}

async function deliverWhatsApp(id: string, { order, pdf, filename }: StoredInvoice) {
  const phone = phoneNumber(order.phone);
  if (!invoiceDeliveryConfigured().whatsapp || !order.invoiceWhatsappOptIn || !phone || order.invoiceWhatsappSentAt || order.invoiceWhatsappStartedAt) return;
  const claim = await prisma.order.updateMany({
    where: { id, invoiceWhatsappSentAt: null, invoiceWhatsappStartedAt: null, status: { not: 'CANCELLED' } },
    data: { invoiceWhatsappStartedAt: new Date(), invoiceWhatsappError: null },
  });
  if (!claim.count) return;
  let messageAttempted = false;
  try {
    const version = process.env.INVOICE_WHATSAPP_API_VERSION!;
    if (!/^v\d+\.\d+$/.test(version)) throw new Error('Invalid WhatsApp API version');
    const base = 'https://graph.facebook.com/' + version + '/' + encodeURIComponent(process.env.INVOICE_WHATSAPP_PHONE_ID!);
    const headers = { Authorization: 'Bearer ' + process.env.INVOICE_WHATSAPP_TOKEN };
    const form = new FormData();
    form.set('messaging_product', 'whatsapp');
    form.set('file', new Blob([new Uint8Array(pdf)], { type: 'application/pdf' }), filename);
    const upload = await fetch(base + '/media', { method: 'POST', headers, body: form, signal: AbortSignal.timeout(15000) });
    if (!upload.ok) {
      await prisma.order.update({ where: { id }, data: { invoiceWhatsappStartedAt: null, invoiceWhatsappError: 'WhatsApp media upload failed (' + upload.status + ')' } });
      return;
    }
    const media = await upload.json() as { id?: string };
    if (!media.id) throw new Error('Missing WhatsApp media ID');
    messageAttempted = true;
    const response = await fetch(base + '/messages', {
      method: 'POST', signal: AbortSignal.timeout(15000), headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messaging_product: 'whatsapp', to: phone, type: 'template',
        template: { name: process.env.INVOICE_WHATSAPP_TEMPLATE, language: { code: process.env.INVOICE_WHATSAPP_LANGUAGE || 'en' },
          components: [
            { type: 'header', parameters: [{ type: 'document', document: { id: media.id, filename } }] },
            { type: 'body', parameters: [{ type: 'text', text: order.number }] },
          ] } }),
    });
    if (!response.ok) {
      const definite = response.status >= 400 && response.status < 500 && ![408, 409, 429].includes(response.status);
      await prisma.order.update({ where: { id }, data: {
        invoiceWhatsappError: 'WhatsApp provider rejected invoice (' + response.status + ')',
        ...(definite ? { invoiceWhatsappStartedAt: null } : {}),
      } });
      return;
    }
    await prisma.order.update({ where: { id }, data: { invoiceWhatsappSentAt: new Date(), invoiceWhatsappError: null } });
  } catch {
    await prisma.order.update({ where: { id }, data: {
      invoiceWhatsappError: messageAttempted ? 'WhatsApp outcome uncertain; verify provider before retrying.' : 'WhatsApp media preparation failed.',
      ...(!messageAttempted ? { invoiceWhatsappStartedAt: null } : {}),
    } });
  }
}

export async function deliverOrderInvoice(id: string) {
  try {
    const invoice = await getOrCreateInvoice(id);
    if (!invoice) return;
    const results = await Promise.allSettled([deliverEmail(id, invoice), deliverWhatsApp(id, invoice)]);
    if (results.some(result => result.status === 'rejected')) console.error('Invoice channel delivery failed');
  } catch {
    console.error('Invoice generation or delivery failed');
  }
}
