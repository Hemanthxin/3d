// ─────────────────────────────────────────────────────────────────────────────
//  MR Golden City: all content and imagery lives in this one file.
//
//  ⚠ PLACEHOLDERS: confirm with the client before going live:
//    • phone, email, RERA number, approval authority
//    • total plots / acreage / plot sizes / prices
//    • drive times (approximate, from public road distances)
//    • the layout plan (generated for illustration; replace with the approved plan)
//  Swap photos by replacing files in /public/img (same names) or editing paths below.
// ─────────────────────────────────────────────────────────────────────────────

export const PROJECT = {
  name: 'MR Golden City',
  short: 'MR',
  city: 'Mulbagal',
  address: 'Kadripura, Sonnavadi, Mulbagal Taluk, Kolar District, Karnataka 563131',
  plusCode: '4CQ6+CR',
  rera: 'PRM/KA/RERA/XXXX/XXX/PR/XXXXXX/XXXXXX', // placeholder
  phone: '+91 90000 00000', // placeholder
  email: 'sales@mrgoldencity.in', // placeholder
  tagline: 'Own a piece of the golden land.',
};

/** Decoded from Google plus code 7J5W4CQ6+CR (short form 4CQ6+CR, Sonnavadi, Karnataka 563131). */
export const SITE = { lat: 13.138563, lng: 78.412063 };

/** Google Maps: the plus code + locality is Google's own pin for the site. */
const GQ = encodeURIComponent('4CQ6+CR Sonnavadi, Karnataka 563131');
export const MAPS = {
  open: `https://www.google.com/maps/search/?api=1&query=${GQ}`,
  directions: `https://www.google.com/maps/dir/?api=1&destination=${GQ}`,
  embed: `https://maps.google.com/maps?q=${GQ}&z=16&t=k&output=embed`,
};

export const IMG = {
  hero: '/img/villa-d.jpg',
  stages: ['/img/stage-1.jpg', '/img/stage-2.jpg', '/img/stage-3.jpg', '/img/villa-d.jpg'],
};

export const HERO_STATS = [
  { value: '4', unit: 'km', label: 'From Mulbagal town' },
  { value: '100', unit: '%', label: 'Clear-title plots' },
];

export const TICKER = [
  'Plots beside VR Gold City',
  'Kadripura · Sonnavadi · Mulbagal',
  'Clear title · Approved layout',
  '30 ft & 40 ft blacktop roads',
  'Gated entrance with arch',
  'Bank loans available',
  'Site visits every day',
];

/** Scroll-driven map flyover: Bengaluru → Kolar → Mulbagal → the site. */
export const FLY: {
  lat: number;
  lng: number;
  zoom: number;
  pitch: number;
  bearing: number;
  hop?: number;
  marker?: string;
  sub?: string;
  title: string;
  body: string;
  stat?: string;
  statLabel?: string;
}[] = [
  {
    lat: 12.99,
    lng: 77.63,
    zoom: 10.2,
    pitch: 35,
    bearing: -10,
    hop: 1.7,
    marker: 'Bengaluru',
    title: 'Start in Bengaluru',
    body: 'Head east from KR Puram on NH-75, one straight, fast highway all the way to Mulbagal.',
    stat: '~2 hr',
    statLabel: 'Drive from Bengaluru',
  },
  {
    lat: 13.1367,
    lng: 78.1292,
    zoom: 11.8,
    pitch: 55,
    bearing: 45,
    hop: 1.1,
    marker: 'Kolar',
    sub: 'District HQ',
    title: 'Through Kolar',
    body: 'Pass the district headquarters, with its hospitals, colleges and offices, all an easy drive from your plot.',
    stat: '~35 min',
    statLabel: 'To Kolar city',
  },
  {
    lat: 13.1636,
    lng: 78.3935,
    zoom: 13.4,
    pitch: 62,
    bearing: 100,
    hop: 0.9,
    marker: 'Mulbagal',
    sub: 'Town centre',
    title: 'Into Mulbagal',
    body: 'A historic temple town on the Karnataka–Andhra border, with daily markets, schools, banks and a busy bus stand.',
    stat: '~5 min',
    statLabel: 'To Mulbagal town',
  },
  {
    lat: SITE.lat,
    lng: SITE.lng,
    zoom: 16.3,
    pitch: 66,
    bearing: 150,
    marker: 'MR Golden City',
    sub: 'Kadripura · Sonnavadi',
    title: 'Arrive at MR Golden City',
    body: 'Right beside VR Gold City at Kadripura, Sonnavadi. Open skies, red earth and room to build the home you’ve imagined.',
    stat: '4CQ6+CR',
    statLabel: 'Plus code · Google Maps',
  },
];

