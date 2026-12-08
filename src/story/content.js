// Fills data-driven numbers, legends and ad thumbnails into the story HTML.
import { fmt, pct, asset, familyGap } from '../lib/data.js';
import { GENDERS, SUBJECTS, GENDER_LABEL, SUBJECT_LABEL } from '../lib/tokens.js';

export function fillStats(data) {
  const byYear = new Map(data.releases.map((d) => [d.year, d]));
  const peak = data.releases.reduce((a, b) => (b.total > a.total ? b : a));

  const resolve = (key) => {
    const [kind, ...args] = key.split(':');
    switch (kind) {
      case 'releasesTotal': return fmt.format(Math.round(data.meta.releasesTotal / 1000) * 1000).replace(/,000$/, 'k');
      case 'perfumes': return fmt.format(data.meta.perfumes);
      case 'perfumesRounded': return `${fmt.format(Math.floor(data.meta.perfumes / 1000) * 1000)}+`;
      case 'ads': return fmt.format(data.meta.ads);
      case 'milestones': return fmt.format(data.meta.milestones);
      case 'peak': return args[0] === 'year' ? String(peak.year) : fmt.format(peak.total);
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
      case 'sites': { // sites:all | sites:retailer:checked | sites:retailer:gendered
        const list = data.shelfSites || [];
        if (args[0] === 'all') return String(list.length);
        const g = list.filter((x) => x.group === args[0]);
        if (args[1] === 'checked') return String(g.filter((x) => x.nav !== 'unverified').length);
        if (args[1] === 'gendered') return String(g.filter((x) => x.nav === 'yes' || x.nav === 'coded').length);
        return String(g.length);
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
  document.querySelectorAll('[data-legend="region"]').forEach((ul) => {
    ul.innerHTML = [['West', 'west'], ['East Asia', 'east-asia'], ['Southeast Asia', 'se-asia']]
      .map(([label, k]) => `<li><span class="swatch" style="background:var(--color-region-${k});border-radius:50%"></span>${label}</li>`).join('');
  });
  document.querySelectorAll('[data-legend="category"]').forEach((ul) => {
    ul.innerHTML = data.categories.map((c) => item(`--cat-${c.name.toLowerCase()}`, c.name)).join('');
  });
}

export function adFigure(ad, { caption = true } = {}) {
  if (!ad) return '';
  return `<figure class="step__ad" style="margin:0">
    <button type="button" class="fold" data-open-ad="${ad.id}" style="--fold-color:var(--color-${ad.target});border:0;padding:0;background:none;cursor:zoom-in;width:100%">
      <img src="${asset(ad.image)}" alt="${ad.name} ad, ${ad.year}: ${ad.description.replace(/"/g, '&quot;')}" loading="lazy" />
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
