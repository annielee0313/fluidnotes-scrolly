# Fluidnotes: scrollytelling edition

A data story about gender and fragrance, rebuilt from the MSDV thesis *Fluidnotes*
as a responsive, scroll-driven site (Vite + D3 v7 + Scrollama).

The original thesis site is copied, untouched, into [`legacy/`](legacy/) (a byte-for-byte copy of
the thesis folder without its git history). The new site only **reads** from it.

## Run it

```bash
npm install
npm run prepare-data   # legacy/ → public/data/*.json (only needed when the source data changes)
npm run thumbs         # small ad images in public/ads/ (macOS; then run prepare-data again)
npm run dev            # http://localhost:5173
npm run build          # static site in dist/, works from any sub-path
```

## Where things live

| Path | What it is |
| --- | --- |
| `index.html` | The story text, step by step. Each `.step`'s `data-*` attributes drive its chart. Numbers in `<span data-stat="…">` are computed from the data at load. |
| `src/styles/tokens.css` | **All design decisions**: colours (incl. gender, ad-subject and note-family colours used by the charts), fonts, type scale, spacing, motion. Restyle here. |
| `src/styles/base.css` | Layout and components, built only from tokens. |
| `src/intro/` | The cover: the FLUID / NOTES letters drift into place (`logo.js`, one svg per letter), then every ad appears in a three.js grid that scrolls sideways through time (`heroScene.js`), with stacked release bars at the bottom as the scroll indicator (`yearBars.js`). |
| `src/charts/` | Reusable D3 charts: `timeline.js` (releases: counts area → share lines, year readout), `noteBars.js` (top-10 notes), `lineChart.js` (note trends, label gap), `dotPlot.js` (how gendered each note is), `adUnits.js` (one square per ad), `emotionButterfly.js` (emotions, women vs men), `noteTrend.js` (one note over time). |
| `src/story/` | One controller per chapter, mapping step attributes to chart states. |
| `src/explore/` | The free-exploration section: notes explorer, ad squares with filters + emotion comparison, ad detail modal. |
| `scripts/prepare-data.mjs` | Cleans and compacts the thesis data. Every cleaning decision is written to `public/data/meta.json` and shown in the site's "About the data" footer. |

## Story structure (from the thesis presentation script)

0. **Cover**: the wordmark assembles, then all 231 ads; scroll travels from 1890 to today while the release bars fill in by gender.
1. **A century of “for her” and “for him”**: release counts, then shares as three lines (2015 crossover, 50% line), milestones, year readout.
2. **What a “feminine” scent is made of**: 1900s top-10 notes → leather/oakmoss/vetiver trend lines (with *Tigress*, Chanel No. 19) → the women/men note-family gap (“the labels changed faster than the scents”) → today’s dot plot.
3. **Who is in the picture?**: one square per ad, regrouped by era: who the ad targets vs. who appears (Old Spice, CK One, today).
4. **Explore**: notes by any year / gender / layer / family / search, click for a trend. Ad archive: era, target and subject filters, ad squares, emotions women vs men.

## Data notes

- Release counts (`release_year.json`, ~104k releases) and the note sample (`fragrantica.json`, 24k perfumes) are different-sized Fragrantica extracts; the timeline uses the first, the notes charts the second.
- Ad images on the page are small local copies (`public/ads/thumb` ~20 KB, `public/ads/medium` ~80 KB). The detail view links to the original in the public `annielee0313/fragrance-images` GitHub repo.
