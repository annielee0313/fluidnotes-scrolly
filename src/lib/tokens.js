// Charts read colours from the CSS variables in src/styles/tokens.css,
// so restyling never requires touching chart code.

const css = () => getComputedStyle(document.documentElement);
export const token = (name) => css().getPropertyValue(name).trim();

export const GENDERS = ['women', 'men', 'unisex'];
export const SUBJECTS = ['women', 'men', 'both', 'unclear', 'none'];

export const genderColor = (g) => token(`--color-${g}`);
export const subjectColor = (s) => token(`--color-subject-${s}`);
export const categoryColor = (c) => token(`--cat-${String(c).toLowerCase()}`) || token('--cat-others');
export const duration = () => parseFloat(token('--duration')) || 0;

export const GENDER_LABEL = { women: 'Women', men: 'Men', unisex: 'Unisex' };
export const SUBJECT_LABEL = {
  women: 'Only women',
  men: 'Only men',
  both: 'Women and men',
  unclear: 'Unclear gender',
  none: 'No people',
};
