import { h, store, idb, relDate, fmtTime } from '../util.js';
const when = (ms) => { const r = relDate(ms), t = fmtTime(new Date(ms)); return r === t ? `bugün ${t}` : `${r} ${t}`; };
import { ic } from '../icons.js';
import { Nav, group, row, sw, prompt, confirm, alert, toast, modal } from '../ui.js';

// ---------- ElmaCloud senkron motoru ----------
const SKIP = /^(cloud:|batt$)/;
const DEFAULT_SERVER = new URL('api/cloud.php', location.href).href;
const auth = () => store.get('cloud:auth', null);
const server = () => store.get('cloud:server', '') || DEFAULT_SERVER;
let busy = false;

async function call(action, { data, form, raw, get } = {}) {
  const a = auth();
  const headers = {};
  if (a) { headers['X-Elma-Token'] = a.token; headers['X-Elma-User'] = a.user; }
  let url = server() + '?action=' + action;
  let opts = { method: 'POST', headers };
  if (get) { url += '&' + new URLSearchParams(get); opts.method = 'GET'; }
  else if (form) { form.append('action', action); opts.body = form; }
  else { headers['Content-Type'] = 'application/json'; opts.body = JSON.stringify({ action, ...(data || {}) }); }
  let r;
  try { r = await fetch(url, opts); } catch { throw new Error('ElmaCloud sunucusuna ulaşılamadı'); }
  if (raw && r.ok) return r;
  let j;
  try { j = await r.json(); } catch { throw new Error(r.status === 404 ? 'Bu sitede ElmaCloud sunucusu yok (PHP gerekli)' : 'Sunucu hatası (' + r.status + ')'); }
  if (!j.ok) {
    if (r.status === 401 && a && action !== 'login') { store.del('cloud:auth'); }
    throw new Error(j.error || 'Bilinmeyen hata');
  }
  return j;
}
function localKV() {
  const out = {};
  for (const k of Object.keys(localStorage)) {
    if (!k.startsWith('elmaos:')) continue;
    const key = k.slice(7);
    if (SKIP.test(key)) continue;
    out[key] = localStorage.getItem(k);
  }
  return out;
}
const sigOf = (st, it) => st === 'photos' ? [it.ts, it.fav ? 1 : 0, it.data?.length || it.blob?.size || 0].join('-') : [it.ts, it.name, it.blob?.size || 0].join('-');
function metaOf(it) { const m = { ...it }; delete m.data; delete m.blob; return m; }
async function blobOf(it) { if (it.blob) return it.blob; return (await fetch(it.data)).blob(); }

export async function backup(onStep = () => {}, os) {
  if (busy) throw new Error('Zaten bir eşzamanlama sürüyor');
  busy = true;
  try {
    onStep('Ayarlar ve veriler yükleniyor…');
    await call('put_kv', { data: { data: localKV(), device: os?.settings.deviceName || '' } });
    const remote = (await call('list')).items;
    const rmap = new Map(remote.map((x) => [x.store + '/' + x.id, x]));
    const seen = new Set();
    let up = 0, del = 0;
    for (const st of ['photos', 'memos']) {
      const items = await idb.all(st).catch(() => []);
      for (const it of items) {
        const key = st + '/' + it.id;
        seen.add(key);
        const sig = sigOf(st, it);
        if (rmap.get(key)?.sig === sig) continue;
        onStep(`${st === 'photos' ? 'Fotoğraflar' : 'Ses kayıtları'} yükleniyor (${++up})…`);
        const f = new FormData();
        f.append('store', st); f.append('id', it.id); f.append('sig', sig);
        f.append('meta', JSON.stringify(metaOf(it)));
        f.append('file', await blobOf(it), it.id);
        await call('put_item', { form: f });
      }
    }
    for (const x of remote) if (!seen.has(x.store + '/' + x.id)) { await call('del_item', { data: { store: x.store, id: x.id } }); del++; }
    store.set('cloud:last', { ts: Date.now(), up, del });
    onStep('');
    return { up, del };
  } finally { busy = false; }
}
export async function restore(onStep = () => {}) {
  if (busy) throw new Error('Zaten bir eşzamanlama sürüyor');
  busy = true;
  try {
    onStep('Veriler indiriliyor…');
    const kv = await call('get_kv');
    const remote = (await call('list')).items;
    if (!kv.data && !remote.length) throw new Error('ElmaCloud\'da henüz yedek yok');
    const keep = { auth: store.get('cloud:auth'), server: store.get('cloud:server'), auto: store.get('cloud:auto') };
    if (kv.data) {
      for (const k of Object.keys(localStorage)) if (k.startsWith('elmaos:') && !SKIP.test(k.slice(7))) localStorage.removeItem(k);
      for (const [k, v] of Object.entries(kv.data)) localStorage.setItem('elmaos:' + k, v);
    }
    await idb.clear('photos').catch(() => {});
    await idb.clear('memos').catch(() => {});
    let n = 0;
    for (const x of remote) {
      onStep(`Medya indiriliyor (${++n}/${remote.length})…`);
      const r = await call('get_item', { raw: true, get: { store: x.store, id: x.id } });
      const blob = await r.blob();
      const it = { ...x.meta, id: x.id };
      if (x.store === 'photos' && it.type !== 'video') it.data = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });
      else it.blob = blob;
      await idb.put(x.store, it);
    }
    store.set('photos:seeded', true);
    for (const [k, v] of Object.entries(keep)) if (v != null) store.set('cloud:' + k, v);
    store.set('cloud:last', { ts: Date.now(), restored: true });
    onStep('');
    return { items: remote.length };
  } finally { busy = false; }
}

