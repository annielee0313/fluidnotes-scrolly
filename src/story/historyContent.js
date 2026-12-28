// Content for the history prelude: the moments on the line and the
// Met Museum objects shown with them (Open Access, public domain / CC0).
// Images live in public/history/.

const MET = (id) => `https://www.metmuseum.org/art/collection/search/${id}`;

/** one entry per prelude step; start = its label on the line, matching the start of `dates` */
export const MOMENTS = [
  {
    key: 'egypt', start: '3000 BCE', era: 'Ancient Egypt', dates: 'c. 3000–30 BCE',
    objects: [
      { id: 543933, src: 'history/met-543933.jpg', title: 'Ointment jar inscribed with the name of King Pepi I', date: 'c. 2289–2255 BCE' },
      { id: 544530, src: 'history/met-544530.jpg', title: 'Unguent vase of Queen Kiya', date: 'c. 1347–1330 BCE' },
    ],
  },
  {
    key: 'greece', start: '600 BCE', era: 'Greece and Rome', dates: 'c. 600 BCE–400 CE',
    objects: [
      { id: 247193, src: 'history/met-247193.jpg', title: 'Aryballos (oil flask), Corinth', date: 'c. 595–570 BCE' },
      { id: 239758, src: 'history/met-239758.jpg', title: 'Glass perfume bottle, Roman', date: '1st century CE' },
    ],
  },
  {
    key: 'distill', start: '800', era: 'The Islamic world', dates: 'c. 800–1200',
    objects: [{ id: 451708, src: 'history/met-451708.jpg', title: 'Glass bottle, Islamic world', date: '10th–11th century' }],
  },
  {
    key: 'europe', start: '1600', era: 'Europe', dates: '1600s–1700s',
    objects: [{ id: 825830, src: 'history/met-825830.jpg', title: 'Perfume bottle, Europe', date: '1760s' }],
  },
  {
    key: 'split', start: '1800', era: 'The split', dates: '1800s',
    objects: [{ id: 2171, src: 'history/met-2171.jpg', title: 'Perfume bottle, American or French', date: '1840–50' }],
  },
].map((m) => ({ ...m, objects: m.objects.map((o) => ({ ...o, url: MET(o.id) })) }));
