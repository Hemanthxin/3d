import type { Metadata, Viewport } from 'next';
import Ride from '@/components/Ride';
import './ride.css';

export const metadata: Metadata = {
  title: 'The Ride Home | MR Golden City, Mulbagal',
  description: 'Ride through the neon night from Mulbagal town to the gates of MR Golden City at Kadripura, Sonnavadi.',
};
export const viewport: Viewport = { themeColor: '#0b0618', viewportFit: 'cover' };

export default function RidePage() {
  return <Ride />;
}
