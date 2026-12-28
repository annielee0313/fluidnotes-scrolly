// Cover page: every ad in the archive as a small card in a wide, full-bleed
// grid, oldest on the left. Scrolling slides the grid sideways through time,
// seen through a convex lens: cards swell in the middle of the screen and
// squeeze towards the edges. Motion is eased twice, so it starts and settles
// softly, and fast scrolling makes the lens bulge and the rows ripple a little.
// At the end of the cover the camera pushes in and the article begins.
// No frames: each poster has its bottom-right corner folded over, and the back
// of the poster is the colour of who the perfume targets (women / men / unisex
// tokens). Hovering folds the corner further; clicking flips the poster over
// to show its details on the back; clicking the back opens the full ad.
import * as THREE from 'three';
import { token, SUBJECT_LABEL } from '../lib/tokens.js';
import { asset } from '../lib/data.js';
import { t, isZh } from '../i18n/index.js';

const CAM_Z = 10;
const FOV = 35;
const LENS = 1.6;         // lens strength: higher = bigger centre, tighter edges
const FOLD = 0.15;         // folded corner size, as a share of card width
const FOLD_HOVER = 0.28;
// each row slides sideways by its own share of a column, so posters don't line up in columns
const ROW_SHIFT = [0, 0.55, 0.2, 0.75, 0.4, 0.9];

// poster front: the ad image with its folded corner cut away
const imgVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const imgFrag = `
  uniform sampler2D uMap; uniform float uHasMap; uniform float uOpacity; uniform vec2 uSize; uniform float uFold;
  varying vec2 vUv;
  void main(){
    if ((1.0 - vUv.x) * uSize.x + vUv.y * uSize.y < uFold) discard;
    vec4 c = uHasMap > 0.5 ? texture2D(uMap, vUv) : vec4(0.93, 0.93, 0.93, 1.0);
    gl_FragColor = vec4(c.rgb, uOpacity);
    #include <colorspace_fragment>
  }`;

// the folded-over flap: a right triangle whose right angle sits at (-1,-1),
// scaled by the fold size and pinned to the card's top-right corner
// (flipped vertically below, so it sits in the bottom-right corner)
const flapGeo = new THREE.BufferGeometry();
flapGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, -1, -1, 0, 0, -1, 0], 3));

