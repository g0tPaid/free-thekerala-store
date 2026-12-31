'use server';

import { Prisma } from '@/generated/prisma';
import { prisma } from '@/lib/prisma';
import { upiAvailable } from '@/lib/payment-settings';
import { after } from 'next/server';
import { invoicePath } from '@/lib/invoice-access';
import { deliverOrderInvoice } from '@/lib/order-invoice';
import { getQualityOption, parseQualityPrices, priceForQuality, QUALITY_OPTIONS } from '@/lib/products';

export type CheckoutItemInput = {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  size?: string;
  color?: string;
  quality?: string;
  qualityLabel?: string;
  imageUrl?: string | null;
};

export type PaymentMethod = 'CASHFREE' | 'COD';

export type PlaceOrderInput = {
  email?: string;
  invoiceWhatsappOptIn?: boolean;
  phone: string;
  customerName: string;
  line1: string;
  line2?: string;
  city: string;
  postalCode: string;
  country: string;
  notes?: string;
  paymentMethod: PaymentMethod;
  items: CheckoutItemInput[];
  subtotal: number;
  shipping: number;
  total: number;
};

export type PlaceOrderResult =
  | { ok: true; orderNumber: string; orderId: string; paymentMethod: PaymentMethod; total: number; invoiceUrl?: string }
  | { ok: false; error: string };

async function nextOrderNumber(tx: Prisma.TransactionClient) {
  const count = await tx.order.count();
  return `KS-${String(count + 1001).padStart(5, '0')}`;
}

export async function placeOrder(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  try {
    if (!input.items?.length) {
      return { ok: false, error: 'Your cart is empty.' };
    }

    const email = input.email?.trim().toLowerCase() || null;
    const phone = input.phone.trim();
    const customerName = input.customerName.trim();
    if (input.paymentMethod !== 'COD' && input.paymentMethod !== 'CASHFREE') {
      return { ok: false, error: 'Invalid payment method.' };
    }
    const paymentMethod = input.paymentMethod;
    if (paymentMethod === 'CASHFREE' && !(await upiAvailable()))
      return { ok: false, error: 'UPI payments are currently unavailable. Please choose COD.' };

    if (!phone || !customerName || !input.line1.trim() || !input.city.trim() || !input.country.trim()) {
      return { ok: false, error: 'Please fill in all required fields.' };
    }

    // Persist catalogue-verified values, never trust client-provided invoice amounts.
    if (input.items.length > 100) return { ok: false, error: 'Invalid cart.' };
    const products = await prisma.product.findMany({ where: { id: { in: input.items.map(i => i.productId) }, status: 'ACTIVE' } });
    const quantities = new Map<string, number>();
    const verified = input.items.map(item => {
      const product = products.find(p => p.id === item.productId);
      if (!product || !Number.isSafeInteger(item.quantity) || item.quantity < 1) throw new Error('Invalid item');
      const quantity = (quantities.get(product.id) || 0) + item.quantity;
      quantities.set(product.id, quantity);
      if (quantity > product.stock) throw new Error('Insufficient stock');
      const key = (item.quality || 'NORMAL').toUpperCase().replace(/[ -]/g, '_');
      if (!QUALITY_OPTIONS.some(option => option.id === key)) throw new Error('Invalid quality');
      const prices = parseQualityPrices(product.qualityPrices);
      const price = paymentMethod === 'CASHFREE' && !item.quality ? product.salePrice ?? product.price : priceForQuality(product.salePrice ?? product.price, key, prices);
      if (!Number.isFinite(price) || price <= 0) throw new Error('Invalid price');
      return { ...item, name: product.name, qualityLabel: getQualityOption(key).label, price };
    });
    const total = Math.round(verified.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100) / 100;
    if (Math.round(input.total * 100) !== Math.round(total * 100)) return { ok: false, error: 'Cart prices have changed. Please review your cart and try again.' };
    const qualityNotes = verified
      .map((item) => {
        const bits = [item.name, item.size, item.qualityLabel || item.quality].filter(Boolean);
        return `${bits.join(' / ')} × ${item.quantity}`;
      })
      .join('\n');

    const order = await prisma.$transaction(async (tx) => {
      const number = await nextOrderNumber(tx);

      const address = await tx.address.create({
        data: {
          name: customerName,
          phone,
          email,
          line1: input.line1.trim(),
          line2: input.line2?.trim() || null,
          city: input.city.trim(),
          postalCode: input.postalCode.trim() || null,
          country: input.country.trim(),
        },
      });

      const paymentLine =
        paymentMethod === 'COD'
          ? 'Payment: Cash on Delivery (COD)'
          : 'Payment: Cashfree UPI — awaiting payment';

      return tx.order.create({
        data: {
          number,
          status: 'PENDING',
          paymentMethod,
          invoiceWhatsappOptIn: input.invoiceWhatsappOptIn === true,
          email,
          phone,
          customerName,
          notes: [
            paymentLine,
            input.notes?.trim() || '',
            'Items:',
            qualityNotes,
          ]
            .filter(Boolean)
            .join('\n'),
          subtotal: total,
          shipping: 0,
          total,
          currency: 'INR',
          shippingAddressId: address.id,
          items: {
            create: verified.map((item) => ({
              productId: item.productId,
              name: item.qualityLabel ? `${item.name} · ${item.qualityLabel}` : item.name,
              size: item.size || null,
              color: item.color || null,
              quantity: item.quantity,
              unitPrice: item.price,
              imageUrl: item.imageUrl || null,
            })),
          },
        } as never,
      });
    });

    if (paymentMethod === 'COD') after(() => deliverOrderInvoice(order.id));
    return {
      ok: true,
      orderNumber: order.number,
      orderId: order.id,
      paymentMethod,
      total: order.total,
      ...(paymentMethod === 'COD' && process.env.NEXTAUTH_SECRET ? { invoiceUrl: invoicePath(order.id) } : {}),
    };
  } catch (error) {
    console.error('placeOrder failed', error);
    return { ok: false, error: 'Could not place order. Please try again or message us on WhatsApp.' };
  }
}
