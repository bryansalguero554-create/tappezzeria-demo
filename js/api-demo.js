// Solo per la demo: prende il posto del server. Nessun dato lascia il browser e tutto sparisce chiudendo la scheda.
import { text, email, phone, int, oneOf, date } from './validate.js';
import { STATUSES, SERVICES } from './etichette.js';

const KEY = 'demo-mandelli', DAY = 86_400_000, now = Date.now(), staff = /laboratorio/.test(location.pathname);
const iso = (n) => new Date(now + n * DAY).toLocaleDateString('sv-SE'), it = (d) => d.split('-').reverse().join('/');
const euro = (c) => (c / 100).toLocaleString('it-IT', { style: 'currency', currency: 'EUR', useGrouping: 'always' });
const ev = (author, name, kind, body, ago, internal = false) => ({ author, name, kind, body, internal, at: now - ago * DAY });
const job = (n, name, town, service, status, details, o = {}) => ({ code: 'TM-DEMO0' + n, track: 'esempio' + n, name, town, service, status, details, email: `cliente${n}@example.com`, phone: '000 000000' + n, fabric: '', width: null, height: null, depth: null, quantity: 1, availability: '', dueDate: null, visitDate: null, quote: null, photos: [], createdAt: now - (o.age || 1) * DAY, events: [ev('sistema', '', 'stato', 'Richiesta ricevuta', o.age || 1)], ...o });
const seed = () => [
  job(1, 'Cliente di esempio A', 'Merate', 'divani', 'preventivo', 'Una poltrona da rivestire: la seduta ha ceduto e il tessuto è consumato sui braccioli.', { age: 6, fabric: 'Velluto bordeaux', width: 85, height: 95, depth: 80, visitDate: iso(-3), photos: ['poltrona'], quote: { cents: 68000, note: 'Importo di esempio. Comprende tessuto, nuova imbottitura della seduta, ritiro e riconsegna.', state: 'proposto' }, events: [ev('sistema', '', 'stato', 'Richiesta ricevuta', 6), ev('laboratorio', 'Laboratorio', 'data', `Sopralluogo previsto il ${it(iso(-3))}`, 5), ev('laboratorio', 'Laboratorio', 'messaggio', 'Controllare le cinghie prima di ordinare la gomma.', 3, true), ev('laboratorio', 'Laboratorio', 'preventivo', `Preventivo di ${euro(68000)}`, 2)] }),
  job(2, 'Cliente di esempio B', 'Calco', 'interni', 'nuova', 'Tende per due finestre del soggiorno, a tutta altezza.', { quantity: 2, width: 180, height: 270, fabric: 'Lino chiaro', availability: 'Dopo le 17', events: [ev('sistema', '', 'stato', 'Richiesta ricevuta', 1), ev('cliente', 'Cliente', 'messaggio', 'Si può venire di sabato mattina?', 0.4)] }),
  job(3, 'Cliente di esempio C', 'Brivio', 'sole', 'sopralluogo', 'Tenda da sole per un balcone esposto a sud.', { age: 3, width: 400, visitDate: iso(2) }),
  job(4, 'Ristorante di esempio', 'Lecco', 'divani', 'lavorazione', 'Rivestimento di dodici sedie della sala.', { age: 20, quantity: 12, fabric: 'Riga blu', dueDate: iso(6), quote: { cents: 114000, note: 'Importo di esempio. Dodici sedie, tessuto compreso.', state: 'accettato' } }),
  job(5, 'Cliente di esempio D', 'Olgiate Molgora', 'letti', 'confermata', 'Testiera imbottita per letto matrimoniale.', { age: 9, width: 170, height: 110, dueDate: iso(12), quote: { cents: 52000, note: 'Importo di esempio. Testiera su misura, montaggio compreso.', state: 'accettato' } }),
  job(6, 'Studio di esempio', 'Merate', 'moquette', 'pronta', 'Moquette per una sala riunioni.', { age: 25, dueDate: iso(1), quote: { cents: 89000, note: 'Importo di esempio. Fornitura e posa.', state: 'accettato' } }),
];
let list; try { list = JSON.parse(sessionStorage.getItem(KEY)) || seed(); } catch { list = seed(); }
const save = () => { try { sessionStorage.setItem(KEY, JSON.stringify(list)); } catch { /* spazio finito: resta in memoria */ } };
export const demoPhoto = (id) => (id === 'poltrona' ? 'img/prima.webp' : list.flatMap((r) => r.photoData || []).find((p) => p.id === id)?.url || '');

