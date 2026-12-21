import { PolicyPage } from '@/components/store/policy-page';
import Link from 'next/link';

export const metadata = { title: 'Refunds & Cancellation' };
export default function RefundPolicyPage() {
  return <PolicyPage title="Refunds & Cancellation">
    <section><h2 className="font-bold">Cancellation</h2>
      <p>Contact us as soon as possible with your order number. We will check whether the order can be cancelled before dispatch.</p>
    </section>
    <section><h2 className="font-bold">Returns</h2>
      <p>For damaged, defective, incorrect or materially misdescribed items, contact us as soon as you discover the issue. Include your order number and photos where possible. We will arrange an appropriate remedy in line with applicable law.</p>
      <p>For other return requests, contact us within 7 days of delivery. Items should be unused and in their original packaging. We will confirm eligibility and return instructions before you send the item.</p>
    </section>
    <section><h2 className="font-bold">Return shipping</h2>
      <p>For an approved return caused by damage, a defect or an incorrect item, we will arrange or cover reasonable return shipping. For other approved returns, we will confirm any shipping costs in advance.</p>
    </section>
    <section><h2 className="font-bold">Refunds</h2>
      <p>Approved refunds will be processed to the original payment method where possible. Bank and payment-provider processing times may vary. Contact us if you need an update.</p>
    </section>
    <section><h2 className="font-bold">Return address</h2>
      <address className="not-italic">Kenz, Arabic College Road,<br />Mongam P.O., Malappuram,<br />Kerala 673642, India</address>
      <p>Contact us for return instructions before posting a parcel.</p>
    </section>
    <Link style={{color:'#2f5a48'}} className="underline" href="/contact">Contact Us</Link>
    <p>Your statutory consumer rights remain unaffected.</p>
  </PolicyPage>;
}
