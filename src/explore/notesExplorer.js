// Explore: top-10 notes for any year, filterable; click a note for its trend.
import { createNoteBars } from '../charts/noteBars.js';
import { createNoteTrend } from '../charts/noteTrend.js';
import { topNotes, perfumeCounts, periodFor, noteTrend, titleCase } from '../lib/data.js';
import { bindSeg } from './controls.js';
import { t, scent, period } from '../i18n/index.js';

export function setupNotesExplorer(data) {
  const state = { year: 2000, gender: 'all', layer: 'any', category: 'all', search: '', note: null };
  const wrap = document.querySelector('.explore-notes');
  const detail = wrap.querySelector('.note-detail');
  const periodEl = document.querySelector('[data-bind="explore-period"]');
  const slider = document.getElementById('year-slider');
  const catSelect = document.getElementById('cat-select');

  catSelect.insertAdjacentHTML('beforeend', data.categories.map((c) => `<option value="${c.name}">${t(c.name)}</option>`).join(''));

  const bars = createNoteBars(wrap.querySelector('[data-chart="notes-explore"]'), {
    onSelect(name) { state.note = name; renderDetail(); },
  });
  const trend = createNoteTrend(detail.querySelector('[data-chart="note-trend"]'));

  function render() {
    const p = periodFor(state.year);
    periodEl.textContent = period(p.label);
    const rows = topNotes(data.notes, { start: p.start, end: p.end, ...state });
    bars.update({ rows, gender: state.gender, perfumes: perfumeCounts(data.notes, p.start, p.end) });
  }
  function renderDetail() {
    const on = Boolean(state.note);
    detail.hidden = !on;
    wrap.classList.toggle('has-detail', on);
    if (!on) return;
    detail.querySelector('[data-bind="note-name"]').textContent = scent(titleCase(state.note));
    // wait a frame so the panel has a size before drawing
    requestAnimationFrame(() => trend.update(noteTrend(data.notes, state.note)));
  }

  slider.addEventListener('input', () => { state.year = +slider.value; render(); });
  bindSeg('gender', (v) => { state.gender = v; render(); });
  bindSeg('layer', (v) => { state.layer = v; render(); });
  catSelect.addEventListener('change', () => { state.category = catSelect.value; render(); });
  document.getElementById('note-search').addEventListener('input', (ev) => { state.search = ev.target.value; render(); });

  render();
}
