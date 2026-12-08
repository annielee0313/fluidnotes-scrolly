// General multi-line chart with end labels and an optional highlighted x-range.
// Used for note trends (chapter 2) and the women/men scent-gap chart.
import * as d3 from 'd3';
import { duration, token } from '../lib/tokens.js';

export function createLineChart(container) {
  const margin = { top: 16, right: 96, bottom: 26, left: 40 };
  const svg = d3.select(container).append('svg').attr('role', 'img');
  const gBand = svg.append('g');
  const gX = svg.append('g').attr('class', 'axis');
  const gY = svg.append('g').attr('class', 'axis');
  const gLines = svg.append('g');
  const gLabels = svg.append('g');
  const yTitle = svg.append('text');
  const x = d3.scaleLinear();
  const y = d3.scaleLinear();
  let w = 0, h = 0, last = null;

  function layout() {
    const r = container.getBoundingClientRect();
    w = Math.max(260, r.width); h = Math.max(200, r.height);
    svg.attr('viewBox', `0 0 ${w} ${h}`);
    x.range([margin.left, w - margin.right]);
    y.range([h - margin.bottom, margin.top]);
  }

  /**
   * series: [{ key, label, color, width?, dash?, values: [{ x, y|null }] }]
   * opts: { xDomain, yMax, yFormat, yTitle, highlight: [x0, x1], ariaLabel }
   */
  function render({ series, xDomain, yMax, yFormat = d3.format('.0%'), yTitle: title = '', highlight = null, ariaLabel = '' }, animate = true) {
    const t = svg.transition().duration(animate ? duration() : 0).ease(d3.easeCubicInOut);
    x.domain(xDomain || d3.extent(series.flatMap((s) => s.values), (v) => v.x));
    y.domain([0, yMax ?? (d3.max(series.flatMap((s) => s.values), (v) => v.y) || 1)]).nice();
    svg.attr('aria-label', ariaLabel);

    gBand.selectAll('rect').data(highlight ? [highlight] : []).join('rect')
      .attr('fill', token('--color-highlight')).attr('opacity', 0.6)
      .attr('y', margin.top).attr('height', h - margin.top - margin.bottom)
      .transition(t).attr('x', (d) => x(d[0])).attr('width', (d) => Math.max(2, x(d[1]) - x(d[0])));

    const line = d3.line().defined((v) => v.y != null).curve(d3.curveMonotoneX).x((v) => x(v.x)).y((v) => y(v.y));
    gLines.selectAll('path').data(series, (s) => s.key).join(
      (enter) => enter.append('path').attr('fill', 'none').attr('opacity', 0).attr('d', (s) => line(s.values)),
      (u) => u,
      (exit) => exit.transition(t).attr('opacity', 0).remove()
    )
      .attr('stroke', (s) => s.color).attr('stroke-width', (s) => s.width || 2.5)
      .attr('stroke-dasharray', (s) => s.dash || null).attr('stroke-linejoin', 'round')
      .transition(t).attr('opacity', 1).attr('d', (s) => line(s.values));

    // end labels, nudged apart so they don't overlap
    const ends = series.map((s) => {
      const lastV = [...s.values].reverse().find((v) => v.y != null);
      return { key: s.key, label: s.label, color: s.color, x: lastV ? x(lastV.x) : 0, y: lastV ? y(lastV.y) : 0 };
    }).sort((a, b) => a.y - b.y);
    for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 13) ends[i].y = ends[i - 1].y + 13;
    gLabels.selectAll('text').data(ends, (d) => d.key).join('text')
      .attr('class', 'label-strong halo').attr('dy', '0.35em')
      .transition(t).attr('x', (d) => d.x + 6).attr('y', (d) => d.y).text((d) => d.label);

    gX.attr('transform', `translate(0,${h - margin.bottom})`)
      .call(d3.axisBottom(x).ticks(w < 420 ? 4 : 8).tickFormat(d3.format('d')).tickSizeOuter(0));
    gY.attr('transform', `translate(${margin.left},0)`).transition(t)
      .call(d3.axisLeft(y).ticks(4).tickFormat(yFormat).tickSize(-(w - margin.left - margin.right)));
    gY.selectAll('.tick line').attr('stroke-opacity', 0.5);
    yTitle.attr('x', margin.left).attr('y', margin.top - 6).text(title);
    last = { series, xDomain, yMax, yFormat, yTitle: title, highlight, ariaLabel };
  }

  layout();
  new ResizeObserver(() => { layout(); if (last) render(last, false); }).observe(container);
  return { update: (s) => render(s, true) };
}
