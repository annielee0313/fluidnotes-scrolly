// Reads the original thesis data in legacy/ (never modified) and writes
// compact, cleaned JSON for the scrollytelling site into public/data/.
//
//   npm run prepare-data
//
// Every cleaning decision is listed in public/data/meta.json → "notes",
// and anything that is a judgement call is marked GUESS so it can be revisited.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv } from './lib/csv.mjs';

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
notes.push('Eras come from legacy/data/summary.json. Ads dated before 1900 are placed in the first era (GUESS).');
write('eras.json', eras);

// ---------- milestones ----------
const milestones = read(legacy('data', 'gender_milestone.json'))
  .map((m) => ({ year: m.year, title: m.title, subtitle: m.subtitle.replace('all 59 state', 'all 50 states'), flag: m.country }))
  .sort((a, b) => a.year - b.year);
notes.push('Fixed a typo in the 2015 milestone ("all 59 state" → "all 50 states").');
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
const releasesRaw = read(legacy('data', 'release_year.json'));
const releases = releasesRaw
  .filter((d) => d.year >= START && d.year <= END)
  .map((d) => {
    const total = d.women + d.men + d.unisex;
    const dominant = GENDERS.reduce((a, b) => (d[b] > d[a] ? b : a));
    return { year: d.year, women: d.women, men: d.men, unisex: d.unisex, total, dominant };
  });
notes.push(
  'Release counts per year come from legacy/data/release_year.json (all Fragrantica releases, ~105k). ' +
    'This is larger than the 24k-perfume note sample in fragrantica.json, which does NOT show unisex above 50% in 2018 (44%); release_year.json does (51%).'
);
write('releases.json', releases);

// ---------- perfumes / notes ----------
const perfumes = read(legacy('data', 'fragrantica.json'));
let missingYear = 0;
let badGender = 0;
let outOfRange = 0;
const perfumesPerYear = {}; // year -> [w,m,u]
const noteAgg = new Map(); // note -> {total, years: {year: [tw,tm,tu,mw,mm,mu,bw,bm,bu]}}
const catByDecade = {}; // decade -> gender -> category -> count
const LAYERS = ['Top', 'Middle', 'Base'];

