import { handle } from './api-demo.js';
export class ApiError extends Error { constructor(status, msg, field) { super(msg); this.status = status; this.field = field; } }
export async function api(method, path, body, { track } = {}) {
  try { return await handle(method, path, body, track); } catch (e) { throw new ApiError(e.status || 400, e.message, e.extra?.field); }
}
/** Crea elementi solo tramite nodi di testo: i dati degli utenti non diventano mai HTML. */
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'class') el.className = v; else if (k in el && typeof v !== 'string') el[k] = v; else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter((x) => x !== null && x !== undefined && x !== false)); return el;
}
export const euro = (c) => (c / 100).toLocaleString('it-IT', { style: 'currency', currency: 'EUR', useGrouping: 'always' });
export const day = (d) => new Date(d + 'T12:00').toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
export const when = (ms) => new Date(ms).toLocaleString('it-IT', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** Mostra l'errore accanto al campo giusto e ci porta il cursore. */
export function showError(form, e, box = form.querySelector('.err')) {
  form.querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid'));
  box.hidden = !e; box.textContent = e ? e.message : ''; if (!e) return;
  const f = e.field && form.elements[e.field], t = f instanceof RadioNodeList ? f[0] : f; if (t) { t.setAttribute('aria-invalid', 'true'); t.focus(); }
}
export async function busy(btn, fn) { btn.disabled = true; try { return await fn(); } finally { btn.disabled = false; } }
/** Ridisegna la foto nel browser: la riduce e lascia fuori posizione e altri metadati. */
export async function toJpeg(file, side = 1800) {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Error(`"${file.name}" non è leggibile: prova con una foto JPG o PNG.`); });
  const k = Math.min(1, side / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('Foto non convertibile.'))), 'image/jpeg', 0.82));
}
export function copyRow(link) {
  const input = h('input', { value: link, readonly: true, 'aria-label': 'Link', onfocus: (e) => e.target.select() });
  const b = h('button', { class: 'btn plain small', type: 'button', onclick: async () => { try { await navigator.clipboard.writeText(link); b.textContent = 'Copiato'; } catch { input.select(); } } }, 'Copia'); return h('div', { class: 'copy' }, input, b);
}
