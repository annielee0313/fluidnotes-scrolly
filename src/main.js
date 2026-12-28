// adds .transition() to D3 selections; without this line the production build drops it
import 'd3-transition';
import './styles/tokens.css';
import './styles/base.css';
import { loadData } from './lib/data.js';
import { fillStats, fillLegends, fillStepAds } from './story/content.js';
import { setupReleases } from './story/releases.js';
import { setupNotes } from './story/notes.js';
import { setupHistory } from './story/history.js';
import { setupAds } from './story/ads.js';
import { setupScrolly } from './story/scrolly.js';
import { createRail } from './story/rail.js';
import { setupNotesExplorer } from './explore/notesExplorer.js';
import { setupAdsExplorer } from './explore/adsExplorer.js';
import { setupAdModal } from './explore/adModal.js';
import { setupHero, HOLD_END } from './intro/hero.js';
import { setupLogoFlight } from './intro/logoFlight.js';
import { setupTitleReveal } from './story/titleReveal.js';
import { setupPageExits, setReadTime } from './intro/pageExits.js';
import { setupScrollGate } from './intro/scrollGate.js';
import { setupScentFinder } from './explore/scentFinder.js';
import { renderLogo } from './intro/logo.js';
import { applyLanguage, dataNotes } from './i18n/index.js';

applyLanguage();

async function init() {
  const data = await loadData();
  const modal = setupAdModal(data);

  fillStats(data);
  renderLogo(document.querySelector('.lede__logo .logo')); // static copy of the cover wordmark
  fillLegends(data);
  fillStepAds(data, modal.open);
  setupHero(data, modal.open);
  setupLogoFlight({ start: HOLD_END }); // cover wordmark glides into the title page
  setupTitleReveal(document.querySelector('.lede__title'), document.querySelector('.lede__after'));
  // hold the reader on the title page until the byline is in
  setupScrollGate(document.querySelector('#lede'), document.querySelector('.lede__after'));
  setupPageExits(document.querySelectorAll('.page'));
  setReadTime(document.querySelector('[data-bind="read-time"]'));
  // cover subhead: same word-by-word reveal, once the wordmark has assembled
  const hero = document.querySelector('.hero');
  setupTitleReveal(hero.querySelector('.hero__sub'), null, {
    delay: 0.3, stagger: 0.035,
    when: (arm) => (hero.classList.contains("is-revealed") ? arm() : hero.addEventListener("hero:revealed", arm, { once: true })),
  });

  const chapters = {
    history: setupHistory(),
    releases: setupReleases(data),
    notes: setupNotes(data),
    ads: setupAds(data, modal.open),
  };
  // clicking a milestone on the history rail jumps the releases chart to its year
  const rail = createRail(data, { onPick: (m, section) => section?.dataset.chapter === 'releases' && chapters.releases.preview(m.year) });
  setupScrolly(chapters, rail);

  setupNotesExplorer(data);
  setupAdsExplorer(data, modal.open);
  setupScentFinder(document.querySelector('.finder'));

  // scrolling moves charts out from under the pointer without a pointerleave,
  // which used to leave the last tooltip stuck on screen
  const tip = document.querySelector('.tooltip');
  window.addEventListener('scroll', () => tip?.classList.remove('is-visible'), { passive: true });

  document.querySelector('[data-bind="methods"]').innerHTML = dataNotes.map((n) => `<li>${n}</li>`).join('')
    + data.meta.notes.map((n) => `<li lang="en">${n}</li>`).join('');

  // the language links come back to the title page
  if (location.hash === '#lede') document.querySelector('#lede').scrollIntoView();
}

init().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML('afterbegin',
    `<p role="alert" style="padding:1rem;background:var(--color-highlight)">${err.message}</p>`);
});
