# MR Golden City: infinity-zoom shot list (3 acts, 33 pictures, 4K)

The ring is a dive: every picture holds the next one at half size in its exact middle, and the last
picture holds the first, so scrolling never ends. Act I is the real-estate land only. Act II is the
construction. Act III is the view from inside the home, ending at a window that looks out over the
land again (which closes the loop back to picture 1).

## How each picture is made (Higgsfield)

1. Model `gpt_image_2_6`, `resolution: 4k`, `quality: high`, `aspect_ratio: 1:1` (about 3.25 credits each).
2. Make picture 1 from its prompt.
3. Make picture N+1 as the *middle* of picture N: crop the centre 50% of N, then `outpaint_image` it out
   to 2x using the prompt below, so the middle half of the new picture is the old one pixel for pixel.
   Work outward (deepest picture first), so picture N always contains picture N+1.
4. Close the ring: picture 33's centre must be picture 1 (use picture 1 as the centre when making 33).
5. Global style on every prompt: "photoreal, golden-hour light, warm tones, 4K, no people, no text, no logos".

Budget: 33 pictures is about 107 credits; allow roughly 2x for re-rolls (about 220 credits).

## Act I: The Land (1-11): only the real-estate site

| # | Picture (centre of the picture = next) |
|---|---|
| 1 | Karnataka-Andhra border region from high above, red earth and hills, Mulbagal town a small cluster in the middle |
| 2 | Mulbagal town and the NH-75 highway, one road leading out toward an open stretch of land |
| 3 | The open land beside VR Gold City, Kadripura, Sonnavadi, red soil and scattered trees |
| 4 | The whole MR Golden City layout from a drone: marked plots, boundary line, the main road |
| 5 | The grand entrance arch with a gate and security cabin, blacktop road running in |
| 6 | The 40 ft main road lined with young avenue trees and street lights |
| 7 | One surveyed plot with boundary stones and a neat red-earth rectangle |
| 8 | Plot corner stone close up, surveyor's peg and string line |
| 9 | Red soil texture, small stones and dry grass |
| 10 | A footprint marked on the soil with white lime lines |
| 11 | Lime line corner where the first excavation is about to begin |

## Act II: Construction (12-22)

| # | Picture |
|---|---|
| 12 | Excavation for the foundation, trench lines in red earth |
| 13 | Steel reinforcement cage in the footing trench |
| 14 | Concrete being poured into the footing |
| 15 | Plinth beam complete, columns' steel rising |
| 16 | Ground-floor columns and brick walls half built, scaffolding |
| 17 | First-floor slab shuttering with steel mesh |
| 18 | Slab cast, columns continuing upward |
| 19 | Brick walls up to the roof line, window openings framed |
| 20 | Plastering and a painted wall, workers' tools left neatly |
| 21 | The finished exterior front of the villa with the front door open |
| 22 | The front door threshold, warm light spilling out |

## Act III: Inside the home (23-33)

| # | Picture |
|---|---|
| 23 | The entrance hall, limestone floor and staircase |
| 24 | The hall opening into the living room through an arch |
| 25 | The living room, cream sofa, travertine table, big window |
| 26 | The open kitchen and dining table beyond the living room |
| 27 | The dining table with glass pendants and evening sky |
| 28 | A doorway to the master bedroom |
| 29 | The master bedroom, low bed, linen curtains |
| 30 | The bedroom balcony door, sheer curtains moving |
| 31 | The balcony, looking across the layout at dusk |
| 32 | The view over MR Golden City's roofs and tree-lined roads at dusk |
| 33 | Through a window frame: the open land (picture 1 sits in the middle, so the ring closes) |

## Wiring (when the pictures exist)

- Put the 33 masters through `scripts/fetch-zoom-assets.mjs` (or upload as `public/zoom/{i}-{512|1024|2048|4096}.webp`).
- In `lib/zoom.ts` set `LOCAL_BASE = '/zoom'`, replace `TEXT` with the table titles above and `CHAPTERS` with
  `01 · The Land` (1-11), `02 · The Build` (12-22), `03 · Your Home` (23-33).
- Then make `/zoom` the home page.
