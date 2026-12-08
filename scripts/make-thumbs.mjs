// Makes small JPEG copies of every ad image for the web:
//   public/ads/thumb/<id>.jpg  (max 240px, grid + 3D intro textures)
//   public/ads/medium/<id>.jpg (max 720px, story figures + detail view)
// and public/ads/sizes.json with each image's aspect ratio.
//
//   npm run thumbs        (macOS: uses the built-in `sips` tool)
//
// Run after `npm run prepare-data`; then run prepare-data again so ads.json
// picks up the local image paths.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ads = JSON.parse(fs.readFileSync(path.join(root, 'public/data/ads.json'), 'utf8'));
const SIZES = { thumb: 240, medium: 720 };
const sizes = {};

for (const dir of Object.keys(SIZES)) fs.mkdirSync(path.join(root, 'public/ads', dir), { recursive: true });

for (const ad of ads) {
  const src = path.join(root, ad.localImage);
  if (!fs.existsSync(src)) { console.warn('missing', src); continue; }
  for (const [dir, max] of Object.entries(SIZES)) {
    const dest = path.join(root, 'public/ads', dir, `${ad.id}.jpg`);
    if (!fs.existsSync(dest)) {
      execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', dir === 'thumb' ? '70' : '62', '-Z', String(max), src, '--out', dest], { stdio: 'ignore' });
    }
  }
  const out = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', path.join(root, 'public/ads/thumb', `${ad.id}.jpg`)]).toString();
  const w = +out.match(/pixelWidth: (\d+)/)[1];
  const h = +out.match(/pixelHeight: (\d+)/)[1];
  sizes[ad.id] = { w, h };
}
fs.writeFileSync(path.join(root, 'public/ads/sizes.json'), JSON.stringify(sizes));
console.log(`thumbnails for ${Object.keys(sizes).length} ads`);
