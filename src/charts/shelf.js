// "Two shelves": the same bottles sorted the store's way (by gender label)
// or the niche brand's way (by scent family). Bottles are always filled with
// their label colour, so on the scent shelves you can see the labels mix.
import * as d3 from 'd3';
import { GENDERS, GENDER_LABEL, genderColor, duration, token } from '../lib/tokens.js';

export function createShelf(container) {
  const svg = d3.select(container).append('svg').attr('role', 'img');
  const gShelves = svg.append('g');
  const gBottles = svg.append('g');
  const gNote = svg.append('g');
  const tip = d3.select('.tooltip');
  let w = 0, h = 0, last = null;

  function layout() {
    const r = container.getBoundingClientRect();
    w = Math.max(260, r.width); h = Math.max(240, r.height);
    svg.attr('viewBox', `0 0 ${w} ${h}`);
  }

  /**
   * state: { items, families, mode: 'label' | 'scent', highlight, moveTo }
   * highlight: an item's `highlight` id to ring; moveTo: shelve that item under another label
   */
  function render({ items, families, mode = 'label', highlight = null, moveTo = null }, animate = true) {
    const shelfOf = (i) => (moveTo && i.highlight === highlight ? moveTo : i.label);
    const t = svg.transition().duration(animate ? duration() * 1.4 : 0).ease(d3.easeCubicInOut);
    const groups = mode === 'label'
      ? GENDERS.map((g) => ({ key: g, label: `For ${GENDER_LABEL[g].toLowerCase()}`, items: items.filter((i) => shelfOf(i) === g) }))
      : families.map((f) => ({ key: f, label: f, items: items.filter((i) => i.family === f) })).filter((g) => g.items.length);
    const narrow = w < 520;
    const labelW = narrow ? 0 : Math.min(120, w * 0.2);
    const rowH = h / groups.length;
    const maxPer = d3.max(groups, (g) => g.items.length);
    const slot = Math.min((w - labelW) / maxPer, rowH * 0.5);
    const bw = slot * 0.62;
    const bh = Math.min(rowH * (narrow ? 0.5 : 0.62), bw * 2.6);

    const placed = groups.flatMap((g, gi) => g.items
      .slice().sort((a, b) => GENDERS.indexOf(a.label) - GENDERS.indexOf(b.label) || b.ratings - a.ratings)
      .map((it, i) => ({ ...it, x: labelW + i * slot + (slot - bw) / 2, base: (gi + 1) * rowH - 6 })));

    svg.attr('aria-label', groups.map((g) => `${g.label}: ${g.items.length} bottles (${
      GENDERS.map((x) => `${g.items.filter((i) => i.label === x).length} ${x}`).join(', ')})`).join('. '));

    const shelves = gShelves.selectAll('g.shelf').data(groups, (g) => `${mode}-${g.key}`).join(
      (enter) => {
        const g = enter.append('g').attr('class', 'shelf').attr('opacity', 0);
        g.append('line');
        g.append('text').attr('class', 'label-strong');
        return g;
      },
      (u) => u,
      (exit) => exit.transition(t).attr('opacity', 0).remove()
    );
    shelves.transition(t).attr('opacity', 1);
    shelves.select('line').attr('stroke', token('--color-ink')).attr('stroke-width', 2)
      .attr('x1', 0).attr('x2', w).attr('y1', (g, i) => (i + 1) * rowH - 5).attr('y2', (g, i) => (i + 1) * rowH - 5);
    shelves.select('text')
      .attr('x', 0).attr('y', (g, i) => (narrow ? i * rowH + 14 : (i + 1) * rowH - 12))
      .text((g) => `${g.label} · ${g.items.length}`);

    const bottles = gBottles.selectAll('g.bottle').data(placed, (d) => `${d.brand}-${d.name}`).join(
      (enter) => {
        const g = enter.append('g').attr('class', 'bottle').attr('tabindex', 0)
          .attr('transform', (d) => `translate(${d.x},${d.base})`)
          .on('pointerenter', (ev, d) => tip.classed('is-visible', true)
            .html(`<strong>${d.name}</strong> · ${d.brand}, ${d.year}<br>Sold for ${d.label} · smells ${d.accord}`))
          .on('pointermove', (ev) => tip.style('left', `${ev.clientX + 12}px`).style('top', `${ev.clientY + 12}px`))
          .on('pointerleave', () => tip.classed('is-visible', false));
        g.append('rect').attr('class', 'cap');
        g.append('rect').attr('class', 'body');
        g.append('rect').attr('class', 'ring').attr('fill', 'none');
        g.append('title');
        return g;
      }
    );
    bottles.select('title').text((d) => `${d.name}, ${d.brand} (${d.year}): sold for ${d.label}, smells ${d.accord}`);
    bottles.select('.body').attr('fill', (d) => genderColor(d.label)).attr('rx', bw * 0.18)
      .transition(t).attr('x', 0).attr('y', -bh).attr('width', bw).attr('height', bh);
    bottles.select('.cap').attr('fill', token('--color-ink'))
      .transition(t).attr('x', bw * 0.3).attr('y', -bh - bh * 0.18).attr('width', bw * 0.4).attr('height', bh * 0.2);
    const isHi = (d) => highlight && d.highlight === highlight;
    bottles.select('.ring').attr('stroke', token('--color-accent')).attr('stroke-width', 2).attr('rx', 4)
      .transition(t).attr('x', -4).attr('y', -bh * 1.18 - 4).attr('width', bw + 8).attr('height', bh * 1.18 + 8)
      .attr('opacity', (d) => (isHi(d) ? 1 : 0));
    bottles.transition(t).delay((d, i) => (animate ? i * 6 : 0))
      .attr('transform', (d) => `translate(${d.x},${d.base})`)
      .attr('opacity', (d) => (highlight && !isHi(d) ? 0.35 : 1));

    // annotate the highlighted bottle
    const hi = placed.find(isHi);
    const note = gNote.selectAll('text').data(hi ? [hi] : []).join('text').attr('class', 'label-strong halo');
    note.attr('text-anchor', (d) => (d.x > w * 0.6 ? 'end' : 'start'))
      .attr('x', (d) => (d.x > w * 0.6 ? d.x - 8 : d.x + bw + 8)).attr('y', (d) => d.base - bh * 0.5)
      .text((d) => (moveTo ? `${d.name}: unisex, shelved for ${moveTo}` : `${d.name} (${d.year}), “for a man or a woman”`));

    last = { items, families, mode, highlight, moveTo };
  }

  layout();
  new ResizeObserver(() => { layout(); if (last) render(last, false); }).observe(container);
  return { update: (s) => render(s, true) };
}
