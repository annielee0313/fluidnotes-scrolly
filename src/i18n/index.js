// Language switch: English (default) or Traditional Chinese for Taiwan.
// The choice comes from ?lang=zh in the address, then from the last choice made.
// Words live in story.zh.js (the essay) and terms.zh.js (charts, interface,
// scent names). Anything without a translation shows in English.
import { STORY } from './story.zh.js';
import { UI, MILESTONES, MILESTONES_SHORT, SCENTS, MOODS, DATA_NOTES } from './terms.zh.js';

function pickLang() {
  const asked = new URLSearchParams(location.search).get('lang');
  let saved = null;
  try {
    if (asked === 'zh' || asked === 'en') localStorage.setItem('lang', asked);
    saved = localStorage.getItem('lang');
  } catch { /* storage blocked: the address still works */ }
  return (asked || saved) === 'zh' ? 'zh' : 'en';
}
export const lang = pickLang();
export const isZh = lang === 'zh';

/** interface text; {name} placeholders are filled from vars */
export const t = (key, vars = {}) =>
  ((isZh && UI[key]) || key).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
/** an accord or note name, whatever its capitals */
export const scent = (name) => (isZh && SCENTS[name.toLowerCase()]) || name;
/** an ad tag: mood, emotion, expression, interaction */
export const mood = (word) => (isZh && (MOODS[word.toLowerCase()] || UI[word])) || word;
/** { title, subtitle } of a gender history milestone */
export const milestone = (m) => {
  const zh = isZh && MILESTONES[m.title];
  return zh ? { title: zh[0], subtitle: zh[1] } : { title: m.title, subtitle: m.subtitle };
};
export const milestoneShort = (m) => (isZh && MILESTONES_SHORT[m.title]) || null;
/** "1950s" → "1950 年代"; other labels go through t() */
export const period = (label) => (isZh && /^\d{4}s$/.test(label) ? `${label.slice(0, 4)} 年代` : t(label));
export const listSep = isZh ? '、' : ', ';
export const dataNotes = isZh ? DATA_NOTES : [];

// same shape as the English column of story.zh.js
const norm = (html) => html.replace(/<span data-stat="([^"]+)">[^<]*<\/span>/g, '{$1}').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const fill = (html) => html.replace(/\{([^}]+)\}/g, '<span data-stat="$1">–</span>');

const FONTS = 'https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@400;500&family=Noto+Serif+TC:wght@400;500&display=swap';

/** put the page's own text into the chosen language; run before anything reads the page */
export function applyLanguage() {
  document.querySelectorAll('[data-lang]').forEach((a) => {
    const url = new URL(location.href);
    url.searchParams.set('lang', a.dataset.lang);
    url.hash = 'lede'; // come back to the title page, not the cover
    a.href = url.href;
    if (a.dataset.lang === lang) a.setAttribute('aria-current', 'true');
  });
  if (!isZh) return;

  document.documentElement.lang = 'zh-Hant-TW';
  document.head.insertAdjacentHTML('beforeend', `<link rel="stylesheet" href="${FONTS}">`);
  document.title = t(document.title);
  const desc = document.querySelector('meta[name="description"]');
  desc.content = t(desc.content);

  const story = new Map(STORY);
  document.querySelectorAll('p, h2, h3, h4, label, button, option, span.visually-hidden[id]').forEach((el) => {
    const zh = story.get(norm(el.innerHTML));
    if (zh) el.innerHTML = fill(zh);
    else if (import.meta.env.DEV && /[a-z]{3}/i.test(el.textContent) && !el.closest('.methods, .lede__lang, .lede__logo')) console.warn('No Chinese for:', norm(el.innerHTML));
  });
  document.querySelectorAll('[aria-label]').forEach((el) => el.setAttribute('aria-label', t(el.getAttribute('aria-label'))));
  document.querySelectorAll('[placeholder]').forEach((el) => { el.placeholder = t(el.placeholder); });
  document.querySelectorAll('[data-seg="target"] [data-value]').forEach((b) => { if (b.dataset.value !== 'all') b.textContent = t(b.dataset.value); });
  document.querySelectorAll('.sources, .methods h4, .credit').forEach((el) => { el.lang = 'en'; });
}