const stop = (status, msg) => { throw Object.assign(new Error(msg), { status }); };
const view = (r) => { const { track, photoData, ...v } = structuredClone(r); return { ...v, serviceLabel: SERVICES[r.service], statusLabel: STATUSES[r.status], events: v.events.filter((e) => staff || !e.internal) }; };
const add = (r, ...a) => { r.events.push(ev(...a)); r.updatedAt = Date.now(); save(); return { request: view(r) }; };

export async function handle(method, path, b, track) {
  const [, code, action] = path.match(/requests\/(TM-[A-Z0-9]+)\/?(.*)$/) || [], r = code && list.find((x) => x.code === code);
  if (code && !r) stop(404, 'Richiesta non trovata.');
  if (path === 'me' && method === 'GET') return { user: staff ? { name: 'Laboratorio', email: 'laboratorio@example.com', role: 'laboratorio', twoFactor: true } : null };
  if (path === 'auth/logout') return {};
  if (path === 'lab/requests') return { statuses: STATUSES, services: SERVICES, requests: list.map((x) => ({ ...view(x), quoteState: x.quote?.state, waiting: x.events.filter((e) => e.kind === 'messaggio' && !e.internal).at(-1)?.author === 'cliente' })) };
  if (path === 'track') { const x = list.find((y) => y.track === b.token); if (!x) stop(404, 'Nella demo una richiesta si vede solo nella scheda del browser in cui è stata creata.'); return { request: view(x), claimable: false }; }
  if (path === 'requests' && method === 'POST') {
    const n = (k, label, max = 5000) => int(b, k, { min: 1, max, label });
    const x = job(0, '', '', oneOf(b, 'service', Object.keys(SERVICES), 'Lavoro'), 'nuova', text(b, 'details', { min: 10, max: 2000, label: 'Descrizione', multiline: true }), {
      width: n('width', 'Larghezza'), height: n('height', 'Altezza'), depth: n('depth', 'Profondità'), quantity: n('quantity', 'Quantità', 500) ?? 1, fabric: text(b, 'fabric', { max: 80, label: 'Tessuto' }),
      name: text(b, 'name', { min: 2, max: 80, label: 'Nome e cognome' }), email: email(b), phone: phone(b), town: text(b, 'town', { min: 2, max: 80, label: 'Comune' }), availability: text(b, 'availability', { max: 200, label: 'Disponibilità' }) });
    if (b.privacy !== true) throw Object.assign(new Error("Conferma di aver letto l'informativa privacy."), { extra: { field: 'privacy' } });
    const id = crypto.randomUUID().replace(/-/g, ''); Object.assign(x, { code: 'TM-' + id.slice(0, 6).toUpperCase(), track: id, createdAt: Date.now() }); x.events[0].at = Date.now();
    list.unshift(x); save(); return { code: x.code, track: x.track, linked: false };
  }
  if (action === 'photos') { const url = await new Promise((ok) => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }), id = crypto.randomUUID(); (r.photoData ||= []).push({ id, url }); r.photos.push(id); save(); return { id }; }
  if (action === 'messages') return add(r, staff ? 'laboratorio' : 'cliente', staff ? 'Laboratorio' : r.name, 'messaggio', text(b, 'body', { min: 1, max: 1500, label: 'Messaggio', multiline: true }), 0, staff && b.internal === true);
  if (action === 'quote-answer') { r.quote.state = b.accept ? 'accettato' : 'rifiutato'; if (b.accept && ['nuova', 'sopralluogo', 'preventivo'].includes(r.status)) r.status = 'confermata'; return add(r, 'cliente', r.name, 'preventivo', `Preventivo di ${euro(r.quote.cents)} ${b.accept ? 'accettato' : 'non accettato'}`, 0); }
  if (r && method === 'GET') return { request: view(r) };
  if (r && method === 'PATCH') {
    const log = (k, t) => add(r, 'laboratorio', 'Laboratorio', k, t, 0);
    if (b.quote) { const cents = int(b.quote, 'cents', { min: 100, max: 1e8, label: 'Importo', optional: false }), note = text(b.quote, 'note', { min: 5, max: 1500, label: 'Cosa comprende', multiline: true }); r.quote = { cents, note, state: 'proposto' }; if (['nuova', 'sopralluogo'].includes(r.status)) r.status = 'preventivo'; log('preventivo', `Preventivo di ${euro(cents)}`); }
    if (b.status && b.status !== r.status) { r.status = b.status; log('stato', `Stato: ${STATUSES[b.status]}`); }
    for (const [k, l] of [['visitDate', 'Sopralluogo previsto'], ['dueDate', 'Consegna prevista']]) if (k in b) { const d = date(b, k, l); if (d !== r[k]) { r[k] = d; if (d) log('data', `${l} il ${it(d)}`); } }
    save(); return { request: view(r) };
  }
  stop(403, 'Questa funzione non è disponibile nella demo.');
}
