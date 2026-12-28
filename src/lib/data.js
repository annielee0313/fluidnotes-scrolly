// Loads the cleaned files written by scripts/prepare-data.mjs and offers
// small query helpers shared by the story and the explore section.

import { scent } from '../i18n/index.js';

const base = import.meta.env.BASE_URL;

/** URL for a file in public/ (handles absolute URLs and the deploy base path). */
export const asset = (p = '') => (/^https?:/.test(p) ? p : `${base}${p}`);
const get = (name) => fetch(`${base}data/${name}`).then((r) => {
  if (!r.ok) throw new Error(`Could not load ${name} (${r.status}). Did you run "npm run prepare-data"?`);
  return r.json();
});

export async function loadData() {
  const [meta, eras, milestones, categories, releases, notes, categoryShare, ads] = await Promise.all(
    ['meta', 'eras', 'milestones', 'categories', 'releases', 'notes', 'category-share', 'ads'].map((n) => get(`${n}.json`))
  );
  const [perceived, accords] = await Promise.all([get('perceived.json').catch(() => null), get('accords.json')]);
  return { meta, eras, milestones, categories, releases, notes, categoryShare, ads, perceived, accords };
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
    if (q && !n.name.includes(q) && !scent(n.name).includes(q)) continue;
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

/** Share of one label's perfumes containing a note, per decade (null where the sample is too small). */
export function noteShareByDecade(notesData, noteName, gender, { from = 1900, to = 2020, minPerfumes = 30 } = {}) {
  const gi = GI[gender];
  const note = notesData.notes.find((n) => n.name === noteName);
  const out = [];
  for (let d = from; d <= to; d += 10) {
    const perf = perfumeCounts(notesData, d, d + 9)[gender];
    let hit = 0;
    if (note) for (const [y, arr] of Object.entries(note.years)) if (+y >= d && +y <= d + 9) hit += arr[gi];
    out.push({ x: d, y: perf >= minPerfumes ? hit / perf : null });
  }
  return out;
}

/** For each note, the share of women's / men's / unisex perfumes in [start, end] containing it. */
export function noteSharesByLabel(notesData, start, end, names) {
  const perf = perfumeCounts(notesData, start, end);
  return names.map((name) => {
    const note = notesData.notes.find((n) => n.name === name);
    const hit = [0, 0, 0];
    if (note) for (const [y, arr] of Object.entries(note.years)) if (+y >= start && +y <= end) { hit[0] += arr[0]; hit[1] += arr[1]; hit[2] += arr[2]; }
    return { name, women: hit[0] / perf.women, men: hit[1] / perf.men, unisex: hit[2] / perf.unisex };
  });
}

/**
 * How different two labels' note families are, per decade: half the sum of the
 * absolute differences in family shares (0 = identical mix, 1 = nothing shared).
 */
export function familyGap(categoryShare, a, b, { from = 1900, minMentions = 100 } = {}) {
  return categoryShare.filter((r) => r.decade >= from).map((r) => {
    if (r[a].n < minMentions || r[b].n < minMentions) return { x: r.decade, y: null };
    const fams = Object.keys(r[a]).filter((k) => k !== 'n');
    return { x: r.decade, y: fams.reduce((s, f) => s + Math.abs(r[a][f] - r[b][f]), 0) / 2 };
  });
}
