import { FABRICS } from './fabrics.js';
import { api, h, showError, busy, toJpeg, copyRow } from './api.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches, root = document.documentElement;
let scene = null, fabric = FABRICS[0];

/* Tessuto: ricolora poltrona, tende e pagina */
function useFabric(f, instant) {
  fabric = f; for (const k of ['wall', 'curtain', 'ink', 'deep']) root.style.setProperty('--' + k, f[k]);
  $('meta[name=theme-color]').content = f.wall; $('.fabric-name').textContent = f.name; $('.fabric-note').textContent = f.note; scene?.setFabric(f, instant);
}
for (const f of FABRICS) {
  const c = h('canvas', { class: 'cloth', width: 128, height: 168 }), g = c.getContext('2d'); g.fillStyle = f.color; g.fillRect(0, 0, 128, 168);
  if (f.kind === 'velvet') { const l = g.createLinearGradient(0, 0, 128, 168); l.addColorStop(0, '#ffffff40'); l.addColorStop(0.5, '#ffffff00'); l.addColorStop(1, '#00000050'); g.fillStyle = l; g.fillRect(0, 0, 128, 168); }
  if (f.kind === 'linen') for (let i = 0; i < 128; i += 3) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.22})`; g.fillRect(i, 0, 1, 168); g.fillStyle = `rgba(0,0,0,${Math.random() * 0.2})`; g.fillRect(0, i * 1.3, 128, 1); }
  if (f.kind === 'stripe') for (const x of [10, 42, 74, 106]) { g.fillStyle = '#e8e0d4'; g.fillRect(x, 0, 11, 168); }
  if (f.kind === 'boucle') for (let i = 0; i < 480; i++) { g.strokeStyle = i % 2 ? '#ffffff38' : '#00000030'; g.lineWidth = 2; g.beginPath(); g.arc(Math.random() * 128, Math.random() * 168, 4, Math.random() * 6, 5 + Math.random() * 3); g.stroke(); }
  $('.swatches').append(h('label', { class: 'swatch' }, h('input', { type: 'radio', name: 'tessuto', value: f.id, checked: f === fabric, onchange: () => useFabric(f) }), c, h('span', { class: 'vh' }, f.name)));
}
useFabric(fabric);

/* La scena segue lo scorrimento: valori a cui arrivare per ogni pannello */
const POSE = {
  hero: { explode: 0, turn: 0, zoom: 0 }, open: { explode: 0, turn: 0.9, zoom: 0.5 }, cover: { explode: 0.45, turn: 0.75, zoom: 0.1 }, foam: { explode: 0.8, turn: 0.35, zoom: 0 },
  springs: { explode: 1, turn: 0.05, zoom: 0.25 }, frame: { explode: 1, turn: -0.25, zoom: 0.2 }, dress: { explode: 0, turn: 0.12, zoom: 0.35 },
};
const panels = $$('.panel'); let ticking = false;
function onScroll() {
  ticking = false; $('.top').classList.toggle('solid', scrollY > $('.show').offsetHeight - 80);
  // Ogni testo svanisce uscendo dal centro: non si sovrappone mai alla testata.
  for (const p of panels) { const r = p.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - innerHeight / 2) / innerHeight; p.style.opacity = Math.min(1, Math.max(0, innerWidth < innerHeight * 0.9 ? (0.3 - d) * 8 : (0.5 - d) * 6)); }
  if (scene) {
    const mid = scrollY + innerHeight / 2; let i = panels.findIndex((p) => mid < p.offsetTop + p.offsetHeight / 2 + $('.show').offsetTop); if (i === -1) i = panels.length;
    const a = panels[Math.max(0, i - 1)], b = panels[Math.min(panels.length - 1, i)], c = (p) => p.offsetTop + p.offsetHeight / 2; let t = a === b ? 0 : (mid - c(a)) / (c(b) - c(a)); t = Math.min(1, Math.max(0, t)); t = t * t * (3 - 2 * t);
    const A = POSE[a.dataset.scene], B = POSE[b.dataset.scene], p = {}; for (const k in A) p[k] = A[k] + (B[k] - A[k]) * t; const portrait = innerWidth / innerHeight < 0.9; scene.set({ ...p, x: portrait ? -0.26 : 0.2 });
  }
  stitch();
}
const tick = () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } };
addEventListener('scroll', tick, { passive: true });

/* Il filo delle fasi */
const svg = $('.steps svg'), thread = $('.thread'), veil = $('.veil'); let len = 0;
function layoutThread() {
  const { width: w, height: H } = svg.getBoundingClientRect(), wide = innerWidth > 992; let d;
  if (wide) { const s = w / 8; d = `M0 60`; for (let i = 0; i < 4; i++) d += ` C${s * (2 * i + 0.6)} ${i % 2 ? 100 : -10}, ${s * (2 * i + 1.4)} ${i % 2 ? 100 : -10}, ${s * (2 * i + 2)} 45`; }
  else { const s = H / 4; d = 'M18 0'; for (let i = 0; i < 4; i++) d += ` C${i % 2 ? -4 : 42} ${s * (i + 0.3)}, ${i % 2 ? -4 : 42} ${s * (i + 0.7)}, 18 ${s * (i + 1)}`; }
  thread.setAttribute('d', d); veil.setAttribute('d', d); len = veil.getTotalLength(); veil.style.strokeDasharray = len; stitch();
}
function stitch() { if (!len) return; const r = $('.steps').getBoundingClientRect(), t = still ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.88 - r.top) / (Math.min(r.height, innerHeight) * 0.95))); veil.style.strokeDashoffset = len * (1 - t); }
addEventListener('resize', () => { layoutThread(); tick(); }); document.fonts.ready.then(layoutThread);

/* 3D */
(async () => {
  try {
    if (!document.createElement('canvas').getContext('webgl2')) throw new Error('WebGL assente');
    const { createScene } = await import('./scene.js');
    scene = createScene($('.stage canvas'), FABRICS, { still }); scene.setFabric(fabric, true); scene.start(); onScroll();
    if (location.hash === '#debug3d' && location.hostname === 'localhost') window.__scene = scene;
    requestAnimationFrame(() => requestAnimationFrame(() => { root.classList.add('ready'); setTimeout(() => scene.set({ open: 1 }), still ? 0 : 500); }));
    new IntersectionObserver(([e]) => scene.setVisible(e.isIntersecting)).observe($('.show'));
    if (!still && matchMedia('(hover: hover)').matches) $('.show').addEventListener('pointermove', (e) => scene.set({ px: (e.clientX / innerWidth) * 2 - 1, py: (e.clientY / innerHeight) * 2 - 1 }));
  } catch (e) { console.warn('Scena 3D non disponibile:', e.message); root.classList.add('no3d'); }
})();

/* Mazzetta */
const leaves = $$('.leaf');
leaves.forEach((l) => $(':scope > button', l).addEventListener('click', () => { leaves.forEach((x) => { x.classList.toggle('on', x === l); $(':scope > button', x).setAttribute('aria-expanded', x === l); }); $('.txt .btn', l).focus({ preventScroll: true }); }));

/* Prima e dopo */
$('.compare input').addEventListener('input', (e) => $('.compare').style.setProperty('--cut', e.target.value + '%'));

/* Inclinazione delle foto sotto il puntatore */
if (!still && matchMedia('(hover: hover)').matches) for (const f of $$('.wallpics figure')) {
  f.addEventListener('pointermove', (e) => { const r = f.getBoundingClientRect(); f.style.transform = `rotateY(${((e.clientX - r.left) / r.width - 0.5) * 9}deg) rotateX(${(0.5 - (e.clientY - r.top) / r.height) * 9}deg)`; }); f.addEventListener('pointerleave', () => (f.style.transform = ''));
}

/* Aperto o chiuso adesso, ora italiana */
{ const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  const d = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday), m = +p.hour * 60 + +p.minute, slots = d === 0 ? [] : d === 6 ? [[480, 720]] : [[480, 720], [840, 1170]], on = slots.find(([a, b]) => m >= a && m < b), hm = (x) => `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`;
  for (const s of $$(".state")) { s.textContent = on ? `Da orario siamo aperti, fino alle ${hm(on[1])}` : 'Da orario ora siamo chiusi'; s.classList.toggle("open", Boolean(on)); } $$('.hours tr').find((r) => r.dataset.days.split(' ').includes(String(d)))?.classList.add('today'); }

/* Richiesta */
const form = $('form.ask'), t0 = performance.now(); let photos = [];
$$('[data-service]').forEach((a) => a.addEventListener('click', () => { form.elements.service.value = a.dataset.service; }));
$('[data-use-fabric]').addEventListener('click', () => { form.elements.fabric.value = fabric.name; if (!form.elements.service.value) form.elements.service.value = 'divani'; });
const thumbs = $('.thumbs'), file = $('.drop input'), err = $('.err', form);
function drawThumbs() { thumbs.replaceChildren(...photos.map((p, i) => h('li', {}, h('img', { src: p.url, alt: `Foto ${i + 1}` }), h('button', { type: 'button', 'aria-label': `Togli la foto ${i + 1}`, onclick: () => { URL.revokeObjectURL(p.url); photos.splice(i, 1); drawThumbs(); } }, '×')))); }
async function addFiles(list) { showError(form, null); for (const f of list) { if (photos.length >= 5) { showError(form, new Error('Puoi allegare al massimo 5 foto.')); break; } try { const blob = await toJpeg(f); photos.push({ blob, url: URL.createObjectURL(blob) }); } catch (e) { showError(form, e); } } drawThumbs(); }
file.addEventListener('change', async () => { await addFiles([...file.files]); file.value = ''; });
for (const t of ['dragover', 'dragleave', 'drop']) $('.drop').addEventListener(t, (e) => { e.preventDefault(); $('.drop').classList.toggle('over', t === 'dragover'); if (t === 'drop') addFiles([...e.dataTransfer.files]); });
const num = (v) => (v.trim() === '' ? null : Number(v.trim().replace(',', '.')));
form.addEventListener('submit', (ev) => {
  ev.preventDefault(); const e = form.elements;
  busy($('button[type=submit]', form), async () => {
    showError(form, null);
    try {
      const v = (n) => e[n].value, round = (n) => { const x = num(v(n)); return x === null ? null : Math.round(x); };
      const r = await api('POST', 'requests', { service: v('service'), details: v('details'), width: round('width'), height: round('height'), depth: round('depth'), quantity: round('quantity'), fabric: v('fabric'), name: v('name'), town: v('town'), phone: v('phone'), email: v('email'), availability: v('availability'), website: v('website'), privacy: e.privacy.checked, elapsed: Math.round(performance.now() - t0) });
      let failed = 0; for (const p of photos) await api('POST', `requests/${r.code}/photos`, p.blob, { raw: true, track: r.track }).catch(() => failed++);
      const link = new URL('segui.html#' + r.track, location.href).href;
      const box = h('div', { class: 'done', tabindex: '-1' }, h('h3', {}, 'Richiesta inviata'), h('p', { class: 'code' }, r.code), h('p', {}, 'Ti ricontattiamo per fissare il sopralluogo.'), failed ? h('p', { class: 'err' }, `${failed} foto non sono state caricate. Puoi mandarcele quando ti ricontattiamo.`) : null,
        r.linked ? h('a', { class: 'btn', href: 'accedi.html' }, 'Vai ai tuoi ordini') : [h('p', {}, 'Salva questo link: è l’unico modo per seguire la richiesta. Chi lo possiede può vederla.'), copyRow(link), h('a', { class: 'btn', href: link }, 'Segui la richiesta')]);
      $('.askbox').replaceChildren(box); box.focus(); photos = [];
    } catch (x) { showError(form, x, err); }
  });
});
api('GET', 'me').then(({ user }) => {
  if (!user) return; const l = $('[data-login]'), staff = user.role !== 'cliente'; l.textContent = staff ? 'Laboratorio' : 'I tuoi ordini'; l.href = staff ? 'laboratorio.html' : 'accedi.html';
  if (!staff) for (const k of ['name', 'email', 'phone']) form.elements[k].value ||= user[k];
}).catch(() => {});
