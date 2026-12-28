// Chapter 1: share of each year's releases by gender label, as three lines,
// with labelled lines for the step's gender milestones. On the crossover steps the chart turns to unisex:
// the other lines fade, the gap where unisex leads women fills in, and a ring
// pulses on the year it first overtakes.
import * as d3 from 'd3';
import { GENDERS, GENDER_LABEL, genderColor, duration, token } from '../lib/tokens.js';
import { t as tr, milestone } from '../i18n/index.js';

export function createTimeline(container, { releases, milestones }) {
  const margin = { top: 12, right: 12, bottom: 44, left: 44 };
  const svg = d3.select(container).append('svg').attr('role', 'img')
    .attr('aria-label', tr('Share of new perfumes for women, for men and unisex, by year, 1900 to 2024'));
  const clipId = `tl-focus-${Math.random().toString(36).slice(2, 8)}`;
  const clipRect = svg.append('defs').append('clipPath').attr('id', clipId).append('rect');
  const gBand = svg.append('g').attr('pointer-events', 'none');
  const gGap = svg.append('g');
  const gContext = svg.append('g');
  const gLines = svg.append('g').attr('clip-path', `url(#${clipId})`);
  const gGuide = svg.append('g');
  const gMiles = svg.append('g');
  const gX = svg.append('g').attr('class', 'axis');
  const gY = svg.append('g').attr('class', 'axis');
  const yLabel = svg.append('text').attr('class', 'axis-label');
  const yearLine = svg.append('line').attr('stroke-width', 1).attr('stroke-dasharray', '2 3');

  const x = d3.scaleLinear().domain(d3.extent(releases, (d) => d.year));
  const y = d3.scaleLinear().domain([0, 1]);
  let state = { focus: null, year: null, milestones: [], showCrossover: false };

  // Shares per year. Before 1960 there are few releases a year, so those years
  // use a centred 5-year average to calm the noise; later years are exact.
  const rawShares = releases.map((d) => ({ year: d.year, women: d.women / d.total, men: d.men / d.total, unisex: d.unisex / d.total }));
  const smoothShares = rawShares.map((d, i) => {
    if (d.year >= 1960) return d;
    const win = rawShares.slice(Math.max(0, i - 2), i + 3);
    return { year: d.year, ...Object.fromEntries(GENDERS.map((g) => [g, d3.mean(win, (r) => r[g])])) };
  });
  const crossRow = rawShares.find((d) => d.year >= 1950 && d.unisex > d.women);
  const crossover = crossRow ? { year: crossRow.year, share: crossRow.unisex } : null;
  let w = 0, h = 0;
  let crossShown = false;

  function layout() {
    const r = container.getBoundingClientRect();
    w = Math.max(280, r.width); h = Math.max(240, r.height);
    svg.attr('viewBox', `0 0 ${w} ${h}`);
    x.range([margin.left, w - margin.right]);
    y.range([h - margin.bottom, margin.top]);
  }

  function render(animate = true) {
    const t = svg.transition().duration(animate ? duration() : 0).ease(d3.easeCubicInOut);
    const focusUnisex = state.showCrossover && !!crossover;
    // one line per label on a shared axis (easier to see who leads)
    const lineFor = (g) => d3.line().curve(d3.curveMonotoneX)
      .x((d) => x(d.year)).y((d) => y(d[g]));
    // Each line is drawn twice: a faint full-length copy for context, and a
    // full-strength copy clipped to the step's years, so the focus window
    // reads as "these years, in colour" rather than a grey wash over the chart.
    const [f0, f1] = state.focus || x.domain();
    const hasFocus = !!state.focus;
    gContext.selectAll('path').data(GENDERS).join('path')
      .attr('fill', 'none').attr('stroke', (g) => genderColor(g))
      .attr('stroke-linejoin', 'round').attr('stroke-width', 2)
      .transition(t)
      .attr('opacity', hasFocus ? 0.28 : 1)
      .attr('d', (g) => lineFor(g)(smoothShares));
    gLines.selectAll('path').data(GENDERS).join('path')
      .attr('fill', 'none').attr('stroke', (g) => genderColor(g))
      .attr('stroke-linejoin', 'round')
      .transition(t)
      .attr('stroke-width', (g) => (focusUnisex && g === 'unisex' ? 4 : 3))
      .attr('opacity', (g) => (focusUnisex && g !== 'unisex' ? 0.35 : 1))
      .attr('d', (g) => lineFor(g)(smoothShares));
    clipRect.attr('y', 0).attr('height', h)
      .transition(t).attr('x', x(f0) - 2).attr('width', Math.max(0, x(f1) - x(f0) + 4));

    // a soft band and a range label mark the step's years
    const band = hasFocus ? [[f0, f1]] : [];
    const bg = gBand.selectAll('g.band').data(band).join(
      (enter) => {
        const g = enter.append('g').attr('class', 'band').attr('opacity', 0);
        g.append('rect').attr('fill', token('--color-ink')).attr('opacity', 0.045);
        g.append('text').attr('class', 'band-label').attr('text-anchor', 'middle');
        g.append('rect').attr('class', 'band-rule').attr('fill', token('--color-ink')).attr('height', 2);
        g.call((g) => g.select('rect').attr('x', x(f0)).attr('width', x(f1) - x(f0)));
        return g;
      },
      (update) => update,
      (exit) => exit.transition(t).attr('opacity', 0).remove()
    );
    bg.select('rect').attr('y', margin.top).attr('height', h - margin.bottom - margin.top)
      .transition(t).attr('x', (d) => x(d[0])).attr('width', (d) => x(d[1]) - x(d[0]));
    bg.select('rect.band-rule').attr('y', h - margin.bottom - 1)
      .transition(t).attr('x', (d) => x(d[0])).attr('width', (d) => x(d[1]) - x(d[0]));
    bg.select('text').attr('y', h - margin.bottom + 36)
      .text((d) => `${d[0]}–${d[1]}`)
      .transition(t).attr('x', (d) => (x(d[0]) + x(d[1])) / 2);
    bg.transition(t).attr('opacity', 1);

    // the gap between unisex and women once unisex leads
    const gapArea = d3.area().curve(d3.curveMonotoneX)
      .defined((d) => crossover && d.year >= crossover.year)
      .x((d) => x(d.year)).y0((d) => y(d.women)).y1((d) => y(Math.max(d.women, d.unisex)));
    gGap.selectAll('path').data([smoothShares]).join('path')
      .attr('fill', genderColor('unisex')).attr('d', gapArea)
      .transition(t).attr('opacity', focusUnisex ? 0.3 : 0);
    const lastRow = smoothShares[smoothShares.length - 1];
    gGuide.selectAll('text.end').data(GENDERS).join('text')
      .attr('class', 'end label-strong halo').attr('dy', '0.35em').attr('text-anchor', 'end')
      .attr('x', x(lastRow.year) - 4)
      .attr('y', (g) => y(lastRow[g]) + (g === 'men' ? 10 : -10))
      .text((g) => GENDER_LABEL[g]);

    // 50% guide and the year unisex first overtakes women
    gGuide.selectAll('line').data([0.5]).join('line')
      .attr('x1', margin.left).attr('x2', w - margin.right)
      .attr('y1', (v) => y(v)).attr('y2', (v) => y(v))
      .attr('stroke', token('--color-ink')).attr('stroke-dasharray', '4 4').attr('opacity', 0.6);
    gGuide.selectAll('text.half').data([tr('50% of releases')]).join('text')
      .attr('class', 'half halo').attr('x', margin.left + 4).attr('y', y(0.5) - 6).text((d) => d);
    const cross = focusUnisex ? [crossover] : [];
    const cg = gGuide.selectAll('g.cross').data(cross).join((enter) => {
      const g = enter.append('g').attr('class', 'cross');
      g.append('circle').attr('r', 5).attr('fill', 'none').attr('stroke-width', 2);
      g.append('text').attr('class', 'label-strong halo').attr('text-anchor', 'end').attr('dy', '0.35em');
      return g;
    });
    cg.attr('transform', (d) => `translate(${x(d.year)},${y(d.share)})`);
    cg.select('circle').attr('stroke', token('--color-ink'));
    cg.select('text').attr('x', -10).attr('y', 18).text((d) => tr('{year}: unisex overtakes women', d));
    // one ring pulse each time the crossover comes into view
    if (focusUnisex && !crossShown) {
      cg.append('circle').attr('r', 5).attr('fill', 'none').attr('stroke', genderColor('unisex'))
        .attr('stroke-width', 2).attr('opacity', 0.9)
        .transition().delay(duration()).duration(1400).ease(d3.easeCubicOut)
        .attr('r', 28).attr('opacity', 0).remove();
    }
    crossShown = focusUnisex;

    // milestones: a thin line per active milestone, with its label in a
    // stacked list beside the group (a dot and leader tie each label to its
    // line, so close years like 1918/1920/1921 don't overprint each other)
    const active = milestones.filter((m) => state.milestones.includes(m.year))
      .sort((a, b) => a.year - b.year);
    const flip = w < 600 ? 0.5 : 0.7;
    const xs = active.map((m) => x(m.year));
    const left = active.length && d3.max(xs) > w * flip;
    const labelX = left ? d3.min(xs) - 10 : d3.max(xs) + 10;
    const rowY = (i) => margin.top + 12 + i * 18;
    const lines = gMiles.selectAll('g.mile').data(active, (d) => d.title).join(
      (enter) => {
        const g = enter.append('g').attr('class', 'mile').attr('opacity', 0);
        g.append('line').attr('class', 'mile-rule').attr('stroke', token('--color-ink'))
          .attr('stroke-width', 1).attr('stroke-opacity', 0.45);
        g.append('line').attr('class', 'mile-leader').attr('stroke', token('--color-ink'))
          .attr('stroke-width', 1).attr('stroke-opacity', 0.45);
        g.append('circle').attr('r', 3).attr('fill', token('--color-ink'));
        g.append('text').attr('class', 'label-strong halo').attr('dy', '0.32em');
        return g;
      },
      (update) => update,
      (exit) => exit.transition(t).attr('opacity', 0).remove()
    );
    lines.select('line.mile-rule').attr('x1', (d) => x(d.year)).attr('x2', (d) => x(d.year))
      .attr('y1', margin.top).attr('y2', h - margin.bottom);
    lines.select('line.mile-leader')
      .attr('x1', (d) => x(d.year)).attr('x2', labelX + (left ? 4 : -4))
      .attr('y1', (d, i) => rowY(i)).attr('y2', (d, i) => rowY(i));
    lines.select('circle').attr('cx', (d) => x(d.year)).attr('cy', (d, i) => rowY(i));
    lines.select('text')
      .attr('x', labelX).attr('y', (d, i) => rowY(i))
      .attr('text-anchor', left ? 'end' : 'start')
      .text((d) => { const { title } = milestone(d); return `${d.year} · ${w < 600 && title.length > 24 ? `${title.slice(0, 22)}…` : title}`; });
    lines.transition(t).attr('opacity', 1);

    yearLine.attr('stroke', token('--color-ink'))
      .attr('y1', margin.top).attr('y2', h - margin.bottom)
      .transition(t)
      .attr('x1', state.year ? x(state.year) : -10).attr('x2', state.year ? x(state.year) : -10)
      // a milestone line already marks the year; don't draw a second one on top
      .attr('opacity', state.year && !state.milestones.includes(state.year) ? 0.6 : 0);

    gX.attr('transform', `translate(0,${h - margin.bottom})`)
      .call(d3.axisBottom(x).ticks(w < 500 ? 5 : 10).tickFormat(d3.format('d')).tickSizeOuter(0));
    gY.attr('transform', `translate(${margin.left},0)`).transition(t)
      .call(d3.axisLeft(y).ticks(5).tickSize(-(w - margin.left - margin.right))
        .tickFormat(d3.format('.0%')));
    gY.selectAll('.tick line').attr('stroke-opacity', 0.5);
    yLabel.attr('x', margin.left).attr('y', margin.top - 2).attr('text-anchor', 'start')
      .text(tr('Share of releases'));
    gY.raise(); yLabel.raise(); gGuide.raise(); gMiles.raise();
  }

  layout(); render(false);
  new ResizeObserver(() => { layout(); render(false); }).observe(container);

  return {
    crossover,
    /** where the women's and men's share lines begin, in px within the chart */
    lineStart: () => ({ x: x(smoothShares[0].year), women: y(smoothShares[0].women), men: y(smoothShares[0].men) }),
    update(next) { state = { ...state, ...next }; render(true); },
  };
}

/** Year readout: three big numbers and a 100% bar. The leading label stays
 *  in full ink; the other two are muted, so who dominates reads at a glance. */
export function createShareReadout(el) {
  el.innerHTML = `<div class="readout__bar">${GENDERS.map((g) => `<span data-g="${g}" style="background:var(--color-${g})"></span>`).join('')}</div>
    <dl class="readout__nums">${GENDERS.map((g) => `<div><dt><span class="swatch" style="background:var(--color-${g})"></span>${GENDER_LABEL[g]}</dt><dd data-g="${g}">–</dd></div>`).join('')}</dl>`;
  return {
    update(counts) {
      const total = GENDERS.reduce((a, g) => a + (counts[g] || 0), 0) || 1;
      const lead = GENDERS.reduce((a, b) => ((counts[b] || 0) > (counts[a] || 0) ? b : a));
      GENDERS.forEach((g) => {
        const share = (counts[g] || 0) / total;
        el.querySelector(`dd[data-g="${g}"]`).classList.toggle('is-lead', g === lead);
        el.querySelector(`.readout__bar [data-g="${g}"]`).style.flexGrow = share;
        el.querySelector(`dd[data-g="${g}"]`).textContent = `${Math.round(share * 100)}%`;
      });
    },
  };
}
