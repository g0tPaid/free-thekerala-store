import Link from 'next/link';
import { reconcileCashfree } from '@/lib/cashfree';

export const dynamic = 'force-dynamic';
export default async function PaymentStatus({ searchParams }: {
  searchParams: Promise<{ order_id?: string }>;
}) {
  const id = (await searchParams).order_id || '';
  let status = 'UNKNOWN';
  try { status = await reconcileCashfree(id); } catch { /* allow retry */ }
  const paid = status === 'PAID';
  return <main className="mx-auto max-w-lg px-6 py-16 text-center">
    <h1 className="font-serif text-4xl">{paid ? 'Payment confirmed' : 'Payment not confirmed yet'}</h1>
    <p className="mt-4">{paid ? 'Thank you for your order.' :
      'Please check again shortly. Avoid paying twice if your account was debited.'}</p>
    {!paid && id && <a className="mt-5 block underline" href={'/checkout/payment-status?order_id=' + encodeURIComponent(id)}>Check payment status</a>}
    <Link className="mt-6 inline-block underline" href="/">Back to shop</Link>
  </main>;
}
