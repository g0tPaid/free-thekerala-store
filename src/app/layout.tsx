import type { Metadata, Viewport } from 'next';
import { Noto_Serif_Malayalam, Pacifico, Playfair_Display, Plus_Jakarta_Sans } from 'next/font/google';
import { Providers } from '@/components/providers';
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
        <Providers whatsappNumber={whatsappNumber}>{children}</Providers>
      </body>
    </html>
  );
}
