import * as THREE from '../vendor/three.module.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';

/* ---------- Geometrie ---------- */

/** Unisce le normali dei vertici coincidenti: elimina le linee visibili sugli spigoli. */
function smooth(g) {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, sum = new Map(), keys = [];
  for (let i = 0; i < p.count; i++) {
    const k = `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`;
    keys.push(k);
    const s = sum.get(k) || [0, 0, 0];
    s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); sum.set(k, s);
  }
  for (let i = 0; i < p.count; i++) { const s = sum.get(keys[i]), l = Math.hypot(...s) || 1; n.setXYZ(i, s[0] / l, s[1] / l, s[2] / l); }
  return g;
}
/** Blocco imbottito: scatola con bordi tondi, facce gonfie e, volendo, lavorazione capitonné sul davanti. */
function pad(w, h, d, { r = 0.06, puff = 0.03, seg = 30, tuft = null, crown = 0 } = {}) {
  const g = new THREE.BoxGeometry(w, h, d, seg, seg, tuft ? 4 : Math.max(8, Math.round(seg * 0.6)));
  const p = g.attributes.position, uv = g.attributes.uv, nr = g.attributes.normal, v = new THREE.Vector3(), c = new THREE.Vector3();
  const H = new THREE.Vector3(w / 2, h / 2, d / 2);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = [Math.abs(nr.getX(i)), Math.abs(nr.getY(i)), Math.abs(nr.getZ(i))];
    uv.setXY(i, a[0] > 0.5 ? v.z : v.x, a[1] > 0.5 ? v.z : v.y); // coordinate in metri: la trama ha la stessa scala ovunque
    const u = v.x / H.x, t = v.y / H.y, s = v.z / H.z, front = nr.getZ(i) > 0.5;
    c.set(THREE.MathUtils.clamp(v.x, -H.x + r, H.x - r), THREE.MathUtils.clamp(v.y, -H.y + r, H.y - r), THREE.MathUtils.clamp(v.z, -H.z + r, H.z - r));
    const dir = v.clone().sub(c); if (dir.lengthSq() > 1e-9) v.copy(c).addScaledVector(dir.normalize(), r);
    const bx = 1 - u * u, by = 1 - t * t, bz = 1 - s * s;
    if (a[0] > 0.5) v.x += Math.sign(u) * puff * by * bz; else if (a[1] > 0.5) v.y += Math.sign(t) * puff * bx * bz; else v.z += Math.sign(s) * puff * bx * by;
    if (crown) v.y += crown * bx * Math.max(0, t);
    if (tuft && front) {
      const e = Math.min(1, Math.min(1 - Math.abs(u), 1 - Math.abs(t)) * 5), x = v.x / tuft.x, y = v.y / tuft.y;
      const fold = Math.pow(Math.abs(Math.sin(Math.PI * (x + y)) * Math.sin(Math.PI * (x - y))), 0.42);
      v.z += tuft.depth * (fold - 0.62) * e;
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return smooth(g);
}
function tube(points, r, closed = false, n = 80) { return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed, 'catmullrom', 0.25), n, r, 8, closed); }
function roundedLoop(w, d, r, y) {
  const pts = [];
  for (const [sx, sz, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let k = 0; k <= 4; k++) { const a = (a0 + k / 4) * Math.PI / 2; pts.push(new THREE.Vector3(sx * (w / 2 - r) + Math.cos(a) * r, y, sz * (d / 2 - r) + Math.sin(a) * r)); }
  return pts;
}

/* ---------- Trame disegnate al momento ---------- */
function weave(kind) {
  const S = 512, make = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const bump = make(), b = bump.getContext('2d'), col = make(), k = col.getContext('2d');
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  k.fillStyle = '#fff'; k.fillRect(0, 0, S, S); b.fillStyle = '#808080'; b.fillRect(0, 0, S, S);
  if (kind === 'velvet') {
    for (let i = 0; i < 26000; i++) { const g = 105 + rnd() * 50 | 0; b.fillStyle = `rgb(${g},${g},${g})`; b.fillRect(rnd() * S, rnd() * S, 1.5, 3); }
  } else if (kind === 'boucle') {
    for (let i = 0; i < 5200; i++) { const x = rnd() * S, y = rnd() * S, r = 4 + rnd() * 6, g = 70 + rnd() * 170 | 0; for (const [c, a] of [[b, 0.75], [k, 0.16]]) { c.strokeStyle = `rgba(${g},${g},${g},${a})`; c.lineWidth = 2.6; c.beginPath(); c.arc(x, y, r, rnd() * 6, rnd() * 6 + 3); c.stroke(); } }
  } else {
    const n = 64, q = S / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const over = (x + y) % 2, j = rnd() * 60, g = (over ? 165 : 80) + j | 0; b.fillStyle = `rgb(${g},${g},${g})`; b.fillRect(x * q + (over ? 0 : 1), y * q + (over ? 1 : 0), q - (over ? 0 : 2), q - (over ? 2 : 0));
      const t = 214 + rnd() * 41 | 0; k.fillStyle = `rgb(${t},${t},${t})`; k.fillRect(x * q, y * q, q, q);
    }
    if (kind === "stripe") { k.fillStyle = "#24406f"; k.globalAlpha = 0.93; k.fillRect(0, 0, S, S); k.fillStyle = "#e8e0d4"; for (const [x, w] of [[56, 60], [128, 10], [312, 60], [384, 10]]) k.fillRect(x, 0, w, S); k.globalAlpha = 1; }
  }
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; const s = { velvet: 5, boucle: 3.4, linen: 4, stripe: 4.6 }[kind]; t.repeat.set(s, s); return t; };
  return { bump: tex(bump, false), map: tex(col, true) };
}

