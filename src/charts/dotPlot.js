// "How gendered is each note?" One row per note, one dot per label:
// the share of women's / men's / unisex perfumes that contain it.
import * as d3 from 'd3';
import { GENDERS, genderColor, duration, token } from '../lib/tokens.js';
import { titleCase, pct } from '../lib/data.js';

export function createDotPlot(container) {
  const margin = { top: 22, right: 16, bottom: 22, left: 120 };
  const svg = d3.select(container).append('svg').attr('role', 'img');
  const gX = svg.append('g').attr('class', 'axis');
  const gRows = svg.append('g');
  const x = d3.scaleLinear();
  let w = 0, h = 0, last = null;

  function layout() {
    const r = container.getBoundingClientRect();
    w = Math.max(260, r.width); h = Math.max(200, r.height);
    margin.left = Math.min(120, w * 0.3);
    svg.attr('viewBox', `0 0 ${w} ${h}`);
    x.range([margin.left, w - margin.right]);
  }

  /** rows: [{ name, women, men, unisex }] with shares 0–1 */
  function render(rows, animate = true) {
    const t = svg.transition().duration(animate ? duration() : 0).ease(d3.easeCubicInOut);
    x.domain([0, d3.max(rows, (r) => d3.max(GENDERS, (g) => r[g])) || 1]).nice();
    const band = d3.scaleBand().domain(rows.map((r) => r.name)).range([margin.top, h - margin.bottom]).padding(0.3);
    svg.attr('aria-label', rows.map((r) => `${r.name}: ${GENDERS.map((g) => `${g} ${pct(r[g])}`).join(', ')}`).join('; '));

    const row = gRows.selectAll('g.dot-row').data(rows, (r) => r.name).join(
      (enter) => {
        const g = enter.append('g').attr('class', 'dot-row').attr('opacity', 0);
        g.append('line').attr('class', 'span');
        g.append('text').attr('class', 'bar-label').attr('dy', '0.35em').attr('text-anchor', 'end');
        GENDERS.forEach((gn) => g.append('circle').attr('class', `dot-${gn}`).attr('r', 6));
        return g;
      },
      (u) => u,
      (exit) => exit.transition(t).attr('opacity', 0).remove()
    );
    row.transition(t).attr('opacity', 1).attr('transform', (r) => `translate(0,${band(r.name) + band.bandwidth() / 2})`);
    row.select('.bar-label').attr('x', margin.left - 12).text((r) => titleCase(r.name));
    row.select('.span').attr('stroke', token('--color-rule')).attr('stroke-width', 2)
      .transition(t)
      .attr('x1', (r) => x(d3.min(GENDERS, (g) => r[g]))).attr('x2', (r) => x(d3.max(GENDERS, (g) => r[g])));
    GENDERS.forEach((g) => {
      row.select(`.dot-${g}`).attr('fill', genderColor(g)).attr('stroke', token('--color-bg')).attr('stroke-width', 1.5)
        .transition(t).attr('cx', (r) => x(r[g]));
    });

    gX.attr('transform', `translate(0,${margin.top - 6})`)
      .call(d3.axisTop(x).ticks(w < 420 ? 3 : 6).tickFormat(d3.format('.0%')).tickSize(-(h - margin.top - margin.bottom)));
    gX.selectAll('.tick line').attr('stroke-opacity', 0.4);
    last = rows;
  }

  layout();
  new ResizeObserver(() => { layout(); if (last) render(last, false); }).observe(container);
  return { update: (rows) => render(rows, true) };
}
