// "Does the label match how people read the scent?" One 100% bar per row, split
// into the share of perfumes Fragrantica voters read as feminine, in between or
// masculine. Rows come in groups (e.g. by label, then unisex by release years).
import * as d3 from 'd3';
import { duration, token } from '../lib/tokens.js';
import { pct } from '../lib/data.js';
import { t as tr } from '../i18n/index.js';

const READS = [
  { key: 'feminine', label: tr('Read feminine'), color: '--color-women' },
  { key: 'between', label: tr('In between'), color: '--color-unisex' },
  { key: 'masculine', label: tr('Read masculine'), color: '--color-men' },
];

export function createPerceivedBars(container) {
  const margin = { top: 34, right: 16, bottom: 12, left: 120 };
  const svg = d3.select(container).append('svg').attr('role', 'img');
  const gLegend = svg.append('g').attr('class', 'legend-inline');
  const gRows = svg.append('g');
  const x = d3.scaleLinear().domain([0, 1]);
  let w = 0, h = 0, last = null;

  function layout() {
    const r = container.getBoundingClientRect();
    w = Math.max(260, r.width); h = Math.max(220, r.height);
    margin.left = Math.min(120, w * 0.32);
    svg.attr('viewBox', `0 0 ${w} ${h}`);
    x.range([margin.left, w - margin.right]);
  }

  /** groups: [{ title, rows: [{ key, label, n, feminine, between, masculine }] }] */
  function render(groups, animate = true) {
    const t = svg.transition().duration(animate ? duration() : 0).ease(d3.easeCubicInOut);
    const ink = token('--color-ink'), muted = token('--color-ink-muted');

    // legend
    const leg = gLegend.selectAll('g').data(READS).join((e) => {
      const g = e.append('g');
      g.append('rect').attr('width', 10).attr('height', 10).attr('rx', 2).attr('y', -9);
      g.append('text').attr('class', 'tick-label').attr('x', 15);
      return g;
    });
    leg.select('rect').attr('fill', (d) => token(d.color));
    leg.select('text').attr('fill', muted).text((d) => d.label);
    let lx = margin.left;
    leg.each(function () { d3.select(this).attr('transform', `translate(${lx},14)`); lx += this.getBBox().width + 18; });

    // vertical layout: group titles take one slot, rows share the rest
    const items = groups.flatMap((g) => [{ title: g.title }, ...g.rows]);
    const slot = (h - margin.top - margin.bottom) / items.length;
    const barH = Math.min(26, slot * 0.62);
    let y = margin.top;
    const placed = items.map((it) => { const p = { ...it, y: y + slot / 2 }; y += slot; return p; });
    svg.attr('aria-label', groups.map((g) => `${g.title}: ${g.rows.map((r) => `${r.label}, ${READS.map((s) => `${s.label.toLowerCase()} ${pct(r[s.key])}`).join(', ')}`).join('; ')}`).join('. '));

    const row = gRows.selectAll('g.pb-item').data(placed, (d) => d.title || d.key).join(
      (enter) => {
        const g = enter.append('g').attr('class', 'pb-item').attr('opacity', 0);
        g.append('text').attr('class', 'bar-label').attr('dy', '0.35em');
        READS.forEach((s) => {
          g.append('rect').attr('class', `seg seg-${s.key}`);
          g.append('text').attr('class', `seg-label seg-label-${s.key}`).attr('dy', '0.35em').attr('text-anchor', 'middle');
        });
        return g;
      },
      (u) => u,
      (exit) => exit.transition(t).attr('opacity', 0).remove()
    );
    row.transition(t).attr('opacity', 1).attr('transform', (d) => `translate(0,${d.y})`);

    // group titles sit left-aligned above their rows, in small caps style
    row.select('.bar-label')
      .attr('x', (d) => (d.title ? margin.left : margin.left - 12))
      .attr('text-anchor', (d) => (d.title ? 'start' : 'end'))
      .attr('fill', (d) => (d.title ? muted : ink))
      .attr('class', (d) => (d.title ? 'bar-label pb-title' : 'bar-label'))
      .text((d) => d.title || d.label);

    READS.forEach((s, i) => {
      const x0 = (d) => x(READS.slice(0, i).reduce((a, r) => a + (d[r.key] || 0), 0));
      const wd = (d) => (d.title ? 0 : Math.max(0, x(d[s.key] || 0) - x(0)));
      row.select(`.seg-${s.key}`).attr('fill', token(s.color)).attr('y', -barH / 2).attr('height', barH)
        .attr('opacity', (d) => (d.title ? 0 : 1))
        .transition(t).attr('x', x0).attr('width', wd);
      row.select(`.seg-label-${s.key}`).attr('fill', ink)
        .text((d) => (d.title || wd(d) < 34 ? '' : pct(d[s.key])))
        .transition(t).attr('x', (d) => x0(d) + wd(d) / 2);
    });
    last = groups;
  }

  layout();
  new ResizeObserver(() => { layout(); if (last) render(last, false); }).observe(container);
  return { update: (groups) => render(groups, true) };
}
