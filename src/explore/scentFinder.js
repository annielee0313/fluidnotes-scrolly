// Closing interactive: a blind scent finder. The reader picks up to three
// scent moods; we show six well-known perfumes that match, with their labels
// hidden. "Reveal" turns each folded corner the colour of who it was made for
// and counts how many aisles the reader's taste crosses.
// Data: public/data/finder.json (scripts/prepare-data.mjs).
import { asset } from '../lib/data.js';
import { t, isZh, scent } from '../i18n/index.js';
import { GENDER_LABEL } from '../lib/tokens.js';

// Moods group related Fragrantica accords (our own reader-friendly grouping).
const MOODS = [
  { id: 'rose', label: 'Rose', accords: ['rose'] },
  { id: 'white-floral', label: 'White flowers', accords: ['white floral', 'tuberose', 'yellow floral'] },
  { id: 'powder', label: 'Soft powder', accords: ['powdery', 'iris', 'violet', 'aldehydic'] },
  { id: 'citrus', label: 'Citrus', accords: ['citrus'] },
  { id: 'green', label: 'Green and fresh', accords: ['green', 'fresh', 'herbal'] },
  { id: 'sea', label: 'Sea air', accords: ['aquatic', 'marine', 'ozonic', 'salty', 'mineral'] },
  { id: 'fruity', label: 'Fruity', accords: ['fruity', 'tropical', 'cherry'] },
  { id: 'sweet', label: 'Sweet treats', accords: ['sweet', 'caramel', 'cacao', 'chocolate', 'honey', 'almond', 'coffee', 'nutty'] },
  { id: 'vanilla', label: 'Vanilla', accords: ['vanilla', 'lactonic', 'coconut'] },
  { id: 'warm-spice', label: 'Warm spice', accords: ['warm spicy', 'cinnamon', 'soft spicy'] },
  { id: 'pepper', label: 'Peppery fresh', accords: ['fresh spicy'] },
  { id: 'woods', label: 'Woods', accords: ['woody', 'conifer'] },
  { id: 'leather', label: 'Leather', accords: ['leather', 'animalic'] },
  { id: 'smoke', label: 'Smoke and tobacco', accords: ['smoky', 'tobacco', 'whiskey', 'rum'] },
  { id: 'amber', label: 'Amber and resin', accords: ['amber', 'balsamic'] },
  { id: 'musk', label: 'Clean musk', accords: ['musky'] },
  { id: 'herbs', label: 'Lavender and herbs', accords: ['aromatic', 'lavender'] },
  { id: 'earth', label: 'Earth and moss', accords: ['earthy', 'patchouli', 'mossy'] },
  { id: 'oud', label: 'Oud', accords: ['oud'] },
];
const MAX_PICKS = 3;
const RESULTS = 6;
const POSITION_WEIGHT = [5, 4, 3, 2, 1.5, 1, 1, 1]; // first accord counts most

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function setupScentFinder(root) {
  if (!root) return;
  const chipsEl = root.querySelector('[data-bind="finder-moods"]');
  const findBtn = root.querySelector('[data-action="find"]');
  const hintEl = root.querySelector('[data-bind="finder-hint"]');
  const resultsEl = root.querySelector('[data-bind="finder-results"]');
  const listEl = root.querySelector('[data-bind="finder-list"]');
  const revealBtn = root.querySelector('[data-action="reveal"]');
  const againBtn = root.querySelector('[data-action="again"]');
  const summaryEl = root.querySelector('[data-bind="finder-summary"]');
  const picks = new Set();
  let data = null;
  let loading = null;

  // fetch the perfume list only when the reader gets close
  const load = () => (loading ??= fetch(asset('data/finder.json')).then((r) => r.json()).then((d) => {
    const moodOf = new Map();
    MOODS.forEach((m) => m.accords.forEach((a) => moodOf.set(a, m.id)));
    d.items.forEach((it) => { it.moods = it.a.map((i) => moodOf.get(d.accords[i]) || null); });
    data = d;
    return d;
  }));
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { load(); io.disconnect(); } }, { rootMargin: '800px 0px' }).observe(root);

  // the conclusion fades in when it is properly on screen; it steps aside while
  // six unrevealed cards are up, then plays again after the reveal
  const closer = root.querySelector('[data-bind="closer"]');
  const closerSeen = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { closer.classList.add('is-in'); closerSeen.disconnect(); }
  }, { threshold: 0.4 });
  const playCloser = () => { closer.hidden = false; closer.classList.remove('is-in'); closerSeen.disconnect(); closerSeen.observe(closer); };
  playCloser();

  chipsEl.innerHTML = MOODS.map((m) =>
    `<button type="button" class="finder__mood" data-mood="${m.id}" aria-pressed="false">${t(m.label)}</button>`).join('');

  function syncChips() {
    chipsEl.querySelectorAll('.finder__mood').forEach((b) => {
      const on = picks.has(b.dataset.mood);
      b.setAttribute('aria-pressed', String(on));
      b.disabled = !on && picks.size >= MAX_PICKS;
    });
    findBtn.disabled = picks.size === 0;
    hintEl.textContent = isZh ? (picks.size === 0 ? `最多選 ${MAX_PICKS} 種。`
      : picks.size < MAX_PICKS ? `已選 ${picks.size} 種。可以再選 ${MAX_PICKS - picks.size} 種，或直接找出你的六款。`
      : '已選三種，找出你的六款吧。')
      : picks.size === 0 ? `Pick up to ${MAX_PICKS}.`
      : picks.size < MAX_PICKS ? `${picks.size} picked. Add ${MAX_PICKS - picks.size === 1 ? 'one more' : 'up to two more'}, or find your six.`
      : 'Three picked. Find your six.';
  }
  chipsEl.addEventListener('click', (ev) => {
    const b = ev.target.closest('.finder__mood');
    if (!b) return;
    const id = b.dataset.mood;
    picks.has(id) ? picks.delete(id) : picks.add(id);
    syncChips();
  });

  function match() {
    const wanted = [...picks];
    const scored = data.items.map((it) => {
      let score = 0;
      wanted.forEach((m) => {
        const i = it.moods.indexOf(m);
        if (i >= 0) score += POSITION_WEIGHT[i] ?? 1;
      });
      if (!wanted.includes(it.moods[0])) score -= 1.5; // lead with what the reader chose
      return { it, score };
    }).filter((d) => d.score > 0)
      .sort((a, b) => b.score - a.score || b.it.r - a.it.r);
    const brands = new Set(), out = [];
    for (const { it } of scored) {
      if (brands.has(it.b)) continue; // one per brand keeps the six varied
      brands.add(it.b); out.push(it);
      if (out.length === RESULTS) break;
    }
    return out;
  }

  // how Fragrantica voters read a perfume, when it differs from its label
  const EXPECTED = { women: 'feminine', men: 'masculine', unisex: 'between' };
  const READ_TEXT = { feminine: 'feminine', masculine: 'masculine', between: 'in between' };
  const misread = (it) => it.p && it.p !== EXPECTED[it.g];

  function card(it) {
    const shown = [...new Set(it.moods.filter(Boolean))].slice(0, 3);
    const moodChips = shown.map((id) => {
      const m = MOODS.find((x) => x.id === id);
      return `<li class="${picks.has(id) ? 'is-match' : ''}">${t(m.label)}</li>`;
    }).join('');
    return `<li class="finder__card fold" data-g="${it.g}">
      <p class="finder__brand">${esc(it.b)}</p>
      <h3 class="finder__name">${esc(it.n)}</h3>
      <p class="finder__year">${it.y}</p>
      <ul class="finder__moods" aria-label="${t('Main accords')}">${moodChips}</ul>
      ${it.t.length ? `<p class="finder__notes">${it.t.map((n) => esc(scent(n))).join(' · ')}</p>` : ''}
      <p class="finder__label"><span class="swatch" style="background:var(--color-${it.g})"></span>${isZh ? `標示為${GENDER_LABEL[it.g]}` : `Labeled ${it.g === 'unisex' ? 'unisex' : `for ${it.g}`}`}</p>
      ${misread(it) ? `<p class="finder__read">${isZh ? `但多數投票者覺得它${{ feminine: '偏女性', masculine: '偏男性', between: '介於兩者之間' }[it.p]}` : `but most voters read it as ${READ_TEXT[it.p]}`}</p>` : ''}
    </li>`;
  }

  findBtn.addEventListener('click', async () => {
    findBtn.disabled = true;
    findBtn.textContent = t('Finding…');
    await load();
    const found = match();
    findBtn.textContent = t('Find my six');
    syncChips();
    root.classList.remove('is-revealed');
    summaryEl.textContent = '';
    if (!found.length) {
      listEl.innerHTML = '';
      summaryEl.textContent = t('Nothing matched that mix. Try a different combination.');
      resultsEl.hidden = false; revealBtn.hidden = true; againBtn.hidden = false;
      closer.hidden = false;
      return;
    }
    listEl.innerHTML = found.map(card).join('');
    listEl.dataset.counts = JSON.stringify(found.reduce((c, it) => ({ ...c, [it.g]: (c[it.g] || 0) + 1 }), {}));
    listEl.dataset.misread = String(found.filter(misread).length);
    resultsEl.hidden = false; revealBtn.hidden = false; againBtn.hidden = true;
    closer.hidden = true;
    resultsEl.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });

  revealBtn.addEventListener('click', () => {
    root.classList.add('is-revealed');
    playCloser();
    revealBtn.hidden = true; againBtn.hidden = false;
    const counts = JSON.parse(listEl.dataset.counts || '{}');
    const off = +(listEl.dataset.misread || 0);
    const parts = ['women', 'men', 'unisex'].filter((g) => counts[g])
      .map((g) => `${WORDS[counts[g]]} ${g === 'unisex' ? 'unisex' : `for ${g}`}`);
    const labels = parts.length;
    const n = Object.values(counts).reduce((a, b) => a + b, 0);
    if (isZh) {
      const zhN = ['零', '一', '兩', '三', '四', '五', '六'];
      const list = ['women', 'men', 'unisex'].filter((g) => counts[g]).map((g) => `${GENDER_LABEL[g]}${zhN[counts[g]]}款`);
      summaryEl.innerHTML = labels > 1
        ? `<strong>你只憑氣味挑選，選出的${zhN[n]}款卻橫跨${zhN[labels]}種標示：</strong>${list.join('、')}。在大多數店裡，它們不會擺在同一個架上。`
        : `<strong>這${zhN[n]}款剛好都標示為${list[0].slice(0, -2)}。</strong>這也很好：你選的是自己喜歡的，不是盒子上寫的。`;
      if (off) summaryEl.innerHTML += `另外，Fragrantica 的投票者覺得其中${zhN[off]}款聞起來和標示不一樣。`;
      return;
    }
    summaryEl.innerHTML = labels > 1
      ? `<strong>You chose by smell, and your ${WORDS[n]} cross ${WORDS[labels]} aisles:</strong> ${parts.join(', ')}. In most stores they would never sit on the same shelf.`
      : `<strong>All ${WORDS[n]} happen to be labeled ${parts[0].replace(/^\w+ /, '')}.</strong> That’s fine too: you chose by what you like, not by the box.`;
    if (off) summaryEl.innerHTML += ` And Fragrantica voters read ${off === 1 ? 'one of them' : `${WORDS[off]} of them`} differently from the label.`;
  });

  againBtn.addEventListener('click', () => {
    picks.clear(); syncChips();
    resultsEl.hidden = true; root.classList.remove('is-revealed');
    chipsEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  syncChips();
}
