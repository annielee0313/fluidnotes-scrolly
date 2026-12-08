// Intro: every ad in the archive on a slowly turning spiral, oldest at the top.
// Scrolling through the hero moves the camera down the spiral, through time.
// Each card sits on a thin frame in the colour of who the perfume targets.
// Hover shows the ad's name; click opens it.
import * as THREE from 'three';
import { token } from '../lib/tokens.js';
import { asset } from '../lib/data.js';

const PER_TURN = 16;      // cards per full turn of the spiral
const RADIUS = 7;
const PITCH = 0.2;        // vertical drop per card
const CARD_H = 2.2;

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
  stage.prepend(renderer.domElement);
  renderer.domElement.classList.add('hero__canvas');

  const scene = new THREE.Scene();
  const bg = new THREE.Color(token('--color-bg') || '#ffffff');
  scene.fog = new THREE.Fog(bg, 10, 30);
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
  const spiral = new THREE.Group();
  scene.add(spiral);

  const sorted = [...ads].sort((a, b) => a.year - b.year);
  const loader = new THREE.TextureLoader();
  const cardGeo = new THREE.PlaneGeometry(1, 1);
  const frameColor = (target) => new THREE.Color(token(`--color-${target}`) || '#999999');
  const cards = [];

  sorted.forEach((ad, i) => {
    const angle = (i / PER_TURN) * Math.PI * 2;
    const y = -i * PITCH;
    const w = CARD_H * (ad.aspect || 0.75);
    const holder = new THREE.Group();
    holder.position.set(Math.cos(angle) * RADIUS, y, Math.sin(angle) * RADIUS);
    holder.lookAt(0, y, 0);
    holder.rotateY(Math.PI); // face outward

    const frame = new THREE.Mesh(cardGeo, new THREE.MeshBasicMaterial({ color: frameColor(ad.target) }));
    frame.scale.set(w + 0.12, CARD_H + 0.12, 1);
    frame.position.z = -0.01;
    const mat = new THREE.MeshBasicMaterial({ color: 0xeeeeee });
    const card = new THREE.Mesh(cardGeo, mat);
    card.scale.set(w, CARD_H, 1);
    card.userData = { ad, holder };
    loader.load(asset(ad.thumb), (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      mat.map = tex; mat.color.set(0xffffff); mat.needsUpdate = true;
    });
    holder.add(frame, card);
    spiral.add(holder);
    cards.push(card);
  });

  const top = -2.5;        // start a little way in so the first view is full of ads
  const bottom = -(sorted.length - 1) * PITCH - 1;
  let progress = 0;       // 0 = top of spiral (oldest), 1 = bottom (newest)
  let target = 0;
  const pointer = new THREE.Vector2(0, 0);
  const smoothPointer = new THREE.Vector2(0, 0);
  let hovered = null;
  let running = true;
  let lastYear = null;

  function resize() {
    const { width, height } = stage.getBoundingClientRect();
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // pull back on narrow screens so the spiral still fits
    camera.userData.dist = width < 600 ? 24 : 18;
    camera.updateProjectionMatrix();
  }

  const raycaster = new THREE.Raycaster();
  function pick(ev) {
    const r = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(cards, false)[0];
    return hit ? hit.object : null;
  }
  const tip = document.querySelector('.tooltip');
  stage.addEventListener('pointermove', (ev) => {
    const r = stage.getBoundingClientRect();
    pointer.set(((ev.clientX - r.left) / r.width) * 2 - 1, ((ev.clientY - r.top) / r.height) * 2 - 1);
    if (ev.pointerType !== 'mouse') return;
    const obj = pick(ev);
    if (obj !== hovered) {
      if (hovered) hovered.userData.holder.scale.setScalar(1);
      hovered = obj;
      if (hovered) hovered.userData.holder.scale.setScalar(1.12);
      stage.style.cursor = hovered ? 'pointer' : '';
    }
    if (tip) {
      tip.classList.toggle('is-visible', Boolean(hovered));
      if (hovered) {
        const { ad } = hovered.userData;
        tip.innerHTML = `<strong>${ad.name}</strong>, ${ad.year}<br>targets ${ad.target}`;
        tip.style.left = `${ev.clientX + 12}px`; tip.style.top = `${ev.clientY + 12}px`;
      }
    }
  });
  stage.addEventListener('pointerleave', () => { tip?.classList.remove('is-visible'); });
  stage.addEventListener('click', (ev) => {
    if (ev.target.closest('a, button')) return;
    const obj = pick(ev);
    if (obj) onOpen?.(obj.userData.ad.id);
  });

  const clock = new THREE.Clock();
  function frame() {
    if (!running) return;
    const dt = Math.min(clock.getDelta(), 0.05);
    progress += (target - progress) * (reduceMotion ? 1 : Math.min(1, dt * 4));
    smoothPointer.lerp(pointer, reduceMotion ? 1 : Math.min(1, dt * 3));
    if (!reduceMotion) spiral.rotation.y += dt * 0.06;

    const camY = top + (bottom - top) * progress;
    const dist = camera.userData.dist || 18;
    camera.position.set(smoothPointer.x * 2.5, camY + 1.5 - smoothPointer.y * 1.5, dist);
    camera.lookAt(0, camY - 1, 0);

    // report the year of the card level with the camera
    const idx = Math.max(0, Math.min(sorted.length - 1, Math.round(-(camY - 1) / PITCH)));
    const year = sorted[idx].year;
    if (year !== lastYear) { lastYear = year; onYear?.(year); }

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }

  // only render while the hero is on screen
  new IntersectionObserver(([entry]) => {
    const was = running;
    running = entry.isIntersecting;
    if (running && !was) { clock.getDelta(); requestAnimationFrame(frame); }
  }).observe(stage);

  resize();
  new ResizeObserver(resize).observe(stage);
  requestAnimationFrame(frame);

  return {
    /** p in [0, 1]: how far the reader has scrolled through the hero */
    setProgress(p) { target = Math.max(0, Math.min(1, p)); },
  };
}
