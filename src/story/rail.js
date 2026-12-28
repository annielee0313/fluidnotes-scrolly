// Gender history rail: a slim strip pinned to the bottom of the screen while
// the story chapters scroll. Two tracks, like the thesis research notes:
// gender history (top) and fragrance history (bottom). The years the current
// step talks about are banded, and the milestones it names pop up in a label box
// above their dots, no hovering needed. Other dots can be hovered, focused
// or clicked: onPick(milestone, section) lets a chapter jump to that year.
import * as d3 from 'd3';
import { token } from '../lib/tokens.js';
import { t, isZh, milestone, milestoneShort } from '../i18n/index.js';

const FRAGRANCE = /chanel|ck one|calvin klein|le labo|perfume|fragrance|jicky|cologne/i;
// Added from Annie's research notes (Notion "history" page); not in milestones.json.
const EXTRA = [
  { year: 1889, title: 'Jicky (Guerlain)', subtitle: 'Said to be worn by men first, later sold to women (sources disagree)', track: 'fragrance' },
  { year: 1893, title: 'New Zealand women’s suffrage', subtitle: 'First nation to give women the vote', track: 'gender' },
  { year: 1996, title: 'Defense of Marriage Act', subtitle: 'US law defines marriage as between one man and one woman', flag: '🇺🇸', track: 'gender' },
  { year: 2015, title: 'Unisex releases overtake women’s', subtitle: 'From the release data', track: 'fragrance' },
];
// shorter lines for the pop-up labels, where the full subtitle runs long
const SHORT = {
  'Calvin Klein launches CK One': 'The first mainstream unisex fragrance',
  'Sandra Day O’Connor Appointed': 'First woman on the US Supreme Court',
};
const DOMAIN = [1885, 2026];
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function createRail(data, { onPick } = {}) {
  const items = [
    ...data.milestones.map((m) => ({ ...m, track: FRAGRANCE.test(m.title) ? 'fragrance' : 'gender' })),
    ...EXTRA,
  ].sort((a, b) => a.year - b.year);
  const eras = Object.fromEntries((data.eras || []).map((e) => [e.id, [e.start, e.end]]));

  const el = document.createElement('aside');
  el.className = 'rail';
  el.setAttribute('aria-label', t('Gender and fragrance history timeline'));
  el.innerHTML = `<div class="rail__inner"><p class="rail__caption" aria-live="polite"></p><div class="rail__chart"></div></div><div class="rail__tips" aria-live="polite"></div>`;
  document.body.append(el);
  const caption = el.querySelector('.rail__caption');
  const chart = el.querySelector('.rail__chart');
  const tips = el.querySelector('.rail__tips');
  const svg = d3.select(chart).append('svg');
  const gBand = svg.append('g'), gAxis = svg.append('g'), gDots = svg.append('g');
  const tip = d3.select('.tooltip');
  let range = null;
  let picked = [];      // [{ year, match }] the current step names; match narrows a shared year
  let section = null;   // the chapter on screen

  function render() {
    const w = chart.clientWidth, h = chart.clientHeight;
    if (!w) return;
    svg.attr('viewBox', `0 0 ${w} ${h}`);
    const labelW = w < 560 ? 0 : 72;
    const x = d3.scaleLinear().domain(DOMAIN).range([labelW + 6, w - 6]);
    const y = { gender: h * 0.28, fragrance: h * 0.62 };
    const inR = (d) => !range || (d.year >= range[0] && d.year <= range[1]);

    gBand.selectAll('rect').data(range ? [range] : []).join('rect')
      .attr('x', (r) => x(r[0])).attr('width', (r) => Math.max(3, x(r[1]) - x(r[0])))
      .attr('y', 0).attr('height', h - 12).attr('rx', 3).attr('fill', token('--color-bg-alt'));
    gAxis.selectAll('text.track').data(labelW ? ['gender', 'fragrance'] : []).join('text')
      .attr('class', 'track label').attr('x', 0).attr('y', (t) => y[t] + 4)
      .text((track) => (track === 'gender' ? t('Gender') : t('Fragrance')));
    const ticks = [1900, 1925, 1950, 1975, 2000, 2025];
    gAxis.selectAll('text.tick').data(ticks).join('text').attr('class', 'tick label')
      .attr('x', (t) => x(t)).attr('y', h - 1).attr('text-anchor', (t, i) => (i === ticks.length - 1 ? 'end' : 'middle')).text((t) => t);

    const isPicked = (d) => picked.some((p) => p.year === d.year && (!p.match || d.title.includes(p.match)));
    const canJump = (d) => onPick && section?.dataset.chapter === 'releases' && d.year >= 1900;
    gDots.selectAll('circle').data(items, (d) => d.year + d.title).join((enter) => enter.append('circle')
      .attr('tabindex', 0).attr('role', 'button')
      .on('pointerenter focus', function (ev, d) {
        const b = this.getBoundingClientRect();
        tips.classList.add('is-muted'); // the hovered dot's own tooltip takes over
        const { title, subtitle } = milestone(d);
        tip.classed('is-visible', true).html(`<strong>${d.flag ? `${d.flag} ` : ''}${d.year} · ${title}</strong>${subtitle ? `<br>${subtitle}` : ''}${canJump(d) ? `<br><em>${t('Click to see this year on the chart')}</em>` : ''}`)
          .style('left', `${Math.min(b.left, innerWidth - 260)}px`).style('top', `${b.top - 84}px`);
      })
      .on('pointerleave blur', () => { tip.classed('is-visible', false); tips.classList.remove('is-muted'); })
      .on('click keydown', (ev, d) => {
        if (ev.type === 'keydown' && ev.key !== 'Enter' && ev.key !== ' ') return;
        ev.preventDefault();
        if (canJump(d) && onPick(d, section)) { picked = [{ year: d.year, match: d.title }]; render(); }
      }))
      .attr('aria-label', (d) => `${d.year}: ${milestone(d).title}`)
      .attr('cx', (d) => x(d.year)).attr('cy', (d) => y[d.track])
      .attr('r', (d) => (inR(d) && range ? 4.5 : 3.5))
      .attr('fill', (d) => (d.track === 'gender' ? token('--color-rail-gender') : token('--color-rail-fragrance')))
      .attr('stroke', (d) => (isPicked(d) ? token('--color-bg') : 'none')).attr('stroke-width', 2)
      .attr('opacity', (d) => (isPicked(d) ? 1 : inR(d) ? (picked.length ? 0.35 : 1) : 0.25))
      .classed('is-picked', isPicked);
    gDots.selectAll('circle.is-picked').raise();

    const named = items.filter(isPicked);
    // the releases chart labels these moments on its own lines already
    showTips(section?.dataset.chapter === 'releases' ? [] : named, x, y);
    const inside = named.length ? [] : items.filter((d) => range && inR(d)); // named ones are in the pop-up
    caption.innerHTML = range
      ? `<strong>${range[0] === range[1] ? range[0] : `${range[0]}–${Math.min(range[1], 2025)}`}</strong>${inside.length ? ` · ${inside.slice(0, 3).map((d) => milestone(d).title).join(' · ')}${inside.length > 3 ? ` · ${t('+{n} more', { n: inside.length - 3 })}` : ''}` : ''}`
      : '';
  }

  /** the label box for the step's own milestones, with a line down to each dot */
  function showTips(named, x, y) {
    tips.classList.toggle('is-on', named.length > 0);
    if (!named.length) return; // keep the old text while it fades out
    const small = innerWidth < 900;
    tips.innerHTML = `<div class="rail__box">${named.map((d) => {
      const { title, subtitle } = milestone(d);
      const sub = milestoneShort(d) || (!isZh && SHORT[d.title]) || subtitle;
      return `<div class="rail__tip"><strong>${d.year} · ${esc(title)}</strong>${sub && !small ? `<span>${esc(sub)}</span>` : ''}</div>`;
    }).join('')}</div>`;
    const box = tips.firstElementChild;
    const rail = el.getBoundingClientRect(), c = chart.getBoundingClientRect();
    const xs = named.map((d) => c.left - rail.left + x(d.year));
    const mid = (Math.min(...xs) + Math.max(...xs)) / 2, bw = box.offsetWidth;
    box.style.left = `${Math.max(12, Math.min(innerWidth - bw - 12, mid - bw / 2))}px`;
    named.forEach((d, i) => {
      const line = document.createElement('i');
      line.className = 'rail__stem';
      line.style.left = `${xs[i]}px`;
      line.style.height = `${8 + c.top - rail.top + y[d.track] - 4}px`;
      tips.append(line);
    });
  }

  /** read the years a step talks about from its data attributes */
  function rangeOf(step, sec) {
    const ds = step.dataset;
    const pair = (s) => s.split(',').map(Number);
    if (ds.rail) return pair(ds.rail);
    if (ds.focus) return pair(ds.focus);
    if (ds.start && ds.end) return [+ds.start, +ds.end];
    if (ds.highlight && /^\d{4},\d{4}$/.test(ds.highlight)) return pair(ds.highlight);
    if (ds.era && eras[ds.era]) return eras[ds.era];
    if (sec?.dataset.rail) return pair(sec.dataset.rail);
    return null;
  }

  // only show while a story chapter is on screen
  const onScreen = new Set();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? onScreen.add(e.target) : onScreen.delete(e.target)));
    el.classList.toggle('is-visible', onScreen.size > 0);
    document.body.classList.toggle('has-rail', onScreen.size > 0);
  });
  // the history prelude is before 1900, so the rail waits for Part 2
  document.querySelectorAll('.scrolly:not([data-chapter="history"])').forEach((s) => io.observe(s));
  new ResizeObserver(render).observe(chart);

  return {
    onStep(step, sec) {
      section = sec;
      range = rangeOf(step, sec);
      // "1972,1973:Roe" names every 1972 milestone but only Roe in 1973
      picked = (step.dataset.milestones || '').split(',').filter(Boolean).map((s) => { const [year, match] = s.split(':'); return { year: +year, match }; });
      render();
    },
  };
}
