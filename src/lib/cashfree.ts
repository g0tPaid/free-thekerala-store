import { createHmac, timingSafeEqual } from 'node:crypto';
import { prisma } from '@/lib/prisma';

export function cashfreeConfigured() {
  return Boolean(process.env.CASHFREE_APP_ID && process.env.CASHFREE_SECRET_KEY &&
    ['sandbox', 'production'].includes(process.env.CASHFREE_MODE || ''));
}

async function cashfreeRequest(path: string, options: RequestInit = {}) {
  if (!cashfreeConfigured()) throw new Error('Cashfree is not configured.');
  const base = process.env.CASHFREE_MODE === 'production'
    ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg';
  const response = await fetch(base + path, {
    ...options, cache: 'no-store', signal: AbortSignal.timeout(15000),
    headers: {
      'Content-Type': 'application/json', 'x-api-version': '2025-01-01',
      'x-client-id': process.env.CASHFREE_APP_ID!,
      'x-client-secret': process.env.CASHFREE_SECRET_KEY!,
      ...options.headers,
    },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { message?: unknown } | null;
    if (typeof body?.message === 'string' && /transactions are not enabled/i.test(body.message))
      throw new Error('Cashfree transactions not enabled.');
    throw new Error('Cashfree request failed (' + response.status + ').');
  }
  return response.json();
}

export async function createCashfreeSession(order: {
  id: string; total: number; phone: string; customerName: string; email: string | null;
}) {
  const origin = 'https://thekerala.store';
  const data = await cashfreeRequest('/orders', {
    method: 'POST',
    body: JSON.stringify({
      order_id: 'cf_' + order.id,
      order_amount: Number(order.total.toFixed(2)), order_currency: 'INR',
      customer_details: {
        customer_id: order.id, customer_phone: order.phone,
        customer_name: order.customerName,
        ...(order.email ? { customer_email: order.email } : {}),
      },
      order_meta: {
        payment_methods: 'upi',
        return_url: origin + '/checkout/payment-status?order_id={order_id}',
        notify_url: origin + '/api/cashfree/webhook',
      },
    }),
  });
  if (typeof data.payment_session_id !== 'string') throw new Error('Missing payment session.');
  return data.payment_session_id as string;
}

export function verifyCashfreeWebhook(raw: string, timestamp: string | null, signature: string | null) {
  if (!cashfreeConfigured() || !timestamp || !signature) return false;
  const expected = createHmac('sha256', process.env.CASHFREE_SECRET_KEY!)
    .update(timestamp + raw).digest('base64');
  const a = Buffer.from(expected), b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function reconcileCashfree(gatewayId: string) {
  if (!/^cf_[a-z0-9]{20,40}$/.test(gatewayId)) return 'UNKNOWN';
  const id = gatewayId.slice(3);
  const order = await prisma.order.findUnique({ where: { id } });
  if (!order || order.paymentMethod !== 'CASHFREE') return 'UNKNOWN';
  if (['PAID', 'PACKED', 'SHIPPED', 'DELIVERED'].includes(order.status)) return 'PAID';
  if (order.status === 'CANCELLED') return 'CANCELLED';
  const remote = await cashfreeRequest('/orders/' + encodeURIComponent(gatewayId));
  if (remote.order_id !== gatewayId || remote.order_currency !== 'INR' ||
      Math.round(Number(remote.order_amount) * 100) !== Math.round(order.total * 100)) {
    throw new Error('Cashfree order mismatch.');
  }
  if (remote.order_status === 'PAID') {
    await prisma.order.updateMany({ where: { id, status: 'PENDING', paymentMethod: 'CASHFREE' }, data: { status: 'PAID' } });
    return 'PAID';
  }
  return String(remote.order_status || 'PENDING');
}
