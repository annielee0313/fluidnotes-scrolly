// Cover page: every ad in the archive as a small card in a wide, full-bleed
// grid, oldest on the left. Scrolling slides the grid sideways through time,
// seen through a convex lens: cards swell in the middle of the screen and
// squeeze towards the edges. Motion is eased twice, so it starts and settles
// softly, and fast scrolling makes the lens bulge and the rows ripple a little.
// At the end of the cover the camera pushes in and the article begins.
// Each card sits in a soft, slowly flowing glow in the colour of who the
// perfume targets (women / men / unisex tokens). Hover names the ad; click opens it.
import * as THREE from 'three';
import { token } from '../lib/tokens.js';
import { asset } from '../lib/data.js';

const CAM_Z = 10;
const FOV = 35;
const LENS = 1.6;         // lens strength: higher = bigger centre, tighter edges
const GLOW_PAD = 0.5;     // glow size around a card, as a share of card height

const glowVert = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
const glowFrag = `
  uniform vec3 uColor; uniform float uTime; uniform float uOpacity; uniform vec2 uCard; uniform vec2 uFull; uniform float uSeed;
  varying vec2 vUv;
  float sdBox(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d,0.0)) + min(max(d.x,d.y),0.0); }
  void main(){
    vec2 p = (vUv - 0.5) * uFull;
    float pad = (uFull.y - uCard.y) * 0.5;
    float d = sdBox(p, uCard * 0.5 - 0.02) - 0.02;
    float a = atan(p.y, p.x);
    // flowing brightness around the card
    float flow = 0.55 + 0.45 * sin(a * 2.0 + uTime * 0.9 + uSeed * 6.28) * sin(a * 3.0 - uTime * 0.6 + uSeed * 3.1);
    float fall = exp(-max(d, 0.0) / (pad * 0.38));
    float alpha = fall * mix(0.35, 1.0, flow) * smoothstep(pad, pad * 0.6, d);
    vec3 col = mix(uColor, vec3(1.0), 0.25 * (1.0 - flow));
    gl_FragColor = vec4(col, alpha * uOpacity);
  }`;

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
    const glowMat = new THREE.ShaderMaterial({
      vertexShader: glowVert, fragmentShader: glowFrag, transparent: true, depthWrite: false,
      uniforms: {
        uColor: { value: new THREE.Color(token(`--color-${ad.target}`) || '#999') },
        uTime: { value: 0 }, uOpacity: { value: 1 }, uSeed: { value: rand() },
        uCard: { value: new THREE.Vector2(1, 1) }, uFull: { value: new THREE.Vector2(1, 1) },
      },
    });
    const imgMat = new THREE.MeshBasicMaterial({ color: 0xeeeeee, transparent: true });
    const frame = new THREE.Mesh(geo, glowMat);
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
    const narrow = width < 600;
    const rows = narrow ? 6 : 5;
    const gridH = visH * (narrow ? 0.52 : 0.58);      // grid fills the top of the screen, title below
    const cellH = gridH / rows;
    const cardH = cellH * 0.62;
    const colW = cellH * (narrow ? 0.9 : 0.95);
    const cols = Math.ceil(cards.length / rows);
    L = { visW, visH, rows, cellH, cardH, colW, cols, gridW: cols * colW, top: visH / 2 - visH * 0.06, gridH };
  }

  // eased twice: p1 follows the scroll, p2 follows p1, so motion eases in and out
  let target = 0, p1 = 0, p2 = 0;
  let enter = 0, enterTarget = 0; // "go in" 0–1
  let ripple = 0;                 // grows with scroll speed, relaxes back to 0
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
      const flatX = col * L.colW - offset + c.jitterX * L.colW * 0.22;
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

      c.hover += ((hovered === c.img ? 1 : 0) - c.hover) * Math.min(1, dt * 8);
      const h = L.cardH * c.scale * (0.3 + 0.7 * Math.min(1.3, mag)) * (1 + c.hover * 0.3);
      const w = h * (c.ad.aspect || 0.75);
      c.img.scale.set(w, h, 1);
      const pad = h * GLOW_PAD * (1 + c.hover * 0.4);
      c.frame.scale.set(w + pad * 2, h + pad * 2, 1);
      c.frame.position.z = -0.001;
      const un = c.frame.material.uniforms;
      un.uCard.value.set(w, h); un.uFull.value.set(w + pad * 2, h + pad * 2); un.uTime.value = time;
      c.holder.position.z += c.hover * 0.3;
      // fade cards that are squeezed into the very edges, and everything as we "go in"
      const edge = THREE.MathUtils.clamp((2.3 - Math.abs(u)) / 0.7, 0, 1);
      const a = edge * (1 - enter);
      c.img.material.opacity = a;
      un.uOpacity.value = a * 0.9;
      c.holder.visible = a > 0.01;
    }

    camera.position.set(smoothPointer.x * 0.35, -smoothPointer.y * 0.25, CAM_Z - enter * 7);
    camera.lookAt(0, 0, -5);

    // year of the column in the middle of the screen
    const centreCol = Math.round(offset / L.colW);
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