for (const p of perfumes) {
  const g = (p.Gender || '').toLowerCase();
  const gi = GENDERS.indexOf(g);
  if (gi < 0) { badGender++; continue; }
  if (p.Year == null || Number.isNaN(p.Year)) { missingYear++; continue; }
  const year = Math.floor(p.Year);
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
      arr[3 + li * 3 + gi]++;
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
notes.push(`fragrantica.json: ${perfumes.length} perfumes; ${missingYear} without a year and ${outOfRange} outside ${START}–${END} are left out of time-based charts.`);
if (badGender) notes.push(`${badGender} perfumes had an unknown gender label and were dropped.`);
notes.push('Perfume and brand names in fragrantica.json are URL slugs; they are title-cased for display (e.g. "jean-paul-gaultier" → "Jean Paul Gaultier"), which can get capitalisation wrong (GUESS).');
notes.push('Before 1970 the note sample is thin (fewer than 70 perfumes per decade), so the notes chart groups years by decade there.');

// keep notes that appear in at least 40 perfumes (keeps file small, covers every top-10)
const MIN_NOTE = 40;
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

// ---------- today's shelf: popular recent perfumes, by label and by scent ----------
// Scent families for the "brand shelf", built from each perfume's strongest
// Fragrantica accord (GUESS: a simple grouping, not an industry standard).
const SCENT_FAMILY = {
  Floral: ['floral', 'white floral', 'rose', 'iris', 'yellow floral', 'tuberose', 'violet'],
  Fresh: ['citrus', 'aromatic', 'green', 'marine', 'fresh spicy', 'lavender', 'herbal', 'aldehydic', 'soapy', 'fresh', 'ozonic', 'aquatic'],
  Woody: ['woody', 'oud', 'patchouli', 'leather', 'tobacco', 'earthy', 'mossy', 'smoky'],
  'Warm & spicy': ['warm spicy', 'amber', 'soft spicy', 'balsamic', 'cinnamon'],
  Gourmand: ['vanilla', 'sweet', 'caramel', 'almond', 'honey', 'coconut', 'cherry', 'lactonic', 'coffee', 'chocolate', 'cacao'],
  Fruity: ['fruity', 'tropical'],
  'Musk & powder': ['musky', 'powdery', 'animalic'],
};
const familyOfAccord = (a) => Object.keys(SCENT_FAMILY).find((f) => SCENT_FAMILY[f].includes(a)) || 'Fresh';
const PER_LABEL = 16;
const recent = perfumes.filter((p) => p.Year >= 2010 && p.mainaccords?.length && GENDERS.includes(p.Gender))
  .sort((a, b) => (b['Rating Count'] || 0) - (a['Rating Count'] || 0));
const shelfItem = (p, extra = {}) => ({
  name: titleCase(p.Perfume), brand: titleCase(p.Brand), year: Math.floor(p.Year), label: p.Gender,
  accord: p.mainaccords[0], family: familyOfAccord(p.mainaccords[0]), ratings: p['Rating Count'], ...extra,
});
const shelf = GENDERS.flatMap((g) => recent.filter((p) => p.Gender === g).slice(0, PER_LABEL).map((p) => shelfItem(p)));
const ckOne = perfumes.find((p) => p.Perfume === 'ck-one' && p.Brand === 'calvin-klein');
if (ckOne) shelf.push(shelfItem(ckOne, { name: 'CK One', highlight: 'ck-one' }));
notes.push(`Today's shelf uses the ${PER_LABEL} most-rated perfumes released since 2010 for each label (plus CK One). Scent families group each perfume's strongest accord into ${Object.keys(SCENT_FAMILY).length} families (GUESS).`);
write('shelf.json', { families: Object.keys(SCENT_FAMILY), items: shelf });

// ---------- today's shelf: how 57 retailer and brand sites sort fragrance ----------
// Source: data/todays_shelf_fragrance_nav_2026-12.csv (research snapshot, 8 Dec 2026;
// column definitions in data/todays_shelf_README.md).
const sitesCsv = path.join(root, 'data', 'todays_shelf_fragrance_nav_2026-12.csv');
if (fs.existsSync(sitesCsv)) {
  const NICHE = ['niche-luxury', 'niche-lifestyle', 'designer-niche', 'DTC beauty'];
  const sites = parseCsv(fs.readFileSync(sitesCsv, 'utf8')).map((r) => ({
    site: r.site,
    group: r.type === 'retailer' ? 'retailer' : NICHE.includes(r.segment) ? 'niche' : 'heritage',
    segment: r.segment,
    region: r.region,
    country: r.country,
    nav: r.gender_nav,
    unisex: r.unisex_bucket,
    labels: r.labels_original,
    labelsEn: r.labels_english,
    confidence: r.confidence,
    note: r.notes,
    url: r.source_url,
  }));
  notes.push(`Today's shelf survey: ${sites.length} retailer and brand sites checked on 8 Dec 2026 (data/todays_shelf_fragrance_nav_2026-12.csv). Brands are grouped as niche (niche, lifestyle, DTC, Margiela Replica) or heritage & designer (couture, fashion, designer, Shiseido). Regional versions of the same brand count as separate sites.`);
  write('shelf-sites.json', sites);
}

// ---------- ads ----------
const ads = read(legacy('ad', 'ad_analysis.json'));
const SUGGEST = { neutral: 'neutral', suggestive: 'suggestive', intimate: 'intimate', subtle: 'suggestive', humorous: 'neutral', playful: 'neutral', confident: 'neutral' };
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
  cleanAds.push({
    id,
    name: a.name,
    brand: a.brand,
    year: a.year,
    era: eraFor(a.year),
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
  notes.push(`data/ads_recent.json: ${recentKept} ads added after the thesis (images in data/ads_inbox/, sources and credits in each ad's detail view). Their vision tags were written by Claude, not GPT-4o like the thesis ads, using the same questions and vocabulary (GUESS: the two may judge borderline cases such as "suggestive" differently).`);
}
notes.push(
  'Off-schema labels from the vision analysis were folded back into the main categories (GUESS): ' +
    Object.entries(relabels).map(([k, v]) => `${k} ×${v}`).join('; ')
);
notes.push('Ad subject: "women" = only women pictured, "men" = only men, "both", "unclear" = people of unclear gender, "none" = no people. Same rule as the thesis treemap, except "boy" now counts as men (GUESS).');
write('ads.json', cleanAds);

// ---------- meta ----------
write('meta.json', {
  generated: new Date().toISOString(),
  perfumes: perfumes.length,
  perfumesDated: perfumes.length - missingYear,
  missingYear,
  releasesTotal: releases.reduce((a, d) => a + d.total, 0),
  ads: cleanAds.length,
  milestones: milestones.length,
  notes,
});
