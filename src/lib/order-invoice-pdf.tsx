import React from 'react';
import path from 'node:path';
import { Document, Font, Image, Link, Page, Path, StyleSheet, Svg, Text, View, renderToBuffer } from '@react-pdf/renderer';

Font.register({ family: 'NotoSans', fonts: [
  { src: path.join(process.cwd(), 'public/fonts/NotoSans-Regular.ttf'), fontWeight: 400 },
  { src: path.join(process.cwd(), 'public/fonts/NotoSans-Bold.ttf'), fontWeight: 700 },
] });
Font.registerHyphenationCallback(word => [word]);

export const INVOICE_LAYOUT_VERSION = 'Kerala mobile invoice v5';
export function hasCurrentInvoiceLayout(pdf: Uint8Array) {
  return Buffer.from(pdf).includes(Buffer.from(INVOICE_LAYOUT_VERSION));
}

const RECEIPT_WIDTH = (80 / 25.4) * 72;
const s = StyleSheet.create({
  page: { paddingHorizontal: 12, paddingVertical: 14, color: '#121212', fontFamily: 'Helvetica', fontSize: 9 },
  center: { alignItems: 'center', textAlign: 'center' },
  brand: { fontSize: 8, color: '#64646d', marginTop: 4 },
  heading: { fontSize: 9, fontWeight: 'bold', marginTop: 8, marginBottom: 3 },
  invoiceNumber: { fontSize: 8, fontWeight: 'normal' },
  detail: { fontSize: 8, marginTop: 3, color: '#3f3f46' },
  divider: { borderTopWidth: 1, borderTopColor: '#8b8b91', borderStyle: 'dashed', marginVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 6, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: '#a1a1aa', borderStyle: 'dotted' },
  photo: { width: 28, height: 28, borderRadius: 3, marginRight: 6, objectFit: 'cover' },
  item: { flex: 1, paddingRight: 4 },
  label: { fontWeight: 'bold' },
  amount: { minWidth: 56, textAlign: 'right' },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 5, marginBottom: 4 },
  balance: { flexDirection: 'row', justifyContent: 'space-between', gap: 5, borderTopWidth: 1.5, borderBottomWidth: 1.5, paddingVertical: 6, marginTop: 4, fontSize: 12, fontWeight: 'bold' },
  action: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, height: 29, flexShrink: 0, borderWidth: 1, borderRadius: 7 },
  footer: { marginTop: 10, alignItems: 'center' },
});


// Code 128 symbol widths in value order, including the stop symbol.
const patterns = `212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212
112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131
311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321
112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121
313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111
314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114
122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212
124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113
114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112`.split(/\s+/);

// Saturated bar colors stay dark enough to contrast with the white background.
const colors = ['#d00055', '#ab4100', '#876000', '#007847', '#006b87', '#164ad1', '#7700c2'];

function buildInvoiceBarcode(number: string, id: string) {
  // Use the record ID when a custom invoice number is outside Code 128-B.
  const value = /^[ -~]+$/.test(number) ? number : id;
  const data = Array.from(value, (character) => character.charCodeAt(0) - 32);
  const start = 104;
  const checksum = (start + data.reduce((sum, code, index) => sum + code * (index + 1), 0)) % 103;
  const bars: string[] = [];
  let x = 10;

  for (const code of [start, ...data, checksum, 106]) {
    Array.from(patterns[code], (digit, index) => {
      const width = Number(digit);
      if (index % 2 === 0) bars.push(`M${x} 0h${width}v23h-${width}z`);
      x += width;
    });
  }

  const bands = colors.map((fill) => ({ fill, path: '' }));
  // Seed the shuffle with the encoded value so reprints look the same.
  let seed = data.reduce((hash, code) => Math.imul(hash ^ code, 16777619), 2166136261);
  let colorIndex = bands.length - 1;
  for (const bar of bars) {
    seed = Math.imul(seed, 1664525) + 1013904223;
    const offset = ((seed >>> 16) % (bands.length - 1)) + 1;
    colorIndex = (colorIndex + offset) % bands.length;
    bands[colorIndex].path += bar;
  }

  const modules = x + 10;
  return { value, bands, viewBox: `0 0 ${modules} 23`, width: Math.min(240, Math.max(108, modules * 0.95)) };
}

export type InvoiceOrder = {
  id?: string; number: string; createdAt: Date; customerName: string; phone: string; email: string | null;
  paymentMethod: string | null; status: string; currency: string; subtotal: number;
  shipping: number; discount: number; total: number;
  shippingAddress: { line1: string; line2: string | null; city: string; state: string | null; postalCode: string | null; country: string } | null;
  items: { id: string; name: string; size: string | null; color: string | null; quantity: number; unitPrice: number; imageUrl?: string | null }[];
};



type InvoiceOptions = { photos?: Record<string, Buffer>; downloadUrl?: string };

