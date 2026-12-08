// Chapter 4 controller: the same bottles on the store's shelves (by label)
// and the niche brand's shelves (by scent), then the 57-site survey.
import { createShelf } from '../charts/shelf.js';
import { createSiteMatrix } from '../charts/siteMatrix.js';

export function setupShelf(data) {
  const root = document.querySelector('[data-chapter="shelf"]');
  const bind = (k) => root.querySelector(`[data-bind="${k}"]`);
  const shelf = createShelf(root.querySelector('[data-view="shelf"].panel-view'));
  const matrix = createSiteMatrix(root.querySelector('[data-view="sites"].panel-view'));
  const genderLegend = root.querySelector('[data-legend="gender"]');
  const regionLegend = root.querySelector('[data-legend="region"]');

  function show(k) {
    root.querySelectorAll('.panel-view').forEach((el) => el.classList.toggle('is-visible', el.dataset.view === k));
    genderLegend.style.display = k === 'shelf' ? '' : 'none';
    regionLegend.style.display = k === 'sites' ? '' : 'none';
  }

  return {
    onStep(el) {
      const ds = el.dataset;
      const view = ds.view || 'shelf';
      show(view);
      if (view === 'sites') {
        matrix.update({ sites: data.shelfSites, highlight: ds.hiGroup ? { group: ds.hiGroup, nav: ds.hiNav } : null });
        bind('shelf-kicker').textContent = `${data.shelfSites.length} fragrance sites, December 2026`;
        bind('shelf-title').textContent = 'Who still sorts by gender?';
        bind('shelf-note').textContent = 'One dot per site; regional versions of a brand count separately. Hover a dot for its menu labels. Survey of retailer and brand sites, December 2026.';
        return;
      }
      const mode = ds.mode || 'label';
      shelf.update({ items: data.shelf.items, families: data.shelf.families, mode, highlight: ds.highlight || null, moveTo: ds.moveTo || null });
      bind('shelf-kicker').textContent = mode === 'label' ? 'The store’s shelf' : 'The niche brand’s shelf';
      bind('shelf-title').textContent = mode === 'label' ? 'Sorted by gender' : 'Sorted by scent';
      bind('shelf-note').textContent = 'Bottles: the 16 most-rated perfumes released since 2010 for each label on Fragrantica, plus CK One. Colour shows the label each is sold under.';
    },
  };
}
