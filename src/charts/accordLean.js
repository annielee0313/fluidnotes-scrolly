// Which way each accord leans: share of women's perfumes it defines minus the
// share of men's, then (hollow dot) and now (filled dot). Right of the centre
// line = more common in women's perfumes, left = more common in men's.
// Highlighted accords stay in full ink; the rest fade.
import * as d3 from 'd3';
import { genderColor, duration, token } from '../lib/tokens.js';
import { titleCase } from '../lib/data.js';
import { t as tr, scent, listSep } from '../i18n/index.js';

export function createAccordLean(container, accordsData) {
  const margin = { top: 34, right: 40, bottom: 8, left: 112 };
  const svg = d3.select(container).append('svg').attr('role', 'img');
  const gAxis = svg.append('g');
  const gRows = svg.append('g');
  const x = d3.scaleLinear().domain([-0.48, 0.36]);
  let w = 0, h = 0, last = null;
  const arrowId = `lean-arrow-${Math.random().toString(36).slice(2, 8)}`;
  svg.append('defs').append('marker').attr('id', arrowId).attr('viewBox', '0 0 8 8')
    .attr('refX', 7).attr('refY', 4).attr('markerWidth', 6).attr('markerHeight', 6).attr('orient', 'auto')
    .append('path').attr('d', 'M0,0 L8,4 L0,8 z').attr('fill', token('--color-ink'));

  function layout() {
    const r = container.getBoundingClientRect();
    w = Math.max(280, r.width); h = Math.max(260, r.height);
    svg.attr('viewBox', `0 0 ${w} ${h}`);
    // phones: the era key gets its own line above the side labels
    margin.top = w < 480 ? 52 : 34;
    x.range([margin.left, w - margin.right]);
  }

  /** state: { names: [...], from, to (era indexes), highlight: [...] | null } */
  function render(state, animate = true) {
    const { names, from, to, highlight } = state;
    const t = svg.transition().duration(animate ? duration() : 0).ease(d3.easeCubicInOut);
    const lean = (a, e) => (a.share.women[e] || 0) - (a.share.men[e] || 0);
    const rows = names.map((n) => accordsData.accords.find((a) => a.name === n)).filter(Boolean)
      .map((a) => ({ name: a.name, a: lean(a, from), b: lean(a, to) }))
      .sort((p, q) => q.b - p.b);
    const y = d3.scalePoint().domain(rows.map((d) => d.name)).range([margin.top + 10, h - margin.bottom - 10]);
    const on = (d) => !highlight || highlight.includes(d.name);
    const eras = accordsData.eras;
    svg.attr('aria-label', tr('Accords by how much more common they are in women’s or men’s perfumes, {from} to {to}: {list}', { from: eras[from].label, to: eras[to].label, list: rows.map((d) => `${scent(d.name)} ${tr('{a} to {b}', { a: fmtPP(d.a), b: fmtPP(d.b) })}`).join(listSep) }));

    // centre line and side labels
    gAxis.selectAll('line.zero').data([0]).join('line').attr('class', 'zero')
      .attr('x1', x(0)).attr('x2', x(0)).attr('y1', margin.top - 6).attr('y2', h - margin.bottom)
      .attr('stroke', token('--color-ink')).attr('stroke-opacity', 0.35);
    gAxis.selectAll('text.side').data([[tr('← More in men’s'), 'end', 'men'], [tr('More in women’s →'), 'start', 'women']]).join('text')
      .attr('class', 'side label-strong').attr('y', margin.top - 16)
      .attr('x', (d) => x(0) + (d[1] === 'end' ? -8 : 8)).attr('text-anchor', (d) => d[1]).text((d) => d[0]);
    gAxis.selectAll('text.key').data([`○ ${eras[from].label}   ● ${eras[to].label}`]).join('text')
      .attr('class', 'key').attr('x', w < 480 ? 0 : margin.left - 8).attr('y', margin.top - (w < 480 ? 36 : 16)).attr('text-anchor', w < 480 ? 'start' : 'end').text((d) => d);

    const row = gRows.selectAll('g.lean-row').data(rows, (d) => d.name).join((enter) => {
      const g = enter.append('g').attr('class', 'lean-row');
      g.append('text').attr('class', 'bar-label').attr('x', 0).attr('dy', '0.35em');
      g.append('line').attr('class', 'move').attr('stroke', token('--color-ink')).attr('stroke-width', 1.25);
      g.append('circle').attr('class', 'then').attr('r', 4.5).attr('fill', token('--color-bg')).attr('stroke', token('--color-ink')).attr('stroke-width', 1.25);
      g.append('circle').attr('class', 'now').attr('r', 6).attr('stroke', token('--color-ink')).attr('stroke-width', 1);
      g.append('text').attr('class', 'bar-value').attr('dy', '0.35em');
      return g;
    });
    row.transition(t).attr('transform', (d) => `translate(0,${y(d.name)})`).attr('opacity', (d) => (on(d) ? 1 : 0.35));
    row.select('.bar-label').text((d) => scent(titleCase(d.name))).classed('is-on', (d) => !!highlight && on(d));
    // stop the line short of the filled dot so the arrowhead shows
    const end = (d) => x(d.b) - Math.sign(x(d.b) - x(d.a)) * 7;
    row.select('line.move').attr('marker-end', (d) => (Math.abs(x(d.b) - x(d.a)) > 14 ? `url(#${arrowId})` : null))
      .transition(t).attr('x1', (d) => x(d.a)).attr('x2', end);
    row.select('circle.then').transition(t).attr('cx', (d) => x(d.a));
    row.select('circle.now').transition(t).attr('cx', (d) => x(d.b))
      .attr('fill', (d) => genderColor(d.b >= 0 ? 'women' : 'men'));
    row.select('.bar-value')
      .attr('text-anchor', (d) => (d.b >= d.a ? 'start' : 'end'))
      .text((d) => fmtPP(d.b))
      .transition(t).attr('x', (d) => x(d.b) + (d.b >= d.a ? 10 : -10));

    last = state;
  }

  layout();
  new ResizeObserver(() => { layout(); if (last) render(last, false); }).observe(container);
  return { update: (state) => render(state, true) };
}

/** a difference of two shares as percentage points, e.g. "+26 pts" */
function fmtPP(v) {
  const n = Math.round(v * 100);
  return tr('{n} pts', { n: `${n > 0 ? '+' : n < 0 ? '−' : ''}${Math.abs(n)}` });
}
