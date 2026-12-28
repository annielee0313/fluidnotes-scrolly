// Cover page. On load the FLUID / NOTES letters drift into place one by one;
// once they've landed (and the thumbnails are in), the ads appear and the
// subhead fades in. Vertical scroll then travels through the ad archive
// (three.js) while the release bars at the bottom fill in year by year, and
// finally "goes in" to the article. Horizontal trackpad swipes scroll too.
import { createHeroScene } from './heroScene.js';
import { renderLogo, animateLogo } from './logo.js';
import { createYearBars } from './yearBars.js';
import { asset } from '../lib/data.js';

// share of the cover's scroll spent travelling, then resting on the last year, then "going in"
const TRAVEL_END = 0.7;
export const HOLD_END = 0.86;
const LOAD_TIMEOUT = 4000; // don't wait longer than this for thumbnails after the letters land

export function setupHero(data, openAd) {
  const hero = document.querySelector('.hero');
  const stage = hero.querySelector('.hero__stage');
  const cover = hero.querySelector('.hero__cover');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const intro = animateLogo(renderLogo(hero.querySelector('.logo')), { reduceMotion });
  const bars = createYearBars(hero.querySelector('.yearbars'), data.releases);

  const scene = createHeroScene(stage, data.ads, {
    onOpen: openAd,
    onYear: (y) => bars.setYear(y),
  });

  let revealed = false;
  function reveal() {
    if (revealed) return;
    revealed = true;
    intro.finish();
    hero.classList.add('is-revealed');
    hero.dispatchEvent(new Event('hero:revealed'));
    scene?.reveal();
  }
  const timeout = new Promise((res) => setTimeout(res, LOAD_TIMEOUT));
  intro.done.then(() => Promise.race([scene ? scene.loaded : null, timeout])).then(reveal);

  if (!scene) {
    hero.classList.add('hero--static');
    stage.insertAdjacentHTML('afterbegin', `<div class="hero__fallback" aria-hidden="true">${
      data.ads.slice(0, 60).map((a) => `<img src="${asset(a.thumb)}" alt="" loading="lazy">`).join('')}</div>`);
    return;
  }

  // keep the cards from covering the wordmark and subhead
  const centre = hero.querySelector('.hero__center');
  function measureClear() {
    const s = stage.getBoundingClientRect(), c = centre.getBoundingClientRect();
    const pad = 12; // px of breathing room around the text
    scene.setClear({
      x: ((c.left + c.width / 2 - s.left) / s.width) * 2 - 1,
      y: 1 - ((c.top + c.height / 2 - s.top) / s.height) * 2,
      w: (c.width / 2 + pad) / (s.width / 2),
      h: (c.height / 2 + pad) / (s.height / 2),
    });
  }
  new ResizeObserver(measureClear).observe(stage);

  // sideways trackpad swipes travel too
  stage.addEventListener('wheel', (ev) => {
    if (Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) { window.scrollBy(0, ev.deltaX); }
  }, { passive: true });

  function onScroll() {
    const r = hero.getBoundingClientRect();
    const total = r.height - window.innerHeight;
    const p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;
    if (p > 0.01) reveal(); // scrolling skips the intro
    const travel = Math.min(1, p / TRAVEL_END);
    const enter = Math.max(0, (p - HOLD_END) / (1 - HOLD_END));
    scene.setProgress(travel);
    scene.setEnter(enter);
    cover.style.opacity = String(1 - enter);
    cover.style.transform = `scale(${1 + enter * 0.15})`;
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}
