import { store } from './util.js';

const DEFAULTS = [
  { id: 'c1', first: 'Ayşe', last: 'Yılmaz', phone: '+90 532 111 22 33', email: 'ayse@ornek.com', fav: true },
  { id: 'c2', first: 'Mehmet', last: 'Demir', phone: '+90 533 444 55 66', email: 'mehmet@ornek.com', fav: true },
  { id: 'c3', first: 'Zeynep', last: 'Kaya', phone: '+90 535 777 88 99', email: '' },
  { id: 'c4', first: 'Can', last: 'Öztürk', phone: '+90 542 123 45 67', email: 'can@ornek.com' },
  { id: 'c5', first: 'Elif', last: 'Şahin', phone: '+90 505 987 65 43', email: '', fav: true },
  { id: 'c6', first: 'Burak', last: 'Arslan', phone: '+90 536 222 33 44', email: '' },
  { id: 'c7', first: 'Selin', last: 'Aydın', phone: '+90 538 555 66 77', email: 'selin@ornek.com' },
  { id: 'c8', first: 'Emre', last: 'Koç', phone: '+90 539 888 99 00', email: '' },
  { id: 'c9', first: 'Annem', last: '', phone: '+90 532 000 11 22', email: '', fav: true },
];
const COLORS = ['#ff9f0a', '#30d158', '#0a84ff', '#bf5af2', '#ff375f', '#64d2ff', '#ffd60a', '#5e5ce6'];

export function getContacts() {
  let c = store.get('contacts', null);
  if (!c) { c = DEFAULTS; store.set('contacts', c); }
  return c;
}
export function saveContacts(list) { store.set('contacts', list); }
export const fullName = (c) => [c.first, c.last].filter(Boolean).join(' ') || c.phone || 'Adsız';
export const initials = (c) => ((c.first || '')[0] || '') + ((c.last || '')[0] || '') || '#';
export function avatarColor(c) {
  let s = 0;
  for (const ch of c.id || '') s += ch.charCodeAt(0);
  return `linear-gradient(180deg, ${COLORS[s % COLORS.length]}, ${COLORS[(s + 3) % COLORS.length]})`;
}
export function findByPhone(num) {
  const n = String(num).replace(/\D/g, '').slice(-10);
  return getContacts().find((c) => c.phone && c.phone.replace(/\D/g, '').slice(-10) === n);
}
export function sortContacts(list) {
  return [...list].sort((a, b) => fullName(a).localeCompare(fullName(b), 'tr'));
}
