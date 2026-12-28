// Wires every .scrolly section to its chapter controller with Scrollama.
// A chapter controller is { onStep(stepEl, index, direction) }.
import scrollama from 'scrollama';

/** data-cards="slide": the cards stay in one place and pass sideways, like the
 *  moments on a time line, while the empty steps keep driving the scroll. */
function slideCards(section, steps) {
  const deck = document.createElement('div');
  deck.className = 'deck';
  const cards = [...steps].map((s) => s.querySelector('.step__card'));
  deck.append(...cards);
  // the track spans the whole section, so the deck lets go when the figure does
  const track = document.createElement('div');
  track.className = 'deck-track';
  track.append(deck);
  section.querySelector('.scrolly__steps').prepend(track);
  const show = (index) => cards.forEach((c, i) => { c.dataset.pos = i < index ? 'past' : i > index ? 'next' : 'now'; });
  show(0);
  return show;
}

export function setupScrolly(chapters, rail) {
  const scrollers = [];
  document.querySelectorAll('.scrolly').forEach((section) => {
    const chapter = chapters[section.dataset.chapter];
    if (!chapter) return;
    const steps = section.querySelectorAll('.step');
    const slideTo = section.dataset.cards === 'slide' ? slideCards(section, steps) : null;
    const scroller = scrollama();
    scroller
      .setup({ step: steps, offset: 0.6 })
      .onStepEnter(({ element, index, direction }) => {
        steps.forEach((s) => s.classList.toggle('is-active', s === element));
        slideTo?.(index);
        chapter.onStep(element, index, direction);
        rail?.onStep(element, section);
      });
    scrollers.push(scroller);
    // show the first state before the reader reaches the first step
    chapter.onStep(steps[0], 0, 'down');
  });
  window.addEventListener('resize', () => scrollers.forEach((s) => s.resize()));
}
