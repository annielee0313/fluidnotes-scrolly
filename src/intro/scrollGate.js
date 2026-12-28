// Holds the reader on the title page until it has finished revealing: the
// headline, then the dek and byline ("By Annie Lee · N min read"). Until then
// scrolling stops where the title page sits full screen, so nobody skims past
// into Part 1 before it has loaded. Scrolling back up is never blocked.
// `gate` carries the class is-waiting while the title is still revealing.

const FADE_IN = 700; // ms: the .lede__after opacity transition in base.css

export function setupScrollGate(page, gate) {
  if (!page || !gate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let open = !gate.classList.contains('is-waiting');
  let timer = 0;
  // open once the byline has finished fading in; close again if the reveal resets
  new MutationObserver(() => {
    clearTimeout(timer);
    // the reveal resets once the headline is off screen, which also happens
    // after the reader has gone past it: close only for a reader above it
    if (gate.classList.contains('is-waiting')) open = window.scrollY > limit() + 1 ? open : false;
    else timer = setTimeout(() => { open = true; }, FADE_IN);
  }).observe(gate, { attributes: true, attributeFilter: ['class'] });

  // the furthest the page may scroll: the title page pinned full screen
  const limit = () => page.getBoundingClientRect().top + window.scrollY;
  const atLimit = () => !open && Math.abs(window.scrollY - limit()) <= 1;

  // stop downward input at the limit (no jump back), and clamp anything that got through
  const block = (e) => { if (atLimit()) e.preventDefault(); };
  window.addEventListener('wheel', (e) => { if (e.deltaY > 0) block(e); }, { passive: false });
  let touchY = 0;
  window.addEventListener('touchstart', (e) => { touchY = e.touches[0].clientY; }, { passive: true });
  window.addEventListener('touchmove', (e) => { if (e.touches[0].clientY < touchY) block(e); }, { passive: false });
  const DOWN_KEYS = new Set(['ArrowDown', 'PageDown', 'End', ' ', 'Spacebar']);
  window.addEventListener('keydown', (e) => {
    if (DOWN_KEYS.has(e.key) && !(e.key === ' ' && e.shiftKey) && !e.target.closest?.('input, textarea, select, [contenteditable]')) block(e);
  });
  // a jump of several screens at once (a link to the sources, a deep link) is
  // navigation, not skimming: let it through
  let lastY = window.scrollY;
  window.addEventListener('scroll', () => {
    const y = window.scrollY, jump = y - lastY;
    lastY = y;
    if (open) return;
    if (jump > window.innerHeight * 2) { open = true; return; }
    const max = limit();
    // only stop a reader coming down onto the title page, never one already past it
    if (y > max && y - jump <= max + 1) { window.scrollTo({ top: max, behavior: 'instant' }); lastY = max; }
  }, { passive: true });
}
