// The pink and blue lines that tie Part 1 to Part 2. They fork from the 1800
// dot on the Part 1 line (drawn in history.js), turn down the right-hand side,
// run past the Part 2 title, cross to the left and end where the women's and
// men's lines start on the releases chart.
//
// The figures on either side are sticky, so they slide against the page. The
// pieces only ever meet on straight vertical runs at the same x, which keeps
// them joined at every scroll position without any scroll listener.
import { token } from '../lib/tokens.js';

const NS = 'http://www.w3.org/2000/svg';
export const THREADS = ['women', 'men'];

/** x of each line, measured from the right edge of the Part 1 figure and the
 *  left edge of the Part 2 figure. On phones they run in the page margin. */
export function lanes() {
  return window.innerWidth < 900
    ? { right: { women: 14, men: 7 }, left: { women: -7, men: -14 } }
    : { right: { women: -1, men: -13 }, left: { women: -12, men: -24 } };
}

/** right-angled path through points, with rounded corners */
export function roundedPath(pts, r) {
  let d = `M${pts[0]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]];
    const toward = (p) => {
      const len = Math.hypot(p[0] - b[0], p[1] - b[1]) || 1;
      const k = Math.min(r, len / 2) / len;
      return [b[0] + (p[0] - b[0]) * k, b[1] + (p[1] - b[1]) * k];
    };
    d += ` L${toward(a)} Q${b} ${toward(c)}`;
  }
  return `${d} L${pts.at(-1)}`;
}

function layer(parent) {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('class', 'thread');
  svg.setAttribute('aria-hidden', 'true');
  const paths = Object.fromEntries(THREADS.map((g) => {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('stroke', token(`--color-${g}`));
    svg.append(p);
    return [g, p];
  }));
  parent.append(svg);
  return { svg, paths };
}

/** timeline: the releases chart, which knows where its lines start */
export function setupThread(timeline) {
  const from = document.querySelector('[data-chapter="history"] .scrolly__figure');
  const intro = document.querySelector('#releases');
  const section = document.querySelector('[data-chapter="releases"]');
  const figure = section?.querySelector('.scrolly__figure');
  const chart = section?.querySelector('[data-chart="timeline"]');
  if (!from || !intro || !figure || !chart) return { show() {} };
  const title = layer(intro);
  const entry = layer(figure);

  function draw() {
    const lane = lanes();
    const box = intro.getBoundingClientRect();
    const right = from.getBoundingClientRect().right - box.left;
    const left = figure.getBoundingClientRect().left - box.left;
    const end = section.getBoundingClientRect().top - box.top; // the next section slides over from here
    // cross just above the chart, clear of the title text
    const cross = { men: end - 64, women: end - 52 };
    THREADS.forEach((g) => {
      const x0 = right + lane.right[g], x1 = left + lane.left[g];
      title.paths[g].setAttribute('d', roundedPath([[x0, 0], [x0, cross[g]], [x1, cross[g]], [x1, end + 1]], 20));
    });

    const f = figure.getBoundingClientRect(), c = chart.getBoundingClientRect();
    const start = timeline.lineStart();
    THREADS.forEach((g) => {
      // start a little above the figure, to overlap the title's lines across its margin
      const x = lane.left[g], y = c.top - f.top + start[g];
      entry.paths[g].setAttribute('d', roundedPath([[x, -40], [x, y], [c.left - f.left + start.x, y]], 20));
    });
  }
  const ro = new ResizeObserver(draw);
  [intro, from, figure, chart].forEach((el) => ro.observe(el));
  window.addEventListener('resize', draw);
  draw();

  return { show(on) { entry.svg.classList.toggle('is-off', !on); } };
}