// ---------- Canlı servisler: iMesaj, FaceTime, Bul ----------
// Sunucudaki olay kuyruğu kısa aralıklarla yoklanır; gelen olaylar "cloud:<tür>" olarak yayınlanır.
export const isSignedIn = () => !!auth();
export const me = () => auth();
export function deviceId() {
  let id = store.get('cloud:devid', null);
  if (!id) { id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); store.set('cloud:devid', id); }
  return id;
}
export const sendEvent = (kind, to, data) => call('send', { data: { kind, to, data } });
export const lookupUser = (user) => call('lookup', { data: { user } });
let OS = null, fast = 0, pollT = null, polling = false;
export function liveFast(on) { fast = Math.max(0, fast + (on ? 1 : -1)); if (on) schedulePoll(60); }
function schedulePoll(ms) { clearTimeout(pollT); pollT = setTimeout(pollNow, ms); }
export async function pollNow() {
  if (polling) return;
  const a = auth();
  if (a && OS && OS.online()) {
    polling = true;
    try {
      let s = store.get('cloud:since', null);
      if (!s || s.user !== a.user) s = { user: a.user, id: 0 };
      const j = await call('poll', { data: { since: s.id } });
      store.set('cloud:since', { user: a.user, id: j.events.length ? j.events[j.events.length - 1].id : j.last });
      for (const e of j.events) { e.age = j.now - e.ts; OS.emit('cloud:' + e.kind, e); }
      if (j.events.length >= 500) { polling = false; return schedulePoll(50); }
    } catch {}
    polling = false;
  }
  schedulePoll(!auth() ? 8000 : fast > 0 ? 1500 : document.hidden ? 25000 : 5000);
}
function getPos(ask) {
  if (!navigator.geolocation) return Promise.resolve(null);
  const go = () => new Promise((res) => navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }), () => res(null), { timeout: 10000, maximumAge: 120000 }));
  if (ask) return go();
  return (navigator.permissions?.query({ name: 'geolocation' }) || Promise.reject()).then((st) => (st.state === 'granted' ? go() : null), () => null);
}
export async function reportDevice(askLocation = false) {
  if (!auth() || !OS?.online()) return;
  const d = { name: OS.settings.deviceName, model: 'elmaPhone', battery: OS.battery.level, charging: OS.battery.charging, lost: store.get('cloud:lost', null) };
  if (store.get('cloud:findmy', true) !== false) Object.assign(d, (await getPos(askLocation)) || {});
  await call('dev_report', { data: { device: deviceId(), data: d } }).catch(() => {});
}
function findSound(os) {
  let n = 0;
  const beep = () => { os.sfx([1760, 2093, 1760, 2637], 0.09, { gain: 0.25 }); if (++n < 20) t = setTimeout(beep, 900); };
  let t; beep();
  os.notify({ app: 'findmy', title: 'Bul', body: 'Bu cihazda ses çalınıyor.', silent: true });
  alert({ title: 'Bul', message: `“${os.settings.deviceName}” üzerinde ses çalınıyor.`, buttons: [{ text: 'Tamam', bold: true }] }).then(() => { n = 99; clearTimeout(t); });
}
function startLive(os) {
  OS = os;
  os.on('cloud:cmd', (e) => {
    const d = e.data || {};
    if (d.device !== deviceId()) return;
    if (d.cmd === 'sound' && e.age < 120) findSound(os);
    if (d.cmd === 'lost') { store.set('cloud:lost', { msg: d.msg || 'Bu cihaz kayboldu.', phone: d.phone || '' }); os.emit('lostmode'); if (e.age < 600 && !os.locked) os.lock(); reportDevice(); }
    if (d.cmd === 'found') { store.del('cloud:lost'); os.emit('lostmode'); reportDevice(); }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) schedulePoll(100); });
  os.on('network', () => schedulePoll(200));
  schedulePoll(1500);
  setTimeout(() => reportDevice(), 4000);
  setInterval(() => reportDevice(), 5 * 60e3);
}

