// "Pages" (the title page and each Part's intro): while a page is pinned,
// --out runs 0→1 so it drifts up and fades as the next section scrolls in
// over it (see .page in base.css).
export function setupPageExits(pages) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const items = [...pages].map((page) => ({ page, inner: page.querySelector('.page__inner') })).filter((d) => d.inner);
  let raf = 0;
  function update() {
    raf = 0;
    const vh = window.innerHeight;
    for (const { page, inner } of items) {
      const r = page.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh) continue; // far off screen
      const pinned = r.height - vh; // scroll distance the inner stays pinned
      // hold fully visible for the first 40% of the pin, then fade out as the
      // next section rises into view
      const p = Math.min(1, Math.max(0, (-r.top / pinned - 0.4) / 0.6));
      inner.style.setProperty('--out', p.toFixed(3));
    }
  }
  const schedule = () => { raf ||= requestAnimationFrame(update); };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  update();
}

/** "N min read" from the story's own text (about 220 words a minute) plus
 *  time to look at the charts (about 12 seconds per step). */
export function setReadTime(el) {
  if (!el) return;
  const text = [...document.querySelectorAll('.lede, .chapter-intro, .step__card, .finder__intro')]
    .map((n) => n.textContent).join(' ');
  // Chinese has no spaces between words: count characters, about 400 a minute
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const words = text.replace(/[\u4e00-\u9fff]/g, ' ').split(/\s+/).filter((s) => /\w/.test(s)).length;
  const steps = document.querySelectorAll('.step').length;
  el.textContent = String(Math.max(1, Math.round(words / 220 + cjk / 400 + (steps * 12) / 60)));
}
