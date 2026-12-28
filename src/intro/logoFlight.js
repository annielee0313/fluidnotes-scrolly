// Carries the cover's FLUID / NOTES wordmark down into the title page.
// The cover's own logo lives inside its sticky (clipped) stage, so when the
// cover starts to "go in" a fixed-position copy takes over at the exact same
// spot. As you keep scrolling, the copy shrinks and glides into the small
// slot above the title, catching up with it as the title scrolls into view.
// Once it lands, the slot's own logo shows and the copy hides.
import { renderLogo } from './logo.js';

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2); // ease-in-out cubic

/**
 * @param {object} o
 * @param {number} o.start  share of the cover's scroll where the hand-off happens (0–1)
 */
export function setupLogoFlight({ start }) {
  const hero = document.querySelector('.hero');
  const stage = hero?.querySelector('.hero__stage');
  const cover = hero?.querySelector('.hero__cover');
  const from = hero?.querySelector('.hero__title .logo');
  const lede = document.querySelector('.lede');
  const to = lede?.querySelector('.lede__logo .logo');
  if (!from || !to || hero.classList.contains('hero--static')) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return; // both logos simply stay put

  const flight = document.createElement('div');
  flight.className = 'logo logo--flight';
  flight.setAttribute('aria-hidden', 'true');
  renderLogo(flight);
  document.body.append(flight);

  // where the cover logo sits on screen while the cover is pinned (cover zoom ignored)
  function startRect() {
    const t = cover.style.transform;
    cover.style.transform = 'none';
    const r = from.getBoundingClientRect(), s = stage.getBoundingClientRect();
    cover.style.transform = t;
    return { x: r.left - s.left, y: r.top - s.top, w: r.width };
  }

  let a = null; // cached start rect
  let state = '';
  function setState(next) {
    if (next === state) return;
    state = next;
    from.style.visibility = next === 'before' ? '' : 'hidden';
    to.style.visibility = next === 'after' ? '' : 'hidden';
    flight.style.visibility = next === 'flying' ? 'visible' : 'hidden';
  }

  function update() {
    const y = window.scrollY;
    const heroTop = hero.getBoundingClientRect().top + y;
    const total = hero.offsetHeight - window.innerHeight;
    const y0 = heroTop + total * start;                       // hand-off: the cover starts going in
    const y1 = lede.getBoundingClientRect().top + y;          // landed: title page fills the screen
    if (y <= y0) { a = null; setState('before'); return; }
    if (y >= y1) { setState('after'); return; }

    a ??= startRect();
    const b = to.getBoundingClientRect();                     // the slot, wherever it is right now
    const t = ease((y - y0) / (y1 - y0));
    const w = a.w + (b.width - a.w) * t;
    flight.style.transform = `translate(${a.x + (b.left - a.x) * t}px, ${a.y + (b.top - a.y) * t}px) scale(${w / a.w})`;
    flight.style.width = `${a.w}px`;
    setState('flying');
  }

  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', () => { a = null; update(); });
  update();
}
