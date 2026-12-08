// Segmented button groups: <div class="seg" data-seg="name"><button data-value>…</div>
export function bindSeg(name, onChange) {
  const group = document.querySelector(`[data-seg="${name}"]`);
  group.addEventListener('click', (ev) => {
    const btn = ev.target.closest('button[data-value]');
    if (!btn) return;
    group.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    onChange(btn.dataset.value);
  });
  return group;
}
