// Part 1 controller (history prelude). A line of five moments from ancient Egypt
// to the 1800s; each step lights one and shows Met Museum objects from it. At the
// last one the line forks into pink and blue and runs on into Part 2 (thread.js).
import * as d3 from 'd3';
import { genderColor, duration, token } from '../lib/tokens.js';
import { MOMENTS } from './historyContent.js';
import { THREADS, lanes, roundedPath } from './thread.js';
import { t, isZh } from '../i18n/index.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function setupHistory() {
  const root = document.querySelector('[data-chapter="history"]');
  if (!root) return { onStep() {} };
  const bind = (k) => root.querySelector(`[data-bind="${k}"]`);
  const objectsEl = bind('history-objects');
  const figure = root.querySelector('.scrolly__figure');
  const lineEl = bind('history-line');

  // ---------- line of moments ----------
  // One evenly spaced dot per step, each with its own label. The spacing is a
  // sequence, not a time scale: 5,000 years don't fit legibly on one.
  const svg = d3.select(lineEl).append('svg').attr('aria-hidden', 'true');
  const base = svg.append('path').attr('class', 'hist-base');
  const forks = svg.append('g').selectAll('path').data(THREADS).join('path')
    .attr('class', 'hist-fork').attr('stroke', genderColor)
    .attr('pathLength', 1).attr('stroke-dasharray', '1 1').attr('stroke-dashoffset', 1).attr('opacity', 0);
  const marks = svg.append('g');
  const labels = svg.append('g');

  const last = MOMENTS.length - 1; // the split
  let active = 0, forked = false;

  function drawLine() {
    const r = lineEl.getBoundingClientRect();
    const W = Math.max(280, r.width), H = Math.max(64, r.height);
    svg.attr('viewBox', `0 0 ${W} ${H}`);
    // on phones the step cards hang from the bottom of the line (.deck in base.css)
    root.style.setProperty('--deck-top', `${lineEl.offsetTop + lineEl.offsetHeight}px`);
    const y0 = 20, edge = 5; // edge: room for the first dot
    const narrow = W < 480;
    const X = d3.scaleLinear().domain([0, last]).range([edge, W - (narrow ? 40 : 72)]);
    base.attr('d', `M${X(0)},${y0} H${X(last)}`);
    // from the split the line becomes two: pink over blue, then both turn down
    // the page towards Part 2 (thread.js picks them up below this figure)
    const lane = lanes().right, from = X(last);
    const bottom = figure.getBoundingClientRect().bottom - r.top + 120;
    forks.attr('d', (g) => {
      const y = y0 + (g === 'women' ? -8 : 8), x = W + lane[g];
      return `M${from},${y0} C${from + 12},${y0} ${from + 12},${y} ${from + 24},${y}`
        + roundedPath([[from + 24, y], [x, y], [x, bottom]], g === 'women' ? 24 : 12).replace('M', ' L');
    });
    marks.selectAll('circle').data(MOMENTS).join('circle')
      .attr('cx', (m, i) => X(i)).attr('cy', y0).attr('r', 4)
      .attr('fill', (m, i) => token(i > active ? '--color-bg' : '--color-ink'))
      .attr('stroke', token('--color-ink'));
    // the first label hugs the edge, in line with the heading and photo
    labels.selectAll('text').data(MOMENTS).join('text')
      .attr('class', (m, i) => (i === active ? 'is-active' : null))
      .attr('text-anchor', (m, i) => (i === 0 ? 'start' : 'middle'))
      .each(function (m, i) {
        // "3000 BCE" breaks onto two lines on phones
        const lines = narrow ? t(m.start).split(' ') : [t(m.start)];
        d3.select(this).selectAll('tspan').data(lines).join('tspan')
          .attr('x', i === 0 ? 0 : X(i)).attr('y', (l, k) => y0 + 30 + k * 14).text((l) => l);
      });
  }

  /** draw the two lines out of the split, or take them back */
  function setFork(on) {
    if (on === forked) return;
    forked = on;
    if (on) forks.interrupt().attr('opacity', 1).attr('stroke-dashoffset', 1);
    forks.transition().duration(duration() * (on ? 2.5 : 0.5)).ease(d3.easeCubicInOut)
      .attr('stroke-dashoffset', on ? 0 : 1)
      .transition().duration(0).attr('opacity', on ? 1 : 0);
  }

  // ---------- museum objects ----------
  function showObjects(m) {
    objectsEl.innerHTML = m.objects.map((o) => `
      <figure class="hist-obj">
        <div class="hist-obj__frame"><img src="${import.meta.env.BASE_URL}${o.src}" alt="${esc(t(o.title))}"></div>
        <figcaption><strong>${esc(t(o.title))}</strong>${isZh ? '，' : ', '}${esc(t(o.date))}${isZh ? '。' : '. '}<a href="${o.url}" target="_blank" rel="noopener">${t('The Met')}</a></figcaption>
      </figure>`).join('');
  }

  new ResizeObserver(drawLine).observe(lineEl);
  drawLine();

  function onStep(el) {
    active = Math.max(0, MOMENTS.findIndex((m) => m.key === el.dataset.moment));
    const m = MOMENTS[active];
    bind('history-title').textContent = t(m.era);
    bind('history-period').textContent = t(m.dates);
    showObjects(m);
    drawLine();
    setFork(active === last);
  }
  // a jump past the last step (a link, the rail) would leave Part 2's lines
  // with nothing to join, so its title coming into view also shows the split
  const next = document.querySelector('#releases');
  if (next) new IntersectionObserver(([e]) => {
    if (e.isIntersecting && active !== last) onStep(root.querySelector('.step:last-child'));
  }).observe(next);

  return { onStep };
}
