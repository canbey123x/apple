// Küçük DOM ve depolama yardımcıları
export function h(tag, props, ...kids) {
  const [t, ...cls] = tag.split('.');
  const el = document.createElement(t || 'div');
  if (cls.length) el.className = cls.join(' ');
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className += (el.className ? ' ' : '') + v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k === 'html') el.innerHTML = v;
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (['value', 'checked', 'disabled', 'selected', 'muted', 'autoplay', 'playsInline', 'srcObject', 'scrollTop'].includes(k)) el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  }
  append(el, kids);
  return el;
}
function append(el, kids) {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) append(el, k);
    else el.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
}
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const pad = (n, l = 2) => String(n).padStart(l, '0');
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const PREFIX = 'elmaos:';
export const store = {
  get(k, d) {
    try { const v = localStorage.getItem(PREFIX + k); return v == null ? d : JSON.parse(v); } catch { return d; }
  },
  set(k, v) {
    try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch (e) { console.warn('store', e); }
  },
  del(k) { try { localStorage.removeItem(PREFIX + k); } catch {} },
  clearAll() {
    try { Object.keys(localStorage).filter((k) => k.startsWith(PREFIX)).forEach((k) => localStorage.removeItem(k)); } catch {}
  },
  size() {
    let n = 0;
    try { for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIX)) n += (localStorage.getItem(k) || '').length * 2; } catch {}
    return n;
  },
};

// IndexedDB (fotoğraflar, ses kayıtları gibi büyük veriler)
let dbp;
function db() {
  if (!dbp) {
    dbp = new Promise((res, rej) => {
      const r = indexedDB.open('elmaos', 1);
      r.onupgradeneeded = () => {
        for (const s of ['photos', 'memos', 'blobs']) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' });
      };
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  return dbp;
}
async function tx(name, mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(name, mode);
    const s = t.objectStore(name);
    const r = fn(s);
    t.oncomplete = () => res(r && 'result' in r ? r.result : undefined);
    t.onerror = () => rej(t.error);
  });
}
export const idb = {
  put: (name, obj) => tx(name, 'readwrite', (s) => s.put(obj)),
  get: (name, id) => tx(name, 'readonly', (s) => s.get(id)),
  all: (name) => tx(name, 'readonly', (s) => s.getAll()),
  del: (name, id) => tx(name, 'readwrite', (s) => s.delete(id)),
  clear: (name) => tx(name, 'readwrite', (s) => s.clear()),
};

// Ses: küçük WebAudio yardımcıları
let actx;
export function audio() {
  if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
  if (actx.state === 'suspended') actx.resume();
  return actx;
}
export function tone(freqs, dur = 0.15, { type = 'sine', gain = 0.15, when = 0, dest } = {}) {
  try {
    const a = audio();
    const t0 = a.currentTime + when;
    const g = a.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
    g.gain.setValueAtTime(gain, t0 + dur - 0.03);
    g.gain.linearRampToValueAtTime(0, t0 + dur);
    g.connect(dest || a.destination);
    for (const f of [].concat(freqs)) {
      const o = a.createOscillator();
      o.type = type; o.frequency.value = f;
      o.connect(g); o.start(t0); o.stop(t0 + dur + 0.02);
    }
  } catch {}
}

export const TR_DAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const TR_DAYS_SHORT = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
export const TR_MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export function fmtTime(d = new Date(), h24 = true) {
  if (h24) return pad(d.getHours()) + ':' + pad(d.getMinutes());
  const hh = d.getHours() % 12 || 12;
  return hh + ':' + pad(d.getMinutes());
}
export function fmtDateLong(d = new Date()) {
  return `${d.getDate()} ${TR_MONTHS[d.getMonth()]} ${TR_DAYS[d.getDay()]}`;
}
export function relDate(ts) {
  const d = new Date(ts), now = new Date();
  if (d.toDateString() === now.toDateString()) return fmtTime(d);
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Dün';
  if (now - d < 6 * 864e5) return TR_DAYS[d.getDay()];
  return `${d.getDate()}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
}
export function readFileAsDataURL(file) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
}
export function downscaleImage(src, maxW = 1200, q = 0.85) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, maxW / img.width);
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      res(c.toDataURL('image/jpeg', q));
    };
    img.onerror = rej;
    img.src = src;
  });
}
