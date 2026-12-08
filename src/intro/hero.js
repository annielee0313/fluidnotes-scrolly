// Cover page: horizontal travel through the ad archive (three.js), then
// "going in" to the article. Vertical scroll drives both phases; horizontal
// trackpad swipes are turned into scroll so either gesture works.
import { createHeroScene } from './heroScene.js';
import { asset } from '../lib/data.js';

const TRAVEL_END = 0.8; // share of the cover's scroll spent travelling; the rest is "going in"

export function setupHero(data, openAd) {
  const hero = document.querySelector('.hero');
  const stage = hero.querySelector('.hero__stage');
  const yearEl = hero.querySelector('[data-bind="hero-year"]');
  const cover = hero.querySelector('.hero__cover');
  const bar = hero.querySelector('.hero__progress span');

  hero.querySelector('[data-action="enter"]').addEventListener('click', () => {
    document.getElementById('lede').scrollIntoView({ behavior: 'smooth' });
  });

  const scene = createHeroScene(stage, data.ads, {
    onOpen: openAd,
    onYear: (y) => { yearEl.textContent = y; },
  });

  if (!scene) {
    hero.classList.add('hero--static');
    stage.insertAdjacentHTML('afterbegin', `<div class="hero__fallback" aria-hidden="true">${
      data.ads.slice(0, 60).map((a) => `<img src="${asset(a.thumb)}" alt="" loading="lazy">`).join('')}</div>`);
    return;
  }

  // sideways trackpad swipes travel too
  stage.addEventListener('wheel', (ev) => {
    if (Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) { window.scrollBy(0, ev.deltaX); }
  }, { passive: true });

  function onScroll() {
    const r = hero.getBoundingClientRect();
    const total = r.height - window.innerHeight;
    const p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 0;
    const travel = Math.min(1, p / TRAVEL_END);
    const enter = Math.max(0, (p - TRAVEL_END) / (1 - TRAVEL_END));
    scene.setProgress(travel);
    scene.setEnter(enter);
    bar.style.transform = `scaleX(${travel})`;
    cover.style.opacity = String(1 - enter);
    cover.style.transform = `scale(${1 + enter * 0.15})`;
    hero.classList.toggle('is-travelling', p > 0.02);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}
