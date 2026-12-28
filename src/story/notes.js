// Chapter 3 controller (what the labels smell like). One sticky figure holds
// five views and each step picks one: a perfume's note pyramid, the top
// accords re-ranking by era and label, which way each accord leans, a few
// note trend lines, and how voters read each label (perceived gender).
import { createPyramid } from '../charts/pyramid.js';
import { createAccordRank, leanShade } from '../charts/accordRank.js';
import { createAccordLean } from '../charts/accordLean.js';
import { createLineChart } from '../charts/lineChart.js';
import { createPerceivedBars } from '../charts/perceivedBars.js';
import { noteShareByDecade, titleCase } from '../lib/data.js';
import { GENDERS, GENDER_LABEL, genderColor, token } from '../lib/tokens.js';
import { t, isZh, scent, period, listSep } from '../i18n/index.js';

// "women’s perfumes", but "unisex perfumes"
const whose = (g) => (g === 'unisex' ? (isZh ? GENDER_LABEL.unisex : 'unisex') : t(`${g}’s`));

const LEAN_ACCORDS = ['sweet', 'fruity', 'vanilla', 'floral', 'white floral', 'rose', 'powdery', 'green', 'musky', 'amber', 'citrus', 'lavender', 'leather', 'warm spicy', 'woody', 'fresh spicy', 'aromatic'];

export function setupNotes(data) {
  const root = document.querySelector('[data-chapter="notes"]');
  const acc = data.accords;
  const bind = (k) => root.querySelector(`[data-bind="${k}"]`);
  const view = (k) => root.querySelector(`[data-view="${k}"].panel-view`);
  const charts = {
    pyramid: createPyramid(view('pyramid'), acc.pyramid),
    rank: createAccordRank(view('rank'), acc),
    lean: createAccordLean(view('lean'), acc),
    lines: createLineChart(view('lines')),
    perceived: createPerceivedBars(view('perceived')),
  };
  const eraIndex = (label) => Math.max(0, acc.eras.findIndex((e) => e.label === label || String(e.start) === String(label)));

  // rank controls: label buttons and era chips; the steps set them, readers can change them
  const controls = bind('rank-controls');
  controls.innerHTML = `
    <div class="seg" role="group" aria-label="${t('Label')}">${GENDERS.map((g) => `<button type="button" data-g="${g}" aria-pressed="false">${GENDER_LABEL[g]}</button>`).join('')}</div>
    <div class="shade-key"><span data-key="low"></span>${[0.2, 0.35, 0.5, 0.65, 0.8].map((s) => `<i style="opacity:${leanShade(s)}"></i>`).join('')}<span data-key="high"></span></div>
    <div class="seg seg--eras" role="group" aria-label="${t('Era')}">${acc.eras.map((e, i) => `<button type="button" data-era="${i}" aria-pressed="false">${period(e.label)}</button>`).join('')}</div>`;
  let rank = { gender: 'women', era: 0, compare: null, highlight: null };
  function drawRank() {
    controls.querySelectorAll('[data-g]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.g === rank.gender)));
    controls.querySelectorAll('[data-era]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.era === rank.era)));
    // what the bars' shades mean; unisex bars are one solid colour
    const key = controls.querySelector('.shade-key');
    key.classList.toggle('is-off', rank.gender === 'unisex');
    if (rank.gender !== 'unisex') {
      key.style.setProperty('--shade', genderColor(rank.gender));
      key.querySelector('[data-key="low"]').textContent = t('More in {label}', { label: whose(rank.gender === 'women' ? 'men' : 'women') });
      key.querySelector('[data-key="high"]').textContent = t('More in {label}', { label: whose(rank.gender) });
    }
    charts.rank.update(rank);
    const label = whose(rank.gender);
    bind('notes-title').textContent = t('What {label} perfumes smell like: top 10 accords', { label });
    bind('notes-period').textContent = period(acc.eras[rank.era].label);
  }
  controls.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.g) rank = { ...rank, gender: b.dataset.g, compare: rank.compare && { ...rank.compare, gender: rank.compare.gender === rank.gender ? b.dataset.g : rank.compare.gender } };
    if (b.dataset.era) rank = { ...rank, era: +b.dataset.era };
    rank.highlight = null; // the step's emphasis no longer applies once readers explore
    drawRank();
  });

  function show(k) {
    root.querySelectorAll('.panel-view').forEach((el) => el.classList.toggle('is-visible', el.dataset.view === k));
    controls.hidden = k !== 'rank';
  }

  const views = {
    pyramid() {
      const p = acc.pyramid;
      bind('notes-title').textContent = t('Anatomy of a perfume');
      bind('notes-period').textContent = p ? `${p.name}, ${p.year}` : '';
    },
    rank(ds) {
      const gender = ds.gender || 'women';
      rank = {
        gender, era: eraIndex(ds.era || acc.eras[0].label),
        compare: ds.compareEra || ds.compareGender ? { gender: ds.compareGender || gender, era: eraIndex(ds.compareEra || ds.era) } : null,
        highlight: ds.hi ? ds.hi.split(',') : null,
      };
      drawRank();
    },
    lean(ds) {
      const from = eraIndex(ds.from || '1970–89'), to = eraIndex(ds.to || acc.eras.at(-1).label);
      charts.lean.update({ names: LEAN_ACCORDS, from, to, highlight: ds.hi ? ds.hi.split(',') : null });
      bind('notes-title').textContent = t('Which way each accord leans');
      bind('notes-period').textContent = `${acc.eras[from].label} → ${acc.eras[to].label}`;
    },
    lines(ds) {
      const gender = ds.gender || 'women';
      const names = ds.notes.split(',');
      const series = names.map((n, i) => ({
        key: n, label: scent(titleCase(n)), color: token(`--color-series-${i + 1}`),
        values: noteShareByDecade(data.notes, n, gender, { from: 1950, minPerfumes: 100 }),
      }));
      charts.lines.update({
        series, xDomain: [1950, 2020], yTitle: t('Share of {label} perfumes containing the note', { label: whose(gender) }),
        ariaLabel: `${t('Notes in {label} perfumes, by decade', { label: whose(gender) })}: ${names.map(scent).join(listSep)}`,
      });
      bind('notes-title').textContent = t('Notes in {label} perfumes, by decade', { label: whose(gender) });
      bind('notes-period').textContent = ds.big ? t(ds.big) : names.map((n) => scent(titleCase(n))).join(listSep);
    },
    perceived() {
      const p = data.perceived;
      if (!p) return;
      const LABEL = { women: t('For women'), unisex: t('Unisex'), men: t('For men') };
      const groups = [
        { title: t('Every perfume, by label'), rows: ['women', 'unisex', 'men'].map((g) => ({ key: g, label: LABEL[g], ...p.byLabel[g] })) },
        { title: t('Unisex perfumes, by release years'), rows: p.byPeriod.unisex.filter((r) => r.n >= 100).map((r) => ({ key: `u-${r.start}`, ...r, label: period(r.label) })) },
      ];
      charts.perceived.update(groups);
      bind('notes-title').textContent = t('How voters read each label');
      bind('notes-period').textContent = t('Label vs. smell');
    },
  };

  return {
    onStep(el) {
      const k = el.dataset.view || 'rank';
      show(k);
      views[k](el.dataset);
    },
  };
}
