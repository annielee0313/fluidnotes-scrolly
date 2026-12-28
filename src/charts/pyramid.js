// One perfume, explained: its notes in three layers (what you smell first,
// the heart, what lingers) and the accords Fragrantica members say they add
// up to. Plain HTML; it only needs drawing once.
import { titleCase } from '../lib/data.js';
import { t, scent, listSep } from '../i18n/index.js';

const LAYERS = [
  ['top', t('Top notes'), t('the first minutes')],
  ['middle', t('Heart notes'), t('the next few hours')],
  ['base', t('Base notes'), t('what lingers')],
];

export function createPyramid(container, p) {
  if (!p) return { update() {} };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const names = (list) => list.map((n) => scent(n.name)).join(listSep);
  // stronger notes read darker; Fragrantica's weights run 0–100 within a layer
  const chip = (n) => `<li style="--w:${(0.65 + 0.35 * Math.min(1, n.w / 100)).toFixed(2)}">${esc(scent(n.name))}</li>`;
  container.innerHTML = `
    <div class="pyr" role="img" aria-label="${esc(t('{name} ({year}). Top notes: {top}. Heart: {heart}. Base: {base}. Accords: {accords}.', { name: p.name, year: p.year, top: names(p.top), heart: names(p.middle), base: names(p.base), accords: names(p.accords) }))}">
      <ol class="pyr__layers">
        ${LAYERS.map(([k, title, when], i) => `
          <li class="pyr__layer" style="--i:${i}">
            <p class="pyr__name"><strong>${title}</strong> <span>${when}</span></p>
            <ul class="pyr__notes">${p[k].map(chip).join('')}</ul>
          </li>`).join('')}
      </ol>
      <p class="pyr__arrow" aria-hidden="true">${t('↓ add up to these accords')}</p>
      <ul class="pyr__accords">
        ${p.accords.map((a) => `<li><span class="pyr__acc-name">${esc(scent(titleCase(a.name)))}</span><span class="pyr__acc-bar"><span style="width:${a.w}%"></span></span></li>`).join('')}
      </ul>
    </div>`;
  return { update() {} };
}
