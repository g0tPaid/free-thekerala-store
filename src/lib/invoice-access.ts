import { createHmac, timingSafeEqual } from 'node:crypto';

export function invoiceToken(orderId: string) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) throw new Error('Invoice signing secret is not configured.');
  return createHmac('sha256', secret).update('kerala-invoice-v1:' + orderId).digest('hex');
}

export function validInvoiceToken(orderId: string, token: string | null | undefined) {
  if (!token || !/^[a-f0-9]{64}$/.test(token) || !process.env.NEXTAUTH_SECRET) return false;
  return timingSafeEqual(Buffer.from(token, 'hex'), Buffer.from(invoiceToken(orderId), 'hex'));
}

export function invoicePath(orderId: string) {
  return '/api/invoices/' + encodeURIComponent(orderId) + '?token=' + invoiceToken(orderId);
}

export function eligibleInvoice(order: { paymentMethod: string | null; status: string }) {
  if (order.status === 'CANCELLED') return false;
  return order.paymentMethod === 'COD' ||
    (order.paymentMethod === 'CASHFREE' && ['PAID', 'PACKED', 'SHIPPED', 'DELIVERED'].includes(order.status));
}
