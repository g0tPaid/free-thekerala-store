import { cashfreeConfigured } from '@/lib/cashfree';

export const dynamic = 'force-dynamic';
export async function GET() {
  return Response.json({
    ready: cashfreeConfigured(),
    appIdPresent: Boolean(process.env.CASHFREE_APP_ID?.trim()),
    secretPresent: Boolean(process.env.CASHFREE_SECRET_KEY?.trim()),
    modeValid: ['sandbox', 'production'].includes(process.env.CASHFREE_MODE || ''),
  }, { headers: { 'Cache-Control': 'no-store' } });
}

import { createHash, timingSafeEqual, randomBytes } from 'node:crypto';
export const runtime = 'nodejs';
export async function POST(request: Request) {
  const token = request.headers.get('x-diagnostic-token') || '';
  const hash = createHash('sha256').update(token).digest();
  if (!timingSafeEqual(hash, Buffer.from('46e9838a160c9c630f738fbe246a0fa42715deec356a9f4126c5885d52eec981','hex'))) return new Response('Unauthorized', { status: 401 });
  const base = process.env.CASHFREE_MODE === 'production' ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg';
  const id = randomBytes(12).toString('hex') + 'a';
  try {
    const res = await fetch(base + '/orders', {
      method: 'POST', cache: 'no-store', signal: AbortSignal.timeout(15000),
      headers: { 'Content-Type': 'application/json', 'x-api-version': '2025-01-01',
        'x-client-id': process.env.CASHFREE_APP_ID!, 'x-client-secret': process.env.CASHFREE_SECRET_KEY! },
      body: JSON.stringify({
        order_id: 'cf_' + id, order_amount: 25, order_currency: 'INR',
        customer_details: { customer_id: id, customer_phone: '7736667000', customer_name: 'The Kerala Store', customer_email: 'support@thekerala.store' },
        order_meta: { payment_methods: 'upi', return_url: 'https://thekerala.store/checkout/payment-status?order_id={order_id}', notify_url: 'https://thekerala.store/api/cashfree/webhook' }
      })
    });
    if (res.ok) return Response.json({ status: res.status, created: true }, { headers: { 'Cache-Control': 'no-store' } });
    const body = await res.json().catch(() => ({}));
    const safe = (v: unknown) => typeof v === 'string' ? v.replace(/[^a-zA-Z _.,:;()-]/g, '*').slice(0, 300) : null;
    return Response.json({ status: res.status, code: safe(body.code), type: safe(body.type), message: safe(body.message) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch { return Response.json({ probe: 'network_error' }); }
}
