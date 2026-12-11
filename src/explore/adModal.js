// Ad detail dialog, shared by the story and the gallery.
import { GENDER_LABEL, SUBJECT_LABEL } from '../lib/tokens.js';
import { titleCase, asset } from '../lib/data.js';

const esc = (s = '') => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function setupAdModal(data) {
  const dialog = document.querySelector('dialog.ad-modal');
  const body = dialog.querySelector('.ad-modal__body');
  const byId = new Map(data.ads.map((a) => [a.id, a]));
  const eraName = new Map(data.eras.map((e) => [e.id, e.name]));

  dialog.querySelector('.ad-modal__close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (ev) => { if (ev.target === dialog) dialog.close(); });

  return {
    open(id) {
      const a = byId.get(id);
      if (!a) return;
      const notes = ['top', 'middle', 'base'].filter((k) => a.notes[k].length)
        .map((k) => `<dt>${titleCase(k === 'middle' ? 'heart' : k)} notes</dt><dd>${a.notes[k].map(esc).join(', ')}</dd>`).join('');
      const people = a.people.map((p) =>
        `<li><span class="swatch" style="background:var(--color-subject-${p.gender === 'woman' ? 'women' : p.gender === 'man' ? 'men' : 'unclear'})"></span>
          ${esc(p.gender)}${p.expression ? `, ${esc(p.expression)}` : ''}: ${p.emotions.map(esc).join(', ')}</li>`).join('');
      body.innerHTML = `
        <img src="${asset(a.image)}" alt="${esc(a.name)} ad, ${a.year}" />
        <div>
          <p class="kicker">${esc(eraName.get(a.era))} · ${a.year}</p>
          <h3>${esc(a.name)}</h3>
          ${a.copy ? `<blockquote style="margin:0 0 var(--space-4);font-family:var(--font-display)">“${esc(a.copy)}”</blockquote>` : ''}
          <p style="font-size:var(--text-sm)">${esc(a.description)}</p>
          <dl>
            <dt>Targets</dt><dd>${GENDER_LABEL[a.target]}</dd>
            <dt>Shows</dt><dd>${SUBJECT_LABEL[a.subject]}</dd>
            <dt>Interaction</dt><dd>${esc(a.interaction)}</dd>
            <dt>Suggestiveness</dt><dd>${esc(a.suggestiveness)}</dd>
            <dt>Mood</dt><dd>${a.moods.map(esc).join(', ')}</dd>
            ${notes}
          </dl>
          ${people ? `<p class="figure__title" style="margin-top:var(--space-4)">People and emotions</p><ul class="legend" style="flex-direction:column;align-items:flex-start">${people}</ul>` : ''}
          <p class="figure__note"><a href="${esc(a.full)}" target="_blank" rel="noopener">Full-size image</a>${a.url ? ` · <a href="${esc(a.url)}" target="_blank" rel="noopener">Fragrantica page</a>` : ''}${
            a.source?.url ? ` · <a href="${esc(a.source.url)}" target="_blank" rel="noopener">Source</a>` : ''}${
            a.source?.credit ? ` · ${esc(a.source.credit)}` : ''}${
            a.source?.copyUrl ? ` · <a href="${esc(a.source.copyUrl)}" target="_blank" rel="noopener">Quote source</a>` : ''}</p>
        </div>`;
      dialog.showModal();
    },
  };
}
