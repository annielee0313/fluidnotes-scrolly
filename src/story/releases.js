// Chapter 1 controller: releases timeline + share readout for the focus year.
// Each step card also lists the milestones it mentions (flag, year, title, one
// line), and preview(year) lets the history rail jump the chart to a year.
import { createTimeline, createShareReadout } from '../charts/timeline.js';
import { GENDERS } from '../lib/tokens.js';
import { setupThread } from './thread.js';
import { milestone } from '../i18n/index.js';

const nums = (s) => (s ? s.split(',').map(Number) : []);

export function setupReleases(data) {
  const root = document.querySelector('[data-chapter="releases"]');
  const timeline = createTimeline(root.querySelector('[data-chart="timeline"]'), data);
  const readout = createShareReadout(root.querySelector('[data-chart="readout"]'));
  const yearEl = root.querySelector('[data-bind="readout-year"]');
  const byYear = new Map(data.releases.map((d) => [d.year, d]));

  function showYear(focus, year) {
    let counts, label;
    if (year && byYear.has(year)) {
      counts = byYear.get(year); label = String(year);
    } else {
      const [a, b] = focus || [1900, 2024];
      counts = { women: 0, men: 0, unisex: 0, total: 0 };
      data.releases.filter((d) => d.year >= a && d.year <= b).forEach((d) => {
        GENDERS.forEach((g) => { counts[g] += d[g]; }); counts.total += d.total;
      });
      label = `${a}–${b}`;
    }
    readout.update(counts);
    yearEl.textContent = label;
  }

  // milestone notes under each step's text
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  root.querySelectorAll('.step[data-milestones]').forEach((step) => {
    const ms = data.milestones.filter((m) => nums(step.dataset.milestones).includes(m.year)).map((m) => ({ ...m, ...milestone(m) }));
    if (!ms.length) return;
    step.querySelector('.step__card').insertAdjacentHTML('beforeend', `<ul class="step__miles">${ms.map((m) =>
      `<li><span class="step__miles-year">${m.year}</span><div><strong>${m.flag ? `<span class="step__miles-flag">${m.flag}</span>` : ''}${esc(m.title)}</strong>${m.subtitle ? `<span>${esc(m.subtitle)}</span>` : ''}</div></li>`).join('')}</ul>`);
  });

  const thread = setupThread(timeline); // the two lines arriving from Part 1
  return {
    /** show one year on the chart, e.g. a milestone picked on the rail */
    preview(year) {
      if (year < 1900 || year > 2024) return false;
      timeline.update({ year, focus: null, milestones: [year], showCrossover: false });
      showYear(null, year);
      thread.show(false);
      return true;
    },
    onStep(el, index) {
      const ds = el.dataset;
      const focus = ds.focus ? nums(ds.focus) : null;
      const year = ds.year ? +ds.year : null;
      timeline.update({ focus, year, milestones: nums(ds.milestones), showCrossover: 'crossover' in ds });
      showYear(focus, year);
      thread.show(index === 0);
    },
  };
}
