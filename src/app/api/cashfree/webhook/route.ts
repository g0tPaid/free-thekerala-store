import { after } from 'next/server';
import { deliverOrderInvoice } from '@/lib/order-invoice';
import { reconcileCashfree, verifyCashfreeWebhook } from '@/lib/cashfree';

export const runtime = 'nodejs';
export async function POST(request: Request) {
  const raw = await request.text();
  if (!verifyCashfreeWebhook(raw, request.headers.get('x-webhook-timestamp'), request.headers.get('x-webhook-signature')))
    return new Response('Invalid signature', { status: 401 });
  try {
    const event = JSON.parse(raw);
    if (event.type === 'PAYMENT_SUCCESS_WEBHOOK' && typeof event.data?.order?.order_id === 'string') {
      const id = event.data.order.order_id;
      if (await reconcileCashfree(id) === 'PAID') after(() => deliverOrderInvoice(id.slice(3)));
    }
    return new Response('OK');
  } catch {
    return new Response('Verification failed', { status: 500 });
  }
}
