// Rise and fall of one note: share of each gender's perfumes that contain it.
import * as d3 from 'd3';
import { GENDERS, genderColor, duration } from '../lib/tokens.js';

export function createNoteTrend(container) {
  const margin = { top: 12, right: 12, bottom: 24, left: 40 };
  const svg = d3.select(container).append('svg').attr('role', 'img');
  const gX = svg.append('g').attr('class', 'axis');
  const gY = svg.append('g').attr('class', 'axis');
  const gLines = svg.append('g');
  const x = d3.scaleLinear().domain([1900, 2024]);
  const y = d3.scaleLinear();
  let w = 0, h = 0, last = null;

  function layout() {
    const r = container.getBoundingClientRect();
    w = Math.max(260, r.width); h = Math.max(180, r.height);
    svg.attr('viewBox', `0 0 ${w} ${h}`);
    x.range([margin.left, w - margin.right]);
    y.range([h - margin.bottom, margin.top]);
  }

  function render(bins, animate = true) {
    const t = svg.transition().duration(animate ? duration() : 0);
    const max = d3.max(bins, (b) => d3.max(GENDERS, (g) => b[g] ?? 0)) || 0.1;
    y.domain([0, max]).nice();
    const line = (g) => d3.line().defined((b) => b[g] != null).curve(d3.curveMonotoneX)
      .x((b) => x(b.mid)).y((b) => y(b[g]));
    gLines.selectAll('path').data(GENDERS).join('path')
      .attr('fill', 'none').attr('stroke-width', 2.5).attr('stroke', (g) => genderColor(g))
      .transition(t).attr('d', (g) => line(g)(bins));
    gX.attr('transform', `translate(0,${h - margin.bottom})`)
      .call(d3.axisBottom(x).ticks(w < 400 ? 4 : 8).tickFormat(d3.format('d')).tickSizeOuter(0));
    gY.attr('transform', `translate(${margin.left},0)`).transition(t)
      .call(d3.axisLeft(y).ticks(4).tickFormat(d3.format('.0%')).tickSize(-(w - margin.left - margin.right)));
    gY.selectAll('.tick line').attr('stroke-opacity', 0.5);
    last = bins;
  }

  layout();
  new ResizeObserver(() => { layout(); if (last) render(last, false); }).observe(container);
  return { update: (bins) => render(bins, true) };
}
