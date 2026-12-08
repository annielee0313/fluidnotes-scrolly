// Wires the hero: 3D scene (or a static fallback), scroll progress, year counter.
import { createHeroScene } from './heroScene.js';
import { asset } from '../lib/data.js';

export function setupHero(data, openAd) {
  const hero = document.querySelector('.hero');
  const stage = hero.querySelector('.hero__stage');
  const yearEl = hero.querySelector('[data-bind="hero-year"]');
  const intro = hero.querySelector('.hero__intro');

  const scene = createHeroScene(stage, data.ads, {
    onOpen: openAd,
    onYear: (y) => { yearEl.textContent = y; },
  });

  if (!scene) {
    // no WebGL: show a quiet grid of the ads instead
    hero.classList.add('hero--static');
    stage.insertAdjacentHTML('afterbegin', `<div class="hero__fallback" aria-hidden="true">${
      data.ads.slice(0, 60).map((a) => `<img src="${asset(a.thumb)}" alt="" loading="lazy">`).join('')}</div>`);
    return;
  }

  function onScroll() {
    const r = hero.getBoundingClientRect();
    const travel = r.height - window.innerHeight;
    const p = travel > 0 ? -r.top / travel : 0;
    scene.setProgress(p);
    // the title fades as the reader starts travelling through time
    intro.style.opacity = String(Math.max(0, 1 - p * 3));
    intro.style.transform = `translateY(${Math.min(p, 0.4) * -60}px)`;
    hero.classList.toggle('is-travelling', p > 0.12);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}
