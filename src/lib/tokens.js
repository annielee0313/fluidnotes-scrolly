// Charts read colours from the CSS variables in src/styles/tokens.css,
// so restyling never requires touching chart code.

import { t } from '../i18n/index.js';
const css = () => getComputedStyle(document.documentElement);
export const token = (name) => css().getPropertyValue(name).trim();

export const GENDERS = ['women', 'men', 'unisex'];
export const SUBJECTS = ['women', 'men', 'both', 'unclear', 'none'];

export const genderColor = (g) => token(`--color-${g}`);
export const subjectColor = (s) => token(`--color-subject-${s}`);
export const duration = () => parseFloat(token('--duration')) || 0;

export const GENDER_LABEL = { women: t('Women'), men: t('Men'), unisex: t('Unisex') };
export const SUBJECT_LABEL = {
  women: t('Only women'),
  men: t('Only men'),
  both: t('Women and men'),
  unclear: t('Unclear gender'),
  none: t('No people'),
};
