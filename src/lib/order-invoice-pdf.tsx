import React from 'react';
import path from 'node:path';
import { Document, Font, Image, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer';

Font.register({ family: 'NotoSans', fonts: [
  { src: path.join(process.cwd(), 'public/fonts/NotoSans-Regular.ttf'), fontWeight: 400 },
  { src: path.join(process.cwd(), 'public/fonts/NotoSans-Bold.ttf'), fontWeight: 700 },
] });
Font.registerHyphenationCallback(word => [word]);

const green = '#275744';
const muted = '#626c66';
const s = StyleSheet.create({
  page: { fontFamily: 'NotoSans', fontSize: 9, color: '#17241e', padding: 18, paddingBottom: 40 },
  logo: { width: 48, height: 48, objectFit: 'contain', marginBottom: 4 },
  center: { alignItems: 'center', textAlign: 'center' },
  brand: { fontSize: 18, fontWeight: 700, color: green },
  small: { fontSize: 8, color: muted, marginTop: 3, lineHeight: 1.4 },
  title: { fontSize: 13, fontWeight: 700, marginTop: 12, marginBottom: 4 },
  label: { fontSize: 8, fontWeight: 700, color: green, marginBottom: 4 },
  bold: { fontWeight: 700 },
  info: { padding: 10, backgroundColor: '#eef5ef', borderRadius: 5, marginTop: 12 },
  divider: { borderBottomWidth: 1, borderBottomColor: '#c0c9c2', borderStyle: 'dashed', marginVertical: 10 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 5, paddingVertical: 7, borderBottomWidth: 0.5, borderBottomColor: '#d4ddd6' },
  item: { flex: 1 },
  amount: { width: 82, textAlign: 'right', fontWeight: 700 },
  total: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 3 },
  grand: { flexDirection: 'row', justifyContent: 'space-between', backgroundColor: green, borderRadius: 5, padding: 10, color: '#ffffff', fontSize: 11, fontWeight: 700, marginTop: 7 },
  footer: { position: 'absolute', left: 18, right: 18, bottom: 13, borderTopWidth: 0.5, borderTopColor: '#c0c9c2', paddingTop: 6, textAlign: 'center', fontSize: 7, color: muted },
});

export type InvoiceOrder = {
  number: string; createdAt: Date; customerName: string; phone: string; email: string | null;
  paymentMethod: string | null; status: string; currency: string; subtotal: number;
  shipping: number; discount: number; total: number;
  shippingAddress: { line1: string; line2: string | null; city: string; state: string | null; postalCode: string | null; country: string } | null;
  items: { id: string; name: string; size: string | null; color: string | null; quantity: number; unitPrice: number }[];
};

export function OrderInvoice({ order }: { order: InvoiceOrder }) {
  const money = (n: number) => order.currency + ' ' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const paid = order.paymentMethod === 'CASHFREE' || order.status === 'PAID';
  const address = order.shippingAddress;
  return <Document title={'Invoice ' + order.number} author="The Kerala Store">
    <Page size={[300, 740]} style={s.page} wrap>
      <View style={s.center}>
        <Image src={path.join(process.cwd(), 'public/logo-kerala.png')} style={s.logo} />
        <Text style={s.brand}>THE KERALA STORE</Text>
        <Text style={s.small}>thekerala.store | support@thekerala.store</Text>
        <Text style={s.title}>INVOICE · {order.number}</Text>
        <Text style={s.small}>{order.createdAt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' })}</Text>
        <Text style={[s.label, { marginTop: 5 }]}>{paid ? 'PAYMENT CONFIRMED' : 'CASH ON DELIVERY'}</Text>
      </View>
      <View style={s.info} wrap={false}>
        <Text style={s.label}>BILL / SHIP TO</Text>
        <Text style={s.bold}>{order.customerName}</Text>
        {address && <Text style={s.small}>{[address.line1, address.line2, [address.city, address.state, address.postalCode].filter(Boolean).join(', '), address.country].filter(Boolean).join('\n')}</Text>}
        <Text style={s.small}>{order.phone}</Text>
        {order.email && <Text style={s.small}>{order.email}</Text>}
      </View>
      <View style={s.divider} />
      <View style={s.total}><Text style={s.label}>ITEM / QUANTITY</Text><Text style={s.label}>AMOUNT</Text></View>
      {order.items.map(item => <View key={item.id} style={s.line} wrap={false}>
        <View style={s.item}>
          <Text style={s.bold}>{item.name}</Text>
          {[item.size, item.color].filter(Boolean).length > 0 && <Text style={s.small}>{[item.size, item.color].filter(Boolean).join(' / ')}</Text>}
          <Text style={s.small}>{item.quantity} × {money(item.unitPrice)}</Text>
        </View>
        <Text style={s.amount}>{money(item.quantity * item.unitPrice)}</Text>
      </View>)}
      <View style={{ marginTop: 10 }} wrap={false}>
        <View style={s.total}><Text>Subtotal</Text><Text>{money(order.subtotal)}</Text></View>
        {order.discount > 0 && <View style={s.total}><Text>Discount</Text><Text>-{money(order.discount)}</Text></View>}
        <View style={s.total}><Text>Shipping</Text><Text>{money(order.shipping)}</Text></View>
        <View style={s.grand}><Text>TOTAL</Text><Text>{money(order.total)}</Text></View>
        <View style={[s.total, { marginTop: 8 }]}><Text>{paid ? 'Amount paid' : 'Amount due on delivery'}</Text><Text style={s.bold}>{money(order.total)}</Text></View>
        <Text style={[s.small, { textAlign: 'center', marginTop: 14 }]}>Thank you for shopping with us.</Text>
      </View>
      <Text style={s.footer} fixed render={({ pageNumber, totalPages }) => 'The Kerala Store · ' + pageNumber + ' / ' + totalPages} />
    </Page>
  </Document>;
}

export async function renderOrderInvoice(order: InvoiceOrder) {
  return renderToBuffer(<OrderInvoice order={order} />);
}
