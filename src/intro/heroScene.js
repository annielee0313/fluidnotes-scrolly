// Cover page: every ad in the archive as a small card in a wide grid, oldest
// on the left. Scrolling moves the grid sideways through time; near the edges
// of the screen the grid bends away from the viewer. At the end of the cover the
// camera pushes into the grid and the article begins ("going in").
// Card frames use the colour of who the perfume targets. Hover shows the ad's
// name; click opens it.
import * as THREE from 'three';
import { token } from '../lib/tokens.js';
import { asset } from '../lib/data.js';

const CAM_Z = 10;
const FOV = 35;
const BEND_RADIUS = 7;    // larger = flatter; edges curl away from the viewer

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
  const cards = sorted.map((ad) => {
    const frameMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(token(`--color-${ad.target}`) || '#999'), transparent: true });
    const imgMat = new THREE.MeshBasicMaterial({ color: 0xe8e8e8, transparent: true });
    const frame = new THREE.Mesh(geo, frameMat);
    const img = new THREE.Mesh(geo, imgMat);
    img.position.z = 0.002;
    const holder = new THREE.Group();
    holder.add(frame, img);
    scene.add(holder);
    loader.load(asset(ad.thumb), (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      imgMat.map = tex; imgMat.color.set(0xffffff); imgMat.needsUpdate = true;
    });
    img.userData = { ad };
    return { ad, holder, frame, img, jitterX: rand() - 0.5, jitterY: rand() - 0.5, scale: 0.85 + rand() * 0.3, hover: 0 };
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
    const rows = width < 600 ? 6 : 5;
    const cellH = (visH * 0.55) / rows;              // grid fills the top ~55% of the screen
    const cardH = cellH * 0.6;                        // small cards with air around them
    const colW = cellH * (width < 600 ? 1.1 : 1.25);
    const cols = Math.ceil(cards.length / rows);
    L = { visW, visH, rows, cellH, cardH, colW, cols, gridW: cols * colW };
  }

  let progress = 0, target = 0;   // horizontal travel 0–1
  let enter = 0, enterTarget = 0; // "go in" 0–1
  const pointer = new THREE.Vector2(), smoothPointer = new THREE.Vector2();
  let hovered = null, running = true, lastYear = null;

  const raycaster = new THREE.Raycaster();
  const imgs = cards.map((c) => c.img);
  function pick(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), camera);
    const hit = raycaster.intersectObjects(imgs, false)[0];
    return hit ? hit.object : null;
  }
  const tip = document.querySelector('.tooltip');
  stage.addEventListener('pointermove', (ev) => {
    const r = stage.getBoundingClientRect();
    pointer.set(((ev.clientX - r.left) / r.width) * 2 - 1, ((ev.clientY - r.top) / r.height) * 2 - 1);
    if (ev.pointerType !== 'mouse') return;
    hovered = pick(ev);
    stage.style.cursor = hovered ? 'pointer' : '';
    if (!tip) return;
    tip.classList.toggle('is-visible', Boolean(hovered));
    if (hovered) {
      const { ad } = hovered.userData;
      tip.innerHTML = `<strong>${ad.name}</strong>, ${ad.year}<br>targets ${ad.target}`;
      tip.style.left = `${ev.clientX + 12}px`; tip.style.top = `${ev.clientY + 12}px`;
    }
  });
  stage.addEventListener('pointerleave', () => { hovered = null; tip?.classList.remove('is-visible'); });
  stage.addEventListener('click', (ev) => {
    if (ev.target.closest('a, button')) return;
    const obj = pick(ev);
    if (obj) onOpen?.(obj.userData.ad.id);
  });

  const clock = new THREE.Clock();
  function frame() {
    if (!running) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    const k = reduceMotion ? 1 : Math.min(1, dt * 5);
    progress += (target - progress) * k;
    enter += (enterTarget - enter) * k;
    smoothPointer.lerp(pointer, reduceMotion ? 1 : Math.min(1, dt * 3));

    // horizontal offset: the first column starts at the right of the screen,
    // the last column ends at the left
    // offset = flat x of the screen centre. Start with the oldest column near the
    // left edge, end with the newest column near the right edge.
    const start = L.visW * 0.42;
    const end = Math.max(start, L.gridW - L.visW * 0.42);
    const offset = start + progress * (end - start);

    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      const col = Math.floor(i / L.rows), row = i % L.rows;
      const flatX = col * L.colW - offset + c.jitterX * L.colW * 0.25;
      const y = L.visH * 0.42 - (row + 0.5) * L.cellH + c.jitterY * L.cellH * 0.2;
      // bend: wrap flat x around the outside of a wide drum, so the centre
      // bulges towards the viewer and the edges fall away (convex)
      const theta = flatX / BEND_RADIUS;
      const x = Math.sin(theta) * BEND_RADIUS;
      const z = (Math.cos(theta) - 1) * BEND_RADIUS;
      c.holder.position.set(x, y, z);
      c.holder.rotation.y = theta;
      c.hover += ((hovered === c.img ? 1 : 0) - c.hover) * Math.min(1, dt * 10);
      const h = L.cardH * c.scale * (1 + c.hover * 0.35);
      const w = h * (c.ad.aspect || 0.75);
      c.img.scale.set(w, h, 1);
      c.frame.scale.set(w + 0.05, h + 0.05, 1);
      c.holder.position.z += c.hover * 0.3;
      // fade cards that curl far round the edges, and everything as we "go in"
      const edge = THREE.MathUtils.clamp(1 - (Math.abs(theta) - 0.9) / 0.6, 0, 1);
      const a = edge * (1 - enter);
      c.img.material.opacity = a;
      c.frame.material.opacity = a;
      c.holder.visible = a > 0.01 && Math.abs(theta) < 1.55;
    }

    camera.position.set(smoothPointer.x * 0.4, -smoothPointer.y * 0.3, CAM_Z - enter * 7);
    camera.lookAt(0, 0, -5);

    // year of the column in the middle of the screen
    const centreCol = Math.round((offset) / L.colW);
    const idx = THREE.MathUtils.clamp(centreCol * L.rows, 0, cards.length - 1);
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
