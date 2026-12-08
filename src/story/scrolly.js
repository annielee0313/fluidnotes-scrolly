// Wires every .scrolly section to its chapter controller with Scrollama.
// A chapter controller is { onStep(stepEl, index, direction) }.
import scrollama from 'scrollama';

export function setupScrolly(chapters, rail) {
  const scrollers = [];
  document.querySelectorAll('.scrolly').forEach((section) => {
    const chapter = chapters[section.dataset.chapter];
    if (!chapter) return;
    const steps = section.querySelectorAll('.step');
    const scroller = scrollama();
    scroller
      .setup({ step: steps, offset: 0.6 })
      .onStepEnter(({ element, index, direction }) => {
        steps.forEach((s) => s.classList.toggle('is-active', s === element));
        chapter.onStep(element, index, direction);
        rail?.onStep(element, section);
      });
    scrollers.push(scroller);
    // show the first state before the reader reaches the first step
    chapter.onStep(steps[0], 0, 'down');
  });
  window.addEventListener('resize', () => scrollers.forEach((s) => s.resize()));
}
