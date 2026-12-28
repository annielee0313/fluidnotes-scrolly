# Fluidnotes: scrollytelling edition

A data story about gender and fragrance, rebuilt from the MSDV thesis *Fluidnotes*
as a responsive, scroll-driven site (Vite + D3 v7 + Scrollama).

The original thesis site is copied, untouched, into [`legacy/`](legacy/) (a byte-for-byte copy of
the thesis folder without its git history). The new site only **reads** from it.

## Run it

```bash
npm install
npm run prepare-data   # legacy/ + data/raw/perfumes.csv → public/data/*.json (only when the source data changes)
npm run thumbs         # small ad images in public/ads/ (macOS; then run prepare-data again)
npm run dev            # http://localhost:5173
npm run build          # static site in dist/, works from any sub-path
```

## Publishing

`.github/workflows/deploy.yml` builds the site and publishes it to GitHub Pages on every push to `main`.
It needs one setting, once: repo **Settings → Pages → Source: GitHub Actions**.

## Where things live

| Path | What it is |
| --- | --- |
| `index.html` | The story text, step by step. Each `.step`'s `data-*` attributes drive its chart. Numbers in `<span data-stat="…">` are computed from the data at load. |
| `src/styles/tokens.css` | **All design decisions**: colours (incl. the gender and ad-subject colours used by the charts; scents are deliberately neutral), fonts, type scale, spacing, motion. Restyle here. |
| `src/styles/base.css` | Layout and components, built only from tokens. |
| `src/intro/` | The cover: the FLUID / NOTES letters drift into place (`logo.js`, one svg per letter), then every ad appears in a three.js grid that scrolls sideways through time (`heroScene.js`), with stacked release bars at the bottom as the scroll indicator (`yearBars.js`). As the cover zooms away, the wordmark shrinks and glides into its place above the title (`logoFlight.js`). |
| `src/charts/` | Reusable D3 charts: `timeline.js` (share lines by label, year readout), `noteBars.js` (top-10 notes), `lineChart.js` (note trends, label gap), `dotPlot.js` (how gendered each note is), `adUnits.js` (one square per ad), `emotionButterfly.js` (emotions, women vs men), `noteTrend.js` (one note over time). |
| `src/story/` | One controller per chapter, mapping step attributes to chart states. |
| `src/explore/` | The blind scent finder that ends the story (`scentFinder.js`, data in `public/data/finder.json`), then the free-exploration section: notes explorer, ad squares with filters + emotion comparison, ad detail modal. |
| `src/i18n/` | English / 繁體中文. `story.zh.js` pairs every story line in `index.html` with its Chinese; `terms.zh.js` has chart labels, milestones, scent names and ad tags. Link straight to a language with `?lang=zh` or `?lang=en`. If you edit a line in `index.html`, edit its English in `story.zh.js` too, or it shows in English on the Chinese page (the dev console warns). |
| `scripts/prepare-data.mjs` | Cleans and compacts the thesis data. Every cleaning decision is written to `public/data/meta.json` and shown in the site's "About the data" footer. |

## Story structure (from the thesis presentation script)

0. **Cover**: the wordmark assembles, then all 231 ads; scroll travels from 1890 to today while the release bars fill in by gender.
1. **A Genderless Craft**: a line of five moments from ancient Egypt to the 1800s with Met Museum objects for each era (public domain, `public/history/`): Egypt, Greece and Rome, distillation in the Arab world, Europe and Eau de Cologne, then the 1800s split, where the line forks pink and blue. The two lines run down the page past the Part 2 title and become the women’s and men’s lines on the releases chart (`src/story/thread.js`).
2. **A century of “for her” and “for him”**: from binary to fluid: shares as three lines; on the 2015 crossover the unisex line takes over and the gap where it leads fills in. Step cards list each step's milestones; the pinned history rail lights them up and its dots jump the chart to a year.
3. **Who is in the picture?**: one square per ad, regrouped by era: who the ad targets vs. who appears (Old Spice, *Tigress*, Chanel No. 19, CK One, today). Cards pair ads with gender history (Charlie and the women’s movement, CK One ahead of marriage law); `data-milestones` on a step picks which moments pop up as labels on the rail (`1973:Roe` picks one of several in a year).
4. **Inside the bottle**: Chanel No. 5's note pyramid (notes vs accords) → top-10 accords re-ranking by era and label (women's rewritten toward sweet, men's unchanged) → which way each accord leans, 1970–89 vs today (sweet the new "for her", amber switching sides) → faded classics (aldehydes, oakmoss, lily-of-the-valley) → unisex vs men's → how voters read each label ("unisex" often still smells gendered). Built from `accords.json`.
5. **Find yours**: a blind scent finder. Pick up to three scent moods, get six matching perfumes with their labels hidden, then reveal how many aisles your taste crosses.
6. **Go deeper**: the ad archive (era, target and subject filters, emotions women vs men), then notes by any year / gender / layer / family / search.

## Data notes

- Release counts (`legacy/data/release_year.json`, ~104k perfumes, scraped from Parfumo's Release Years directory) drive the Part 2 timeline. Everything else about perfumes (accords, perceived gender, the scent finder) comes from the full Fragrantica catalogue: Le Decanteur, ["Fragrantica Perfumes: Ratings, Notes, Votes & More"](https://www.kaggle.com/datasets/ledecanteur/fragrantica-perfumes) (Kaggle, 140,228 perfumes captured 19 Sep 2026, CC BY-NC-SA 4.0). The thesis used an earlier 24k-perfume Kaggle sample (`legacy/data/fragrantica.json`), no longer used. Full source list in the site footer.
- **To rebuild the data** you need that CSV: sign in to Kaggle, download the dataset and put `perfumes.csv` in `data/raw/` (git-ignored: it is ~140 MB and licensed separately), then run `npm run prepare-data`. The JSON it writes to `public/data/` is committed, so the site builds without it.
- Ad images on the page are small local copies (`public/ads/thumb` ~20 KB, `public/ads/medium` ~80 KB). The detail view links to the original in the public `annielee0313/fragrance-images` GitHub repo.
