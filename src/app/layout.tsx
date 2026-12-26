import type { Metadata, Viewport } from 'next';
import { Noto_Serif_Malayalam, Pacifico, Playfair_Display, Plus_Jakarta_Sans } from 'next/font/google';
import Script from 'next/script';
import { Providers } from '@/components/providers';
import { META_PIXEL_ID } from '@/lib/meta-pixel';
import { prisma } from '@/lib/prisma';
import './globals.css';

const sans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans-family',
  display: 'swap',
  weight: ['400', '500', '600', '700', '800'],
});

const editorial = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-editorial',
  display: 'swap',
  weight: ['400', '500', '600', '700'],
});

const script = Pacifico({
  subsets: ['latin'],
  variable: '--font-script',
  display: 'swap',
  weight: ['400'],
});

const malayalam = Noto_Serif_Malayalam({
  subsets: ['malayalam'],
  variable: '--font-malayalam',
  display: 'swap',
  weight: ['400', '500', '600', '700'],
});

function metadataBaseUrl() {
  const raw = (process.env.NEXTAUTH_URL || 'https://thekerala.store').trim();
  try {
    return new URL(raw.includes('://') ? raw : `https://${raw}`);
  } catch {
    return new URL('https://thekerala.store');
  }
}

export const metadata: Metadata = {
  title: {
    default: 'The Kerala Store',
    template: '%s · The Kerala Store',
  },
  description:
    'Jewellery, beauty, spices and home — curated Kerala essentials. കേരളത്തിന്റെ മനോഹാരിത നിങ്ങളുടെ വാതിൽക്കൽ.',
  metadataBase: metadataBaseUrl(),
  verification: {
    google: 'oTXWFVE98obLdpLSeNGJj05pYdkQPeWYpYLhIoWfBK8',
  },
  openGraph: {
    title: 'The Kerala Store',
    description: 'Curated Kerala essentials — craft, spice, and everyday beauty.',
    siteName: 'The Kerala Store',
    type: 'website',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#4f8f6e',
};

async function storefrontWhatsappNumber() {
  try {
    const settings = await prisma.siteSettings.findUnique({
      where: { id: 'default' },
      select: { whatsappNumber: true },
    });
    const digits = (settings?.whatsappNumber ?? '').replace(/\D/g, '');
    return digits.length >= 8 ? digits : undefined;
  } catch {
    return undefined;
  }
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const whatsappNumber = await storefrontWhatsappNumber();

  return (
    <html lang="en">
      <body className={`${sans.variable} ${editorial.variable} ${script.variable} ${malayalam.variable} antialiased`}>
        {/* Meta pixel (The Kerala Store dataset). beforeInteractive so the
            fbq stub + init exist before any client component fires events.
            Admin (/manage) is not tracked. Route-change PageViews are fired
            by MetaPixelRouteTracker in Providers. */}
        <Script id="meta-pixel" strategy="beforeInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');if(window.location.pathname.indexOf('/manage')!==0){fbq('init','${META_PIXEL_ID}');window.__keralaPixelInit=true;fbq('track','PageView');}`}
        </Script>
        <noscript>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            height="1"
            width="1"
            style={{ display: 'none' }}
            alt=""
            src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
          />
        </noscript>
        <Providers whatsappNumber={whatsappNumber}>{children}</Providers>
      </body>
    </html>
  );
}
