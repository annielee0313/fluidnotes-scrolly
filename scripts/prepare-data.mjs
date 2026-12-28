// Reads the original thesis data in legacy/ (never modified) plus the
// Fragrantica catalogue in data/raw/perfumes.csv (downloaded from Kaggle, not
// committed) and writes compact, cleaned JSON for the site into public/data/.
//
//   npm run prepare-data
//
// Every cleaning decision is listed in public/data/meta.json → "notes",
// including the judgement calls (cut-offs, groupings), which are explained there.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { eachCsvRow } from './lib/csv.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const legacy = (...p) => path.join(root, 'legacy', ...p);
const out = (name) => path.join(root, 'public', 'data', name);
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const write = (name, data) => {
  fs.mkdirSync(path.dirname(out(name)), { recursive: true });
  fs.writeFileSync(out(name), JSON.stringify(data));
  console.log(`wrote public/data/${name}  (${(fs.statSync(out(name)).size / 1024).toFixed(0)} KB)`);
};

const GENDERS = ['women', 'men', 'unisex'];
const START = 1900;
const END = 2025;
const notes = [];

// ---------- helpers ----------
const titleCase = (slug = '') =>
  slug
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b([a-z])/g, (m) => m.toUpperCase());
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

// ---------- eras ----------
const eras = read(legacy('data', 'summary.json')).map((e) => ({
  id: slugify(e.era),
  name: e.era,
  start: e.start_year,
  end: e.end_year,
  identity: e.core_identity,
  approach: e.gender_approach,
  description: e.description,
}));
const eraFor = (year) =>
  (eras.find((e) => year >= e.start && year <= e.end) ||
    (year < eras[0].start ? eras[0] : eras[eras.length - 1])).id;
notes.push('Eras come from legacy/data/summary.json. Ads dated before 1900 are placed in the first era.');
write('eras.json', eras);

// ---------- milestones ----------
const milestones = read(legacy('data', 'gender_milestone.json'))
  .map((m) => {
    const c = m.country || '';
    // show country flags only; the ♀️ / 🏳️‍🌈 symbols become a type field
    const flag = (c.match(/\p{Regional_Indicator}{2}/gu) || []).join('');
    const type = c.includes('♀') ? 'women' : c.includes('🏳') ? 'lgbtq' : null;
    return { year: m.year, title: m.title, subtitle: m.subtitle.replace('all 59 state', 'all 50 states'), flag, type };
  })
  .sort((a, b) => a.year - b.year);
notes.push('Fixed a typo in the 2015 milestone ("all 59 state" → "all 50 states").');
notes.push('Milestones show country flags only. The thesis also marked them with ♀️ (women’s rights) and 🏳️‍🌈 (LGBTQ+ rights); those are kept as a type field in milestones.json.');
write('milestones.json', milestones);

// ---------- note categories ----------
const mapping = read(legacy('data', 'notes_mapping.json')).categories;
const categories = Object.entries(mapping).map(([name, v]) => ({ name, color: v.color }));
const noteCategory = new Map();
for (const [name, v] of Object.entries(mapping)) {
  for (const n of v.notes) if (!noteCategory.has(n.toLowerCase())) noteCategory.set(n.toLowerCase(), name);
}
const catOf = (n) => noteCategory.get(n) || 'Others';
write('categories.json', categories);

// ---------- releases per year (full Fragrantica counts) ----------
// Ends at 2024: Parfumo's 2025 count (1,583 vs 8,116 in 2024) is a catalogue
// that hasn't caught up yet, not a real drop.
const RELEASES_END = 2024;
const releasesRaw = read(legacy('data', 'release_year.json'));
const releases = releasesRaw
  .filter((d) => d.year >= START && d.year <= RELEASES_END)
  .map((d) => {
    const total = d.women + d.men + d.unisex;
    const dominant = GENDERS.reduce((a, b) => (d[b] > d[a] ? b : a));
    return { year: d.year, women: d.women, men: d.men, unisex: d.unisex, total, dominant };
  });
notes.push(
  'Release counts per year come from Parfumo’s Release Years directory, scraped for the thesis (legacy/data/release_year.json, ~104k perfumes counted as women, men or unisex). ' +
    'The Fragrantica catalogue used for notes agrees: unisex passes women’s perfumes there in 2015. ' +
    `The releases chart stops at ${RELEASES_END}: Parfumo lists far fewer 2025 perfumes (catalogues take a year or more to catch up), which would read as a false collapse. ` +
    'In the releases chart, shares before 1960 are centred 5-year averages (few releases a year then); later years are exact.'
);
write('releases.json', releases);

