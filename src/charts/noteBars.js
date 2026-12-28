// Top-10 notes as horizontal bars that re-sort as the period changes.
// Bar length = share of perfumes in the period that contain the note,
// split into gender segments (or a single gender when filtered).
import * as d3 from 'd3';
import { GENDERS, genderColor, duration } from '../lib/tokens.js';
import { titleCase, pct } from '../lib/data.js';
import { t as tr, scent, listSep } from '../i18n/index.js';

export function createNoteBars(container, { onSelect } = {}) {
  const svg = d3.select(container).append('svg').attr('role', 'img');
  const gRows = svg.append('g');
  const empty = svg.append('text').attr('class', 'label-strong').attr('text-anchor', 'middle');
  const x = d3.scaleLinear();
  let w = 0, h = 0, last = null, selected = null;

  function layout() {
    const r = container.getBoundingClientRect();
    w = Math.max(280, r.width); h = Math.max(220, r.height);
    svg.attr('viewBox', `0 0 ${w} ${h}`);
  }

  function render({ rows, gender = 'all', perfumes }, animate = true) {
    const labelW = Math.min(150, w * 0.34);
    const valueW = 40;
    const t = svg.transition().duration(animate ? duration() : 0).ease(d3.easeCubicInOut);
    const denom = gender === 'all' ? perfumes.women + perfumes.men + perfumes.unisex : perfumes[gender];
    const keys = gender === 'all' ? GENDERS : [gender];
    const data = rows.map((r) => {
      let acc = 0;
      const segs = keys.map((k) => {
        const v = denom ? r[k] / denom : 0;
        const s = { key: k, x0: acc, x1: acc + v };
        acc += v;
        return s;
      });
      return { ...r, segs, share: acc };
    });
    x.domain([0, Math.max(0.05, d3.max(data, (d) => d.share) || 0)]).range([0, w - labelW - valueW]);
    const band = d3.scaleBand().domain(data.map((d) => d.name)).range([0, h]).paddingInner(0.28);
    const bh = Math.min(28, band.bandwidth());

    svg.attr('aria-label', tr('Top notes: {list}', { list: data.map((d) => `${scent(d.name)} ${pct(d.share)}`).join(listSep) }));
    empty.attr('x', w / 2).attr('y', h / 2).text(data.length ? '' : tr('No notes match these filters'));

    const row = gRows.selectAll('g.bar-row').data(data, (d) => d.name).join(
      (enter) => {
        const g = enter.append('g').attr('class', 'bar-row').attr('opacity', 0)
          .attr('transform', `translate(0,${h})`)
          .attr('tabindex', onSelect ? 0 : null)
          .on('click', (_, d) => select(d.name))
          .on('keydown', (ev, d) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); select(d.name); } });
        g.append('rect').attr('class', 'row-bg').attr('rx', 4); // hover / selected background
        g.append('text').attr('class', 'bar-label').attr('dy', '0.35em');
        g.append('g').attr('class', 'segs');
        g.append('text').attr('class', 'bar-value').attr('dy', '0.35em');
        return g;
      },
      (update) => update,
      (exit) => exit.transition(t).attr('opacity', 0).remove()
    );
    row.classed('is-selected', (d) => d.name === selected)
      .transition(t).attr('opacity', 1)
      .attr('transform', (d) => `translate(0,${band(d.name) + band.bandwidth() / 2})`);
    // full row, a little wider than the text so the label isn't flush with the edge
    const rowH = band.step() - 4;
    row.select('.row-bg').attr('x', -8).attr('width', w + 16).attr('y', -rowH / 2).attr('height', rowH);
    row.select('.bar-label').attr('x', 0).text((d) => scent(titleCase(d.name)))
      .each(function () { truncate(this, labelW - 8); });
    row.select('.segs').attr('transform', `translate(${labelW},0)`)
      .selectAll('rect').data((d) => d.segs, (s) => s.key).join('rect')
      .attr('y', -bh / 2).attr('height', bh).attr('fill', (s) => genderColor(s.key))
      .transition(t).attr('x', (s) => x(s.x0)).attr('width', (s) => Math.max(0, x(s.x1) - x(s.x0)));
    row.select('.bar-value').transition(t)
      .attr('x', (d) => labelW + x(d.share) + 6).text((d) => pct(d.share));

    last = { rows, gender, perfumes };
  }

  function select(name) {
    selected = selected === name ? null : name;
    gRows.selectAll('g.bar-row').classed('is-selected', (d) => d.name === selected);
    onSelect?.(selected);
  }

  layout();
  new ResizeObserver(() => { layout(); if (last) render(last, false); }).observe(container);
  return {
    update: (state) => render(state, true),
    setSelected(name) { selected = name; gRows.selectAll('g.bar-row').classed('is-selected', (d) => d.name === selected); },
  };
}

function truncate(node, max) {
  let txt = node.textContent;
  while (txt.length > 3 && node.getComputedTextLength() > max) {
    txt = txt.slice(0, -1);
    node.textContent = `${txt}…`;
  }
}