/* ---------- Poltrona a strati ---------- */
function buildChair(fabric, foamMat) {
  const root = new THREE.Group();
  const layers = Object.fromEntries(['frame', 'springs', 'foam', 'cover'].map((n) => { const g = new THREE.Group(); root.add(g); return [n, g]; }));
  const wood = new THREE.MeshStandardMaterial({ color: '#8a5a34', roughness: 0.55 }), darkWood = new THREE.MeshStandardMaterial({ color: '#3b2115', roughness: 0.38 });
  const steel = new THREE.MeshStandardMaterial({ color: '#c9ccd2', metalness: 1, roughness: 0.28 }), brass = new THREE.MeshStandardMaterial({ color: '#d9a441', metalness: 1, roughness: 0.25 });
  const jute = new THREE.MeshStandardMaterial({ color: '#b08a55', roughness: 0.95 });
  const add = (layer, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; layers[layer].add(m); return m; };
  // Pezzi ripetuti (borchie, molle, bottoni) disegnati in un colpo solo
  const many = (parent, geo, mat, points) => { const m = new THREE.InstancedMesh(geo, mat, points.length), t = new THREE.Matrix4(); points.forEach((p, i) => m.setMatrixAt(i, t.makeTranslation(...p))); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; parent.add(m); };
  const nails = [], coils = [], buttons = [];
  const TILT = -0.16;

  // Fusto
  const leg = new THREE.LatheGeometry([[0, 0], [0.02, 0], [0.024, 0.02], [0.018, 0.05], [0.028, 0.1], [0.034, 0.15], [0.026, 0.165], [0.036, 0.18], [0.036, 0.22], [0, 0.22]].map(([x, y]) => new THREE.Vector2(x, y)), 28);
  for (const x of [-0.38, 0.38]) { add('frame', leg, darkWood, x, 0, 0.33); add('frame', new THREE.CylinderGeometry(0.03, 0.02, 0.22, 4), darkWood, x, 0.11, -0.34, 0.12, Math.PI / 4); }
  const bar = (w, h, d, x, y, z, rx = 0, rz = 0) => add('frame', new THREE.BoxGeometry(w, h, d), wood, x, y, z, rx, 0, rz);
  bar(0.84, 0.09, 0.035, 0, 0.27, 0.35); bar(0.84, 0.09, 0.035, 0, 0.27, -0.35);
  for (const s of [-1, 1]) { bar(0.035, 0.09, 0.7, s * 0.4, 0.27, 0); bar(0.035, 0.34, 0.05, s * 0.4, 0.46, 0.33); bar(0.035, 0.045, 0.66, s * 0.4, 0.62, 0); bar(0.045, 0.72, 0.045, s * 0.34, 0.63, -0.39, TILT); }
  bar(0.7, 0.06, 0.04, 0, 0.97, -0.445, TILT); bar(0.7, 0.05, 0.035, 0, 0.5, -0.37, TILT);

  // Cinghie e molle
  for (let i = 0; i < 5; i++) { add('springs', new THREE.BoxGeometry(0.055, 0.006, 0.72), jute, -0.28 + i * 0.14, 0.3 + (i % 2) * 0.006, 0); add('springs', new THREE.BoxGeometry(0.82, 0.006, 0.055), jute, 0, 0.303 + ((i + 1) % 2) * 0.006, -0.27 + i * 0.135); }
  const coil = tube(Array.from({ length: 91 }, (_, i) => { const t = i / 90, a = t * Math.PI * 2 * 5, r = 0.05 - 0.018 * Math.sin(t * Math.PI); return new THREE.Vector3(Math.cos(a) * r, t * 0.1, Math.sin(a) * r); }), 0.0042, false, 130);
  for (let x = 0; x < 4; x++) for (let z = 0; z < 4; z++) coils.push([-0.24 + x * 0.16, 0.312, -0.24 + z * 0.16]);
  many(layers.springs, coil, steel, coils);

  // Imbottitura
  add('foam', pad(0.7, 0.13, 0.7, { r: 0.03, puff: 0.012, seg: 14 }), foamMat, 0, 0.475, 0.02);
  add('foam', pad(0.66, 0.6, 0.12, { r: 0.03, puff: 0.012, seg: 14 }), foamMat, 0, 0.78, -0.35, TILT);
  for (const s of [-1, 1]) { add('foam', pad(0.1, 0.3, 0.68, { r: 0.025, puff: 0.006, seg: 12 }), foamMat, s * 0.44, 0.43, 0); add('foam', new THREE.CylinderGeometry(0.075, 0.075, 0.68, 32), foamMat, s * 0.46, 0.63, 0, Math.PI / 2); }

  // Rivestimento
  add('cover', pad(0.755, 0.17, 0.74, { r: 0.065, puff: 0.032, seg: 36 }), fabric, 0, 0.5, 0.045);
  for (const y of [0.066, -0.066]) add('cover', tube(roundedLoop(0.763, 0.748, 0.07, 0), 0.0065, true, 160), fabric, 0, 0.5 + y, 0.045);
  add('cover', pad(0.86, 0.2, 0.1, { r: 0.03, puff: 0.012, seg: 24 }), fabric, 0, 0.315, 0.355);
  const T = { x: 0.215, y: 0.25, depth: 0.062 };
  const back = new THREE.Group(); back.position.set(0, 0.79, -0.345); back.rotation.x = TILT; layers.cover.add(back);
  const shell = new THREE.Mesh(pad(0.74, 0.7, 0.2, { r: 0.075, puff: 0.03, seg: 110, tuft: T, crown: 0.055 }), fabric); shell.castShadow = shell.receiveShadow = true; back.add(shell);
  const btn = new THREE.SphereGeometry(0.0135, 18, 12); btn.scale(1, 1, 0.55);
  for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) { const x = (a + b) / 2 * T.x, y = (a - b) / 2 * T.y; if (Math.abs(x) < 0.31 && Math.abs(y) < 0.29) { buttons.push([x, y + 0.055 * (1 - (x / 0.37) ** 2) * Math.max(0, y / 0.35), 0.1 - 0.021 + 0.03 * (1 - (x / 0.37) ** 2) * (1 - (y / 0.35) ** 2)]); } }
  many(back, btn, fabric, buttons);
  for (const s of [-1, 1]) {
    add('cover', pad(0.13, 0.36, 0.78, { r: 0.035, puff: 0.01, seg: 24 }), fabric, s * 0.44, 0.41, 0.005);
    const roll = new THREE.CapsuleGeometry(0.098, 0.7, 14, 40); { const p = roll.attributes.position, u = roll.attributes.uv; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (Math.abs(y) > 0.35) p.setY(i, Math.sign(y) * (0.35 + (Math.abs(y) - 0.35) * 0.35)); u.setXY(i, u.getX(i) * 0.62, y); } roll.computeVertexNormals(); }
    add('cover', roll, fabric, s * 0.465, 0.63, 0.005, Math.PI / 2);
    add('cover', new THREE.TorusGeometry(0.083, 0.006, 10, 48), fabric, s * 0.465, 0.63, 0.383);
    for (let i = 0; i < 16; i++) { const a = -0.55 + i / 15 * (Math.PI + 1.1); nails.push([s * 0.465 + Math.cos(a) * 0.066, 0.63 + Math.sin(a) * 0.066, 0.388]); }
    for (let i = 0; i < 12; i++) nails.push([s * 0.44 + s * 0.028, 0.255 + i * 0.026, 0.398]);
  }
  for (let i = 0; i < 30; i++) nails.push([-0.363 + i * 0.02503, 0.236, 0.412]);
  many(layers.cover, new THREE.SphereGeometry(0.0085, 12, 8), brass, nails);
  return { root, layers };
}

