import { api, h, euro, day, when, busy, copyRow } from './api.js';
import { main, menu, field, form, facts, log, photoRow, accountPanel, toast, fail } from './ui.js';
const setupTwoFactor = () => {};

let user, data, tab = 'lavori', filter = { q: '', service: '', closed: false };
const FLOW = ['nuova', 'sopralluogo', 'preventivo', 'confermata', 'lavorazione', 'pronta', 'consegnata'];
const today = () => new Date().toLocaleDateString('sv-SE');
const body = h('div'), dlg = h('dialog', { 'aria-label': 'Scheda di lavorazione' }), guard = (fn) => async (...a) => { try { return await fn(...a); } catch (e) { toast(e.message); } };

function shell() {
  const tabs = [['lavori', 'Lavori'], ...(user.role === 'admin' ? [['accessi', 'Accessi'], ['registro', 'Registro']] : []), ['account', 'Il mio account']];
  main.replaceChildren(h('div', { class: 'head' }, h('h1', {}, 'Laboratorio'), h('nav', { class: 'tabs', 'aria-label': 'Sezioni' }, tabs.map(([k, l]) => h('button', { type: 'button', 'aria-current': k === tab ? 'page' : null, onclick: () => { tab = k; shell(); } }, l)))), body, dlg);
  guard({ lavori: jobs, accessi: users, registro: audit, account: () => body.replaceChildren(h('div', { class: 'orders' }, accountPanel(user, () => setupTwoFactor(() => location.reload())))) }[tab])();
}

/* ---- Lavori ---- */
async function jobs() { data = await api('GET', 'lab/requests'); drawJobs(); }
function drawJobs() {
  const q = h('input', { id: 'cerca', type: 'search', value: filter.q, placeholder: 'Nome, codice o comune', oninput: (e) => { filter.q = e.target.value; board.replaceWith((board = columns())); } });
  const s = h('select', { id: 'tipo', onchange: (e) => { filter.service = e.target.value; board.replaceWith((board = columns())); } }, h('option', { value: '' }, 'Tutti'), Object.entries(data.services).map(([k, l]) => h('option', { value: k, selected: k === filter.service }, l)));
  let board = columns();
  body.replaceChildren(h('div', { class: 'tools' }, h('div', { class: 'field' }, h('label', { for: 'cerca' }, 'Cerca'), q), h('div', { class: 'field' }, h('label', { for: 'tipo' }, 'Tipo di lavoro'), s), h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: filter.closed, onchange: (e) => { filter.closed = e.target.checked; drawJobs(); } }), 'Mostra consegnate e annullate'), h('button', { class: 'btn plain small', type: 'button', onclick: guard(jobs) }, 'Aggiorna')), board);
}
function columns() {
  const t = filter.q.trim().toLowerCase(), list = data.requests.filter((r) => (!filter.service || r.service === filter.service) && (!t || `${r.name} ${r.code} ${r.town} ${r.fabric}`.toLowerCase().includes(t)));
  const keys = Object.keys(data.statuses).filter((k) => filter.closed || !['consegnata', 'annullata'].includes(k));
  return h('div', { class: 'board' }, keys.map((k) => { const l = list.filter((r) => r.status === k); return h('section', { class: 'col' + (['confermata', 'lavorazione'].includes(k) ? ' work' : '') }, h('h2', {}, data.statuses[k], h('span', {}, String(l.length))), l.length ? l.map(job) : h('p', { class: 'hint' }, 'Nessun lavoro')); }));
}
function job(r) {
  const next = FLOW[FLOW.indexOf(r.status) + 1], due = r.dueDate, late = due && due < today() && !['pronta', 'consegnata', 'annullata'].includes(r.status);
  const canMove = next && !['nuova', 'preventivo'].includes(r.status) && !(r.status === 'sopralluogo');
  return h('article', { class: 'job' }, h('button', { class: 'open', type: 'button', onclick: guard(() => open(r.code)) }, r.name), h('p', {}, `${r.serviceLabel}${r.quantity > 1 ? `, ${r.quantity} pezzi` : ''}`), h('p', { class: 'hint' }, `${r.town}, ${r.code}`), r.fabric ? h('p', {}, r.fabric) : null,
    r.status === 'sopralluogo' && r.visitDate ? h('p', {}, `Sopralluogo ${day(r.visitDate)}`) : null, due ? h('p', { class: late ? 'late' : '' }, `${late ? 'In ritardo: ' : 'Consegna '}${day(due)}`) : null, r.quoteState === 'rifiutato' ? h('p', { class: 'late' }, 'Preventivo rifiutato') : null, r.waiting ? h('p', { class: 'flag' }, 'Il cliente attende risposta') : null,
    canMove ? h('button', { class: 'linklike', type: 'button', onclick: guard(async () => { await api('PATCH', `lab/requests/${r.code}`, { status: next }); toast(`Segnata come ${data.statuses[next].toLowerCase()}`); await jobs(); }) }, `Segna come ${data.statuses[next].toLowerCase()}`) : null);
}

