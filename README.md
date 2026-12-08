# Fluidnotes: scrollytelling edition

A data story about gender and fragrance, rebuilt from the MSDV thesis *Fluidnotes*
as a responsive, scroll-driven site (Vite + D3 v7 + Scrollama).

The original thesis site is copied, untouched, into [`legacy/`](legacy/) (a byte-for-byte copy of
the thesis folder without its git history). The new site only **reads** from it.

## Run it

```bash
npm install
npm run prepare-data   # legacy/ → public/data/*.json (only needed when the source data changes)
npm run dev            # http://localhost:5173
npm run build          # static site in dist/, works from any sub-path
```

## Where things live

| Path | What it is |
| --- | --- |
| `index.html` | The story text, step by step. Each `.step`'s `data-*` attributes drive its chart. Numbers in `<span data-stat="…">` are computed from the data at load. |
| `src/styles/tokens.css` | **All design decisions**: colours (incl. gender, ad-subject and note-family colours used by the charts), fonts, type scale, spacing, motion. Restyle here. |
| `src/styles/base.css` | Layout and components, built only from tokens. |
| `src/charts/` | Reusable D3 charts: `timeline.js` (releases + donut), `noteBars.js` (top-10 notes), `noteTrend.js` (one note over time), `adTreemap.js` (who's in the ads). |
| `src/story/` | One controller per chapter, mapping step attributes to chart states. |
| `src/explore/` | The free-exploration section: notes explorer, ad treemap + emotions + gallery, ad detail modal. |
| `scripts/prepare-data.mjs` | Cleans and compacts the thesis data. Every cleaning decision is written to `public/data/meta.json` and shown in the site's "About the data" footer. |

## Story structure (from the thesis presentation script)

1. **A century of “for her” and “for him”**: releases per year by gender label, dominant-label strip, milestones, donut for the focus year.
2. **What a “feminine” scent is made of**: top-10 notes re-sorting by period (1900s → today), with the *Tigress* and Chanel No. 19 ads.
3. **Who is in the picture?**: the four ad eras, who the ad targets vs. who appears (Old Spice, CK One, today).
4. **Explore**: any year / gender / note layer / note family / search; click a note for its trend. Ad archive by era, treemap filters the emotions panel and gallery.

## Data notes

- Release counts (`release_year.json`, ~104k releases) and the note sample (`fragrantica.json`, 24k perfumes) are different-sized Fragrantica extracts; the timeline uses the first, the notes charts the second.
- Ad images load from the public `annielee0313/fragrance-images` GitHub repo (`public_url`); local copies are in `legacy/ad/images/`.
