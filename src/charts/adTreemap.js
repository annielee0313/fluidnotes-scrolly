// Who appears in the ads (subject) inside who the ad targets, for one era.
// One treemap: target groups (women / men / unisex) → subject cells.
import * as d3 from 'd3';
import { GENDERS, SUBJECTS, subjectColor, token, duration, GENDER_LABEL, SUBJECT_LABEL } from '../lib/tokens.js';

export function createAdTreemap(container, { onSelect } = {}) {
  const svg = d3.select(container).append('svg').attr('role', 'img');
  const gGroups = svg.append('g');
  const gCells = svg.append('g');
  let w = 0, h = 0, last = null;

  function layout() {
    const r = container.getBoundingClientRect();
    w = Math.max(260, r.width); h = Math.max(220, r.height);
    svg.attr('viewBox', `0 0 ${w} ${h}`);
  }

  function render({ ads, highlight = null, selected = null }, animate = true) {
    const t = svg.transition().duration(animate ? duration() : 0).ease(d3.easeCubicInOut);
    const children = GENDERS.map((target) => ({
      name: target,
      children: SUBJECTS.map((subject) => ({
        name: subject, target, subject,
        value: ads.filter((a) => a.target === target && a.subject === subject).length,
      })).filter((c) => c.value),
    })).filter((g) => g.children.length);

    const root = d3.hierarchy({ name: 'ads', children }).sum((d) => d.value || 0)
      .sort((a, b) => b.value - a.value);
    d3.treemap().size([w, h]).paddingOuter(0).paddingTop(22).paddingInner(3).round(true)(root);

    svg.attr('aria-label', children.map((g) =>
      `Ads targeting ${g.name}: ${g.children.map((c) => `${c.value} ${SUBJECT_LABEL[c.name]}`).join(', ')}`).join('. '));

    gGroups.selectAll('text').data(root.children || [], (d) => d.data.name).join('text')
      .attr('class', 'label-strong')
      .transition(t)
      .attr('x', (d) => d.x0 + 2).attr('y', (d) => d.y0 + 14)
      .text((d) => {
        const wd = d.x1 - d.x0;
        if (wd < 40) return d.value;
        if (wd < 130) return `${GENDER_LABEL[d.data.name]} · ${d.value}`;
        return `Targets ${GENDER_LABEL[d.data.name].toLowerCase()} · ${d.value}`;
      });

    const isHi = (d) => !highlight ||
      ((!highlight.target || highlight.target === d.data.target) && (!highlight.subject || highlight.subject === d.data.subject));
    const isSel = (d) => selected && selected.target === d.data.target && selected.subject === d.data.subject;

    const cells = gCells.selectAll('g.cell').data(root.leaves(), (d) => `${d.data.target}-${d.data.subject}`).join(
      (enter) => {
        const g = enter.append('g').attr('class', 'cell').attr('opacity', 0)
          .attr('transform', (d) => `translate(${d.x0},${d.y0})`)
          .style('cursor', onSelect ? 'pointer' : null)
          .attr('tabindex', onSelect ? 0 : null)
          .on('click', (_, d) => onSelect?.({ target: d.data.target, subject: d.data.subject }))
          .on('keydown', (ev, d) => { if (ev.key === 'Enter') onSelect?.({ target: d.data.target, subject: d.data.subject }); });
        g.append('rect').attr('rx', 2);
        g.append('text').attr('class', 'cell-label').attr('x', 6).attr('y', 16);
        g.append('text').attr('class', 'cell-count').attr('x', 6).attr('y', 32);
        return g;
      },
      (update) => update,
      (exit) => exit.transition(t).attr('opacity', 0).remove()
    );
    cells.transition(t)
      .attr('transform', (d) => `translate(${d.x0},${d.y0})`)
      .attr('opacity', (d) => (isHi(d) ? 1 : 0.25));
    cells.select('rect')
      .attr('fill', (d) => subjectColor(d.data.subject))
      .attr('stroke', (d) => (isSel(d) ? token('--color-accent') : 'none')).attr('stroke-width', 2)
      .transition(t)
      .attr('width', (d) => Math.max(0, d.x1 - d.x0)).attr('height', (d) => Math.max(0, d.y1 - d.y0));
    const fits = (d) => d.x1 - d.x0 > 70 && d.y1 - d.y0 > 38;
    // pick ink or background colour for legible text on each cell
    const ink = (d) => (d3.hsl(subjectColor(d.data.subject)).l < 0.55 ? token('--color-bg') : token('--color-ink'));
    cells.select('.cell-label').text((d) => (fits(d) ? SUBJECT_LABEL[d.data.subject] : ''))
      .style('fill', ink);
    cells.select('.cell-count').text((d) => (d.x1 - d.x0 > 24 && d.y1 - d.y0 > 38 ? d.value : ''))
      .style('fill', ink).style('font-weight', 650);
    last = { ads, highlight, selected };
  }

  layout();
  new ResizeObserver(() => { layout(); if (last) render(last, false); }).observe(container);
  return { update: (s) => render(s, true) };
}
