import type { ReactNode } from 'react';
import Link from 'next/link';

export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto min-h-screen max-w-[428px] overflow-hidden bg-white text-black shadow-[0_0_0_1px_rgba(17,17,17,0.04)]">
      {children}
      <footer className="border-t border-hairline bg-[#faf8f3] px-4 py-5 text-center text-xs text-[#2f5a48]">
        <nav aria-label="Store information" className="flex flex-wrap justify-center gap-x-4 gap-y-2">
          <Link href="/contact">Contact Us</Link>
          <Link href="/terms">Terms & Conditions</Link>
          <Link href="/refund-policy">Refunds & Cancellation</Link>
        </nav>
      </footer>
    </div>
  );
}