async function open(code) { draw((await api('GET', `requests/${code}`)).request); if (!dlg.open) dlg.showModal(); }
dlg.addEventListener('close', guard(() => (tab === 'lavori' ? jobs() : null)));
function draw(r) {
  const save = async (p, msg) => { draw((await api('PATCH', `lab/requests/${r.code}`, p)).request); toast(msg); }, q = r.quote;
  const plan = form([h('div', { class: 'field' }, h('label', { for: 'c-status' }, 'Stato'), h('select', { id: 'c-status', name: 'status' }, Object.entries(data.statuses).map(([k, l]) => h('option', { value: k, selected: k === r.status }, l)))), h('div', { class: 'two' }, field('Sopralluogo', 'visitDate', { type: 'date', value: r.visitDate || '' }), field('Consegna', 'dueDate', { type: 'date', value: r.dueDate || '' }))], 'Salva stato e date', (e) => save({ status: e.status.value, visitDate: e.visitDate.value || null, dueDate: e.dueDate.value || null }, 'Scheda aggiornata'));
  const quote = form([field('Importo in euro, IVA inclusa', 'cents', { inputmode: 'decimal', value: q ? (q.cents / 100).toFixed(2).replace('.', ',') : '' }), h('div', { class: 'field' }, h('label', { for: 'c-note' }, 'Cosa comprende'), h('textarea', { id: 'c-note', name: 'note', maxlength: '1500' }, q?.note || ''))], q ? 'Invia un nuovo preventivo' : 'Invia il preventivo', (e) => {
    const n = e.cents.value.trim().replace(/[€\s]/g, ''), ok = /^(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(n); if (!ok) throw Object.assign(new Error('Importo: scrivi per esempio 480 oppure 1.250,50.'), { field: 'cents' });
    return save({ quote: { cents: Math.round(Number(n.replaceAll('.', '').replace(',', '.')) * 100), note: e.note.value } }, 'Preventivo inviato');
  }, 'btn plain');
  const note = form([h('div', { class: 'field' }, h('label', { for: 'c-body' }, 'Nuovo messaggio'), h('textarea', { id: 'c-body', name: 'body', maxlength: '1500' })), h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'internal' }), 'Nota interna, il cliente non la vede')], 'Salva il messaggio', async (e) => { draw((await api('POST', `requests/${r.code}/messages`, { body: e.body.value, internal: e.internal.checked })).request); toast('Messaggio salvato'); }, 'btn plain');
  const state = { proposto: 'In attesa della risposta del cliente.', accettato: 'Accettato dal cliente.', rifiutato: 'Rifiutato dal cliente.' };
  dlg.replaceChildren(h('div', { class: 'head' }, h('div', {}, h('h2', {}, r.name), h('p', { class: 'hint' }, `${r.serviceLabel}, ${r.code}`)), h('div', { class: 'actions noprint' }, h('button', { class: 'btn plain small', type: 'button', onclick: () => print() }, 'Stampa scheda'), h('button', { class: 'btn small', type: 'button', onclick: () => dlg.close() }, 'Chiudi'))),
    h('div', { class: 'sheet' }, h('div', {}, h('p', {}, h('a', { href: 'tel:' + r.phone.replace(/[^\d+]/g, '') }, r.phone), ', ', h('a', { href: 'mailto:' + r.email }, r.email), `, ${r.town}`), facts(r, true), photoRow(r.photos) || h('p', { class: 'hint' }, 'Nessuna foto allegata.'), h('section', { class: 'stack' }, h('h3', {}, 'Storia e messaggi'), log(r, 'laboratorio'), h('div', { class: 'noprint' }, note))),
      h('div', { class: 'noprint' }, h('section', { class: 'panelbox' }, h('h3', {}, 'Avanzamento'), plan), h('section', { class: 'panelbox' }, h('h3', {}, 'Preventivo'), q ? h('p', {}, h('strong', {}, euro(q.cents)), '. ' + state[q.state]) : h('p', { class: 'hint' }, 'Il cliente lo riceve nella sua pagina e può accettarlo.'), quote),
        user.role === 'admin' ? h('button', { class: 'btn danger small', type: 'button', onclick: guard(async () => { if (!confirm(`Eliminare per sempre la richiesta ${r.code} con foto e messaggi?`)) return; await api('DELETE', `lab/requests/${r.code}`); dlg.close(); toast('Richiesta eliminata'); }) }, 'Elimina la richiesta') : null)));
}

