import './styles/tokens.css';
import './styles/base.css';
import { loadData } from './lib/data.js';
import { fillStats, fillLegends, fillStepAds } from './story/content.js';
import { setupReleases } from './story/releases.js';
import { setupNotes } from './story/notes.js';
import { setupAds } from './story/ads.js';
import { setupShelf } from './story/shelf.js';
import { setupScrolly } from './story/scrolly.js';
import { createRail } from './story/rail.js';
import { setupNotesExplorer } from './explore/notesExplorer.js';
import { setupAdsExplorer } from './explore/adsExplorer.js';
import { setupAdModal } from './explore/adModal.js';
import { setupHero } from './intro/hero.js';

async function init() {
  const data = await loadData();
  const modal = setupAdModal(data);

  fillStats(data);
  fillLegends(data);
  fillStepAds(data, modal.open);
  setupHero(data, modal.open);

  const chapters = {
    releases: setupReleases(data),
    notes: setupNotes(data),
    ads: setupAds(data, modal.open),
    shelf: setupShelf(data),
  };
  setupScrolly(chapters, createRail(data));

  setupNotesExplorer(data);
  setupAdsExplorer(data, modal.open);

  document.querySelector('[data-bind="methods"]').innerHTML = data.meta.notes
    .map((n) => `<li>${n.replace(/\(GUESS\)/g, '<span class="guess">guess</span>')}</li>`)
    .join('');
}

init().catch((err) => {
  console.error(err);
  document.body.insertAdjacentHTML('afterbegin',
    `<p role="alert" style="padding:1rem;background:var(--color-highlight)">${err.message}</p>`);
});