function backTexture(ad, color) {
  const W = 360, H = Math.round(W / (ad.aspect || 0.75));
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = color; g.fillRect(0, 0, W, H);
  g.fillStyle = '#262B2E';
  const font = getComputedStyle(document.documentElement).getPropertyValue('--font-body') || 'sans-serif';
  const lines = (text, x, y, maxW, lh, f) => {
    g.font = f; let line = ''; let yy = y;
    for (const word of String(text).split(/\s+/)) {
      const test = line ? `${line} ${word}` : word;
      if (g.measureText(test).width > maxW && line) { g.fillText(line, x, yy); line = word; yy += lh; } else line = test;
      if (yy > H - 70) break;
    }
    if (line && yy <= H - 70) g.fillText(line, x, yy);
    return yy + lh;
  };
  let y = 54;
  g.font = `600 22px ${font}`; g.fillText(String(ad.year), 24, y); y += 34;
  y = lines(ad.name, 24, y, W - 48, 32, `600 28px ${font}`) + 8;
  g.font = `16px ${font}`;
  g.fillText(t('For {g}', { g: t(ad.target) }), 24, y); y += 22;
  if (ad.subject) { g.fillText(t('Shows: {s}', { s: isZh ? SUBJECT_LABEL[ad.subject] : ad.subject }), 24, y); y += 30; }
  if (ad.description) lines(ad.description, 24, y, W - 48, 22, `15px ${font}`);
  g.font = `600 16px ${font}`; g.fillText(t('Click to open the ad →'), 24, H - 28);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHeroScene(stage, ads, { onOpen, onYear } = {}) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return null; // no WebGL: the caller shows the static fallback
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.classList.add('hero__canvas');
  stage.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.position.set(0, 0, CAM_Z);

  const sorted = [...ads].sort((a, b) => a.year - b.year || a.name.localeCompare(b.name));
  const loader = new THREE.TextureLoader();
  const geo = new THREE.PlaneGeometry(1, 1);
  const rand = mulberry32(7); // stable "hand-placed" jitter
  // resolves once every thumbnail has loaded (or failed), so the intro can wait for it
  let pending = sorted.length, settleAll;
  const loaded = new Promise((res) => { settleAll = res; });
  const settle = () => { if (--pending <= 0) settleAll(); };
  const cards = sorted.map((ad) => {
    const color = token(`--color-${ad.target}`) || '#999';
    const imgMat = new THREE.ShaderMaterial({
      vertexShader: imgVert, fragmentShader: imgFrag, transparent: true,
      uniforms: { uMap: { value: null }, uHasMap: { value: 0 }, uOpacity: { value: 1 }, uSize: { value: new THREE.Vector2(1, 1) }, uFold: { value: 0.1 } },
    });
    const img = new THREE.Mesh(geo, imgMat);
    const flap = new THREE.Mesh(flapGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true, side: THREE.DoubleSide }));
    flap.position.z = 0.003;
    const back = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color), transparent: true }));
    back.rotation.y = Math.PI;
    back.position.z = -0.003;
    const flipper = new THREE.Group();
    flipper.add(img, flap, back);
    const holder = new THREE.Group();
    holder.add(flipper);
    scene.add(holder);
    loader.load(asset(ad.thumb), (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      imgMat.uniforms.uMap.value = tex; imgMat.uniforms.uHasMap.value = 1;
      settle();
    }, undefined, settle);
    const card = { ad, color, holder, flipper, img, flap, back, jitterX: rand() - 0.5, jitterY: rand() - 0.5, scale: 0.85 + rand() * 0.3, hover: 0, flip: 0, flipped: false, backReady: false, revealDelay: Math.random() * 1.6 };
    img.userData = { card }; back.userData = { card };
    return card;
  });

  // layout values, recomputed on resize
  let L = {};
  function resize() {
    const { width, height } = stage.getBoundingClientRect();
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const visH = 2 * CAM_Z * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const visW = visH * camera.aspect;
    const narrow = width < 600;
    const rows = 6;
    // breathing room: a clear band above the grid and above the year bars (5% from the bottom)
    const padTop = visH * 0.12;   // centre cards grow under the lens, so leave extra room
    const padBottom = visH * (narrow ? 0.22 : 0.2);
    const gridH = visH - padTop - padBottom;
    const cellH = gridH / rows;
    const cardH = cellH * 0.62;
    const colW = cellH * (narrow ? 0.9 : 0.95);
    const cols = Math.ceil(cards.length / rows);
    L = { visW, visH, rows, cellH, cardH, colW, cols, gridW: cols * colW, top: visH / 2 - padTop, gridH };
  }

  // eased twice: p1 follows the scroll, p2 follows p1, so motion eases in and out
  let target = 0, p1 = 0, p2 = 0;
  let enter = 0, enterTarget = 0; // "go in" 0–1
  let ripple = 0;                 // grows with scroll speed, relaxes back to 0
  const pointer = new THREE.Vector2(), smoothPointer = new THREE.Vector2();
  let hovered = null, running = true, lastYear = null;
  let revealAt = Infinity;        // clock time the cards start appearing
  let clear = null;               // screen box kept free for the title, in -1..1 units
  const raycaster = new THREE.Raycaster();
  const imgs = cards.flatMap((c) => [c.img, c.back]);
  function pick(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), camera);
    const hit = raycaster.intersectObjects(imgs, false).find((h) => h.object.userData.card.alpha > 0.5);
    return hit ? hit.object : null;
  }
  stage.addEventListener('pointermove', (ev) => {
    const r = stage.getBoundingClientRect();
    pointer.set(((ev.clientX - r.left) / r.width) * 2 - 1, ((ev.clientY - r.top) / r.height) * 2 - 1);
    if (ev.pointerType !== 'mouse') return;
    const hit = pick(ev);
    hovered = hit ? hit.userData.card : null;
    stage.style.cursor = hovered ? 'pointer' : '';
  });
  stage.addEventListener('pointerleave', () => { hovered = null; });
  let flippedCard = null;
  stage.addEventListener('click', (ev) => {
    if (ev.target.closest('a, button')) return;
    const hit = pick(ev);
    const card = hit?.userData.card;
    if (!card) { if (flippedCard) { flippedCard.flipped = false; flippedCard = null; } return; }
    if (card.flipped) { onOpen?.(card.ad.id); return; }
    if (flippedCard) flippedCard.flipped = false;
    if (!card.backReady) { card.back.material.map = backTexture(card.ad, card.color); card.back.material.color.set(0xffffff); card.back.material.needsUpdate = true; card.backReady = true; }
    card.flipped = true; flippedCard = card;
  });

  const clock = new THREE.Clock();
  const sech2 = (u) => { const c = Math.cosh(u); return 1 / (c * c); };
  function frame() {
    if (!running) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;
    const k = reduceMotion ? 1 : Math.min(1, dt * 3.2);
    p1 += (target - p1) * k;
    p2 += (p1 - p2) * k;
    enter += (enterTarget - enter) * (reduceMotion ? 1 : Math.min(1, dt * 4));
    const speed = Math.abs(p1 - p2) * 40;
    ripple += (Math.min(1, speed) - ripple) * Math.min(1, dt * 2.5);
    if (reduceMotion) ripple = 0;
    smoothPointer.lerp(pointer, reduceMotion ? 1 : Math.min(1, dt * 2));

    const half = L.visW / 2;
    // centre of the screen in flat grid units: oldest column starts near the
    // left edge, newest column ends near the right edge
    const start = half * 0.85;
    const end = Math.max(start, L.gridW - half * 0.85);
    const offset = start + p2 * (end - start);
    const lens = LENS * (1 + ripple * 0.25);
    const norm = Math.tanh(lens);

    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      const col = Math.floor(i / L.rows), row = i % L.rows;
      const flatX = (col + ROW_SHIFT[row % ROW_SHIFT.length]) * L.colW - offset + c.jitterX * L.colW * 0.4;
      const u = flatX / half;                          // -1..1 across the screen
      // convex lens (barrel): x is squeezed towards the edges, never past them
      const x = (half * 1.06 * Math.tanh(lens * u)) / norm;
      const mag = (lens * sech2(lens * u)) / norm;      // local magnification
      const sy = 0.78 + 0.22 * Math.min(1.2, mag);     // rows spread more in the middle
      const wave = Math.sin(time * 0.9 + col * 0.45 + row * 0.6) * L.cellH * (0.04 + ripple * 0.12);
      const rowY = L.gridH / 2 - (row + 0.5) * L.cellH + c.jitterY * L.cellH * 0.18;
      const y = L.top - L.gridH / 2 + rowY * sy + wave;
      const z = Math.min(1.3, mag) * 1.1 - 0.9;
      c.holder.position.set(x, y, z);
      c.holder.rotation.y = -Math.sign(u) * (1 - Math.min(1, mag)) * 0.9;

      c.hover += ((hovered === c ? 1 : 0) - c.hover) * Math.min(1, dt * 6);
      c.flip += ((c.flipped ? 1 : 0) - c.flip) * (reduceMotion ? 1 : Math.min(1, dt * 5));
      const grow = 1 + c.hover * 0.12 + c.flip * 0.9;   // flipped cards come forward, readable
      const h = L.cardH * c.scale * (0.3 + 0.7 * Math.min(1.3, mag)) * grow;
      const w = h * (c.ad.aspect || 0.75);
      c.img.scale.set(w, h, 1);
      c.back.scale.set(w, h, 1);
      const fold = w * (FOLD + (FOLD_HOVER - FOLD) * c.hover);
      const un = c.img.material.uniforms;
      un.uSize.value.set(w, h); un.uFold.value = fold;
      c.flap.position.set(w / 2, -h / 2, 0.003);
      c.flap.scale.set(fold, -fold, 1);
      // ease in and out of the flip, with a little lift at the halfway point
      const e = c.flip * c.flip * (3 - 2 * c.flip);
      c.flipper.rotation.y = e * Math.PI;
      c.holder.position.z += c.hover * 0.25 + Math.sin(e * Math.PI) * 0.6 + e * 1.2;
      if (c.flip > 0.01) c.holder.rotation.y *= 1 - e;
      // fade cards that are squeezed into the very edges, and everything as we "go in"
      const edge = THREE.MathUtils.clamp((2.3 - Math.abs(u)) / 0.7, 0, 1);
      // intro: each card fades and drifts forward at its own moment
      const r = THREE.MathUtils.clamp((time - revealAt - c.revealDelay) / 1.1, 0, 1);
      const rv = r * r * (3 - 2 * r);
      c.holder.position.z -= (1 - rv) * 1.5;
      // cards fade out while they pass behind the title and subhead
      let behind = 1;
      if (clear) {
        const ox = Math.abs(x / half - clear.x) - clear.w - w / (2 * half);
        const oy = Math.abs(y / (L.visH / 2) - clear.y) - clear.h - h / L.visH;
        const t = THREE.MathUtils.clamp(Math.max(ox, oy) / 0.12 + 1, 0, 1);
        behind = 0.06 + 0.94 * t * t * (3 - 2 * t);
      }
      const a = edge * (1 - enter) * rv * behind;
      c.alpha = a;
      un.uOpacity.value = a;
      c.flap.material.opacity = a;
      c.back.material.opacity = a;
      c.holder.visible = a > 0.01;
      c.holder.renderOrder = c.flip > 0.01 ? 10 : 0;
    }

    camera.position.set(smoothPointer.x * 0.35, -smoothPointer.y * 0.25, CAM_Z - enter * 7);
    camera.lookAt(0, 0, -5);

    // year the travel has reached: oldest ad at the start, newest at the end
    const idx = Math.round(THREE.MathUtils.clamp(p2, 0, 1) * (cards.length - 1));
    const year = cards[idx].ad.year;
    if (year !== lastYear) { lastYear = year; onYear?.(year); }

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  new IntersectionObserver(([entry]) => {
    const was = running;
    running = entry.isIntersecting;
    if (running && !was) { clock.getDelta(); requestAnimationFrame(frame); }
  }).observe(stage);

  resize();
  new ResizeObserver(resize).observe(stage);
  requestAnimationFrame(frame);

  return {
    /** travel through time, 0–1 */
    setProgress(p) { target = THREE.MathUtils.clamp(p, 0, 1); },
    /** push into the grid at the end of the cover, 0–1 */
    setEnter(e) { enterTarget = THREE.MathUtils.clamp(e, 0, 1); },
    /** resolves when every thumbnail has loaded or failed */
    loaded,
    /** start the staggered card reveal (instant with reduced motion) */
    /** keep a screen box (fractions -1..1 from the centre) free of cards */
    setClear(box) { clear = box; },
    reveal() { if (revealAt === Infinity) revealAt = reduceMotion ? -10 : clock.elapsedTime; },
  };
}

function mulberry32(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
