import Link from 'next/link';
import { MetaPurchase } from '@/components/store/meta-pixel';
import { reconcileCashfree } from '@/lib/cashfree';
import { prisma } from '@/lib/prisma';

export const dynamic = 'force-dynamic';
export default async function PaymentStatus({ searchParams }: {
  searchParams: Promise<{ order_id?: string }>;
}) {
  const id = (await searchParams).order_id || '';
  let status = 'UNKNOWN';
  try { status = await reconcileCashfree(id); } catch { /* allow retry */ }
  const paid = status === 'PAID';

  // Meta Purchase for a confirmed Cashfree payment, with the real order
  // total and catalogue item IDs (product slugs). MetaPurchase guards
  // against counting the same order twice on refresh.
  let purchase: { orderId: string; value: number; contents: { id: string; quantity: number; item_price: number }[] } | null = null;
  if (paid && id.startsWith('cf_')) {
    try {
      const order = await prisma.order.findUnique({
        where: { id: id.slice(3) },
        select: {
          number: true,
          total: true,
          items: {
            select: {
              quantity: true,
              unitPrice: true,
              product: { select: { slug: true } },
            },
          },
        },
      });
      if (order) {
        purchase = {
          orderId: order.number,
          value: order.total,
          contents: order.items
            .filter((item) => item.product?.slug)
            .map((item) => ({
              id: item.product!.slug,
              quantity: item.quantity,
              item_price: item.unitPrice,
            })),
        };
      }
    } catch { /* pixel reporting must never break the confirmation page */ }
  }

  return <main className="mx-auto max-w-lg px-6 py-16 text-center">
    {purchase ? (
      <MetaPurchase orderId={purchase.orderId} value={purchase.value} contents={purchase.contents} />
    ) : null}
    <h1 className="font-serif text-4xl">{paid ? 'Payment confirmed' : 'Payment not confirmed yet'}</h1>
    <p className="mt-4">{paid ? 'Thank you for your order.' :
      'Please check again shortly. Avoid paying twice if your account was debited.'}</p>
    {!paid && id && <a className="mt-5 block underline" href={'/checkout/payment-status?order_id=' + encodeURIComponent(id)}>Check payment status</a>}
    <Link className="mt-6 inline-block underline" href="/">Back to shop</Link>
  </main>;
}
