import { PolicyPage } from '@/components/store/policy-page';
import { BRAND } from '@/lib/brand';

export const metadata = { title: 'Contact Us' };
export default function ContactPage() {
  return <PolicyPage title="Contact Us">
    <p>For order questions, returns or other concerns, contact The Kerala Store.</p>
    <section><h2 className="font-bold">Store and return address</h2>
      <address className="not-italic">Kenz, Arabic College Road,<br />Mongam P.O., Malappuram,<br />Kerala 673642, India</address>
    </section>
    <section><h2 className="font-bold">Customer support</h2>
      <p>Phone <a style={{color:'#2f5a48'}} className="underline" href={'tel:' + BRAND.phoneDisplay.replace(/[^+0-9]/g,'')}>{BRAND.phoneDisplay}</a></p>
      <p>Email <a style={{color:'#2f5a48'}} className="underline" href={'mailto:' + BRAND.email}>{BRAND.email}</a></p>
    </section>
    <section><h2 className="font-bold">Grievance Officer</h2>
      <p>AJMAL ABDUL JABBAR AHAMED</p>
      <p>Email <a style={{color:'#2f5a48'}} className="underline" href={'mailto:' + BRAND.email}>{BRAND.email}</a></p>
      <p>Phone <a style={{color:'#2f5a48'}} className="underline" href={'tel:' + BRAND.phoneDisplay.replace(/[^+0-9]/g,'')}>{BRAND.phoneDisplay}</a></p>
    </section>
    <p>For order support, include your order number and a short description of the issue.</p>
  </PolicyPage>;
}
