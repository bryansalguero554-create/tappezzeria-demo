export class HttpError extends Error {
  constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; }
}
const bad = (field, msg) => new HttpError(400, msg, { field });

/** Testo ripulito: niente caratteri di controllo né caratteri di direzione invisibili. */
export function text(o, field, { min = 0, max, label, multiline = false }) {
  let v = o?.[field] ?? '';
  if (typeof v !== 'string') throw bad(field, `${label}: valore non valido.`);
  v = v.normalize('NFC').replace(/\r\n?/g, '\n')
    .replace(multiline ? /[\u0000-\u0009\u000b-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g : /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, ' ').trim();
  if (v.length < min) throw bad(field, min <= 1 ? `${label}: campo obbligatorio.` : `${label}: servono almeno ${min} caratteri.`);
  if (v.length > max) throw bad(field, `${label}: massimo ${max} caratteri.`);
  return v;
}
export function email(o, field = 'email') {
  const v = text(o, field, { min: 1, max: 254, label: 'Email' }).toLowerCase();
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(v)) throw bad(field, "Email: controlla l'indirizzo, per esempio nome@dominio.it.");
  return v;
}
export function phone(o, field = 'phone', required = true) {
  const v = text(o, field, { min: required ? 1 : 0, max: 25, label: 'Telefono' });
  if (v && !/^\+?[\d ().\/-]{6,25}$/.test(v)) throw bad(field, 'Telefono: usa solo numeri, per esempio 333 1234567.');
  return v;
}
export function int(o, field, { min, max, label, optional = true }) {
  const v = o?.[field];
  if (v === null || v === undefined || v === '') { if (optional) return null; throw bad(field, `${label}: campo obbligatorio.`); }
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) throw bad(field, `${label}: inserisci un numero intero tra ${min} e ${max}.`);
  return v;
}
export function oneOf(o, field, list, label) {
  if (!list.includes(o?.[field])) throw bad(field, `${label}: scegli una delle opzioni.`);
  return o[field];
}
export function date(o, field, label) {
  const v = o?.[field];
  if (v === null || v === '') return null;
  if (typeof v !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(v) || Number.isNaN(Date.parse(v)) || new Date(v).toISOString().slice(0, 10) !== v) throw bad(field, `${label}: data non valida.`);
  return v;
}
const COMMON = ['password', '123456', 'qwerty', 'abc123', 'iloveyou', 'juventus', 'milano', 'benvenuto', 'welcome', 'ciaociao', 'amoremio', 'letmein', 'admin', 'mandelli', 'tappezzeria', '000000', '111111', '654321', 'andrea', 'francesco', 'giuseppe'];
export function password(o, { email: mail = '', name = '' } = {}, field = 'password') {
  const v = o?.[field];
  if (typeof v !== 'string' || v.length < 12) throw bad(field, 'Password: servono almeno 12 caratteri. Una frase di quattro parole va benissimo.');
  if (v.length > 128) throw bad(field, 'Password: massimo 128 caratteri.');
  // Si tolgono le parti prevedibili: ciò che resta deve essere abbastanza lungo.
  let rest = v.toLowerCase();
  for (const w of [...COMMON, mail.split('@')[0], ...name.toLowerCase().split(/\s+/)]) if (w.length >= 4) rest = rest.replaceAll(w.toLowerCase(), '');
  if (rest.length < 6 || new Set(v.toLowerCase()).size < 6) throw bad(field, 'Password troppo prevedibile. Prova con quattro parole che non c\'entrano tra loro.');
  return v;
}
