// Gender history rail: a slim strip pinned to the bottom of the screen while
// the story chapters scroll. Two tracks, like the thesis research notes:
// gender history (top) and fragrance history (bottom). The years the current
// step talks about light up, so every chart is read against its history.
import * as d3 from 'd3';
import { token } from '../lib/tokens.js';

const FRAGRANCE = /chanel|ck one|calvin klein|le labo|perfume|fragrance|jicky|cologne/i;
// Added from Annie's research notes (Notion "history" page); not in milestones.json.
const EXTRA = [
  { year: 1889, title: 'Jicky (Guerlain)', subtitle: 'Said to be worn by men first, later sold to women (sources disagree)', track: 'fragrance' },
  { year: 1893, title: 'New Zealand women’s suffrage', subtitle: 'First nation to give women the vote', track: 'gender' },
  { year: 2015, title: 'Unisex releases overtake men’s', subtitle: 'From the release data', track: 'fragrance' },
];
const DOMAIN = [1885, 2026];

export function createRail(data) {
  const items = [
    ...data.milestones.map((m) => ({ ...m, track: FRAGRANCE.test(m.title) ? 'fragrance' : 'gender' })),
    ...EXTRA,
  ].sort((a, b) => a.year - b.year);
  const eras = Object.fromEntries((data.eras || []).map((e) => [e.id, [e.start, e.end]]));

  const el = document.createElement('aside');
  el.className = 'rail';
  el.setAttribute('aria-label', 'Gender and fragrance history timeline');
  el.innerHTML = `<div class="rail__inner"><p class="rail__caption" aria-live="polite"></p><div class="rail__chart"></div></div>`;
  document.body.append(el);
  const caption = el.querySelector('.rail__caption');
  const chart = el.querySelector('.rail__chart');
  const svg = d3.select(chart).append('svg');
  const gBand = svg.append('g'), gAxis = svg.append('g'), gDots = svg.append('g');
  const tip = d3.select('.tooltip');
  let range = null;

  function render() {
    const w = chart.clientWidth, h = chart.clientHeight;
    if (!w) return;
    svg.attr('viewBox', `0 0 ${w} ${h}`);
    const labelW = w < 560 ? 0 : 72;
    const x = d3.scaleLinear().domain(DOMAIN).range([labelW + 6, w - 6]);
    const y = { gender: h * 0.28, fragrance: h * 0.62 };
    const inR = (d) => !range || (d.year >= range[0] && d.year <= range[1]);

    gBand.selectAll('rect').data(range ? [range] : []).join('rect')
      .attr('x', (r) => x(r[0])).attr('width', (r) => Math.max(3, x(r[1]) - x(r[0])))
      .attr('y', 0).attr('height', h - 12).attr('rx', 3).attr('fill', token('--color-bg-alt'));
    gAxis.selectAll('text.track').data(labelW ? ['gender', 'fragrance'] : []).join('text')
      .attr('class', 'track label').attr('x', 0).attr('y', (t) => y[t] + 4)
      .text((t) => (t === 'gender' ? 'Gender' : 'Fragrance'));
    const ticks = [1900, 1925, 1950, 1975, 2000, 2025];
    gAxis.selectAll('text.tick').data(ticks).join('text').attr('class', 'tick label')
      .attr('x', (t) => x(t)).attr('y', h - 1).attr('text-anchor', (t, i) => (i === ticks.length - 1 ? 'end' : 'middle')).text((t) => t);

    gDots.selectAll('circle').data(items, (d) => d.year + d.title).join((enter) => enter.append('circle')
      .attr('tabindex', 0)
      .on('pointerenter focus', function (ev, d) {
        const b = this.getBoundingClientRect();
        tip.classed('is-visible', true).html(`<strong>${d.year} · ${d.title}</strong>${d.subtitle ? `<br>${d.subtitle}` : ''}`)
          .style('left', `${Math.min(b.left, innerWidth - 260)}px`).style('top', `${b.top - 70}px`);
      })
      .on('pointerleave blur', () => tip.classed('is-visible', false)))
      .attr('cx', (d) => x(d.year)).attr('cy', (d) => y[d.track]).attr('r', (d) => (inR(d) && range ? 5 : 3.5))
      .attr('fill', (d) => (d.track === 'gender' ? token('--color-rail-gender') : token('--color-rail-fragrance')))
      .attr('opacity', (d) => (inR(d) ? 1 : 0.25));

    const inside = items.filter((d) => range && inR(d));
    caption.innerHTML = range
      ? `<strong>${range[0]}–${Math.min(range[1], 2025)}</strong>${inside.length ? ` · ${inside.slice(0, 3).map((d) => d.title).join(' · ')}${inside.length > 3 ? ` · +${inside.length - 3} more` : ''}` : ''}`
      : '';
  }

  /** read the years a step talks about from its data attributes */
  function rangeOf(step, section) {
    const ds = step.dataset;
    const pair = (s) => s.split(',').map(Number);
    if (ds.rail) return pair(ds.rail);
    if (ds.focus) return pair(ds.focus);
    if (ds.start && ds.end) return [+ds.start, +ds.end];
    if (ds.highlight && /^\d{4},\d{4}$/.test(ds.highlight)) return pair(ds.highlight);
    if (ds.era && eras[ds.era]) return eras[ds.era];
    if (section?.dataset.rail) return pair(section.dataset.rail);
    return null;
  }

  // only show while a story chapter is on screen
  const onScreen = new Set();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target)));
    el.classList.toggle('is-visible', onScreen.size > 0);
    document.body.classList.toggle('has-rail', onScreen.size > 0);
  });
  document.querySelectorAll('.scrolly').forEach((s) => io.observe(s));
  new ResizeObserver(render).observe(chart);

  return {
    onStep(step, section) { range = rangeOf(step, section); render(); },
  };
}
