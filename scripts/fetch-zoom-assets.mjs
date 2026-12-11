// Mirrors the 33 zoom pictures into /public/zoom so the page loads nothing from a third-party host.
// Run on a machine that can reach images.higgs.ai:  node scripts/fetch-zoom-assets.mjs
// Then set LOCAL_BASE = '/zoom' in lib/zoom.ts.
import { mkdir, writeFile, readFile } from 'node:fs/promises';

const src = await readFile(new URL('../lib/zoom.ts', import.meta.url), 'utf8');
const ids = [...src.matchAll(/'(hf_[0-9a-f_\-]+\.[0-9a-f]{64})'/g)].map((m) => m[1]);
const tiers = [[512, 72], [1024, 80], [2048, 78], [4096, 74]];
const CDN = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/';
await mkdir(new URL('../public/zoom/', import.meta.url), { recursive: true });
for (const [i, id] of ids.entries()) {
  for (const [w, q] of tiers) {
    const url = `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(`${CDN}${id}.png`)}&w=${w}&q=${q}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status} ${url}`);
    await writeFile(new URL(`../public/zoom/${i}-${w}.webp`, import.meta.url), Buffer.from(await res.arrayBuffer()));
    console.log(`#${i + 1} ${w}px`);
  }
}
