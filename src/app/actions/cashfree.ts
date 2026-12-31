'use server';

import { prisma } from '@/lib/prisma';
import { cookies } from 'next/headers';
import { invoiceToken } from '@/lib/invoice-access';
import { cashfreeConfigured, createCashfreeSession } from '@/lib/cashfree';
import { upiAvailable } from '@/lib/payment-settings';
import { placeOrder, type PlaceOrderInput } from '@/app/actions/checkout';

export async function isCashfreeAvailable() {
  return cashfreeConfigured();
}

export async function startCashfree(input: PlaceOrderInput) {
  if (!cashfreeConfigured()) return { ok: false as const, error: 'Online payment is unavailable.' };
  let stage = 'validation';
  let localOrderId: string | null = null;
  try {
    if (!(await upiAvailable()))
      return { ok: false as const, error: 'UPI payments are currently unavailable. Please choose COD.' };
    const phone = input.phone.replace(/[^0-9]/g, '').replace(/^91(?=\d{10}$)/, '');
    if (!/^\d{10}$/.test(phone)) return { ok: false as const, error: 'Enter a 10-digit Indian mobile number.' };
    if (!Array.isArray(input.items) || !input.items.length || input.items.length > 100)
      return { ok: false as const, error: 'Invalid cart.' };
    stage = 'catalogue';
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
    stage = 'local_order';
    const result = await placeOrder({ ...input, phone, items, paymentMethod: 'CASHFREE', subtotal: total, shipping: 0, total });
    if (!result.ok) return result;
    localOrderId = result.orderId;
    stage = 'cashfree_session';
    const sessionId = await createCashfreeSession({
      id: result.orderId, total, phone, customerName: input.customerName.trim(),
      email: input.email?.trim() || null,
    });
    (await cookies()).set('ks_invoice_' + result.orderId, invoiceToken(result.orderId), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/checkout/payment-status', maxAge: 60 * 60 * 24 * 7 });
    return { ok: true as const, sessionId, total, orderNumber: result.orderNumber,
      mode: process.env.CASHFREE_MODE as 'sandbox' | 'production' };
  } catch (error) {
    const disabled = error instanceof Error && error.message === 'Cashfree transactions not enabled.';
    const match = error instanceof Error ? /^Cashfree request failed \((\d{3})\)\.$/.exec(error.message) : null;
    const status = match ? Number(match[1]) : null;
    console.error('Cashfree checkout failed', { stage, gatewayStatus: status, transactionsDisabled: disabled });
    if (localOrderId && (disabled || status === 400 || status === 401 || status === 403)) {
      try {
        await prisma.order.updateMany({ where: { id: localOrderId, status: 'PENDING', paymentMethod: 'CASHFREE' }, data: { status: 'CANCELLED' } });
      } catch { console.error('Could not cancel rejected Cashfree order'); }
    }
    if (disabled)
      return { ok: false as const, error: 'Cashfree online payments are awaiting activation. Please choose COD or contact support.' };
    if (stage === 'cashfree_session' && (status === 401 || status === 403))
      return { ok: false as const, error: 'Cashfree could not authorize this payment. Please choose COD or contact support.' };
    if (stage === 'cashfree_session' && status === 400)
      return { ok: false as const, error: 'Cashfree could not accept the payment details. Please check your details or choose COD.' };
    return { ok: false as const, error: 'Could not start payment. Please try again or choose COD.' };
  }
}
