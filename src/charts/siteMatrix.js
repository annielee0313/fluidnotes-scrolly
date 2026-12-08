// Today's shelf survey: one dot per site, placed by who runs the shelf (rows)
// and how its fragrance menu uses gender (columns), coloured by region.
// Hover a dot to see the site's real menu labels.
import * as d3 from 'd3';
import { duration, token } from '../lib/tokens.js';

export const NAV = [
  { key: 'yes', label: 'Women / men menus', short: 'Split' },
  { key: 'coded', label: 'Coded (perfume vs cologne)', short: 'Coded' },
  { key: 'gifting only', label: 'Her / him only in gifting', short: 'Gifts' },
  { key: 'no', label: 'No gender', short: 'None' },
  { key: 'unverified', label: 'Unverified', short: '?' },
];
export const GROUPS = [
  { key: 'retailer', label: 'Retailers' },
  { key: 'heritage', label: 'Heritage & designer brands' },
  { key: 'niche', label: 'Niche & lifestyle brands' },
];
export const REGIONS = [
  { key: 'West', token: '--color-region-west' },
  { key: 'East Asia', token: '--color-region-east-asia' },
  { key: 'Southeast Asia', token: '--color-region-se-asia' },
];
const regionColor = (r) => token((REGIONS.find((x) => x.key === r) || REGIONS[0]).token);
const esc = (s = '') => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function createSiteMatrix(container) {
  const svg = d3.select(container).append('svg').attr('role', 'img');
  const gGrid = svg.append('g');
  const gDots = svg.append('g');
  const tip = d3.select('.tooltip');
  let w = 0, h = 0, last = null;

  function layout() {
    const r = container.getBoundingClientRect();
    w = Math.max(280, r.width); h = Math.max(240, r.height);
    svg.attr('viewBox', `0 0 ${w} ${h}`);
  }

  /** highlight: { group?, nav? } dims every other cell */
  function render({ sites, highlight = null }, animate = true) {
    const t = svg.transition().duration(animate ? duration() : 0);
    const narrow = w < 560;
    const rowLabelW = narrow ? 0 : Math.min(150, w * 0.22);
    const headH = narrow ? 22 : 36;
    const rowGap = narrow ? 18 : 6;
    const x = d3.scaleBand().domain(NAV.map((n) => n.key)).range([rowLabelW, w]).paddingInner(0.08);
    const y = d3.scaleBand().domain(GROUPS.map((g) => g.key)).range([headH, h]).paddingInner(0.12);

    const cells = GROUPS.flatMap((g) => NAV.map((n) => ({ group: g.key, nav: n.key, list: sites.filter((s) => s.group === g.key && s.nav === n.key) })));
    const maxN = d3.max(cells, (c) => c.list.length) || 1;
    const cw = x.bandwidth(), ch = y.bandwidth() - (narrow ? rowGap : 0);
    // dot size that fits the fullest cell
    let r = 12;
    for (; r > 2; r -= 0.5) {
      const per = Math.max(1, Math.floor((cw - 8) / (r * 2 + 3)));
      if (Math.ceil(maxN / per) * (r * 2 + 3) <= ch - 26) break;
    }
    const step = r * 2 + 3;
    const per = Math.max(1, Math.floor((cw - 8) / step));
    const isHi = (c) => !highlight || ((!highlight.group || highlight.group === c.group) && (!highlight.nav || [].concat(highlight.nav).includes(c.nav)));

    const placed = cells.flatMap((c) => c.list.map((s, i) => ({
      ...s, hi: isHi(c),
      cx: x(c.nav) + 4 + r + (i % per) * step,
      cy: y(c.group) + (narrow ? rowGap : 0) + 24 + r + Math.floor(i / per) * step,
    })));

    svg.attr('aria-label', GROUPS.map((g) => `${g.label}: ${NAV.map((n) => `${sites.filter((s) => s.group === g.key && s.nav === n.key).length} ${n.label}`).join(', ')}`).join('. '));

    // column heads
    gGrid.selectAll('text.col').data(NAV).join('text').attr('class', 'col label-strong')
      .attr('x', (n) => x(n.key) + 2).attr('y', narrow ? 14 : headH - 10)
      .text((n) => (narrow ? n.short : n.label)).each(function (n) { wrap(this, narrow ? cw : cw - 4); });
    // row heads (above each row on narrow screens)
    gGrid.selectAll('text.row').data(GROUPS).join('text').attr('class', 'row label-strong')
      .attr('x', narrow ? 0 : 0).attr('y', (g) => y(g.key) + (narrow ? 12 : 18))
      .text((g) => `${g.label} · ${sites.filter((s) => s.group === g.key).length}`)
      .each(function () { if (!narrow) wrap(this, rowLabelW - 8, false); });
    // cell backgrounds + counts
    const cell = gGrid.selectAll('g.cell').data(cells, (c) => `${c.group}-${c.nav}`).join((enter) => {
      const g = enter.append('g').attr('class', 'cell');
      g.append('rect').attr('rx', 3);
      g.append('text').attr('class', 'count');
      return g;
    });
    cell.select('rect')
      .attr('x', (c) => x(c.nav)).attr('y', (c) => y(c.group) + (narrow ? rowGap : 0))
      .attr('width', cw).attr('height', ch)
      .attr('fill', token('--color-bg-alt'))
      .transition(t).attr('opacity', (c) => (isHi(c) ? 1 : 0.35));
    cell.select('.count')
      .attr('x', (c) => x(c.nav) + 6).attr('y', (c) => y(c.group) + (narrow ? rowGap : 0) + 16)
      .text((c) => (c.list.length ? c.list.length : ''))
      .style('font-weight', 650)
      .transition(t).attr('opacity', (c) => (isHi(c) ? 1 : 0.35));

    gDots.selectAll('circle').data(placed, (d) => d.site).join((enter) => enter.append('circle')
      .attr('tabindex', 0)
      .attr('cx', (d) => d.cx).attr('cy', (d) => d.cy)
      .on('pointerenter focus', function (ev, d) {
        const box = this.getBoundingClientRect();
        tip.classed('is-visible', true)
          .style('left', `${(ev.clientX || box.right) + 12}px`).style('top', `${(ev.clientY || box.bottom) + 12}px`)
          .html(`<strong>${esc(d.site)}</strong> · ${esc(d.country)}<br>${esc(d.labels || 'no menu read')}${
            d.labelsEn && d.labelsEn !== 'same' ? `<br><em>${esc(d.labelsEn)}</em>` : ''}${d.note ? `<br>${esc(d.note)}` : ''}`);
      })
      .on('pointermove', (ev) => tip.style('left', `${ev.clientX + 12}px`).style('top', `${ev.clientY + 12}px`))
      .on('pointerleave blur', () => tip.classed('is-visible', false)))
      .attr('fill', (d) => regionColor(d.region))
      .attr('stroke', token('--color-bg')).attr('stroke-width', 1)
      .transition(t)
      .attr('r', r).attr('cx', (d) => d.cx).attr('cy', (d) => d.cy)
      .attr('opacity', (d) => (d.hi ? 1 : 0.25));

    last = { sites, highlight };
  }

  layout();
  new ResizeObserver(() => { layout(); if (last) render(last, false); }).observe(container);
  return { update: (s) => render(s, true) };
}

// break an SVG <text> into tspans that fit `width`
function wrap(node, width, shiftUp = true) {
  const el = d3.select(node);
  const words = el.text().split(/\s+/);
  const x = el.attr('x'), y = +el.attr('y');
  el.text(null);
  let line = [], tspan = el.append('tspan').attr('x', x).attr('y', y), n = 0;
  for (const word of words) {
    line.push(word);
    tspan.text(line.join(' '));
    if (tspan.node().getComputedTextLength() > width && line.length > 1) {
      line.pop(); tspan.text(line.join(' '));
      line = [word]; n++;
      tspan = el.append('tspan').attr('x', x).attr('y', y).attr('dy', `${n * 1.15}em`).text(word);
    }
  }
  // shift multi-line heads up so the last line sits on the baseline
  if (n && shiftUp) el.selectAll('tspan').attr('y', y - n * 13);
}