// ---------- Uygulama ----------
const fmtB = (b) => { const G = 1024 ** 3, M = 1024 ** 2; return b >= G ? +(b / G).toFixed(1) + ' GB' : b >= M ? +(b / M).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB'; };

export default {
  id: 'cloud', name: 'ElmaCloud',
  quickActions: [{ label: 'Şimdi Yedekle', icon: 'reload', args: { backup: true } }],
  service(os) {
    os.cloud = { backup: (s) => backup(s, os), restore, auth, call, sendEvent, pollNow };
    startLive(os);
    const auto = async () => {
      if (!auth() || store.get('cloud:auto', true) === false || !os.online() || busy) return;
      const last = store.get('cloud:last', null);
      if (last && Date.now() - last.ts < 9 * 60e3) return;
      try { await backup(() => {}, os); os.emit('cloud'); } catch {}
    };
    setTimeout(auto, 8000);
    setInterval(auto, 60e3);
  },
  mount(root, os, args) {
    const nav = new Nav(root);
    let info = null, status = '', err = '';
    const page = nav.push({
      title: 'ElmaCloud',
      render() {
        const a = auth();
        if (!a) return signedOut();
        return signedIn(a);
      },
    });
    const statusRow = () => (status ? h('div.cl-status', null, h('span.cl-spin'), status) : null);
    function signedOut() {
      return h('div', null,
        h('div.cl-hero', null, h('div.cl-logo', { html: cloudSvg(70) }), h('h2', null, 'ElmaCloud'), h('p', null, 'Fotoğraflarını, notlarını, mesajlarını, kişilerini ve ayarlarını güvenle yedekle. Başka bir cihazda giriş yapıp hepsini geri yükle.')),
        group('', [row({ title: 'Giriş Yap', cls: 'tint', chevron: true, onClick: () => authForm('login') }), row({ title: 'Yeni Hesap Oluştur', cls: 'tint', chevron: true, onClick: () => authForm('register') })], err || 'Hesabın bu sitenin sunucusunda saklanır.'),
        group('Gelişmiş', [row({ title: 'Sunucu', sub: server(), chevron: true, onClick: setServer })], 'Netlify gibi PHP olmayan bir yerde çalışıyorsan buraya cPanel sitendeki adresi yaz: https://alanadin.com/api/cloud.php'));
    }
    function signedIn(a) {
      const last = store.get('cloud:last', null);
      const used = info?.used || 0, quota = info?.quota || 1;
      return h('div', null,
        h('div.cl-hero', null, h('div.avatar', { style: { width: '84px', height: '84px', fontSize: '32px', background: 'linear-gradient(180deg,#5ac8fa,#007aff)' } }, (a.name || a.user).slice(0, 2).toUpperCase()), h('h2', null, a.name || a.user), h('p', null, '@' + a.user)),
        group('Depolama', [h('div.cl-store', null,
          h('div.cl-sh', null, h('b', null, 'ElmaCloud'), h('span', null, info ? `${fmtB(used)} / ${fmtB(quota)}` : '…')),
          h('div.cl-bar', null, h('i', { style: { width: Math.max(1, (used / quota) * 100) + '%' } })),
          h('small', null, info ? `${info.items} medya dosyası` + (info.kvTime ? ` · son yedek: ${when(info.kvTime * 1000)}${info.kvDevice ? ' (' + info.kvDevice + ')' : ''}` : ' · henüz yedek yok') : 'Yükleniyor…'))]),
        statusRow(),
        group('Yedekleme', [
          row({ icon: 'reload', iconBg: '#30b0c7', title: 'Otomatik Yedekle', sub: 'Yaklaşık 10 dakikada bir', right: sw(store.get('cloud:auto', true) !== false, (v) => store.set('cloud:auto', v)) }),
          row({ icon: 'download', iconBg: '#34c759', title: 'Şimdi Yedekle', cls: 'tint', onClick: doBackup }),
          row({ icon: 'reload', iconBg: '#ff9500', title: 'Yedekten Geri Yükle', cls: 'tint', onClick: doRestore }),
        ], last ? `Bu cihazdan son işlem: ${when(last.ts)}${last.up != null ? ` · ${last.up} dosya yüklendi` : ''}` : err),
        group('ElmaCloud Servisleri', [
          row({ icon: 'bubble', iconBg: '#34c759', title: 'iMesaj', sub: 'Mesajlar\'da @' + a.user + ' ile mesajlaş', chevron: true, onClick: () => os.openApp('messages', { compose: true }) }),
          row({ icon: 'video', iconBg: '#34c759', title: 'FaceTime', sub: 'Görüntülü ve sesli arama', chevron: true, onClick: () => os.openApp('facetime') }),
          row({ icon: 'radar', iconBg: '#30b14a', title: 'Bul', sub: 'Cihazlarının konumu, ses çalma, Kayıp Modu', chevron: true, onClick: () => os.openApp('findmy') }),
        ], 'Arkadaşların seni ElmaCloud kullanıcı adınla (@' + a.user + ') bulabilir.'),
        group('Yedeklenenler', [
          row({ icon: 'photo', iconBg: '#ff9500', title: 'Fotoğraflar ve Videolar', check: true }), row({ icon: 'mic', iconBg: '#ff375f', title: 'Ses Kayıtları', check: true }),
          row({ icon: 'compose', iconBg: '#ffcc00', title: 'Notlar ve Anımsatıcılar', check: true }), row({ icon: 'bubble', iconBg: '#34c759', title: 'Mesajlar ve Kişiler', check: true }),
          row({ icon: 'gear', iconBg: '#8e8e93', title: 'Ayarlar, Takvim, Alarmlar, Safari', check: true }),
        ]),
        group('', [row({ title: 'Çıkış Yap', cls: 'danger center', onClick: logout })]),
        group('', [row({ title: 'ElmaCloud Hesabını Sil', cls: 'danger center', onClick: deleteAcc })], 'Hesabı silmek sunucudaki tüm yedeklerini kalıcı olarak siler. Bu cihazdaki veriler silinmez.'));
    }
    const set = (s) => { status = s; page.refresh(); };
    async function refreshInfo() {
      if (!auth()) return page.refresh();
      try { info = await call('me'); err = ''; } catch (e) { err = e.message; info = null; }
      page.refresh();
    }
    async function doBackup() {
      if (!os.online()) return alert({ title: 'Bağlantı yok', message: 'Yedeklemek için internete bağlanın.' });
      try { const r = await backup(set, os); toast(`Yedeklendi ✓ (${r.up} dosya)`); } catch (e) { set(''); alert({ title: 'Yedekleme başarısız', message: e.message }); }
      refreshInfo();
    }
    async function doRestore() {
      if (!(await confirm('Yedekten geri yüklensin mi?', 'Bu cihazdaki notlar, fotoğraflar, mesajlar ve ayarlar ElmaCloud\'daki yedekle değiştirilecek.', 'Geri Yükle', true))) return;
      try {
        const r = await restore(set);
        await alert({ title: 'Geri yükleme tamam', message: `${r.items} medya dosyası geri yüklendi. elmaOS yeniden başlatılacak.` });
        location.reload();
      } catch (e) { set(''); alert({ title: 'Geri yükleme başarısız', message: e.message }); }
    }
    function authForm(mode) {
      const u = h('input.inp', { placeholder: 'kullanıcı adı', autocapitalize: 'off', autocomplete: 'username' });
      const n = h('input.inp', { placeholder: 'Ad Soyad (isteğe bağlı)', value: os.settings.userName });
      const p = h('input.inp', { placeholder: 'parola (en az 6 karakter)', type: 'password', autocomplete: mode === 'login' ? 'current-password' : 'new-password' });
      const msg = h('div.group-f', { style: { color: 'var(--red)' } });
      const fieldRow = (el) => h('div.row', null, h('div.r-main', null, el));
      const submit = async (close) => {
        msg.textContent = '';
        try {
          const r = await call(mode, { data: { user: u.value.trim(), pass: p.value, name: n.value.trim() } });
          store.set('cloud:auth', { user: r.user, token: r.token, name: r.name || n.value.trim() || r.user });
          os.emit('cloud:login'); schedulePoll(300); reportDevice(true);
          if (r.name || n.value.trim()) os.set('userName', r.name || n.value.trim());
          close();
          info = null; err = '';
          page.refresh();
          await refreshInfo();
          if (mode === 'login' && info?.kvTime) {
            if (await confirm('Yedek bulundu', `Bu hesapta ${relDate(info.kvTime * 1000)} tarihli bir yedek var. Şimdi bu cihaza geri yüklensin mi?`, 'Geri Yükle')) {
              try { await restore(set); location.reload(); } catch (e) { set(''); alert({ title: 'Geri yükleme başarısız', message: e.message }); }
            }
          } else doBackup();
        } catch (e) { msg.textContent = e.message; }
      };
      const m = modal({ title: mode === 'login' ? 'Giriş Yap' : 'Hesap Oluştur', left: { text: 'Vazgeç' }, right: { text: mode === 'login' ? 'Giriş' : 'Oluştur', bold: true, onClick: submit },
        content: h('div', { style: { paddingTop: '10px' } }, h('div.cl-hero.sm', null, h('div.cl-logo', { html: cloudSvg(54) })), group('', [fieldRow(u), mode === 'register' && fieldRow(n), fieldRow(p)]), msg) });
      p.addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(m.close); });
      setTimeout(() => u.focus(), 400);
    }
    async function setServer() {
      const v = await prompt('ElmaCloud Sunucusu', 'Boş bırakırsan bu sitenin kendi sunucusu kullanılır.', store.get('cloud:server', ''), DEFAULT_SERVER, 'url');
      if (v === null) return;
      store.set('cloud:server', v.trim());
      try { await call('ping'); toast('Sunucuya bağlanıldı ✓'); err = ''; } catch (e) { err = e.message; }
      page.refresh();
    }
    async function logout() {
      if (!(await confirm('Çıkış yapılsın mı?', 'Bu cihazdaki verilerin silinmez.', 'Çıkış Yap'))) return;
      try { await call('logout'); } catch {}
      store.del('cloud:auth'); store.del('cloud:last'); store.del('cloud:since'); info = null;
      os.emit('cloud:login'); page.refresh();
    }
    async function deleteAcc() {
      const pass = await prompt('Hesabı Sil', 'Onaylamak için ElmaCloud parolanı gir.', '', 'parola', 'password');
      if (!pass) return;
      try { await call('delete_account', { data: { pass } }); store.del('cloud:auth'); store.del('cloud:last'); info = null; toast('Hesap silindi'); page.refresh(); }
      catch (e) { alert({ title: 'Silinemedi', message: e.message }); }
    }
    const off = os.on('cloud', refreshInfo);
    const handle = (a) => { if (a?.backup && auth()) doBackup(); };
    refreshInfo();
    handle(args);
    return { onArgs: handle, onShow: refreshInfo, onDestroy: off };
  },
};
export function cloudSvg(size) {
  return `<svg viewBox="0 0 60 60" width="${size}" height="${size}"><defs><linearGradient id="clg${size}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ac8fa"/><stop offset="1" stop-color="#007aff"/></linearGradient></defs><path d="M17 46h28a10 10 0 001.5-19.9A14 14 0 0019.4 23 11.5 11.5 0 0017 46z" fill="url(#clg${size})"/></svg>`;
}