/* ---------- Tende ---------- */
class Curtain {
  constructor(side, material) {
    this.side = side; this.cols = 170; this.rows = 14;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, this.cols, this.rows), material);
    this.mesh.frustumCulled = false; this.w = 4; this.h = 4;
  }
  /** open: 0 chiusa, 1 raccolta di lato. Pieghe e normali sono calcolate con la stessa formula. */
  update(open, time, edge) {
    const p = this.mesh.geometry.attributes.position, n = this.mesh.geometry.attributes.normal, { cols, rows, side } = this;
    const inner = THREE.MathUtils.lerp(-0.04, edge, open), width = this.w - inner, amp = THREE.MathUtils.lerp(0.055, 0.1, open), folds = 11 * Math.PI * 2; let i = 0;
    for (let r = 0; r <= rows; r++) {
      const v = r / rows, y = this.h * (0.5 - v), fall = 0.35 + 0.65 * v;
      for (let c = 0; c <= cols; c++, i++) {
        const u = c / cols, ph = u * folds + Math.sin(v * 2.2 + u * 9) * 0.35 + Math.sin(time * 0.7 + u * 5) * 0.12 * v, sway = Math.sin(time * 0.55 + u * 4) * 0.012 * v * v, sag = (Math.exp(-(((v - 0.62) / 0.2) ** 2)) * 0.13 - v * 0.05) * open * (1 - u);
        p.setXYZ(i, side * (inner + sag + u * width + Math.sin(ph * 2) * 0.018 * fall) + sway, y, Math.sin(ph) * amp * fall);
        const dz = Math.cos(ph) * amp * fall * folds, l = Math.hypot(dz, width); n.setXYZ(i, -side * dz / l, 0, width / l);
      }
    }
    p.needsUpdate = n.needsUpdate = true;
  }
}

