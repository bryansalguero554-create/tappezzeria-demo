import { demoPhoto } from './api-demo.js';
import { api, h, euro, day, when, busy, showError } from './api.js';
export const main = document.getElementById('contenuto');
export function menu(user) {
  document.getElementById('menu').replaceChildren(...(user ? [user.role === 'cliente' ? h('a', { href: 'index.html#richiesta' }, 'Nuova richiesta') : null, h('button', { class: 'btn plain small', type: 'button', onclick: async () => { await api('POST', 'auth/logout').catch(() => {}); location.href = 'index.html'; } }, 'Esci')] : [h('a', { href: 'accedi.html' }, 'Accedi')]).filter(Boolean));
}
export function field(label, name, props = {}, hint) { const id = 'c-' + name; return h('div', { class: 'field' }, h('label', { for: id }, label), h('input', { id, name, ...props }), hint ? h('p', { class: 'hint' }, hint) : null); }
export function form(kids, submit, onsubmit, cls = 'btn') {
  const b = h('button', { class: cls, type: 'submit' }, submit), f = h('form', { novalidate: true, class: 'stack' }, kids, h('p', { class: 'err', role: 'alert', hidden: true }), b);
  f.addEventListener('submit', (e) => { e.preventDefault(); showError(f, null); busy(b, () => onsubmit(f.elements, f)).catch((x) => showError(f, x)); }); return f;
}
export function toast(t) { document.querySelector('.toast')?.remove(); const x = h('div', { class: 'toast', role: 'status' }, t); (document.querySelector('dialog[open]') || document.body).append(x); setTimeout(() => x.remove(), 3500); }
export function fail(e) { main.replaceChildren(h('div', { class: 'narrow' }, h('h1', {}, 'Qualcosa non ha funzionato'), h('p', { class: 'notice bad' }, e.message), h('a', { class: 'btn', href: 'index.html' }, 'Torna alla pagina iniziale'))); }

export function photoRow(ids, track) {
  if (!ids.length) return null;
  return h('div', { class: 'photos' }, ids.map((id, i) => {
    const img = h('img', { alt: `Foto ${i + 1}` });
    if (track) fetch(demoPhoto(id), { headers: { 'X-Track-Token': track } }).then((r) => r.blob()).then((b) => (img.src = URL.createObjectURL(b))).catch(() => {}); else { img.loading = 'lazy'; img.src = demoPhoto(id); }
    return h('button', { type: 'button', 'aria-label': `Ingrandisci la foto ${i + 1}`, onclick: () => { const d = h('dialog', { class: 'photo', onclick: () => d.close(), onclose: () => d.remove() }, h('img', { src: img.src, alt: `Foto ${i + 1}` })); document.body.append(d); d.showModal(); } }, img);
  }));
}
const fact = (k, v, wide) => (v ? h('div', { class: wide ? 'wide' : '' }, h('dt', {}, k), h('dd', { class: wide ? 'pre' : '' }, v)) : null);
export const size = (r) => [[r.width, 'L'], [r.height, 'A'], [r.depth, 'P']].filter(([x]) => x).map(([x, l]) => `${l} ${x}`).join(' × ') + (r.width || r.height || r.depth ? ' cm' : '');
export const facts = (r, staff) => h('dl', { class: 'facts' }, staff ? null : fact('Comune', r.town), fact('Misure', size(r)), fact('Quantità', String(r.quantity)), fact('Tessuto', r.fabric), fact('Sopralluogo', r.visitDate && day(r.visitDate)), fact('Consegna prevista', r.dueDate && day(r.dueDate)), fact('Disponibilità', r.availability), fact('Descrizione', r.details, true));
export const log = (r, me) => h('ol', { class: 'log' }, r.events.map((e) => h('li', { class: e.kind === 'messaggio' ? `msg ${e.author === me ? 'mine' : ''} ${e.internal ? 'internal' : ''}` : '' }, h('span', { class: 'pre' }, e.body), h('time', {}, `${e.internal ? 'Nota interna, ' : ''}${e.kind === 'messaggio' ? (e.author === 'cliente' ? r.name : e.name || 'Laboratorio') + ', ' : ''}${when(e.at)}`))));