/* ---- Accessi ---- */
const linkBox = (text, link) => h('div', { class: 'notice stack' }, h('p', {}, text), copyRow(link));
async function users() {
  const { users: list } = await api('GET', 'admin/users'), out = h('div'), ROLE = { admin: 'Amministratore', laboratorio: 'Laboratorio', cliente: 'Cliente' };
  const add = form([field('Nome', 'name', { maxlength: '80' }), field('Email', 'email', { type: 'email' }), h('div', { class: 'field' }, h('label', { for: 'c-role' }, 'Permessi'), h('select', { id: 'c-role', name: 'role' }, h('option', { value: 'laboratorio' }, 'Laboratorio: vede e aggiorna i lavori'), h('option', { value: 'admin' }, 'Amministratore: anche accessi, registro ed eliminazioni')))], 'Crea l’accesso', async (e) => { const { link } = await api('POST', 'admin/users', { name: e.name.value, email: e.email.value, role: e.role.value }); await users(); body.querySelector('.out').replaceChildren(linkBox('Accesso creato. Consegna questo link alla persona: vale una volta sola, per 48 ore.', link)); });
  out.className = 'out';
  body.replaceChildren(h('div', { class: 'orders' }, out, h('details', { class: 'order' }, h('summary', {}, 'Aggiungi una persona del laboratorio'), add), h('div', { class: 'order scroll' }, h('table', { class: 'list' }, h('thead', {}, h('tr', {}, ['Nome', 'Ruolo', 'Due passaggi', 'Stato', ''].map((t) => h('th', {}, t)))), h('tbody', {}, list.map((u) => h('tr', {}, h('td', {}, h('strong', {}, u.name), h('br'), u.email), h('td', {}, ROLE[u.role]), h('td', {}, u.totp_enabled ? 'Attiva' : 'No'), h('td', {}, !u.active ? 'Disattivato' : u.ready ? 'Attivo' : 'Da attivare'), h('td', {}, h('button', { class: 'linklike', type: 'button', onclick: guard(async () => { const { link } = await api('POST', `admin/users/${u.id}/reset-link`); out.replaceChildren(linkBox(`Link per la password di ${u.name}: vale una volta sola, per 24 ore. Consegnalo solo dopo aver verificato chi te lo chiede.`, link)); out.scrollIntoView({ block: 'center' }); }) }, 'Link password'), ' ', u.email === user.email ? null : h('button', { class: 'linklike', type: 'button', onclick: guard(async () => { if (u.active && !confirm(`Disattivare l’accesso di ${u.name}?`)) return; await api('PATCH', `admin/users/${u.id}`, { active: !u.active }); toast(u.active ? 'Accesso disattivato' : 'Accesso riattivato'); await users(); }) }, u.active ? 'Disattiva' : 'Riattiva')))))))));
}
async function audit() {
  const { entries } = await api('GET', 'admin/audit');
  body.replaceChildren(h('div', { class: 'order scroll' }, h('p', { class: 'hint' }, 'Ultime 200 operazioni. Si cancellano da sole dopo 180 giorni.'), h('table', { class: 'list' }, h('thead', {}, h('tr', {}, ['Quando', 'Chi', 'Operazione', 'Dettaglio', 'Indirizzo IP'].map((t) => h('th', {}, t)))), h('tbody', {}, entries.map((e) => h('tr', {}, h('td', {}, when(e.at)), h('td', {}, e.name || 'Sconosciuto'), h('td', {}, e.action.replaceAll('-', ' ')), h('td', {}, e.detail), h('td', {}, e.ip)))))));
}
try { ({ user } = await api('GET', 'me')); if (!user) location.replace('accedi.html'); else if (user.role === 'cliente') location.replace('accedi.html'); else { menu(user); shell(); } } catch (e) { fail(e); }