// ---------- perfumes / notes ----------
// Source: "Fragrantica Perfumes: Ratings, Notes, Votes & More" by Le Decanteur
// (Kaggle, CC BY-NC-SA 4.0), the full Fragrantica catalogue captured on
// 19 Sep 2026. Download perfumes.csv into data/raw/ (see README).
const RAW_CSV = path.join(root, 'data', 'raw', 'perfumes.csv');
if (!fs.existsSync(RAW_CSV)) {
  console.error('Missing data/raw/perfumes.csv: download it from https://www.kaggle.com/datasets/ledecanteur/fragrantica-perfumes (see README).');
  process.exit(1);
}
const LABEL = { female: 'women', male: 'men', unisex: 'unisex' };
const PERCEIVED = ['perceived_female', 'perceived_female_leaning', 'perceived_unisex', 'perceived_male_leaning', 'perceived_male'];
// "Bergamot:49|Lemon:5" -> ['bergamot', 'lemon'] (weights dropped; split on the last ':')
const noteNames = (s) => (s ? s.split('|').map((e) => e.slice(0, e.lastIndexOf(':') > 0 ? e.lastIndexOf(':') : e.length).trim().toLowerCase()).filter(Boolean) : []);
// "powdery:100|woody:94" -> { powdery: 100, woody: 94 }
const weights = (s) => {
  const out = {};
  for (const e of (s || '').split('|')) {
    const i = e.lastIndexOf(':');
    if (i > 0) out[e.slice(0, i).trim().toLowerCase()] = +e.slice(i + 1) || 0;
  }
  return out;
};
const PYRAMID = { name: 'Chanel No 5 Parfum', brand: 'Chanel' }; // the explainer step's example
let pyramidRow = null;
const perfumes = [];
let badGender = 0;
eachCsvRow(fs.readFileSync(RAW_CSV, 'utf8'), (r) => {
  const g = LABEL[r.gender];
  if (!g) { badGender++; return; }
  const pv = PERCEIVED.map((k) => +r[k] || 0);
  // several listings share the name (a 2026 relisting among them): keep the most-voted
  if (r.name === PYRAMID.name && r.brand === PYRAMID.brand && (+r.vote_count || 0) > (+pyramidRow?.vote_count || 0)) pyramidRow = r;
  perfumes.push({
    name: r.name, brand: r.brand, year: r.year ? +r.year : null, g,
    Top: noteNames(r.notes_top), Middle: noteNames(r.notes_middle), Base: noteNames(r.notes_base), Flat: noteNames(r.notes_flat),
    accords: noteNames(r.accords).slice(0, 5),
    acc: weights(r.accords),
    ratings: +r.vote_count || 0, score: +r.rating_avg || 0, pv,
  });
}, ['name', 'brand', 'year', 'gender', 'vote_count', 'rating_avg', 'accords', 'notes_top', 'notes_middle', 'notes_base', 'notes_flat', ...PERCEIVED]);

let missingYear = 0;
let outOfRange = 0;
const perfumesPerYear = {}; // year -> [w,m,u]
const noteAgg = new Map(); // note -> {total, years: {year: [any w,m,u, top w,m,u, mid w,m,u, base w,m,u]}}
const catByDecade = {}; // decade -> gender -> category -> count
const LAYERS = ['Top', 'Middle', 'Base', 'Flat']; // Flat = untiered list: counted in "any" only

