// Chapter 2 controller: top-10 notes for the period/gender in each step.
import { createNoteBars } from '../charts/noteBars.js';
import { topNotes, perfumeCounts } from '../lib/data.js';
import { GENDER_LABEL } from '../lib/tokens.js';

export function setupNotes(data) {
  const root = document.querySelector('[data-chapter="notes"]');
  const bars = createNoteBars(root.querySelector('[data-chart="notes-story"]'));
  const title = root.querySelector('[data-bind="notes-title"]');
  const period = root.querySelector('[data-bind="notes-period"]');

  return {
    onStep(el) {
      const start = +el.dataset.start;
      const end = +el.dataset.end;
      const gender = el.dataset.gender || 'all';
      const rows = topNotes(data.notes, { start, end, gender });
      bars.update({ rows, gender, perfumes: perfumeCounts(data.notes, start, end) });
      title.textContent = gender === 'all' ? 'Top 10 notes, all perfumes' : `Top 10 notes in ${GENDER_LABEL[gender].toLowerCase()}’s perfumes`;
      period.textContent = start === end ? String(start) : `${start}–${end}`;
    },
  };
}
