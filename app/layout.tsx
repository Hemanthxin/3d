import type { Metadata, Viewport } from 'next';
import { Cormorant_Garamond, Manrope } from 'next/font/google';
import './globals.css';

const serif = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--font-serif',
  display: 'swap',
});

const sans = Manrope({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'MR Golden City, Mulbagal | Residential Plots beside VR Gold City',
  description:
    'MR Golden City: gated residential plots at Kadripura, Sonnavadi, Mulbagal (Kolar district), beside VR Gold City. 30 ft & 40 ft roads, water, power, park. Book a free site visit.',
};

export const viewport: Viewport = {
  themeColor: '#f4f3ee',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${serif.variable} ${sans.variable}`}>
      <body>{children}</body>
    </html>
  );
}