/* ---------- Scena ---------- */
export function createScene(canvas, fabrics, { still = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.42; pm.dispose();
  const key = new THREE.DirectionalLight('#fff1dc', 3.1); key.position.set(-2.2, 3.4, 2.6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.012;
  Object.assign(key.shadow.camera, { left: -1.4, right: 1.4, top: 2.2, bottom: -0.8, near: 1, far: 9 }); scene.add(key);
  const rim = new THREE.DirectionalLight('#dfe8ff', 1.5); rim.position.set(2.8, 1.8, -1.6); scene.add(rim);

  const textures = {}, tx = (k) => (textures[k] ||= weave(k));
  const fabric = new THREE.MeshPhysicalMaterial({ sheen: 1 }), foam = new THREE.MeshStandardMaterial({ color: '#f0d999', roughness: 0.95 });
  const drape = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 1, specularIntensity: 0.1, sheen: 0.3, sheenRoughness: 0.6 });
  const target = { color: new THREE.Color(), sheen: new THREE.Color(), curtain: new THREE.Color() };
  const chair = buildChair(fabric, foam); scene.add(chair.root);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.ShadowMaterial({ opacity: 0.3 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const curtains = [-1, 1].map((s) => { const c = new Curtain(s, drape); c.mesh.position.set(0, 0, -2.6); camera.add(c.mesh); return c; }); scene.add(camera);

  function applyMaterial(f) {
    const t = tx(f.kind);
    Object.assign(fabric, { map: f.kind === 'velvet' ? null : t.map, bumpMap: t.bump, bumpScale: { velvet: 0.8, boucle: 3.2, linen: 1.3, stripe: 1.1 }[f.kind], roughness: { velvet: 0.92, boucle: 1, linen: 0.95, stripe: 0.92 }[f.kind], specularIntensity: 0.3, sheenRoughness: f.kind === "velvet" ? 0.38 : 0.7, sheen: f.kind === "velvet" ? 0.62 : 0.25 }); fabric.needsUpdate = true;
  }
  const state = { open: still ? 1 : 0, explode: 0, turn: 0, x: 0, zoom: 0, px: 0, py: 0 }, cur = { ...state };
  let ratio = 2, slow = 0, seen = 0, shadowAt = "", pulse = 0, portrait = false, W = 1, Hh = 1, idle = false, raf = 0, last = 0, clock = 0, visible = true, started = false;
  function setFabric(f, instant) { applyMaterial(f); target.color.set(f.kind === "stripe" ? "#ffffff" : f.color); target.sheen.set(f.sheen); target.curtain.set(f.curtain); floor.material.color.set(f.deep); if (instant || still) { fabric.color.copy(target.color); fabric.sheenColor.copy(target.sheen); drape.color.copy(target.curtain); drape.sheenColor.copy(target.curtain); } else pulse = 1; wake(); }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; W = w; Hh = h; portrait = w / h < 0.9;
    renderer.setPixelRatio(Math.min(devicePixelRatio, ratio, portrait ? 1.75 : 2)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.fov = portrait ? 38 : 30; camera.updateProjectionMatrix();
    const hh = 2 * 2.6 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); curtains.forEach((c) => { c.h = hh * 1.12; c.w = hh * camera.aspect / 2 * 1.12; }); wake();
  }
  const damp = THREE.MathUtils.damp;
  function frame(now) {
    raf = 0; const gap = now - last;
    if (idle && gap < 30) return wake(); // quando ondeggiano solo le tende bastano 30 fotogrammi al secondo
    const dt = Math.min(0.05, gap / 1000 || 0.016); last = now;
    // Se il dispositivo fatica, abbassa la risoluzione invece di andare a scatti
    if (!still && gap < 500) { slow += gap; if (++seen === 40) { if (slow / seen > 42 && ratio > 1) { ratio = Math.max(1, ratio * 0.75); resize(); } slow = seen = 0; } } if (!still) clock += dt;
    let moving = 0;
    for (const k in state) { const speed = k === 'open' ? 1.7 : k === 'px' || k === 'py' ? 3 : 7; cur[k] = still ? state[k] : damp(cur[k], state[k], speed, dt); moving += Math.abs(cur[k] - state[k]); }
    if (!still) { const s = 1 - Math.exp(-6 * dt); fabric.color.lerp(target.color, s); fabric.sheenColor.lerp(target.sheen, s); drape.color.lerp(target.curtain, s); drape.sheenColor.copy(drape.color); pulse = damp(pulse, 0, 4, dt); }
    const e = cur.explode, L = chair.layers;
    // Quanto è lontano ogni strato dalla sua posizione
    L.cover.position.set(0, e * 1.2, e * 0.02); L.foam.position.y = e * 0.54; L.springs.position.y = e * 0.2; L.frame.position.y = 0;
    const puff = 1 + Math.sin(pulse * Math.PI) * 0.025; L.cover.scale.set(puff, puff, puff);
    chair.root.rotation.y = -0.5 + cur.turn + cur.px * 0.18; chair.root.position.set(0, -e * 0.12, 0);
    const dist = (portrait ? 5.9 : 3.75) + e * (portrait ? 2.1 : 1.8) - cur.zoom, cy = 0.55 + e * 0.6;
    camera.position.set(0, cy + 0.42 + cur.py * 0.1 + e * 0.1, dist); camera.lookAt(0, cy, 0);
    // Sposta la poltrona di lato senza deformarla
    camera.setViewOffset(W, Hh, portrait ? 0 : -cur.x * W, portrait ? -cur.x * Hh : 0, W, Hh);
    const edge = curtains[0].w * (portrait ? 0.86 : 0.83);
    curtains.forEach((c) => { const live = cur.open < 0.995 || e < 0.6; c.mesh.visible = live; if (live) { { const vh = 2 * 2.6 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); c.mesh.position.x = portrait ? 0 : -cur.x * vh * camera.aspect; c.mesh.position.y = portrait ? cur.x * vh : 0; } c.update(cur.open, clock, edge + e * c.w * 0.4); } });
    const sh = `${e.toFixed(3)},${chair.root.rotation.y.toFixed(3)},${pulse.toFixed(2)}`; if (sh !== shadowAt) { shadowAt = sh; renderer.shadowMap.needsUpdate = true; }
    renderer.render(scene, camera); idle = moving < 0.0005 && pulse < 0.001;
    if (visible && !still && (moving > 0.0005 || pulse > 0.001 || (e < 0.6 && clock < 600))) wake();
  }
  function wake() { if (!raf && visible && started) raf = requestAnimationFrame(frame); }
  new ResizeObserver(resize).observe(canvas);
  return {
    set(p) { Object.assign(state, p); wake(); }, setFabric,
    start() { started = true; resize(); wake(); },
    setVisible(v) { visible = v; last = performance.now(); if (v) wake(); },
    /** Usata solo per preparare le immagini "prima e dopo". */
    debug: { THREE, scene, camera, renderer, chair, fabric, foam, curtains, frame, cur, state },
  };
}
