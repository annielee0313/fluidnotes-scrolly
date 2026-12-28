// Explore: era / target / subject filters → ad squares + emotion comparison.
import { createAdUnits } from '../charts/adUnits.js';
import { createEmotionButterfly } from '../charts/emotionButterfly.js';
import { bindSeg } from './controls.js';
import { GENDER_LABEL, SUBJECT_LABEL } from '../lib/tokens.js';
import { t, isZh } from '../i18n/index.js';

export function setupAdsExplorer(data, openAd) {
  const state = { era: 'all', target: 'all', subject: 'all' };
  const eraSeg = document.querySelector('[data-seg="era"]');
  eraSeg.innerHTML = [{ id: 'all', name: 'All eras' }, ...data.eras]
    .map((e, i) => `<button type="button" data-value="${e.id}" aria-pressed="${i === 0}">${t(e.name)}</button>`).join('');
  const subjSeg = document.querySelector('[data-seg="subject"]');
  subjSeg.innerHTML = ['all', ...Object.keys(SUBJECT_LABEL)]
    .map((s, i) => `<button type="button" data-value="${s}" aria-pressed="${i === 0}">${s === 'all' ? t('Anyone') : SUBJECT_LABEL[s]}</button>`).join('');

  const units = createAdUnits(document.querySelector('[data-chart="ads-explore"]'), { onOpen: openAd });
  const butterfly = createEmotionButterfly(document.querySelector('[data-chart="emotions"]'));
  const summary = document.querySelector('[data-bind="ads-summary"]');

  function render() {
    const eraAds = state.era === 'all' ? data.ads : data.ads.filter((a) => a.era === state.era);
    const match = (a) => (state.target === 'all' || a.target === state.target) && (state.subject === 'all' || a.subject === state.subject);
    const selected = eraAds.filter(match);
    const highlight = state.target === 'all' && state.subject === 'all' ? null
      : { target: state.target === 'all' ? null : state.target, subject: state.subject === 'all' ? null : state.subject };
    units.update({ ads: eraAds, highlight });
    butterfly.update(selected);
    if (isZh) {
      const filters = [state.target !== 'all' && t('targets {g}', { g: t(state.target) }), state.subject !== 'all' && SUBJECT_LABEL[state.subject]].filter(Boolean);
      summary.textContent = `${eraAds.length} 則廣告中，${filters.length ? `符合「${filters.join('、')}」的有` : '共顯示'} ${selected.length} 則。點選方塊可看廣告。`;
      return;
    }
    const who = state.subject === 'all' ? 'all ads' : `ads showing ${SUBJECT_LABEL[state.subject].toLowerCase()}`;
    const target = state.target === 'all' ? '' : `, targeting ${GENDER_LABEL[state.target].toLowerCase()}`;
    summary.textContent = `${selected.length} of ${eraAds.length} ${who}${target}. Click a square to open the ad.`;
  }

  bindSeg('era', (v) => { state.era = v; render(); });
  bindSeg('target', (v) => { state.target = v; render(); });
  bindSeg('subject', (v) => { state.subject = v; render(); });
  render();
}