export function OrderInvoice({ order, photos = {}, downloadUrl }: { order: InvoiceOrder } & InvoiceOptions) {
  const money = (n: number) => order.currency + ' ' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const paid = order.paymentMethod === 'CASHFREE' || order.status === 'PAID';
  const address = order.shippingAddress;
  const customerAddress = address ? [address.line1, address.line2, [address.city, address.state, address.postalCode].filter(Boolean).join(', '), address.country].filter(Boolean).join('\n') : '';
  const barcode = buildInvoiceBarcode(order.number, order.id || 'KS-INVOICE');
  // Match Invoice 5's 80 mm continuous receipt. For large orders retain pagination.
  const longOrder = order.items.length > 12 || order.items.reduce((n, i) => n + i.name.length + (i.size?.length || 0) + (i.color?.length || 0), 0) > 1000;
  return <Document title={'Invoice ' + order.number} author="The Kerala Store" subject={INVOICE_LAYOUT_VERSION}>
    <Page size={longOrder ? { width: RECEIPT_WIDTH, height: 740 } : { width: RECEIPT_WIDTH }} style={[s.page, { fontFamily: 'NotoSans' }]} wrap={longOrder}>
      <View style={s.center} wrap={false}>
        <Image src={path.join(process.cwd(), 'public/logo-kerala.png')} style={{ width: 118, height: 48, objectFit: 'contain' }} />
        <Text style={s.brand}>The Kerala Store</Text>
        <Text style={s.detail}>support@thekerala.store</Text>
        <Text style={s.heading}>INVOICE <Text style={s.invoiceNumber}> · {order.number}</Text></Text>
        <Text style={s.detail}>{order.createdAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}</Text>
        <Text style={s.detail}>Bill to: <Text style={s.label}>{order.customerName}</Text></Text>
        {customerAddress ? <Text style={s.detail}>{customerAddress}</Text> : null}
        <Text style={s.detail}>{order.phone}</Text>
        {order.email ? <Text style={s.detail}>{order.email}</Text> : null}
        <Text style={[s.label, { marginTop: 3 }]}>{paid ? 'PAYMENT CONFIRMED' : 'CASH ON DELIVERY'}</Text>
        <View style={{ alignItems: 'center', marginTop: 7, marginBottom: 3 }}>
          <Svg width={Math.min(barcode.width * 1.12, 166)} height={19} viewBox={barcode.viewBox} preserveAspectRatio="none">
            {barcode.bands.map(({ fill, path }) => <Path key={fill} d={path} fill={fill} />)}
          </Svg>
          <Text style={{ fontSize: 7, color: '#334155' }}>{barcode.value}</Text>
        </View>
      </View>
      <View style={s.divider} />
      {order.items.map(item => <View key={item.id} style={s.row} wrap={false}>
        {photos[item.id] ? <Image src={photos[item.id]} style={s.photo} /> : null}
        <View style={s.item}>
          <Text style={s.label}>{item.name}</Text>
          {[item.size, item.color].filter(Boolean).length > 0 ? <Text style={s.detail}>{[item.size, item.color].filter(Boolean).join(' / ')}</Text> : null}
          <Text style={[s.detail, s.label]}>{item.quantity} × {money(item.unitPrice)}</Text>
        </View>
        <Text style={s.amount}>{money(item.quantity * item.unitPrice)}</Text>
      </View>)}
      <View wrap={false}>
        <View style={s.totalRow}><Text>Subtotal</Text><Text>{money(order.subtotal)}</Text></View>
        {order.discount > 0 ? <View style={s.totalRow}><Text>Discount</Text><Text>{money(-order.discount)}</Text></View> : null}
        <View style={s.totalRow}><Text>Delivery</Text><Text>{money(order.shipping)}</Text></View>
        {paid ? <>
          <View style={s.totalRow}><Text>Invoice total</Text><Text>{money(order.total)}</Text></View>
          <View style={s.totalRow}><Text>Amount paid</Text><Text>{money(order.total)}</Text></View>
        </> : null}
        <View style={s.balance}><Text>TOTAL DUE</Text><Text>{money(paid ? 0 : order.total)}</Text></View>
        <View style={{ marginTop: 7, alignItems: 'center', gap: 5 }}>
          {downloadUrl ? <Link src={downloadUrl} style={{ width: 174, height: 30, textDecoration: 'none' }}>
            <View style={[s.action, { width: 174, height: 30, borderColor: '#e4001b', backgroundColor: '#e4001b' }]}>
              <Text style={{ fontWeight: 'bold', fontSize: 10, color: '#ffffff' }}>Download Official Invoice</Text>
            </View>
          </Link> : null}
          <View style={s.footer}>
            <Text style={s.detail}>Thank you for shopping with us.</Text>
            <Link src="https://thekerala.store" style={[s.detail, { textDecoration: 'none' }]}>thekerala.store</Link>
          </View>
        </View>
      </View>
    </Page>
  </Document>;
}

export async function renderOrderInvoice(order: InvoiceOrder, options: InvoiceOptions = {}) {
  return renderToBuffer(<OrderInvoice order={order} {...options} />);
}
