// Word-by-word reveal: each word comes up out of a soft blur, a beat after the
// one before. Used for the title page headline (the subhead `after` stays
// hidden until the last word lands) and for the cover subhead (which first
// waits for the cover to reveal itself, via `when`).
// It replays: once the text has scrolled fully off screen it resets, and it
// plays again the next time it comes into view.
// Uses GSAP's SplitText (re-splits on resize / font load). Driven by
// IntersectionObservers rather than ScrollTrigger: the cover above changes the
// page height after load, which left ScrollTrigger's start point too early.
import { gsap } from 'gsap';
import { SplitText } from 'gsap/SplitText';

gsap.registerPlugin(SplitText);

/**
 * @param {Element} el       text to reveal
 * @param {Element} [after]  hidden (class is-waiting) until el has finished
 * @param {object}  [opts]
 * @param {(arm: () => void) => void} [opts.when]  call arm() to allow the first play; default: allowed at once
 * @param {number}  [opts.delay]    seconds before the first word
 * @param {number}  [opts.stagger]  seconds between words
 */
// seconds before the end of the reveal at which the last word looks settled
const SETTLE = 0.6;

export function setupTitleReveal(el, after = null, { when = null, delay = 0, stagger = 0.09 } = {}) {
  if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  after?.classList.add('is-waiting');
  el.classList.add('is-splitting'); // CSS: the words animate, not the block

  document.fonts.ready.then(() => {
    let armed = !when;    // false until `when` says the page is ready
    let inView = false;   // well in view (play line crossed)
    let done = false;     // has played to the end since the last reset
    let tween = null;

    const build = (words) => {
        tween = gsap.from(words, {
          opacity: 0,
          y: '0.25em',
          filter: 'blur(8px)',
          duration: 1.4,
          ease: 'power2.out',
          delay,
          stagger,
          clearProps: 'filter',
          paused: true,
          // power2.out leaves a long, barely visible tail, so the follow-on text
          // comes in as the last word settles rather than when the tween ends
          onUpdate() { if (this.duration() - this.time() <= SETTLE) after?.classList.remove('is-waiting'); },
          onComplete: () => { done = true; after?.classList.remove('is-waiting'); },
        });
        if (done) tween.progress(1); // a re-split after playing just shows the text
        return tween;
    };
    // Chinese has no spaces to split on, so its phrases come already wrapped (story.zh.js)
    const phrases = el.querySelectorAll('.title-word');
    if (phrases.length) build(phrases);
    else SplitText.create(el, {
      type: 'words',
      wordsClass: 'title-word',
      autoSplit: true,             // re-split when the width or font changes
      onSplit: (self) => build(self.words),
    });

    const play = () => { if (armed && inView && !done && !tween?.isActive()) tween?.restart(true); };
    const reset = () => {
      if (!tween) return;
      tween.pause(0);
      done = false;
      after?.classList.add('is-waiting');
    };

    // play once the text's top is a third of the way up the screen, so all of it is seen
    new IntersectionObserver(([e]) => {
      inView = e.isIntersecting;
      play();
    }, { rootMargin: '0px 0px -35% 0px' }).observe(el);
    // reset only when it is completely off screen, so it never vanishes in view
    new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) reset();
    }).observe(el);

    when?.(() => { armed = true; play(); });
  });
}
