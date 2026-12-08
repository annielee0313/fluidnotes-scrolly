// Chapter 4 controller: the same bottles on the store's shelves (by label)
// and the niche brand's shelves (by scent), then the retailer survey.
import { createShelf } from '../charts/shelf.js';

export function setupShelf(data) {
  const root = document.querySelector('[data-chapter="shelf"]');
  const bind = (k) => root.querySelector(`[data-bind="${k}"]`);
  const shelf = createShelf(root.querySelector('[data-view="shelf"].panel-view'));

  function show(k) {
    root.querySelectorAll('.panel-view').forEach((el) => el.classList.toggle('is-visible', el.dataset.view === k));
  }

  return {
    onStep(el) {
      const ds = el.dataset;
      const view = ds.view || 'shelf';
      show(view);
      if (view === 'sites') {
        bind('shelf-kicker').textContent = 'Retailer and brand sites';
        bind('shelf-title').textContent = 'How the web sorts scent';
        return;
      }
      const mode = ds.mode || 'label';
      shelf.update({ items: data.shelf.items, families: data.shelf.families, mode, highlight: ds.highlight || null, moveTo: ds.moveTo || null });
      bind('shelf-kicker').textContent = mode === 'label' ? 'The store’s shelf' : 'The niche brand’s shelf';
      bind('shelf-title').textContent = mode === 'label' ? 'Sorted by gender' : 'Sorted by scent';
    },
  };
}