for (const p of perfumes) {
  const g = p.g;
  const gi = GENDERS.indexOf(g);
  if (p.year == null) { missingYear++; continue; }
  const year = Math.floor(p.year);
  if (year < START || year > END) { outOfRange++; continue; }

  (perfumesPerYear[year] ||= [0, 0, 0])[gi]++;
  const decade = Math.floor(year / 10) * 10;
  const seen = new Set();
  LAYERS.forEach((layer, li) => {
    for (const raw of p[layer] || []) {
      if (!raw) continue;
      const n = raw.toLowerCase().trim();
      let rec = noteAgg.get(n);
      if (!rec) noteAgg.set(n, (rec = { total: 0, years: {} }));
      const arr = (rec.years[year] ||= [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
      if (li < 3) arr[3 + li * 3 + gi]++;
      if (!seen.has(n)) {
        arr[gi]++; // 'any layer' counts each perfume once
        // count each note once per perfume for totals & category shares
        seen.add(n);
        rec.total++;
        const c = catOf(n);
        ((catByDecade[decade] ||= {})[g] ||= {})[c] = (catByDecade[decade][g][c] || 0) + 1;
      }
    }
  });
}
notes.push('Scope: the milestones, ads and perfumes are mostly from the US and Europe. How gender and scent are linked elsewhere, for example in Japan or the Middle East, is not covered.');
notes.push(`Perfumes and notes: ${perfumes.length.toLocaleString('en')} perfumes from Le Decanteur’s Kaggle copy of the full Fragrantica catalogue (captured 19 Sep 2026, CC BY-NC-SA 4.0). ${missingYear.toLocaleString('en')} without a year and ${outOfRange.toLocaleString('en')} outside ${START}–${END} (mostly 2026, a partial year) are left out of time-based charts. Labels are Fragrantica’s current ones, applied to old perfumes too.`);
if (badGender) notes.push(`${badGender} perfumes had an unknown gender label and were dropped.`);
// checked against the raw file: 39% of 1900–1949 perfumes list no notes, 1% of later ones
notes.push('About four in ten perfumes from before 1950 list no notes on Fragrantica, against about 1 in 100 later ones, so early “share of perfumes containing a note” figures run low. The early perfumes that do list notes have about as many as later ones. Rankings within a period are more reliable than comparing raw shares across eras.');
notes.push('Some perfumes are listed more than once under the same name and brand (about 1,500, mostly reissues and flankers); they are kept as separate entries.');
notes.push('Before 1970 there are few perfumes a year, so the notes chart groups years by decade there. Trend lines leave out periods with too few perfumes for a label: under 100 per decade in the story, under 15 per five years in the explorer. Perceived gender by release years needs at least 100 voted unisex perfumes.');

// keep notes that appear in at least 400 perfumes (keeps the file small, covers every top-10)
const MIN_NOTE = 400;
const noteList = [...noteAgg.entries()]
  .filter(([, r]) => r.total >= MIN_NOTE)
  .sort((a, b) => b[1].total - a[1].total)
  .map(([name, r]) => ({ name, category: catOf(name), total: r.total, years: r.years }));
notes.push(`Notes chart keeps the ${noteList.length} notes that appear in at least ${MIN_NOTE} perfumes (of ${noteAgg.size} distinct notes).`);
write('notes.json', {
  layers: ['any', 'top', 'middle', 'base'],
  genders: GENDERS,
  format: 'years[year] = [any_w, any_m, any_u, top_w, top_m, top_u, mid_w, mid_m, mid_u, base_w, base_m, base_u] (any = perfume counted once whichever layer)',
  perfumesPerYear,
  notes: noteList,
});

// category share per decade & gender (share of note mentions)
const categoryShare = Object.entries(catByDecade)
  .map(([decade, byG]) => {
    const row = { decade: +decade };
    for (const g of GENDERS) {
      const counts = byG[g] || {};
      const tot = Object.values(counts).reduce((a, b) => a + b, 0);
      row[g] = { n: tot };
      for (const c of categories.map((c) => c.name)) row[g][c] = tot ? (counts[c] || 0) / tot : 0;
    }
    return row;
  })
  .sort((a, b) => a.decade - b.decade);
write('category-share.json', categoryShare);

// ---------- perceived gender: label vs how people read the scent ----------
// Fragrantica members vote each perfume female / leaning female / unisex /
// leaning male / male. Read = feminine if at least half the votes lean female,
// masculine if at least half lean male, otherwise in between.
const PERCEIVED_MIN = 20;
function perceivedRead(pv) {
  const n = pv.reduce((a, b) => a + b, 0);
  if (n < PERCEIVED_MIN) return null;
  const f = (pv[0] + pv[1]) / n, m = (pv[3] + pv[4]) / n;
  return { n, f, u: pv[2] / n, m, read: f >= 0.5 ? 'feminine' : m >= 0.5 ? 'masculine' : 'between' };
}
const READS = ['feminine', 'between', 'masculine'];
const PERIODS = [[1900, 1969, 'Before 1970'], [1970, 1989, '1970–89'], [1990, 1999, '1990s'], [2000, 2009, '2000s'], [2010, 2014, '2010–14'], [2015, 2019, '2015–19'], [2020, END, `2020–${String(END).slice(2)}`]];
const tally = () => ({ n: 0, feminine: 0, between: 0, masculine: 0 });
const byLabel = Object.fromEntries(GENDERS.map((g) => [g, tally()]));
const byPeriod = Object.fromEntries(GENDERS.map((g) => [g, PERIODS.map(([a, b, label]) => ({ start: a, end: b, label, ...tally() }))]));
const voted = [];
for (const p of perfumes) {
  const r = perceivedRead(p.pv);
  if (!r) continue;
  voted.push({ p, r });
  byLabel[p.g].n++; byLabel[p.g][r.read]++;
  if (p.year >= START && p.year <= END) {
    const row = byPeriod[p.g].find((d) => p.year >= d.start && p.year <= d.end);
    row.n++; row[r.read]++;
  }
}
const share = (t) => ({ ...t, ...Object.fromEntries(READS.map((k) => [k, t.n ? t[k] / t.n : 0])) });
// well-known examples where label and vote disagree (most-voted first)
const example = (g, read, k = 4) => voted.filter((d) => d.p.g === g && d.r.read === read)
  .sort((a, b) => b.r.n - a.r.n).slice(0, k)
  .map(({ p, r }) => ({ name: p.name, brand: p.brand, year: p.year, f: +r.f.toFixed(2), u: +r.u.toFixed(2), m: +r.m.toFixed(2), votes: r.n }));
write('perceived.json', {
  min: PERCEIVED_MIN,
  perfumes: voted.length,
  byLabel: Object.fromEntries(GENDERS.map((g) => [g, share(byLabel[g])])),
  byPeriod: Object.fromEntries(GENDERS.map((g) => [g, byPeriod[g].map(share)])),
  examples: {
    unisexFeminine: example('unisex', 'feminine'), unisexMasculine: example('unisex', 'masculine'),
    womenBetween: example('women', 'between'), menBetween: example('men', 'between'),
  },
});
notes.push(`Perceived gender: ${voted.length.toLocaleString('en')} perfumes with at least ${PERCEIVED_MIN} Fragrantica member votes on whether a scent is female, leaning female, unisex, leaning male or male. A perfume “reads feminine” if at least half its votes lean female, “masculine” if at least half lean male, otherwise “in between”. The 50% cut-off is a choice: with 40% or 60%, perfumes for women and men still mostly read as labeled, but the share of unisex perfumes in between ranges from 43% to 68%. These are today’s votes by Fragrantica members, a perfume-enthusiast community, not how people saw a scent when it came out.`);

// ---------- accords: what each label smells like, era by era ----------
// Fragrantica members sum up each perfume's overall smell as accords (sweet,
// woody, floral...) scored 0–100. An accord "defines" a perfume when it scores
// 50+ (a choice; the main findings hold at 30, 40 and 60 too). Accords cover 98% of perfumes and use
// one scale for every perfume, so eras compare more fairly than note lists,
// which have grown longer over time.
const ACCORD_MIN = 50;
const ACCORD_ERAS = [[1950, 1969, '1950–69'], [1970, 1989, '1970–89'], [1990, 1999, '1990s'], [2000, 2009, '2000s'], [2010, 2014, '2010–14'], [2015, 2019, '2015–19'], [2020, END, `2020–${String(END).slice(2)}`]];
const eraOf = (y) => ACCORD_ERAS.findIndex(([a, b]) => y >= a && y <= b);
const accPerfumes = ACCORD_ERAS.map(() => [0, 0, 0]);
const accHits = new Map(); // accord -> [era][gender] count
const noteInCell = ACCORD_ERAS.map(() => GENDERS.map(() => new Map())); // all perfumes: note -> count
const noteInAcc = new Map(); // accord -> [era][gender] Map(note -> count)
const cellArr = (fn) => ACCORD_ERAS.map(() => GENDERS.map(fn));
for (const p of perfumes) {
  if (p.year == null) continue;
  const e = eraOf(Math.floor(p.year));
  const keys = Object.keys(p.acc);
  if (e < 0 || !keys.length) continue;
  const gi = GENDERS.indexOf(p.g);
  accPerfumes[e][gi]++;
  const ns = new Set([...p.Top, ...p.Middle, ...p.Base, ...p.Flat]);
  for (const n of ns) noteInCell[e][gi].set(n, (noteInCell[e][gi].get(n) || 0) + 1);
  for (const a of keys) {
    if (p.acc[a] < ACCORD_MIN) continue;
    if (!accHits.has(a)) { accHits.set(a, cellArr(() => 0)); noteInAcc.set(a, cellArr(() => new Map())); }
    accHits.get(a)[e][gi]++;
    const m = noteInAcc.get(a)[e][gi];
    for (const n of ns) m.set(n, (m.get(n) || 0) + 1);
  }
}
// accords that define at least 1% of some label's perfumes in some era (and 1,000+ perfumes overall)
const accordList = [...accHits.entries()]
  .filter(([, h]) => h.flat().reduce((a, b) => a + b, 0) >= 1000)
  .filter(([, h]) => h.some((row, e) => row.some((c, gi) => accPerfumes[e][gi] >= 100 && c / accPerfumes[e][gi] >= 0.01)))
  .map(([name, h]) => {
    // the notes that most set this accord apart in each era and label: share among
    // perfumes with the accord minus share among all of that label's perfumes
    const notesBehind = ACCORD_ERAS.map((_, e) => GENDERS.map((g, gi) => {
      const k = h[e][gi], base = accPerfumes[e][gi];
      if (k < 15) return [];
      return [...noteInAcc.get(name)[e][gi].entries()]
        .filter(([, c]) => c >= 5)
        .map(([n, c]) => [n, c / k - (noteInCell[e][gi].get(n) || 0) / base])
        .sort((a, b) => b[1] - a[1]).slice(0, 3).map(([n]) => titleCase(n));
    }));
    return {
      name,
      share: Object.fromEntries(GENDERS.map((g, gi) => [g, ACCORD_ERAS.map((_, e) => (accPerfumes[e][gi] ? +(h[e][gi] / accPerfumes[e][gi]).toFixed(4) : null))])),
      notes: Object.fromEntries(GENDERS.map((g, gi) => [g, notesBehind.map((row) => row[gi])])),
    };
  })
  .sort((a, b) => a.name.localeCompare(b.name));
// how voters read unisex perfumes, by defining accord
const unisexReadByAccord = {};
for (const p of perfumes) {
  if (p.g !== 'unisex') continue;
  const r = perceivedRead(p.pv);
  if (!r) continue;
  for (const [a, v] of Object.entries(p.acc)) {
    if (v < ACCORD_MIN) continue;
    const t = (unisexReadByAccord[a] ||= tally());
    t.n++; t[r.read]++;
  }
}
// keeps Fragrantica's own spelling ("Ylang-Ylang", "Lily-of-the-Valley")
const layer = (s) => (s || '').split('|').map((e) => [e.slice(0, e.lastIndexOf(':')).trim(), +e.slice(e.lastIndexOf(':') + 1) || 0])
  .filter(([n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, w]) => ({ name, w }));
const pyramid = pyramidRow && {
  name: 'Chanel No. 5', brand: 'Chanel', year: Math.floor(+pyramidRow.year), g: LABEL[pyramidRow.gender],
  top: layer(pyramidRow.notes_top), middle: layer(pyramidRow.notes_middle), base: layer(pyramidRow.notes_base),
  accords: Object.entries(weights(pyramidRow.accords)).slice(0, 6).map(([n, w]) => ({ name: n, w })),
};
if (!pyramid) console.warn(`pyramid example ${PYRAMID.name} not found`);
write('accords.json', {
  min: ACCORD_MIN,
  eras: ACCORD_ERAS.map(([start, end, label]) => ({ start, end, label })),
  perfumes: Object.fromEntries(GENDERS.map((g, gi) => [g, accPerfumes.map((r) => r[gi])])),
  accords: accordList,
  unisexRead: Object.fromEntries(Object.entries(unisexReadByAccord).filter(([, t]) => t.n >= 300).map(([a, t]) => [a, share(t)])),
  pyramid,
});
notes.push(`Accords: Fragrantica members sum up each perfume’s overall smell as accords (sweet, woody, floral…) scored 0–100. An accord counts as defining a perfume when it scores ${ACCORD_MIN} or more. That cut-off is a choice: at 30, 40 or 60 the percentages move but the main patterns hold. Accord charts start in 1950 and group years into eras because earlier eras have only a few hundred perfumes per label. “Notes behind” an accord are the notes most over-represented in perfumes with it, compared with all of that label’s perfumes in the era. An accord’s lean is the share of women’s perfumes it defines minus the share of men’s, in percentage points. In the top-10 chart, a bar’s shade compares the same two shares: the middle shade means equally common in women’s and men’s perfumes, and the deepest means at least four times as common in the label shown.`);

// ---------- before 1900: the oldest perfumes still listed, and today's labels ----------
// ---------- blind scent finder: well-known perfumes and their main accords ----------
// The closing interactive picks matches by accord and hides the label until
// the reader asks. Pool: perfumes with 1,000+ ratings averaging 3.8 or more.
const FINDER_MIN_RATINGS = 1000;
const FINDER_MIN_SCORE = 3.8;
const finderPool = perfumes
  .filter((p) => p.accords.length && p.year >= 1900 && p.ratings >= FINDER_MIN_RATINGS && p.score >= FINDER_MIN_SCORE)
  .sort((a, b) => b.ratings - a.ratings);
const finderAccords = [...new Set(finderPool.flatMap((p) => p.accords))].sort();
const accordIndex = new Map(finderAccords.map((a, i) => [a, i]));
const firstNote = (arr) => (arr && arr.length ? titleCase(arr[0]) : null);
const finderItems = finderPool.map((p) => {
  const read = perceivedRead(p.pv);
  return {
    n: p.name, b: p.brand, y: Math.floor(p.year), g: p.g,
    a: p.accords.map((x) => accordIndex.get(x)),
    // one note each from the opening, the heart and the base (or the first of an untiered list)
    t: [...new Set([firstNote(p.Top), firstNote(p.Middle), firstNote(p.Base), firstNote(p.Flat)].filter(Boolean))].slice(0, 3),
    r: p.ratings,
    ...(read ? { p: read.read } : {}), // how voters read it: feminine / in between / masculine
  };
});
const finderMix = Object.fromEntries(GENDERS.map((g) => [g, finderItems.filter((d) => d.g === g).length]));
notes.push(`Scent finder: ${finderItems.length} perfumes with at least ${FINDER_MIN_RATINGS.toLocaleString('en')} ratings averaging ${FINDER_MIN_SCORE}+ (${finderMix.women} women, ${finderMix.men} men, ${finderMix.unisex} unisex), matched by their five main accords. Cards show how Fragrantica voters read each scent when at least ${PERCEIVED_MIN} voted. More women's perfumes in the pool means more women's results, so the reveal reflects both taste and what is popular. The moods are our own grouping of related accords.`);
write('finder.json', { accords: finderAccords, items: finderItems });

// ---------- ads ----------
const ads = read(legacy('ad', 'ad_analysis.json'));
const SUGGEST = { neutral: 'neutral', suggestive: 'suggestive', intimate: 'intimate', subtle: 'neutral', humorous: 'neutral', playful: 'neutral', confident: 'neutral' };
const INTERACT = { alone: 'alone', romantic: 'romantic', none: 'none', group: 'group', intimate: 'romantic' };
const PERSON = { woman: 'woman', man: 'man', boy: 'man', unclear: 'unclear' };
const seenAd = new Set();
let dupAds = 0;
const relabels = {};
const bump = (k) => (relabels[k] = (relabels[k] || 0) + 1);

const sizesFile = path.join(root, 'public', 'ads', 'sizes.json');
const sizes = fs.existsSync(sizesFile) ? read(sizesFile) : {};
if (!Object.keys(sizes).length) console.warn('No thumbnails yet: run "npm run thumbs" then "npm run prepare-data" again.');
const cleanAds = [];
// One ad record (thesis or new) → the compact shape the site uses.
//   localImage: path of the original image from the project root
//   full:       link for "Full-size image" in the detail view
// Thesis ad years that can't be right; most 1970s ads there are dated to the decade.
const AD_YEAR_FIX = { '1970-revlon-png-women': 1973 }; // Charlie launched in 1973
notes.push('The Revlon Charlie ad is dated 1970 in the thesis data; shown here as 1973, the year the perfume launched; the ad itself may be slightly later.');

function addAd(a, { localImage, full, source = null }) {
  const v = a.analysis?.vision || {};
  const target = (a.gender || '').toLowerCase();
  const key = `${localImage}|${target}`;
  if (seenAd.has(key)) { dupAds++; return; }
  seenAd.add(key);

  const people = (v.people || []).map((p) => {
    const g = PERSON[p.gender] || 'unclear';
    if (g !== p.gender) bump(`person "${p.gender}" → "${g}"`);
    return { gender: g, expression: p.facial_expression || '', pose: p.pose_action || '', emotions: p.emotion_tags || [] };
  });
  const hasW = people.some((p) => p.gender === 'woman');
  const hasM = people.some((p) => p.gender === 'man');
  const subject = hasW && hasM ? 'both' : hasW ? 'women' : hasM ? 'men' : people.length ? 'unclear' : 'none';

  const sug = SUGGEST[v.sexual_suggestiveness] || 'neutral';
  if (sug !== v.sexual_suggestiveness) bump(`suggestiveness "${v.sexual_suggestiveness}" → "${sug}"`);
  const inter = INTERACT[v.interaction_type] || 'none';
  if (inter !== v.interaction_type) bump(`interaction "${v.interaction_type}" → "${inter}"`);

  const file = path.basename(localImage);
  const id = `${slugify(file)}-${target}`;
  const size = sizes[id];
  const year = AD_YEAR_FIX[id] ?? a.year;
  cleanAds.push({
    id,
    name: a.name,
    brand: a.brand,
    year,
    era: eraFor(year),
    target,
    subject,
    image: size ? `ads/medium/${id}.jpg` : full,   // ~720px local copy
    thumb: size ? `ads/thumb/${id}.jpg` : full,    // ~240px local copy
    full: full || `ads/medium/${id}.jpg`,
    aspect: size ? +(size.w / size.h).toFixed(3) : 0.75,     // width / height
    localImage,
    copy: (a.copy || '').trim(),
    description: v.description || '',
    people,
    nudity: v.nudity || 'no',
    suggestiveness: sug,
    interaction: inter,
    moods: v.mood_tags || [],
    notes: { top: a.Top || [], middle: a.Middle || [], base: a.Base || [] },
    url: a.url || '',
    ...(source ? { source } : {}),
  });
}

// thesis ads (originals hosted on GitHub)
for (const a of ads) addAd(a, { localImage: `legacy/ad/${a['ad-image']}`, full: a.public_url });

notes.push(
  `ad_analysis.json: ${ads.length} records. Two shared the same unique_id but were different ads (Lucien Lelong 1930 has two images; Dolce & Gabbana 1992 is one image used for a women's and a men's scent), so ids are rebuilt from image + target. ${dupAds} exact repeats dropped; ${cleanAds.length} ads kept.`
);
// new ads collected after the thesis: images in data/ads_inbox/, analysis in
// data/ads_recent.json (see data/ads_inbox/README.md)
const recentFile = path.join(root, 'data', 'ads_recent.json');
const recentAds = fs.existsSync(recentFile) ? read(recentFile) : [];
let recentKept = 0;
for (const a of recentAds) {
  const localImage = `data/ads_inbox/${a['ad-image']}`;
  if (!a.analysis?.vision) { console.warn(`ads_recent.json: ${a['ad-image']} has no analysis yet, skipped`); continue; }
  if (!fs.existsSync(path.join(root, localImage))) { console.warn(`ads_recent.json: image missing: ${localImage}, skipped`); continue; }
  const before = cleanAds.length;
  addAd(a, { localImage, full: '', source: { url: a.source_url || '', credit: a.credit || '', added: a.source_added || '', copyUrl: a.caption_url || '' } });
  recentKept += cleanAds.length - before;
}
if (recentAds.length) {
  notes.push(`data/ads_recent.json: ${recentKept} ads added after the thesis (images in data/ads_inbox/, sources and credits in each ad's detail view). Their vision tags were written by Claude, not GPT-4o like the thesis ads, using the same questions and vocabulary; the two may judge borderline cases such as "suggestive" differently.`);
}
notes.push(
  'Off-schema labels from the vision analysis were folded back into the main categories: ' +
    Object.entries(relabels).map(([k, v]) => `${k} ×${v}`).join('; ')
);
notes.push('Ad subject: "women" = only women pictured, "men" = only men, "both", "unclear" = people of unclear gender, "none" = no people. Same rule as the thesis treemap, except "boy" now counts as men (one ad).');
write('ads.json', cleanAds);

// ---------- meta ----------
write('meta.json', {
  generated: new Date().toISOString(),
  perfumes: perfumes.length,
  perceived: voted.length,
  perfumesDated: perfumes.length - missingYear,
  missingYear,
  releasesTotal: releases.reduce((a, d) => a + d.total, 0),
  ads: cleanAds.length,
  milestones: milestones.length,
  notes,
});
