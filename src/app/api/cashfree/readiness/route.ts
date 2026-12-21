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
