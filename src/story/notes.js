// Chapter 2 controller. One sticky figure holds four views and each step
// picks one: top-10 bars, note trend lines, the women/men gap, a dot plot.
import { createNoteBars } from '../charts/noteBars.js';
import { createLineChart } from '../charts/lineChart.js';
import { createDotPlot } from '../charts/dotPlot.js';
import { topNotes, perfumeCounts, noteShareByDecade, noteSharesByLabel, familyGap, titleCase } from '../lib/data.js';
import { GENDER_LABEL, token } from '../lib/tokens.js';

export function setupNotes(data) {
  const root = document.querySelector('[data-chapter="notes"]');
  const bind = (k) => root.querySelector(`[data-bind="${k}"]`);
  const view = (k) => root.querySelector(`[data-view="${k}"].panel-view`);
  const charts = {
    bars: createNoteBars(view('bars')),
    lines: createLineChart(view('lines')),
    gap: createLineChart(view('gap')),
    dots: createDotPlot(view('dots')),
  };

  function show(k) {
    root.querySelectorAll('.panel-view').forEach((el) => el.classList.toggle('is-visible', el.dataset.view === k));
    bind('notes-legend').style.display = k === 'lines' || k === 'gap' ? 'none' : '';
  }

  const views = {
    bars(ds) {
      const start = +ds.start, end = +ds.end, gender = ds.gender || 'all';
      charts.bars.update({ rows: topNotes(data.notes, { start, end, gender }), gender, perfumes: perfumeCounts(data.notes, start, end) });
      bind('notes-title').textContent = gender === 'all' ? 'Top 10 notes, all perfumes' : `Top 10 notes in ${GENDER_LABEL[gender].toLowerCase()}’s perfumes`;
      bind('notes-period').textContent = start === end ? String(start) : `${start}–${end}`;
      bind('notes-note').textContent = 'Bar length: share of perfumes in the period that contain the note. Dot: note family. Before 1970, years are grouped by decade.';
    },
    lines(ds) {
      const gender = ds.gender || 'women';
      const names = ds.notes.split(',');
      const series = names.map((n, i) => ({
        key: n, label: titleCase(n), color: token(`--color-series-${i + 1}`),
        values: noteShareByDecade(data.notes, n, gender, { minPerfumes: 15 }),
      }));
      charts.lines.update({
        series, xDomain: [1900, 2020], yTitle: `Share of ${GENDER_LABEL[gender].toLowerCase()}’s perfumes containing the note`,
        highlight: ds.highlight ? ds.highlight.split(',').map(Number) : null,
        ariaLabel: `Share of ${gender}'s perfumes with ${names.join(', ')} by decade`,
      });
      bind('notes-title').textContent = `Notes in ${GENDER_LABEL[gender].toLowerCase()}’s perfumes, by decade`;
      bind('notes-period').textContent = names.map(titleCase).join(', ');
      bind('notes-note').textContent = 'Decades with fewer than 15 perfumes for this label are left out, and early decades rest on small samples.';
    },
    gap() {
      const pairs = [['women', 'men', 'Women vs men', token('--color-series-1'), null], ['women', 'unisex', 'Women vs unisex', token('--color-series-2'), null], ['men', 'unisex', 'Men vs unisex', token('--color-series-3'), '4 3']];
      const series = pairs.map(([a, b, label, color, dash]) => ({ key: `${a}-${b}`, label, color, dash, values: familyGap(data.categoryShare, a, b, { from: 1940 }) }));
      charts.gap.update({
        series, xDomain: [1940, 2020], yMax: 0.5, yTitle: 'Difference in note-family mix',
        ariaLabel: 'Difference in note-family mix between labels by decade',
      });
      bind('notes-title').textContent = 'How different are the labels’ scents?';
      bind('notes-period').textContent = 'Note families, by decade';
      bind('notes-note').textContent = 'Difference = share of note mentions that would have to change family to make two labels’ mixes identical (0% same, 100% nothing shared). Decades with under 100 note mentions per label are left out.';
    },
    dots(ds) {
      const start = +ds.start, end = +ds.end;
      const names = topNotes(data.notes, { start, end, limit: 12 }).map((r) => r.name);
      ['lavender', 'vetiver'].forEach((n) => { if (!names.includes(n)) names.push(n); });
      const rows = noteSharesByLabel(data.notes, start, end, names)
        .sort((a, b) => (b.women - b.men) - (a.women - a.men));
      charts.dots.update(rows);
      bind('notes-title').textContent = 'Share of each label’s perfumes containing the note';
      bind('notes-period').textContent = `${start}–${end}`;
      bind('notes-note').textContent = 'Sorted from most “women’s” (top) to most “men’s” (bottom).';
    },
  };

  return {
    onStep(el) {
      const k = el.dataset.view || 'bars';
      show(k);
      views[k](el.dataset);
    },
  };
}

