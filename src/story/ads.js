// Chapter 3 controller: one square per ad, regrouped for each era.
import { createAdUnits } from '../charts/adUnits.js';

export function setupAds(data, openAd) {
  const root = document.querySelector('[data-chapter="ads"]');
  const units = createAdUnits(root.querySelector('[data-chart="ads-story"]'), { onOpen: openAd });
  const bind = (k) => root.querySelector(`[data-bind="${k}"]`);
  const eras = new Map(data.eras.map((e) => [e.id, e]));

  return {
    onStep(el) {
      const era = eras.get(el.dataset.era);
      const ads = data.ads.filter((a) => a.era === era.id);
      const highlight = el.dataset.hiTarget || el.dataset.hiSubject
        ? { target: el.dataset.hiTarget, subject: el.dataset.hiSubject }
        : null;
      units.update({ ads, highlight });
      bind('era-name').textContent = era.name;
      bind('era-years').textContent = `${era.start}–${era.end} · ${ads.length} ads · ${era.approach}`;
      bind('era-desc').textContent = era.description;
    },
  };
}
