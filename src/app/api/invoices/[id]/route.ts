import { getAdminSession } from '@/lib/auth';
import { validInvoiceToken } from '@/lib/invoice-access';
import { getOrCreateInvoice } from '@/lib/order-invoice';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const token = new URL(request.url).searchParams.get('token');
  if (!validInvoiceToken(id, token) && !(await getAdminSession())) return new Response('Not found', { status: 404 });
  const invoice = await getOrCreateInvoice(id);
  if (!invoice) return new Response('Invoice unavailable', { status: 404 });
  return new Response(new Uint8Array(invoice.pdf), { headers: {
    'Content-Type': 'application/pdf',
    'Content-Disposition': 'attachment; filename="' + invoice.filename + '"',
    'Cache-Control': 'private, no-store',
    'Referrer-Policy': 'no-referrer',
    'X-Content-Type-Options': 'nosniff',
  } });
}
