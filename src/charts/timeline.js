// Chapter 1: releases per year by gender (stacked area), with a strip that
// colours each year by its dominant gender, and gender milestones.
import * as d3 from 'd3';
import { GENDERS, genderColor, duration, token } from '../lib/tokens.js';

export function createTimeline(container, { releases, milestones }) {
  const margin = { top: 12, right: 12, bottom: 72, left: 44 };
  const svg = d3.select(container).append('svg').attr('role', 'img')
    .attr('aria-label', 'Perfume releases per year by gender, 1900 to 2025');
  const gArea = svg.append('g');
  const gFocus = svg.append('g').attr('pointer-events', 'none');
  const gStrip = svg.append('g');
  const gMiles = svg.append('g');
  const gX = svg.append('g').attr('class', 'axis');
  const gY = svg.append('g').attr('class', 'axis');
  const yLabel = svg.append('text').attr('class', 'axis-label');
  const yearLine = svg.append('line').attr('stroke-width', 1).attr('stroke-dasharray', '2 3');

  const x = d3.scaleLinear().domain(d3.extent(releases, (d) => d.year));
  const y = d3.scaleLinear();
  const milestoneYears = new Set(milestones.map((m) => m.year));
  let state = { mode: 'count', focus: null, year: null, milestones: [] };
  let w = 0, h = 0;

  function layout() {
    const r = container.getBoundingClientRect();
    w = Math.max(280, r.width); h = Math.max(240, r.height);
    svg.attr('viewBox', `0 0 ${w} ${h}`);
    x.range([margin.left, w - margin.right]);
    y.range([h - margin.bottom, margin.top]);
  }

  function render(animate = true) {
    const t = svg.transition().duration(animate ? duration() : 0).ease(d3.easeCubicInOut);
    const share = state.mode === 'share';
    const rows = releases.map((d) => share
      ? { year: d.year, women: d.women / d.total, men: d.men / d.total, unisex: d.unisex / d.total }
      : d);
    y.domain([0, share ? 1 : d3.max(releases, (d) => d.total)]).nice();
    const stack = d3.stack().keys(GENDERS)(rows);
    const area = d3.area().curve(d3.curveMonotoneX)
      .x((d) => x(d.data.year)).y0((d) => y(d[0])).y1((d) => y(d[1]));

    gArea.selectAll('path').data(stack, (d) => d.key).join('path')
      .attr('fill', (d) => genderColor(d.key))
      .transition(t).attr('d', area);

    // dim everything outside the focus range
    const [f0, f1] = state.focus || x.domain();
    const dim = [[x.domain()[0], f0], [f1, x.domain()[1]]].filter(([a, b]) => b > a);
    gFocus.selectAll('rect').data(dim).join('rect')
      .attr('fill', token('--color-bg')).attr('opacity', 0.72)
      .attr('y', margin.top).attr('height', h - margin.bottom - margin.top)
      .transition(t).attr('x', (d) => x(d[0])).attr('width', (d) => Math.max(0, x(d[1]) - x(d[0])));

    // dominant-gender strip
    const stripY = h - margin.bottom + 26;
    const bw = Math.max(1, (x.range()[1] - x.range()[0]) / releases.length);
    gStrip.selectAll('rect').data(releases, (d) => d.year).join('rect')
      .attr('x', (d) => x(d.year) - bw / 2).attr('width', bw + 0.5)
      .attr('y', stripY).attr('height', 10)
      .attr('fill', (d) => genderColor(d.dominant));
    gStrip.selectAll('text').data(['Dominant label each year']).join('text')
      .attr('x', margin.left).attr('y', stripY + 38).text((d) => d);

    // milestones: small ticks always, labelled lines for the active ones
    gMiles.selectAll('circle').data(milestones, (d) => d.title).join('circle')
      .attr('cx', (d) => x(d.year)).attr('cy', stripY + 19).attr('r', 2.2)
      .attr('fill', token('--color-ink-muted'));
    const active = milestones.filter((m) => state.milestones.includes(m.year));
    const flip = w < 600 ? 0.5 : 0.7; // flip labels to the left of the line past this point
    const lines = gMiles.selectAll('g.mile').data(active, (d) => d.title).join(
      (enter) => {
        const g = enter.append('g').attr('class', 'mile').attr('opacity', 0);
        g.append('line').attr('stroke', token('--color-ink')).attr('stroke-width', 1);
        g.append('text').attr('class', 'label-strong halo').attr('dy', '0.32em');
        return g;
      }
    );
    lines.select('line').attr('x1', (d) => x(d.year)).attr('x2', (d) => x(d.year))
      .attr('y1', margin.top).attr('y2', stripY + 19);
    lines.select('text')
      .attr('x', (d) => x(d.year) + (x(d.year) > w * flip ? -6 : 6))
      .attr('text-anchor', (d) => (x(d.year) > w * flip ? 'end' : 'start'))
      .attr('y', (d, i) => margin.top + 10 + i * 16)
      .text((d) => { const t = w < 600 && d.title.length > 24 ? `${d.title.slice(0, 22)}…` : d.title; return `${d.year} · ${t}`; });
    lines.transition(t).attr('opacity', 1);

    yearLine.attr('stroke', token('--color-ink'))
      .attr('y1', margin.top).attr('y2', h - margin.bottom)
      .transition(t)
      .attr('x1', state.year ? x(state.year) : -10).attr('x2', state.year ? x(state.year) : -10)
      .attr('opacity', state.year ? 1 : 0);

    gX.attr('transform', `translate(0,${h - margin.bottom})`)
      .call(d3.axisBottom(x).ticks(w < 500 ? 5 : 10).tickFormat(d3.format('d')).tickSizeOuter(0));
    gY.attr('transform', `translate(${margin.left},0)`).transition(t)
      .call(d3.axisLeft(y).ticks(5).tickSize(-(w - margin.left - margin.right))
        .tickFormat(share ? d3.format('.0%') : d3.format('~s')));
    gY.selectAll('.tick line').attr('stroke-opacity', 0.5);
    yLabel.attr('x', margin.left).attr('y', margin.top - 2).attr('text-anchor', 'start')
      .text(share ? 'Share of releases' : 'Releases per year');
    gY.raise(); yLabel.raise();
  }

  layout(); render(false);
  new ResizeObserver(() => { layout(); render(false); }).observe(container);

  return {
    update(next) { state = { ...state, ...next }; render(true); },
    milestoneYears,
  };
}

export function createDonut(svgEl) {
  const size = 110, r = size / 2;
  const svg = d3.select(svgEl).attr('viewBox', `${-r} ${-r} ${size} ${size}`);
  const pie = d3.pie().sort(null).value((d) => d.value);
  const arc = d3.arc().innerRadius(r * 0.58).outerRadius(r - 2);
  let prev = GENDERS.map((g) => ({ key: g, value: 1 }));

  return {
    update(counts) {
      const data = GENDERS.map((g) => ({ key: g, value: counts[g] || 0 }));
      const arcs = pie(data);
      const old = pie(prev);
      svg.selectAll('path').data(arcs, (d) => d.data.key).join('path')
        .attr('fill', (d) => genderColor(d.data.key))
        .transition().duration(duration())
        .attrTween('d', function (d, i) {
          const interp = d3.interpolate(old[i], d);
          return (tt) => arc(interp(tt));
        });
      prev = data;
    },
  };
}
