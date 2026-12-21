import { PolicyPage } from '@/components/store/policy-page';
import Link from 'next/link';

export const metadata = { title: 'Terms & Conditions' };
export default function TermsPage() {
  return <PolicyPage title="Terms & Conditions">
    <p>These terms apply when you browse or order from The Kerala Store.</p>
    <section><h2 className="font-bold">Orders and pricing</h2>
      <p>Prices are shown in INR. Please check product options, quantities, delivery details and the total before placing an order. Orders are subject to availability and confirmation.</p>
    </section>
    <section><h2 className="font-bold">Payments and delivery</h2>
      <p>Available payment methods appear at checkout. Online payments are processed through the payment provider. Delivery estimates may vary by destination and availability.</p>
    </section>
    <section><h2 className="font-bold">Cancellations and returns</h2>
      <p>Contact us promptly if you need to cancel or return an order. See our <Link style={{color:'#2f5a48'}} className="underline" href="/refund-policy">Refunds & Cancellation policy</Link> for details.</p>
    </section>
    <p>These terms do not limit rights available to consumers under applicable law. For questions, visit <Link style={{color:'#2f5a48'}} className="underline" href="/contact">Contact Us</Link>.</p>
  </PolicyPage>;
}
