import { api, h } from './api.js';
import { main, menu, orderCard, toast } from './ui.js';
const token = location.hash.slice(1), wrap = (...k) => main.replaceChildren(h('div', { class: 'orders' }, k));
try {
  const { user } = await api('GET', 'me'); menu(user);
  if (!token) wrap(h('h1', {}, 'Segui la richiesta'), h('p', {}, 'Apri il link ricevuto quando hai inviato la richiesta. Se non lo trovi, chiamaci allo 039 508400 con il codice che inizia per TM.'));
  else {
    const r = await api('POST', 'track', { token }), client = user?.role === 'cliente';
    const join = r.claimable ? h('div', { class: 'notice' }, client ? h('button', { class: 'btn small', type: 'button', onclick: async (e) => { try { await api('POST', 'claim', { token }); e.target.parentNode.remove(); toast('Richiesta aggiunta ai tuoi ordini'); } catch (x) { toast(x.message); } } }, 'Aggiungi ai miei ordini') : user ? 'Stai guardando la pagina come la vede il cliente.' : h('span', {}, 'Vuoi ritrovarla senza questo link? ', h('a', { href: 'accedi.html', target: '_blank' }, 'Accedi o crea un account'), ', poi ricarica questa pagina per collegarla.')) : null;
    wrap(...[h('h1', {}, 'La tua richiesta'), join, orderCard(r.request, token)].filter(Boolean));
  }
} catch (e) { menu(null); wrap(h('h1', {}, 'Richiesta non trovata'), h('p', { class: 'notice bad' }, e.message), h('p', {}, 'Controlla di aver copiato il link per intero, oppure chiamaci allo 039 508400.')); }
addEventListener('hashchange', () => location.reload());
