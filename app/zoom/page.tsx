import type { Metadata } from 'next';
import { Marcellus, Poppins } from 'next/font/google';
import InfinityZoom from '@/components/zoom/InfinityZoom';
import '../zoom.css';

const wordmark = Marcellus({ subsets: ['latin'], weight: '400', variable: '--zf-mark', display: 'swap' });
const sans = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--zf-sans', display: 'swap' });

export const metadata: Metadata = {
  title: 'MR Golden City, Mulbagal | Dive into your golden land',
  description:
    'MR Golden City: gated residential plots at Kadripura, Sonnavadi, Mulbagal, beside VR Gold City. Dive through the project in one endless 4K zoom, then book a free site visit.',
};

export default function Home() {
  return (
    <div className={`${wordmark.variable} ${sans.variable}`}>
      <InfinityZoom />
    </div>
  );
}