const PATH = [['nuova', 'Ricevuta'], ['sopralluogo', 'Sopralluogo'], ['preventivo', 'Preventivo'], ['confermata', 'In lavorazione'], ['pronta', 'Pronta'], ['consegnata', 'Consegnata']];
/** Scheda vista dal cliente, in area personale o dal link segreto. */
export function orderCard(r, track) {
  const el = h('article', { class: 'order' });
  const draw = (x) => {
    const at = PATH.findIndex(([k]) => k === (x.status === 'lavorazione' ? 'confermata' : x.status)), q = x.quote;
    const act = (accept) => async (ev) => { if (!accept && !confirm('Vuoi rifiutare questo preventivo?')) return; try { draw((await busy(ev.target, () => api('POST', `requests/${x.code}/quote-answer`, { accept, cents: q.cents, note: q.note }, { track }))).request); toast(accept ? 'Preventivo accettato' : 'Preventivo rifiutato'); } catch (e) { toast(e.message); } };
    el.replaceChildren(...[h('header', {}, h('h2', {}, x.serviceLabel), h('p', { class: 'hint' }, `${x.code}, inviata ${when(x.createdAt)}`)),
      x.status === 'annullata' ? h('p', { class: 'notice' }, 'Questa richiesta è stata annullata.') : h('ol', { class: 'path', 'aria-label': 'Avanzamento' }, PATH.map(([, l], i) => h('li', { class: i < at ? 'done' : i === at ? 'now' : '', 'aria-current': i === at ? 'step' : null }, l))),
      q ? h('section', { class: 'quote' }, h('h3', {}, 'Preventivo'), h('p', { class: 'sum' }, euro(q.cents)), h('p', { class: 'pre' }, q.note), q.state === 'proposto' ? h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', onclick: act(true) }, 'Accetta il preventivo'), h('button', { class: 'btn plain', type: 'button', onclick: act(false) }, 'Rifiuta')) : h('p', {}, h('strong', {}, q.state === 'accettato' ? 'Lo hai accettato.' : 'Lo hai rifiutato.'))) : null,
      facts(x), photoRow(x.photos, track), h('section', { class: 'stack' }, h('h3', {}, 'Aggiornamenti e messaggi'), log(x, 'cliente'),
        form([h('div', { class: 'field' }, h('label', { for: 'm-' + x.code }, 'Scrivi al laboratorio'), h('textarea', { id: 'm-' + x.code, name: 'body', maxlength: '1500' }))], 'Invia il messaggio', async (e) => { draw((await api('POST', `requests/${x.code}/messages`, { body: e.body.value }, { track })).request); toast('Messaggio inviato'); }, 'btn plain'))].filter(Boolean));
  };
  draw(r); return el;
}
export function accountPanel(user, twoFactorSetup) {
  const pw = form([field('Password attuale', 'current', { type: 'password', autocomplete: 'current-password' }), field('Nuova password', 'password', { type: 'password', autocomplete: 'new-password' }, 'Almeno 12 caratteri.')], 'Cambia password', async (e, f) => { await api('POST', 'me/password', { current: e.current.value, password: e.password.value }); f.reset(); toast('Password cambiata'); }, 'btn plain');
  return h('section', { class: 'order' }, h('h2', {}, 'Il tuo account'), h('p', {}, `${user.name}, ${user.email}`), h('details', {}, h('summary', {}, 'Cambia password'), pw), user.twoFactor ? h('p', {}, 'La verifica in due passaggi è attiva.') : h('div', {}, h('p', {}, 'Aggiungi un secondo passaggio all’accesso, con un’app sul telefono.'), h('button', { class: 'linklike', type: 'button', onclick: twoFactorSetup }, 'Attiva la verifica in due passaggi')));
}
