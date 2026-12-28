// Back-to-back bars: how often women (left) and men (right) pictured in the
// selected ads show each emotion, as a share of all women / men pictured.
import * as d3 from 'd3';
import { genderColor, duration } from '../lib/tokens.js';
import { pct } from '../lib/data.js';
import { t as tr, mood } from '../i18n/index.js';

const SIDES = [
  { key: 'woman', color: 'women', label: tr('Women pictured') },
  { key: 'man', color: 'men', label: tr('Men pictured') },
];

export function createEmotionButterfly(container) {
  const svg = d3.select(container).append('svg').attr('role', 'img');
  const gHead = svg.append('g');
  const gRows = svg.append('g');
  const empty = svg.append('text').attr('text-anchor', 'middle');
  let w = 0, h = 0, last = null;

  function layout() {
    const r = container.getBoundingClientRect();
    w = Math.max(260, r.width); h = Math.max(200, r.height);
    svg.attr('viewBox', `0 0 ${w} ${h}`);
  }

  function render(ads, animate = true) {
    const t = svg.transition().duration(animate ? duration() : 0);
    const people = ads.flatMap((a) => a.people);
    const totals = Object.fromEntries(SIDES.map((s) => [s.key, people.filter((p) => p.gender === s.key).length]));
    const counts = d3.rollup(people.flatMap((p) => p.emotions.map((e) => ({ e, g: p.gender }))),
      (v) => Object.fromEntries(SIDES.map((s) => [s.key, v.filter((x) => x.g === s.key).length])), (d) => d.e);
    const rows = [...counts.entries()]
      .map(([e, c]) => ({ e, woman: totals.woman ? c.woman / totals.woman : 0, man: totals.man ? c.man / totals.man : 0 }))
      .sort((a, b) => (b.woman + b.man) - (a.woman + a.man))
      .slice(0, 12);

    const headH = 22;
    const labelW = Math.min(110, w * 0.3);
    const half = (w - labelW) / 2;
    const x = d3.scaleLinear().domain([0, d3.max(rows, (r) => Math.max(r.woman, r.man)) || 1]).range([0, half - 30]);
    const band = d3.scaleBand().domain(rows.map((r) => r.e)).range([headH, h]).paddingInner(0.25);

    empty.attr('x', w / 2).attr('y', h / 2).text(rows.length ? '' : tr('No people in these ads'));
    svg.attr('aria-label', rows.map((r) => `${mood(r.e)}: ${tr('women')} ${pct(r.woman)}, ${tr('men')} ${pct(r.man)}`).join('; '));

    gHead.selectAll('text').data(SIDES).join('text').attr('class', 'label-strong')
      .attr('y', 12).attr('x', (s, i) => (i === 0 ? half - 4 : half + labelW + 4))
      .attr('text-anchor', (s, i) => (i === 0 ? 'end' : 'start'))
      .text((s) => `${s.label} (${totals[s.key]})`);

    const row = gRows.selectAll('g.row').data(rows, (r) => r.e).join(
      (enter) => {
        const g = enter.append('g').attr('class', 'row').attr('opacity', 0);
        g.append('rect').attr('class', 'l');
        g.append('rect').attr('class', 'r');
        g.append('text').attr('class', 'name label-strong').attr('text-anchor', 'middle').attr('dy', '0.35em');
        g.append('text').attr('class', 'lv').attr('text-anchor', 'end').attr('dy', '0.35em');
        g.append('text').attr('class', 'rv').attr('dy', '0.35em');
        return g;
      },
      (u) => u,
      (exit) => exit.transition(t).attr('opacity', 0).remove()
    );
    const bh = band.bandwidth();
    row.transition(t).attr('opacity', 1).attr('transform', (r) => `translate(0,${band(r.e)})`);
    row.select('.name').attr('x', half + labelW / 2).attr('y', bh / 2).text((r) => mood(r.e));
    row.select('.l').attr('fill', genderColor('women')).attr('height', bh)
      .transition(t).attr('x', (r) => half - x(r.woman)).attr('width', (r) => x(r.woman));
    row.select('.r').attr('fill', genderColor('men')).attr('height', bh).attr('x', half + labelW)
      .transition(t).attr('width', (r) => x(r.man));
    row.select('.lv').attr('y', bh / 2).transition(t).attr('x', (r) => half - x(r.woman) - 4).text((r) => (r.woman ? pct(r.woman) : ''));
    row.select('.rv').attr('y', bh / 2).transition(t).attr('x', (r) => half + labelW + x(r.man) + 4).text((r) => (r.man ? pct(r.man) : ''));
    last = ads;
  }

  layout();
  new ResizeObserver(() => { layout(); if (last) render(last, false); }).observe(container);
  return { update: (ads) => render(ads, true) };
}
