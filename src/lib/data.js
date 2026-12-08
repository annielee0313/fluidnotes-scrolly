// Loads the cleaned files written by scripts/prepare-data.mjs and offers
// small query helpers shared by the story and the explore section.

const base = import.meta.env.BASE_URL;
const get = (name) => fetch(`${base}data/${name}`).then((r) => {
  if (!r.ok) throw new Error(`Could not load ${name} (${r.status}). Did you run "npm run prepare-data"?`);
  return r.json();
});

export async function loadData() {
  const [meta, eras, milestones, categories, releases, notes, categoryShare, ads] = await Promise.all(
    ['meta', 'eras', 'milestones', 'categories', 'releases', 'notes', 'category-share', 'ads'].map((n) => get(`${n}.json`))
  );
  return { meta, eras, milestones, categories, releases, notes, categoryShare, ads };
}

const GI = { women: 0, men: 1, unisex: 2 };
const LAYER_OFFSET = { any: 0, top: 3, middle: 6, base: 9 };

/** The period a single year belongs to. Before 1970 the note sample is thin, so we use decades. */
export function periodFor(year) {
  if (year < 1970) {
    const start = Math.floor(year / 10) * 10;
    return { start, end: start + 9, label: `${start}s` };
  }
  return { start: year, end: year, label: String(year) };
}

/** Number of perfumes per gender in [start, end]. */
export function perfumeCounts(notesData, start, end) {
  const out = { women: 0, men: 0, unisex: 0 };
  for (const [y, arr] of Object.entries(notesData.perfumesPerYear)) {
    if (+y < start || +y > end) continue;
    out.women += arr[0]; out.men += arr[1]; out.unisex += arr[2];
  }
  return out;
}

/**
 * Top notes in a period.
 * @param {object} opts { start, end, gender: 'all'|'women'|'men'|'unisex', layer: 'any'|'top'|'middle'|'base', search, limit }
 * Returns [{ name, category, women, men, unisex, total, value }] where value is the sort key.
 */
export function topNotes(notesData, { start, end, gender = 'all', layer = 'any', search = '', category = 'all', limit = 10 }) {
  const off = LAYER_OFFSET[layer];
  const q = search.trim().toLowerCase();
  const rows = [];
  for (const n of notesData.notes) {
    if (q && !n.name.includes(q)) continue;
    if (category !== 'all' && n.category !== category) continue;
    let w = 0, m = 0, u = 0;
    for (const [y, arr] of Object.entries(n.years)) {
      if (+y < start || +y > end) continue;
      w += arr[off]; m += arr[off + 1]; u += arr[off + 2];
    }
    const total = w + m + u;
    if (!total) continue;
    const value = gender === 'all' ? total : { women: w, men: m, unisex: u }[gender];
    if (!value) continue;
    rows.push({ name: n.name, category: n.category, women: w, men: m, unisex: u, total, value });
  }
  return rows.sort((a, b) => b.value - a.value || a.name.localeCompare(b.name)).slice(0, limit);
}

/** Share of each gender's perfumes that contain a note, in bins of `step` years. */
export function noteTrend(notesData, noteName, { step = 5, from = 1900, to = 2024, minPerfumes = 15 } = {}) {
  const note = notesData.notes.find((n) => n.name === noteName);
  if (!note) return [];
  const bins = [];
  for (let s = from; s <= to; s += step) {
    const e = Math.min(s + step - 1, to);
    const perf = perfumeCounts(notesData, s, e);
    const hit = { women: 0, men: 0, unisex: 0 };
    for (const [y, arr] of Object.entries(note.years)) {
      if (+y < s || +y > e) continue;
      hit.women += arr[0]; hit.men += arr[1]; hit.unisex += arr[2];
    }
    const row = { start: s, end: e, mid: s + (e - s) / 2 };
    for (const g of Object.keys(GI)) row[g] = perf[g] >= minPerfumes ? hit[g] / perf[g] : null;
    bins.push(row);
  }
  return bins;
}

export const titleCase = (s = '') => s.replace(/\b([a-z])/g, (m) => m.toUpperCase());
export const fmt = new Intl.NumberFormat('en-US');
export const pct = (v) => `${Math.round(v * 100)}%`;
