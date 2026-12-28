// Cover scroll indicator: a strip of stacked bars, one per period of perfume
// releases (1900–2024). Bars start grey; as the cover scrolls through time,
// every period up to the current year shows its women / men / unisex mix.
// Bar height follows the number of releases (log scale), so busy decades
// stand taller without the early years disappearing.
const ORDER = ['women', 'men', 'unisex']; // top → bottom

export function createYearBars(el, releases) {
  const years = releases.filter((r) => r.total > 0);
  const first = years[0].year, last = years.at(-1).year;
  let bins = [], current = null;

  const track = document.createElement('div');
  track.className = 'yearbars__track';
  const label = document.createElement('span');
  label.className = 'yearbars__year';
  el.append(track, label);

  function build() {
    // pick a period size so bars stay chunky at any width
    const width = el.clientWidth || window.innerWidth;
    const target = Math.max(12, Math.floor(width / (width < 600 ? 14 : 28)));
    const span = Math.max(1, Math.ceil((last - first + 1) / target));
    bins = [];
    for (let y = first; y <= last; y += span) {
      const rows = years.filter((r) => r.year >= y && r.year < y + span);
      const sum = (k) => rows.reduce((s, r) => s + r[k], 0);
      bins.push({ start: y, end: Math.min(last, y + span - 1), total: sum('total'), women: sum('women'), men: sum('men'), unisex: sum('unisex') });
    }
    const logs = bins.map((b) => Math.log(b.total + 1));
    const lo = Math.min(...logs), hi = Math.max(...logs);
    track.innerHTML = bins.map((b, i) => {
      const h = 0.35 + 0.65 * ((logs[i] - lo) / (hi - lo || 1));
      const segs = ORDER.map((k) => `<span class="yearbars__seg" style="--c: var(--color-${k}); flex-grow: ${b[k]}"></span>`).join('');
      return `<span class="yearbars__bar" style="--h: ${h.toFixed(3)}; --i: ${i}">${segs}</span>`;
    }).join('');
    if (current != null) { const y = current; current = null; setYear(y); }
  }

  function setYear(year) {
    if (year === current) return;
    current = year;
    const bars = track.children;
    let at = 0;
    bins.forEach((b, i) => {
      bars[i].classList.toggle('is-on', b.start <= year);
      if (b.start <= year) at = i;
    });
    label.textContent = year;
    const bar = bars[at];
    if (bar) label.style.transform = `translateX(${bar.offsetLeft + bar.offsetWidth / 2}px) translateX(-50%)`;
  }

  build();
  let w = el.clientWidth;
  new ResizeObserver(() => { if (el.clientWidth !== w) { w = el.clientWidth; build(); } }).observe(el);
  return { setYear };
}
