import { createHash, timingSafeEqual } from 'node:crypto';
import { cashfreeConfigured } from '@/lib/cashfree';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export async function GET(request: Request) {
  const headers = { 'Cache-Control': 'no-store' };
  const token = request.headers.get('x-diagnostic-token');
  if (token) {
    const hash = createHash('sha256').update(token).digest();
    const expected = Buffer.from('46e9838a160c9c630f738fbe246a0fa42715deec356a9f4126c5885d52eec981', 'hex');
    if (!timingSafeEqual(hash, expected)) return new Response('Unauthorized', { status: 401, headers });
    if (!cashfreeConfigured()) return Response.json({ probe: 'not_configured' }, { headers });
    const base = process.env.CASHFREE_MODE === 'production' ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg';
    try {
      const response = await fetch(base + '/orders/cf_diagnostic_nonexistent_9f81b7', {
        cache: 'no-store', signal: AbortSignal.timeout(15000),
        headers: { 'x-api-version': '2025-01-01', 'x-client-id': process.env.CASHFREE_APP_ID!, 'x-client-secret': process.env.CASHFREE_SECRET_KEY! }
      });
      return Response.json({ probe: 'gateway_response', status: response.status }, { headers });
    } catch {
      return Response.json({ probe: 'network_error' }, { headers });
    }
  }
  return Response.json({
    ready: cashfreeConfigured(),
    appIdPresent: Boolean(process.env.CASHFREE_APP_ID?.trim()),
    secretPresent: Boolean(process.env.CASHFREE_SECRET_KEY?.trim()),
    modeValid: ['sandbox', 'production'].includes(process.env.CASHFREE_MODE || ''),
  }, { headers });
}
