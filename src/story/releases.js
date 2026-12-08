// Chapter 1 controller: releases timeline + share readout for the focus year.
import { createTimeline, createShareReadout } from '../charts/timeline.js';
import { GENDERS } from '../lib/tokens.js';
import { fmt } from '../lib/data.js';

const nums = (s) => (s ? s.split(',').map(Number) : []);

export function setupReleases(data) {
  const root = document.querySelector('[data-chapter="releases"]');
  const timeline = createTimeline(root.querySelector('[data-chart="timeline"]'), data);
  const readout = createShareReadout(root.querySelector('[data-chart="readout"]'));
  const yearEl = root.querySelector('[data-bind="readout-year"]');
  const textEl = root.querySelector('[data-bind="readout-text"]');
  const byYear = new Map(data.releases.map((d) => [d.year, d]));

  function showYear(focus, year) {
    let counts, label;
    if (year && byYear.has(year)) {
      counts = byYear.get(year); label = String(year);
    } else {
      const [a, b] = focus || [1900, 2025];
      counts = { women: 0, men: 0, unisex: 0, total: 0 };
      data.releases.filter((d) => d.year >= a && d.year <= b).forEach((d) => {
        GENDERS.forEach((g) => { counts[g] += d[g]; }); counts.total += d.total;
      });
      label = `${a}–${b}`;
    }
    readout.update(counts);
    yearEl.textContent = label;
    const ms = data.milestones.filter((m) => m.year === year);
    textEl.innerHTML =
      `${fmt.format(counts.total)} releases` +
      ms.map((m) => `<strong>${m.flag ?? ''} ${m.title}</strong>`).join('');
  }

  return {
    onStep(el) {
      const ds = el.dataset;
      const focus = ds.focus ? nums(ds.focus) : null;
      const year = ds.year ? +ds.year : null;
      timeline.update({ mode: ds.mode || 'share', focus, year, milestones: nums(ds.milestones), showCrossover: 'crossover' in ds });
      showYear(focus, year);
    },
  };
}
