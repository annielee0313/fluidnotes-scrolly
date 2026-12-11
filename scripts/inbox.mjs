// Status of the ads inbox: which rows in data/ads_inbox/ads_inbox.csv still need
// analysing, which have problems, and which images have no row yet.
//
//   npm run inbox
//
// Read-only: it never changes a file. See data/ads_inbox/README.md.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv } from './lib/csv.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const inbox = path.join(root, 'data', 'ads_inbox');
const csvFile = path.join(inbox, 'ads_inbox.csv');
const recentFile = path.join(root, 'data', 'ads_recent.json');
const TARGETS = ['women', 'men', 'unisex'];
const IMAGE = /\.(jpe?g|png|webp|tiff?|gif|heic)$/i;

const rows = fs.existsSync(csvFile) ? parseCsv(fs.readFileSync(csvFile, 'utf8')) : [];
const recent = fs.existsSync(recentFile) ? JSON.parse(fs.readFileSync(recentFile, 'utf8')) : [];
const done = new Set(recent.filter((r) => r.analysis?.vision).map((r) => `${r['ad-image']}|${r.gender}`));
const images = fs.readdirSync(inbox).filter((f) => IMAGE.test(f));

const waiting = [], problems = [], analysed = [];
const listed = new Set();
rows.forEach((r, i) => {
  const line = i + 2; // header is line 1
  const target = (r.target || '').trim().toLowerCase();
  listed.add(r.file);
  const issues = [];
  if (!r.file) issues.push('no file');
  else if (!fs.existsSync(path.join(inbox, r.file))) issues.push(`image not found: ${r.file}`);
  if (!r.name) issues.push('no name');
  if (!r.brand) issues.push('no brand');
  if (!/^\d{4}$/.test((r.year || '').trim()) || +r.year < 1850 || +r.year > new Date().getFullYear()) issues.push(`year "${r.year}"`);
  if (!TARGETS.includes(target)) issues.push(`target "${r.target}" (use women, men or unisex)`);
  if (!r.source_url) issues.push('no source_url');
  const label = `line ${line}: ${r.year} ${r.brand} ${r.name} (${target || '?'})`;
  if (issues.length) problems.push(`${label} → ${issues.join('; ')}`);
  else if (done.has(`${r.file}|${target}`)) analysed.push(label);
  else waiting.push(label);
});
const unlisted = images.filter((f) => !listed.has(f));

const section = (title, list) => {
  console.log(`\n${title} (${list.length})`);
  for (const x of list) console.log(`  ${x}`);
};
console.log(`ads inbox: ${images.length} images, ${rows.length} rows in ads_inbox.csv, ${analysed.length} analysed`);
section('Ready to analyse', waiting);
section('Need fixing first', problems);
section('Images with no row in the CSV', unlisted);
if (waiting.length) console.log('\nNext: ask Claude to "analyse the ads inbox".');