/** Approximate NH-75 corridor for the animated route line. [lng, lat] */
export const ROUTE: [number, number][] = [
  [77.6, 12.975],
  [77.695, 13.005],
  [77.798, 13.07],
  [77.9, 13.1],
  [78.012, 13.13],
  [78.1292, 13.1367],
  [78.2, 13.142],
  [78.27, 13.15],
  [78.34, 13.158],
  [78.3935, 13.1636],
  [78.404, 13.15],
  [SITE.lng, SITE.lat],
];

export const STAGES = [
  {
    n: '01',
    title: 'Land &\nApprovals',
    body: 'Clear-title land, a surveyed and approved layout, and every document ready for your bank and lawyer to check.',
    stat: '100%',
    statLabel: 'Clear title',
  },
  {
    n: '02',
    title: 'Roads &\nDrainage',
    body: 'Wide blacktop roads, stormwater drains and underground pipelines, laid before a single plot is handed over.',
    stat: '40 ft',
    statLabel: 'Main road width',
  },
  {
    n: '03',
    title: 'Power &\nWater',
    body: 'Electricity lines with a dedicated transformer, an overhead tank, individual water connections and street lights.',
    stat: '24×7',
    statLabel: 'Water supply',
  },
  {
    n: '04',
    title: 'Your Home,\nYour Way',
    body: 'Register your plot, start construction when you are ready, and build the home your family will grow into.',
    stat: 'Ready',
    statLabel: 'For registration',
  },
];

export const QUOTE =
  'For a thousand years, Mulbagal has been the gateway to Karnataka. Now it is ready to welcome your family home.';
export const QUOTE_BY = 'The MR Golden City promise';

export const NUMBERS = [
  { value: '150', label: 'Plots (approx.)' },
  { value: '40', label: 'Ft main roads' },
  { value: '12', label: 'Amenities' },
  { value: '4', label: 'Km to Mulbagal' },
];

export const INTERIORS = [
  { img: '/img/villa-d.jpg', title: 'Family villa', note: 'On a 30 × 50 plot' },
  { img: '/img/in-living.jpg', title: 'Living room', note: 'East-facing, Vastu-aligned' },
  { img: '/img/villa-a.jpg', title: 'Modern duplex', note: 'On a 40 × 60 plot' },
  { img: '/img/in-bed.jpg', title: 'Master bedroom', note: 'Your design, your budget' },
];

export const AMENITIES = [
  { name: 'Grand entrance arch', meta: 'Gated community with security cabin', img: '/img/night.jpg' },
  { name: 'Blacktop roads', meta: '40 ft main & 30 ft internal roads', img: '/img/stage-2.jpg' },
  { name: 'Park & play area', meta: 'Children’s park and walking track', img: '/img/resort.jpg' },
  { name: 'Water & drainage', meta: 'Overhead tank, UGD and stormwater drains', img: '/img/stage-3.jpg' },
  { name: 'Power & street lights', meta: 'Dedicated transformer and LED lights', img: '/img/coast.jpg' },
  { name: 'Avenue trees', meta: 'Green, shaded roads on every street', img: '/img/villa-c.jpg' },
];

export const RESIDENCES = [
  { n: '01', name: '20 × 30 Plot', size: '600 sq ft · Starter home', price: 'Call for price', img: '/img/villa-b.jpg', tags: ['East / West facing', 'Ideal for G+1'] },
  { n: '02', name: '30 × 40 Plot', size: '1,200 sq ft · Family home', price: 'Call for price', img: '/img/villa-d.jpg', tags: ['Most popular', 'Ideal 2–3 BHK'] },
  { n: '03', name: '30 × 50 Plot', size: '1,500 sq ft · Villa', price: 'Call for price', img: '/img/villa-a.jpg', tags: ['Garden space', 'Ideal 3–4 BHK'] },
  { n: '04', name: '40 × 60 Plot', size: '2,400 sq ft · Corner villa', price: 'Call for price', img: '/img/villa-c.jpg', tags: ['Corner plots', 'Two-side road'] },
];

export const NEARBY = [
  { place: 'Mulbagal bus stand', time: '~5 min' },
  { place: 'Mulbagal–Kolar highway (NH-75)', time: '~3 min' },
  { place: 'Kurudumale Ganesha Temple', time: '~20 min' },
  { place: 'Andhra Pradesh border (Nangali)', time: '~20 min' },
  { place: 'Avani Ramalingeshwara Temple', time: '~25 min' },
  { place: 'Kolar city', time: '~35 min' },
  { place: 'Kolar Gold Fields (KGF)', time: '~45 min' },
  { place: 'KR Puram, Bengaluru', time: '~2 hr' },
];

export const SPECS = [
  ['Title', 'Clear, marketable title, with documents available for legal verification'],
  ['Approval', 'Approved residential layout (add approval body & number)'],
  ['Roads', '40 ft main road and 30 ft internal blacktop roads with kerbs'],
  ['Water', 'Overhead tank with individual connections to every plot'],
  ['Drainage', 'Underground drainage and stormwater drains'],
  ['Power', 'Electricity lines with transformer, plus LED street lighting'],
];
