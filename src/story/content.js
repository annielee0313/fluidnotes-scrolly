// Fills data-driven numbers, legends and ad thumbnails into the story HTML.
import { fmt, pct, asset, familyGap } from '../lib/data.js';
import { GENDERS, SUBJECTS, GENDER_LABEL, SUBJECT_LABEL } from '../lib/tokens.js';
import { t } from '../i18n/index.js';

export function fillStats(data) {
  const byYear = new Map(data.releases.map((d) => [d.year, d]));

  const resolve = (key) => {
    const [kind, ...args] = key.split(':');
    switch (kind) {
      case 'releasesTotal': return fmt.format(Math.round(data.meta.releasesTotal / 1000) * 1000).replace(/,000$/, 'k');
      case 'perfumes': return fmt.format(data.meta.perfumes);
      case 'perfumesRounded': return `${fmt.format(Math.floor(data.meta.perfumes / 1000) * 1000)}+`;
      case 'perfumesFloor': return fmt.format(Math.floor(data.meta.perfumes / 1000) * 1000); // for "over 140,000"
      case 'ads': return fmt.format(data.meta.ads);
      case 'milestones': return fmt.format(data.meta.milestones);
      case 'accord': { // accord:NAME:GENDER:ERA → share of that label's perfumes the accord defines in the era (e.g. "2020–25")
        const a = data.accords?.accords.find((x) => x.name === args[0]);
        const e = data.accords?.eras.findIndex((x) => x.label === args[2]);
        return a && e >= 0 && a.share[args[1]][e] != null ? pct(a.share[args[1]][e]) : '–';
      }
      case 'unisexRead': { // unisexRead:ACCORD:READ → share of voted unisex perfumes with the accord that read that way
        const r = data.accords?.unisexRead[args[0]];
        return r ? pct(r[args[1]]) : '–';
      }
      case 'share': { // share:YEAR:GENDER
        const d = byYear.get(+args[0]);
        return d ? pct(d[args[1]] / d.total) : '–';
      }
      case 'note': { // note:NAME:GENDER:START:END → share of that gender's perfumes containing it
        const [name, g, s, e] = args;
        const gi = GENDERS.indexOf(g);
        const n = data.notes.notes.find((x) => x.name === name);
        let hit = 0, all = 0;
        for (const [y, arr] of Object.entries(data.notes.perfumesPerYear)) if (+y >= +s && +y <= +e) all += arr[gi];
        if (n) for (const [y, arr] of Object.entries(n.years)) if (+y >= +s && +y <= +e) hit += arr[gi];
        return all ? pct(hit / all) : '–';
      }
      case 'noteMix': { // noteMix:NAME:GENDER:START:END → share of perfumes containing NAME that carry that label
        const [name, g, s, e] = args;
        const n = data.notes.notes.find((x) => x.name === name);
        if (!n) return '–';
        const sum = [0, 0, 0];
        for (const [y, arr] of Object.entries(n.years)) if (+y >= +s && +y <= +e) GENDERS.forEach((_, i) => { sum[i] += arr[i]; });
        const all = sum[0] + sum[1] + sum[2];
        return all ? pct(sum[GENDERS.indexOf(g)] / all) : '–';
      }
      case 'perceived': { // perceived:LABEL:READ → share of that label's voted perfumes read that way
        const t = data.perceived?.byLabel[args[0]];
        return t ? pct(t[args[1]]) : '–';
      }
      case 'perceivedPeriod': { // perceivedPeriod:LABEL:START:READ
        const r = data.perceived?.byPeriod[args[0]].find((d) => d.start === +args[1]);
        return r ? pct(r[args[2]]) : '–';
      }
      case 'gap': { // gap:A:B:DECADE → difference in note-family mix
        const row = familyGap(data.categoryShare, args[0], args[1]).find((r) => r.x === +args[2]);
        return row && row.y != null ? pct(row.y) : '–';
      }
      default: return '–';
    }
  };
  document.querySelectorAll('[data-stat]').forEach((el) => { el.textContent = resolve(el.dataset.stat); });
}

export function fillLegends(data) {
  const item = (cls, label) => `<li><span class="swatch" style="background:var(${cls})"></span>${label}</li>`;
  document.querySelectorAll('[data-legend="gender"]').forEach((ul) => {
    ul.innerHTML = GENDERS.map((g) => item(`--color-${g}`, GENDER_LABEL[g])).join('');
  });
  document.querySelectorAll('[data-legend="subject"]').forEach((ul) => {
    ul.innerHTML = SUBJECTS.map((s) => item(`--color-subject-${s}`, SUBJECT_LABEL[s])).join('');
  });
}

export function adFigure(ad, { caption = true } = {}) {
  if (!ad) return '';
  return `<figure class="step__ad" style="margin:0">
    <button type="button" class="fold" data-open-ad="${ad.id}" style="--fold-color:var(--color-${ad.target});border:0;padding:0;background:none;cursor:zoom-in">
      <img src="${asset(ad.image)}" alt="${t('{name} ad, {year}', ad)}: ${ad.description.replace(/"/g, '&quot;')}" loading="lazy" />
    </button>
    ${caption ? `<figcaption>${ad.name}, ${ad.year}</figcaption>` : ''}
  </figure>`;
}

export function fillStepAds(data, openAd) {
  const byId = new Map(data.ads.map((a) => [a.id, a]));
  document.querySelectorAll('[data-ad]').forEach((el) => {
    const ad = byId.get(el.dataset.ad);
    if (!ad) console.warn('Missing ad', el.dataset.ad);
    el.outerHTML = adFigure(ad);
  });
  document.querySelectorAll('[data-ads]').forEach((el) => {
    el.innerHTML = el.dataset.ads.split(',').map((id) => {
      const ad = byId.get(id.trim());
      if (!ad) console.warn('Missing ad', id);
      return adFigure(ad);
    }).join('');
  });
  document.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-open-ad]');
    if (btn) openAd(btn.dataset.openAd);
  });
}
