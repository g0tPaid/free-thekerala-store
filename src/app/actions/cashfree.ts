'use server';

import { prisma } from '@/lib/prisma';
import { cashfreeConfigured, createCashfreeSession } from '@/lib/cashfree';
import { placeOrder, type PlaceOrderInput } from '@/app/actions/checkout';

export async function isCashfreeAvailable() {
  return cashfreeConfigured();
}

export async function startCashfree(input: PlaceOrderInput) {
  if (!cashfreeConfigured()) return { ok: false as const, error: 'Online payment is unavailable.' };
  try {
    const phone = input.phone.replace(/[^0-9]/g, '').replace(/^91(?=\d{10}$)/, '');
    if (!/^\d{10}$/.test(phone)) return { ok: false as const, error: 'Enter a 10-digit Indian mobile number.' };
    if (!Array.isArray(input.items) || !input.items.length || input.items.length > 100)
      return { ok: false as const, error: 'Invalid cart.' };
    const products = await prisma.product.findMany({
      where: { id: { in: input.items.map(i => i.productId) }, status: 'ACTIVE' },
    });
    const quantities = new Map<string, number>();
    const items = input.items.map(item => {
      const product = products.find(p => p.id === item.productId);
      if (!product || !Number.isSafeInteger(item.quantity) || item.quantity < 1)
        throw new Error('Invalid item.');
      const qty = (quantities.get(product.id) || 0) + item.quantity;
      quantities.set(product.id, qty);
      if (qty > product.stock) throw new Error('Insufficient stock.');
      const prices = product.qualityPrices as Record<string, unknown>;
      const key = (item.quality || '').toUpperCase().replace(/[ -]/g, '_');
      const qualityPrice = key && prices && typeof prices === 'object' ? prices[key] : undefined;
      if (key && !['NORMAL', 'GOOD', 'HIGH', 'ONE_TO_ONE', 'MIRROR'].includes(key))
        throw new Error('Invalid quality.');
      if (key && (typeof qualityPrice !== 'number' || qualityPrice <= 0) && key !== 'NORMAL')
        throw new Error('Quality unavailable.');
      const price = typeof qualityPrice === 'number' && qualityPrice > 0
        ? qualityPrice : product.salePrice ?? product.price;
      if (!Number.isFinite(price) || price <= 0) throw new Error('Invalid price.');
      return { ...item, name: product.name, price };
    });
    const total = Math.round(items.reduce((sum, item) => sum + item.price * item.quantity, 0) * 100) / 100;
    const result = await placeOrder({ ...input, phone, items, paymentMethod: 'UPI', subtotal: total, shipping: 0, total });
    if (!result.ok) return result;
    await prisma.order.update({ where: { id: result.orderId }, data: { paymentMethod: 'CASHFREE' } });
    const sessionId = await createCashfreeSession({
      id: result.orderId, total, phone, customerName: input.customerName.trim(),
      email: input.email?.trim() || null,
    });
    return { ok: true as const, sessionId, total, orderNumber: result.orderNumber,
      mode: process.env.CASHFREE_MODE as 'sandbox' | 'production' };
  } catch {
    return { ok: false as const, error: 'Could not start payment. Check your cart and try again, or choose COD.' };
  }
}
