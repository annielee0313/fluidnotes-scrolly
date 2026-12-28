// Top accords for one label and era, as bars that re-sort when the era or
// label changes. Bar = share of that label's perfumes the accord defines.
// An optional tick marks the same accord in a comparison (another era or
// label), and the notes that most set the accord apart sit after the value.
// The bar's shade says how gendered the accord is (see leanShade).
import * as d3 from 'd3';
import { genderColor, duration } from '../lib/tokens.js';
import { pct, titleCase } from '../lib/data.js';
import { t as tr, isZh, scent, listSep } from '../i18n/index.js';

const OTHER = { women: 'men', men: 'women' };

/** Shade for an accord in women's or men's perfumes: v / (v + the other label's
 *  share). 50% = equally common in both; 20% and 80% are the palest and deepest. */
export const leanShade = d3.scaleLinear().domain([0.2, 0.8]).range([0.18, 1]).clamp(true);

export function createAccordRank(container, accordsData, { limit = 10 } = {}) {
  const svg = d3.select(container).append('svg').attr('role', 'img');
  const gRows = svg.append('g');
  const x = d3.scaleLinear();
  let w = 0, h = 0, last = null;

  function layout() {
    const r = container.getBoundingClientRect();
    w = Math.max(280, r.width); h = Math.max(240, r.height);
    svg.attr('viewBox', `0 0 ${w} ${h}`);
  }

  /** state: { gender, era, compare: { gender, era } | null, highlight: [...] | null } (era = index into accordsData.eras) */
  function render(state, animate = true) {
    const { gender, era, compare, highlight } = state;
    const on = (d) => !highlight || highlight.includes(d.name);
    const t = svg.transition().duration(animate ? duration() : 0).ease(d3.easeCubicInOut);
    const rows = accordsData.accords
      .map((a) => ({
        name: a.name,
        v: a.share[gender][era] || 0,
        other: OTHER[gender] ? a.share[OTHER[gender]][era] || 0 : null,
        c: compare ? a.share[compare.gender][compare.era] : null,
        notes: a.notes[gender][era] || [],
      }))
      .sort((a, b) => b.v - a.v).slice(0, limit);

    // unisex has no opposite label to compare with, so its bars stay solid
    const shade = (d) => (d.other == null ? 1 : leanShade(d.v / (d.v + d.other || 1)));

    const narrow = w < 460;
    const labelW = Math.min(124, w * 0.3);
    const notesW = narrow ? 0 : Math.min(190, w * 0.34);
    const barMax = w - labelW - notesW - 44;
    x.domain([0, Math.max(0.3, d3.max(rows, (d) => Math.max(d.v, d.c || 0)))]).range([0, barMax]);
    const band = d3.scaleBand().domain(rows.map((d) => d.name)).range([0, h]).paddingInner(0.3);
    const bh = Math.min(26, band.bandwidth());
    // rows sit close together from the top; short charts keep the gap they have
    const gap = band.step() - bh;
    const pitch = bh + Math.min(gap, Math.max(8, gap / 2));
    const rowY = new Map(rows.map((d, i) => [d.name, i * pitch + bh / 2 + 4])); // 4: the tick's overhang

    svg.attr('aria-label', tr('Top accords in {label} perfumes, {era}: {list}', { label: gender === 'unisex' ? (isZh ? tr('Unisex') : 'unisex') : tr(`${gender}’s`), era: accordsData.eras[era].label, list: rows.map((d) => `${scent(d.name)} ${pct(d.v)}${d.other == null ? '' : ` (${isZh ? `${tr(`${OTHER[gender]}’s`)} ${pct(d.other)}` : `${pct(d.other)} of ${OTHER[gender]}’s`})`}`).join(listSep) }));

    const row = gRows.selectAll('g.bar-row').data(rows, (d) => d.name).join(
      (enter) => {
        const g = enter.append('g').attr('class', 'bar-row').attr('opacity', 0)
          .attr('transform', `translate(0,${h + 20})`);
        g.append('text').attr('class', 'bar-label').attr('dy', '0.35em').attr('x', 0);
        g.append('rect').attr('class', 'bar').attr('x', 0);
        g.append('line').attr('class', 'bar-tick');
        g.append('text').attr('class', 'bar-value').attr('dy', '0.35em');
        g.append('text').attr('class', 'bar-notes').attr('dy', '0.35em');
        return g;
      },
      (update) => update,
      (exit) => exit.transition(t).attr('opacity', 0).attr('transform', `translate(0,${h + 20})`).remove()
    );
    row.transition(t).attr('opacity', 1)
      .attr('transform', (d) => `translate(0,${rowY.get(d.name)})`);
    row.select('.bar-label').text((d) => scent(titleCase(d.name))).classed('is-on', (d) => !!highlight && on(d));
    row.select('rect.bar').attr('transform', `translate(${labelW},0)`)
      .attr('y', -bh / 2).attr('height', bh)
      .transition(t).attr('fill', genderColor(gender)).attr('opacity', shade).attr('width', (d) => x(d.v));
    row.select('line.bar-tick')
      .attr('y1', -bh / 2 - 4).attr('y2', bh / 2 + 4)
      .transition(t)
      .attr('x1', (d) => labelW + x(d.c || 0)).attr('x2', (d) => labelW + x(d.c || 0))
      .attr('opacity', (d) => (d.c == null ? 0 : 1));
    row.select('.bar-value').transition(t)
      .attr('x', (d) => labelW + Math.max(x(d.v), d.c == null ? 0 : x(d.c)) + 6).text((d) => pct(d.v));
    row.select('.bar-notes')
      .attr('x', w - notesW).text((d) => (notesW ? d.notes.map(scent).join(listSep) : ''))
      .each(function () { truncate(this, notesW); });

    last = state;
  }

  layout();
  new ResizeObserver(() => { layout(); if (last) render(last, false); }).observe(container);
  return { update: (state) => render(state, true) };
}

function truncate(node, max) {
  let txt = node.textContent;
  while (txt.length > 3 && node.getComputedTextLength() > max) {
    txt = txt.slice(0, -1);
    node.textContent = `${txt}…`;
  }
}
