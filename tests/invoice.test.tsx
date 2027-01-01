import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eligibleInvoice, invoiceToken, validInvoiceToken } from '../src/lib/invoice-access';
import { hasCurrentInvoiceLayout, renderOrderInvoice } from '../src/lib/order-invoice-pdf';

test('only confirmed orders are eligible; customer links are scoped', () => {
  process.env.NEXTAUTH_SECRET = 'unit-test-secret';
  assert.equal(eligibleInvoice({ paymentMethod: 'COD', status: 'PENDING' }), true);
  assert.equal(eligibleInvoice({ paymentMethod: 'COD', status: 'CANCELLED' }), false);
  assert.equal(eligibleInvoice({ paymentMethod: 'CASHFREE', status: 'PENDING' }), false);
  assert.equal(eligibleInvoice({ paymentMethod: 'CASHFREE', status: 'PAID' }), true);
  const token = invoiceToken('order-a');
  assert.equal(validInvoiceToken('order-a', token), true);
  assert.equal(validInvoiceToken('order-b', token), false);
});

test('renders a multi-page PDF with itemized invoice and totals', async () => {
  const pdf = await renderOrderInvoice({
    number: 'KS-TEST', createdAt: new Date('2026-12-31'), customerName: 'Example Customer',
    phone: '9999999999', email: 'customer@example.invalid', paymentMethod: 'COD', status: 'PENDING', currency: 'INR',
    subtotal: 4000, shipping: 0, discount: 0, total: 4000, shippingAddress: null,
    items: Array.from({ length: 40 }, (_, n) => ({ id: String(n), name: 'Example item ' + n, size: 'M', color: 'Green', quantity: 1, unitPrice: 100 })),
  });
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.ok(pdf.length > 1000);
  assert.equal(hasCurrentInvoiceLayout(pdf), true);
  assert.equal(hasCurrentInvoiceLayout(Buffer.from('%PDF-old')), false);
  assert.match(pdf.toString('latin1'), /\/Count [2-9]/);
});

test('renders a single receipt-width Invoice 5 PDF for a small paid order', async () => {
  const pdf = await renderOrderInvoice({
    number: 'KS-TEST', createdAt: new Date('2027-01-01'), customerName: 'Example Customer',
    phone: '9999999999', email: null, paymentMethod: 'CASHFREE', status: 'PAID', currency: 'INR',
    subtotal: 100, shipping: 0, discount: 0, total: 100, shippingAddress: null,
    items: [{ id: 'one', name: 'Example item', size: 'M', color: 'Green', quantity: 1, unitPrice: 100 }],
  }, { downloadUrl: 'https://thekerala.store/api/invoices/example?token=example' });
  const raw = pdf.toString('latin1');
  assert.equal(hasCurrentInvoiceLayout(pdf), true);
  assert.match(raw, /\/Count 1\b/);
  assert.match(raw, /\/MediaBox\s*\[0 0 226\.77/);
  assert.match(raw, /https:\/\/thekerala\.store\/api\/invoices\/example/);
});
