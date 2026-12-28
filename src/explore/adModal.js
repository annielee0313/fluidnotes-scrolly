// Ad detail dialog, shared by the story and the gallery.
import { GENDER_LABEL, SUBJECT_LABEL } from '../lib/tokens.js';
import { titleCase, asset } from '../lib/data.js';
import { t, isZh, scent, mood, listSep } from '../i18n/index.js';

const esc = (s = '') => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function setupAdModal(data) {
  const dialog = document.querySelector('dialog.ad-modal');
  const body = dialog.querySelector('.ad-modal__body');
  const byId = new Map(data.ads.map((a) => [a.id, a]));
  const eraName = new Map(data.eras.map((e) => [e.id, t(e.name)]));

  dialog.querySelector('.ad-modal__close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (ev) => { if (ev.target === dialog) dialog.close(); });

  // Closing hands focus back to the ad that opened it. Keyboard readers need that
  // to keep their place; after a click or tap it only leaves an outline behind.
  let lastInput = 'pointer', openedBy = 'pointer';
  document.addEventListener('pointerdown', () => { lastInput = 'pointer'; }, true);
  document.addEventListener('keydown', () => { lastInput = 'key'; }, true);
  dialog.addEventListener('close', () => { if (openedBy === 'pointer') document.activeElement?.blur(); });

  return {
    open(id) {
      const a = byId.get(id);
      if (!a) return;
      const notes = ['top', 'middle', 'base'].filter((k) => a.notes[k].length)
        .map((k) => `<dt>${t('{k} notes', { k: t(titleCase(k === 'middle' ? 'heart' : k)) })}</dt><dd>${a.notes[k].map((n) => esc(scent(n))).join(listSep)}</dd>`).join('');
      const people = a.people.map((p) =>
        `<li><span class="swatch" style="background:var(--color-subject-${p.gender === 'woman' ? 'women' : p.gender === 'man' ? 'men' : 'unclear'})"></span>
          ${esc(t(p.gender))}${p.expression ? `${listSep}${esc(mood(p.expression))}` : ''}${isZh ? '：' : ': '}${p.emotions.map((e) => esc(mood(e))).join(listSep)}</li>`).join('');
      body.innerHTML = `
        <img src="${asset(a.image)}" alt="${esc(t('{name} ad, {year}', a))}: ${esc(a.description)}" />
        <div>
          <p class="kicker">${esc(eraName.get(a.era))} · ${a.year}</p>
          <h3>${esc(a.name)}</h3>
          ${a.copy ? `<blockquote style="margin:0 0 var(--space-4);font-family:var(--font-display)">“${esc(a.copy)}”</blockquote>` : ''}
          <dl>
            <dt>${t('Targets')}</dt><dd>${isZh ? t(a.target) : GENDER_LABEL[a.target]}</dd>
            <dt>${t('Shows')}</dt><dd>${SUBJECT_LABEL[a.subject]}</dd>
            <dt>${t('Interaction')}</dt><dd>${esc(mood(a.interaction))}</dd>
            <dt>${t('Suggestiveness')}</dt><dd>${esc(isZh && a.suggestiveness === 'neutral' ? '無' : mood(a.suggestiveness))}</dd>
            <dt>${t('Mood')}</dt><dd>${a.moods.map((m) => esc(mood(m))).join(listSep)}</dd>
            ${notes}
          </dl>
          ${people ? `<p class="figure__title" style="margin-top:var(--space-4)">${t('People and emotions')}</p><ul class="legend" style="flex-direction:column;align-items:flex-start">${people}</ul>` : ''}
          <p class="figure__note"><a href="${esc(a.full)}" target="_blank" rel="noopener">${t('Full-size image')}</a>${a.url ? ` · <a href="${esc(a.url)}" target="_blank" rel="noopener">${t('Fragrantica page')}</a>` : ''}${
            a.source?.url ? ` · <a href="${esc(a.source.url)}" target="_blank" rel="noopener">${t('Source')}</a>` : ''}${
            a.source?.credit ? ` · ${esc(a.source.credit)}` : ''}${
            a.source?.copyUrl ? ` · <a href="${esc(a.source.copyUrl)}" target="_blank" rel="noopener">${t('Quote source')}</a>` : ''}</p>
        </div>`;
      openedBy = lastInput;
      dialog.showModal();
    },
  };
}
