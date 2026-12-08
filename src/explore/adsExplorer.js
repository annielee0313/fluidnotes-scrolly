// Explore: era toggle → treemap (also a filter) → emotions panel + gallery.
import * as d3 from 'd3';
import { createAdTreemap } from '../charts/adTreemap.js';
import { bindSeg } from './controls.js';
import { GENDER_LABEL, SUBJECT_LABEL } from '../lib/tokens.js';

const PERSON_COLOR = { woman: '--color-women', man: '--color-men', unclear: '--color-subject-unclear' };

export function setupAdsExplorer(data, openAd) {
  const state = { era: 'all', cell: null };
  const seg = document.querySelector('[data-seg="era"]');
  seg.innerHTML = [{ id: 'all', name: 'All eras' }, ...data.eras]
    .map((e, i) => `<button type="button" data-value="${e.id}" aria-pressed="${i === 0}">${e.name}</button>`).join('');

  const map = createAdTreemap(document.querySelector('[data-chart="ads-explore"]'), {
    onSelect(cell) {
      const same = state.cell && state.cell.target === cell.target && state.cell.subject === cell.subject;
      state.cell = same ? null : cell;
      render();
    },
  });
  const emotionsEl = document.querySelector('[data-bind="emotions"]');
  const galleryEl = document.querySelector('[data-bind="gallery"]');

  function render() {
    const eraAds = state.era === 'all' ? data.ads : data.ads.filter((a) => a.era === state.era);
    const shown = state.cell
      ? eraAds.filter((a) => a.target === state.cell.target && a.subject === state.cell.subject)
      : eraAds;
    map.update({ ads: eraAds, selected: state.cell, highlight: state.cell });

    // emotions of the people in the selected ads, coloured by the person's gender
    const tally = d3.rollups(
      shown.flatMap((a) => a.people.flatMap((p) => p.emotions.map((e) => ({ e, g: p.gender })))),
      (v) => ({ n: v.length, byG: d3.rollup(v, (x) => x.length, (x) => x.g) }),
      (d) => d.e
    ).sort((a, b) => b[1].n - a[1].n).slice(0, 24);
    const dominant = (byG) => [...byG.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const heading = state.cell
      ? `${SUBJECT_LABEL[state.cell.subject]} in ads targeting ${GENDER_LABEL[state.cell.target].toLowerCase()}`
      : 'All people in these ads';
    emotionsEl.innerHTML = `
      <p class="figure__title">Expressed emotions</p>
      <p class="figure__note" style="margin:0 0 var(--space-3)">${heading} · ${shown.length} ads. Click a box to filter; click again to clear.</p>
      ${tally.length ? `<ul>${tally.map(([e, v]) =>
        `<li style="border-color:var(${PERSON_COLOR[dominant(v.byG)] || '--color-rule'});border-width:2px">${e} <small>${v.n}</small></li>`).join('')}</ul>
      <p class="figure__note">Outline: gender of the people who most often show it (women / men / unclear).</p>`
        : '<p class="figure__note">No people in these ads.</p>'}`;

    galleryEl.innerHTML = shown
      .slice().sort((a, b) => a.year - b.year)
      .map((a) => `<button type="button" data-open-ad="${a.id}">
          <img src="${a.image}" alt="${a.name}, ${a.year}" loading="lazy" />
          <span>${a.name} · ${a.year}</span></button>`).join('');
  }

  bindSeg('era', (v) => { state.era = v; state.cell = null; render(); });
  render();
}
