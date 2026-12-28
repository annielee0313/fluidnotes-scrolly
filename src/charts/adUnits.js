// One square per ad, grouped into columns by who the ad targets and framed in
// the colour of who appears in it. Squares glide to new places when the era
// (or filter) changes. Click a square to open the ad.
import * as d3 from 'd3';
import { GENDERS, SUBJECTS, subjectColor, duration, GENDER_LABEL, SUBJECT_LABEL } from '../lib/tokens.js';
import { asset } from '../lib/data.js';
import { t as tr, isZh } from '../i18n/index.js';

export function createAdUnits(container, { onOpen } = {}) {
  const svg = d3.select(container).append('svg').attr('role', 'img');

  const gHeads = svg.append('g');
  const gUnits = svg.append('g');
  const tip = d3.select('.tooltip');
  let w = 0, h = 0, last = null;

  function layout() {
    const r = container.getBoundingClientRect();
    w = Math.max(260, r.width); h = Math.max(220, r.height);
    svg.attr('viewBox', `0 0 ${w} ${h}`);
  }

  /** Largest square size so every column's units fit in the box. */
  function fitSize(counts, colW, boxH) {
    for (let s = 120; s >= 6; s -= 1) {
      const gap = Math.max(1, Math.round(s * 0.08));
      const per = Math.max(1, Math.floor((colW + gap) / (s + gap)));
      if (counts.every((n) => Math.ceil(n / per) * (s + gap) <= boxH)) return { s, gap, per };
    }
    return { s: 6, gap: 1, per: Math.floor(colW / 7) };
  }

  function render({ ads, highlight = null, images = true }, animate = true) {
    const t = svg.transition().duration(animate ? duration() * 1.4 : 0).ease(d3.easeCubicInOut);
    const headH = 26;
    const colGap = Math.min(24, w * 0.04);
    const colW = (w - colGap * (GENDERS.length - 1)) / GENDERS.length;
    const groups = GENDERS.map((g) => ads
      .filter((a) => a.target === g)
      .sort((a, b) => SUBJECTS.indexOf(a.subject) - SUBJECTS.indexOf(b.subject) || a.year - b.year));
    const { s, gap, per } = fitSize(groups.map((g) => g.length), colW, h - headH);

    const placed = groups.flatMap((list, gi) => list.map((a, i) => ({
      ...a,
      x: gi * (colW + colGap) + (i % per) * (s + gap),
      y: headH + Math.floor(i / per) * (s + gap),
    })));

    svg.attr('aria-label', GENDERS.map((g, i) =>
      `${tr('{n} ads target {g}', { n: groups[i].length, g: tr(g) })}: ${SUBJECTS.map((sub) => `${groups[i].filter((a) => a.subject === sub).length} ${SUBJECT_LABEL[sub]}`).join(', ')}`).join('. '));

    gHeads.selectAll('text').data(GENDERS).join('text').attr('class', 'label-strong')
      .attr('x', (_, i) => i * (colW + colGap)).attr('y', 16)
      .text((g, i) => `${colW < 110 ? (isZh ? tr(g) : GENDER_LABEL[g]) : tr('Targets {g}', { g: tr(g) })} · ${groups[i].length}`);

    const isHi = (d) => !highlight ||
      ((!highlight.target || highlight.target === d.target) && (!highlight.subject || highlight.subject === d.subject));
    const frame = Math.max(1, Math.min(3, s * 0.08));

    const units = gUnits.selectAll('g.unit').data(placed, (d) => d.id).join(
      (enter) => {
        const g = enter.append('g').attr('class', 'unit').attr('opacity', 0)
          .attr('transform', (d) => `translate(${d.x},${d.y + 20})`)
          .style('cursor', onOpen ? 'pointer' : null)
          .attr('tabindex', onOpen ? 0 : null)
          .attr('role', onOpen ? 'button' : null)
          .attr('aria-label', (d) => `${d.name}, ${d.year}`)
          .on('click', (_, d) => onOpen?.(d.id))
          .on('keydown', (ev, d) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onOpen?.(d.id); } })
          .on('pointerenter', (ev, d) => tip.classed('is-visible', true)
            .html(`<strong>${d.name}</strong>, ${d.year}<br>${SUBJECT_LABEL[d.subject]} · ${tr('targets {g}', { g: tr(d.target) })}`))
          .on('pointermove', (ev) => tip.style('left', `${ev.clientX + 12}px`).style('top', `${ev.clientY + 12}px`))
          .on('pointerleave', () => tip.classed('is-visible', false));
        g.append('rect').attr('class', 'unit-frame');
        g.append('image').attr('preserveAspectRatio', 'xMidYMid slice');
        return g;
      },
      (update) => update,
      // a leaving square fires no pointerleave, so close its tooltip with it
      (exit) => { if (exit.size()) tip.classed('is-visible', false); return exit.attr('pointer-events', 'none').transition(t).attr('opacity', 0).remove(); }
    );

    units.select('rect')
      .attr('fill', (d) => subjectColor(d.subject))
      .transition(t).attr('width', s).attr('height', s);
    units.select('image')
      .attr('href', (d) => (images && s >= 14 ? asset(d.thumb) : null))
      .transition(t)
      .attr('x', frame).attr('y', frame)
      .attr('width', Math.max(0, s - frame * 2)).attr('height', Math.max(0, s - frame * 2));
    units.transition(t)
      .delay((d, i) => (animate ? Math.min(i * 2, 300) : 0))
      .attr('opacity', (d) => (isHi(d) ? 1 : 0.18))
      .attr('transform', (d) => `translate(${d.x},${d.y})`);

    last = { ads, highlight, images };
  }

  layout();
  new ResizeObserver(() => { layout(); if (last) render(last, false); }).observe(container);
  return { update: (state) => render(state, true) };
}

