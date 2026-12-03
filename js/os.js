// elmaOS çekirdeği: ekran katmanları, pencere yönetimi, jestler, kilit, Denetim Merkezi
import { h, $, $$, clamp, store, idb, uid, audio, tone, pad, fmtTime, fmtDateLong, relDate } from './util.js';
import { ic, signalSvg, wifiSvg, batterySvg, appIconEl, updateDynamicIcons } from './icons.js';
import * as ui from './ui.js';

export const WALLPAPERS = {
  aurora: 'radial-gradient(90% 55% at 15% 12%,#ff9e7a 0%,rgba(255,158,122,0) 60%),radial-gradient(80% 60% at 95% 35%,#9b6cff 0%,rgba(155,108,255,0) 65%),radial-gradient(120% 80% at 30% 100%,#0d2a7a 0%,rgba(13,42,122,0) 70%),linear-gradient(165deg,#ff6f8e 0%,#7a4fe0 50%,#101a52 100%)',
  okyanus: 'radial-gradient(90% 60% at 80% 10%,#7ef0ff 0%,rgba(126,240,255,0) 60%),radial-gradient(100% 70% at 0% 70%,#2563eb 0%,rgba(37,99,235,0) 70%),linear-gradient(180deg,#38bdf8 0%,#1d4ed8 55%,#0b1446 100%)',
  gunbatimi: 'radial-gradient(70% 45% at 50% 62%,#ffd36e 0%,rgba(255,211,110,0) 70%),linear-gradient(180deg,#2b1055 0%,#7b2f7f 35%,#e0566b 62%,#ff9a5a 80%,#3b1d4a 100%)',
  orman: 'radial-gradient(90% 60% at 20% 20%,#b8f28a 0%,rgba(184,242,138,0) 60%),radial-gradient(90% 70% at 100% 80%,#0f766e 0%,rgba(15,118,110,0) 70%),linear-gradient(170deg,#4ade80 0%,#15803d 50%,#052e16 100%)',
  grafit: 'radial-gradient(80% 50% at 70% 20%,#5b6170 0%,rgba(91,97,112,0) 70%),radial-gradient(90% 60% at 10% 90%,#2b2f3a 0%,rgba(43,47,58,0) 70%),linear-gradient(180deg,#3a3d46 0%,#16171b 100%)',
  pembe: 'radial-gradient(80% 50% at 25% 20%,#ffe1f0 0%,rgba(255,225,240,0) 60%),radial-gradient(90% 60% at 90% 70%,#ff7eb6 0%,rgba(255,126,182,0) 70%),linear-gradient(180deg,#ffb8d9 0%,#f472b6 55%,#9d174d 100%)',
  gece: 'radial-gradient(1.5px 1.5px at 20% 30%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 70% 20%,#fff 50%,transparent 51%),radial-gradient(1.2px 1.2px at 40% 60%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 85% 55%,#fff 50%,transparent 51%),radial-gradient(1.3px 1.3px at 10% 80%,#fff 50%,transparent 51%),radial-gradient(1px 1px at 60% 85%,#fff 50%,transparent 51%),radial-gradient(70% 40% at 50% 100%,#4338ca 0%,rgba(67,56,202,0) 70%),linear-gradient(180deg,#020617 0%,#111a44 70%,#312e81 100%)',
};
export const WALLPAPER_NAMES = { aurora: 'Aurora', okyanus: 'Okyanus', gunbatimi: 'Gün Batımı', orman: 'Orman', grafit: 'Grafit', pembe: 'Pembe', gece: 'Yıldızlı Gece', custom: 'Fotoğrafım' };

const DEFAULTS = {
  appearance: 'auto', brightness: 1, wallpaper: 'aurora',
  wifi: true, wifiNet: 'ElmaNet 5G', bluetooth: true, airplane: false, cellular: true, hotspot: false,
  passcode: null, volume: 0.6, silent: false, keyClicks: true, ringtone: 'Radar',
  textScale: 1, boldText: false, autoLock: 2, batteryPct: true, lowPower: false,
  notifications: true, previews: true, dnd: false, location: true, h24: true,
  searchEngine: 'google', userName: 'Elma Kullanıcısı', deviceName: 'Elma Telefon', rotationLock: false, flashlight: false,
};
const DEFAULT_LAYOUT = {
  pages: [['@cal', '@weather', 'calendar', 'photos', 'camera', 'clock', 'weather', 'maps', 'notes', 'settings'], ['reminders', 'calculator', 'contacts', 'memos', 'facetime', 'findmy', 'cloud']],
  dock: ['phone', 'safari', 'messages', 'music'],
};

// ---------- Olay yayıcı ----------
const listeners = {};
function on(evt, fn) { (listeners[evt] ||= new Set()).add(fn); return () => listeners[evt].delete(fn); }
function emit(evt, ...a) { for (const fn of listeners[evt] || []) { try { fn(...a); } catch (e) { console.error(e); } } }

// ---------- Durum ----------
const settings = { ...DEFAULTS, ...store.get('settings', {}) };
let layout = store.get('layout', null) || structuredClone(DEFAULT_LAYOUT);
let notifications = store.get('notifications', []);
const badges = store.get('badges', {});
const running = new Map();
let order = [];
let current = null;
let locked = true, screenOn = true, booted = false;
let switcherOpen = false, ccOpen = false, ncOpen = false, spotOpen = false, jiggle = false;
let page = 0;
let pendingOpen = null;
let lastActivity = Date.now();
let customWall = null;
let battery = { level: store.get('batt', 0.86), charging: false, real: false };
const keepAwake = new Set();

const os = {
  apps: {}, settings, on, emit, store, idb, ui, h, ic,
  get current() { return current; }, get locked() { return locked; },
  register, set, openApp, goHome, notify, setBadge, getBadge: (id) => badges[id] || 0, sfx, online,
  lock: () => screenOff(), island: null, keepAwake: (k, v) => (v ? keepAwake.add(k) : keepAwake.delete(k)),
  clearNotifications, appIconEl, setLayoutDefault: () => { layout = structuredClone(DEFAULT_LAYOUT); store.del('layout'); renderHome(); },
  get notifications() { return notifications; },
  WALLPAPERS, WALLPAPER_NAMES, setCustomWallpaper,
  flash: () => { E.flash.style.opacity = 1; setTimeout(() => (E.flash.style.opacity = 0), 80); },
};
export default os;

function register(mod) { os.apps[mod.id] = mod; }
function set(key, val) {
  if (settings[key] === val) return;
  settings[key] = val;
  if (key === 'airplane') {
    if (val) { settings._prevWifi = settings.wifi; settings._prevBt = settings.bluetooth; settings.wifi = false; settings.bluetooth = false; }
    else { settings.wifi = settings._prevWifi ?? true; settings.bluetooth = settings._prevBt ?? true; }
  }
  store.set('settings', settings);
  applySettings();
  emit('settings', key, val);
}
function online() { return navigator.onLine && !settings.airplane && (settings.wifi || settings.cellular); }
function sfx(freqs, dur, opt = {}) {
  if (settings.silent && !opt.force) return;
  tone(freqs, dur, { ...opt, gain: (opt.gain ?? 0.15) * settings.volume });
}

// ---------- Elemanlar ----------
const E = {};
let screen;

export function boot() {
  screen = $('#screen');
  ui.setHost(screen);
  E.wall = h('div.layer', { id: 'wallpaper' });
  E.home = buildHome();
  E.apps = h('div.layer', { id: 'apps' });
  E.switcher = h('div.layer', { id: 'switcher' });
  E.spot = buildSpotlight();
  E.lock = buildLock();
  setTimeout(renderLost);
  E.pass = buildPasscode();
  E.nc = buildNC();
  E.cc = buildCC();
  E.status = buildStatus();
  E.island = buildIsland();
  E.banner = h('div', { id: 'banner' });
  E.gesture = h('div', { id: 'gesture' }, h('div.bar'));
  E.dim = h('div.layer', { id: 'dim' });
  E.flash = h('div.layer', { id: 'flash' });
  E.off = h('div.layer', { id: 'off', onclick: wake });
  E.boot = h('div.layer', { id: 'boot' }, h('div.boot-logo', { html: 'elma<span>OS</span>' }), h('div.boot-bar', null, h('i')));
  const hitL = h('div.sb-hit.l'), hitR = h('div.sb-hit.r');
  screen.append(E.wall, E.home, E.apps, E.switcher, E.spot, E.lock, E.pass, E.nc, E.cc, E.status, hitL, hitR, E.island, E.banner, E.gesture, E.dim, E.flash, E.off, E.boot);

  if (navigator.standalone) document.body.classList.add('ios-pwa');
  const fsBtn = $('#fs-btn');
  if (fsBtn) {
    fsBtn.addEventListener('click', toggleFullscreen);
    const upd = () => { fsBtn.innerHTML = ic(isFullscreen() ? 'collapse' : 'expand', 18) + (isFullscreen() ? 'Tam ekrandan çık' : 'Tam ekran'); ccRefs.fullscreen?.classList.toggle('on', isFullscreen()); setTimeout(fitDevice, 100); };
    document.addEventListener('fullscreenchange', upd);
    document.addEventListener('webkitfullscreenchange', upd);
    upd();
  }
  setupTopEdge(hitL, 'nc');
  setupTopEdge(hitR, 'cc');
  setupGesture();
  setupSwitcher();
  setupHardware();
  setupBattery();
  fitDevice();
  addEventListener('resize', fitDevice);
  matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applySettings);
  for (const ev of ['pointerdown', 'keydown', 'wheel']) document.addEventListener(ev, () => (lastActivity = Date.now()), true);
  document.addEventListener('keydown', onKey);
  addEventListener('online', () => emit('network'));
  addEventListener('offline', () => emit('network'));

  idb.get('blobs', 'wallpaper').then((r) => { if (r) { customWall = r.data; applyWallpaper(); } }).catch(() => {});
  sanitizeLayout();
  applySettings();
  renderHome();
  renderNotifs();
  tick();
  setInterval(tick, 1000);
  for (const m of Object.values(os.apps)) { try { m.service?.(os); } catch (e) { console.error(e); } }
  setTimeout(() => { E.boot.classList.add('done'); booted = true; setTimeout(() => E.boot.remove(), 700); }, 1700);
  // URL ile doğrudan uygulama: ?app=safari
  const q = new URLSearchParams(location.search).get('app');
  if (q && os.apps[q]) { settings.passcode ? (pendingOpen = [q]) : setTimeout(() => { unlock(); openApp(q); }, 1800); }
}

function canFullscreen() { return !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen); }
function isFullscreen() { return !!(document.fullscreenElement || document.webkitFullscreenElement); }
function toggleFullscreen() {
  if (!canFullscreen()) {
    return ui.alert({ title: 'Tam Ekran', message: 'Bu tarayıcı tam ekranı desteklemiyor. iPhone\'da Safari\'nin Paylaş menüsünden "Ana Ekrana Ekle"yi seçip siteyi oradan açın.' });
  }
  if (isFullscreen()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  else (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen).call(document.documentElement, { navigationUI: 'hide' })?.catch?.(() => {});
}
os.toggleFullscreen = toggleFullscreen;
function fitDevice() {
  const dev = $('#device');
  const small = innerWidth <= 520 || (matchMedia('(pointer:coarse)').matches && innerWidth < 900 && innerHeight > innerWidth);
  document.body.classList.toggle('native', small);
  if (small) { dev.style.transform = ''; return; }
  const s = Math.min((innerHeight - 30) / dev.offsetHeight, (innerWidth - 30) / dev.offsetWidth, 1.1);
  dev.style.transform = `scale(${s})`;
}
function W() { return screen.offsetWidth; }
function H() { return screen.offsetHeight; }
function scaleF() { return screen.getBoundingClientRect().width / screen.offsetWidth || 1; }
function relRect(el) {
  const sr = screen.getBoundingClientRect(), s = sr.width / screen.offsetWidth, r = el.getBoundingClientRect();
  return { x: (r.left - sr.left) / s, y: (r.top - sr.top) / s, w: r.width / s, h: r.height / s };
}
function local(e) {
  const sr = screen.getBoundingClientRect(), s = sr.width / screen.offsetWidth;
  return { x: (e.clientX - sr.left) / s, y: (e.clientY - sr.top) / s };
}

// ---------- Ayarların uygulanması ----------
function isDark() { return settings.appearance === 'dark' || (settings.appearance === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches); }
function applySettings() {
  screen.classList.toggle('dark', isDark());
  screen.classList.toggle('bold', !!settings.boldText);
  screen.style.setProperty('--tscale', settings.textScale);
  E.dim.style.opacity = (1 - settings.brightness) * 0.75;
  applyWallpaper();
  renderStatus();
  renderCC();
  updateChrome();
}
function wallCss() {
  if (settings.wallpaper === 'custom' && customWall) return `url(${customWall}) center/cover`;
  return WALLPAPERS[settings.wallpaper] || WALLPAPERS.aurora;
}
function applyWallpaper() {
  const bg = wallCss();
  for (const el of [E.wall, ...$$('[data-wall]', screen)]) el.style.background = bg;
}
async function setCustomWallpaper(dataUrl) {
  customWall = dataUrl;
  await idb.put('blobs', { id: 'wallpaper', data: dataUrl });
  settings.wallpaper = '';
  set('wallpaper', 'custom');
}

// ---------- Durum çubuğu ----------
function buildStatus() {
  return h('div', { id: 'statusbar' }, h('span.sb-time'), h('span.sb-right', null, h('span.sb-sig'), h('span.sb-wifi'), h('span.sb-batt')));
}
function renderStatus() {
  if (!E.status) return;
  const t = fmtTime(new Date(), settings.h24);
  E.status.querySelector('.sb-time').textContent = t;
  E.status.querySelector('.sb-sig').innerHTML = settings.airplane ? ic('plane', 15) : signalSvg(settings.cellular);
  E.status.querySelector('.sb-wifi').innerHTML = settings.wifi && !settings.airplane ? wifiSvg() : '';
  const pct = Math.round(battery.level * 100);
  E.status.querySelector('.sb-batt').innerHTML = (settings.batteryPct ? `<span>${pct}</span>` : '') + batterySvg(battery.level, { charging: battery.charging, low: settings.lowPower });
  E.status.classList.toggle('hide-time', (locked && !ncOpen && !ccOpen) || ccOpen);
}
on('chrome', () => updateChrome());
function updateChrome() {
  if (!E.status) return;
  let darkText = false;
  if (current && !locked && !switcherOpen && !ccOpen && !ncOpen && !spotOpen) {
    let st = os.apps[current]?.statusBar || 'auto';
    if (typeof st === 'function') st = st();
    darkText = st === 'dark' || (st === 'auto' && !isDark());
  }
  E.status.classList.toggle('dark', darkText);
  E.gesture.classList.toggle('dark', darkText);
  E.status.classList.toggle('hide-time', (locked && !ncOpen && !ccOpen) || ccOpen);
  E.wall.classList.toggle('blur', switcherOpen);
}

// ---------- Dinamik Ada ----------
const activities = new Map();
let islandFlashT = null;
function buildIsland() {
  const el = h('div', { id: 'island' }, h('div.isl-l'), h('div.isl-r'), h('div.isl-big'));
  el.addEventListener('click', () => {
    if (el.classList.contains('big')) return;
    const a = [...activities.values()].pop();
    if (a?.app) openApp(a.app);
  });
  os.island = {
    set(key, a) { activities.set(key, a); renderIsland(); },
    clear(key) { activities.delete(key); renderIsland(); },
    flash(html, ms = 1600) {
      const big = el.querySelector('.isl-big');
      big.innerHTML = html;
      el.classList.add('big');
      clearTimeout(islandFlashT);
      islandFlashT = setTimeout(() => { el.classList.remove('big'); }, ms);
    },
  };
  return el;
}
function renderIsland() {
  const el = E.island;
  const a = [...activities.values()].pop();
  el.classList.toggle('active', !!a);
  el.classList.toggle('wide', !!a?.wide);
  el.querySelector('.isl-l').innerHTML = a?.left || '';
  el.querySelector('.isl-r').innerHTML = a?.right || '';
}

// ---------- Saat tik ----------
let lastMin = -1;
function tick() {
  const d = new Date();
  renderStatus();
  const t = fmtTime(d, settings.h24), ds = fmtDateLong(d);
  E.lock.querySelector('.lk-time').textContent = t;
  E.lock.querySelector('.lk-date').textContent = ds;
  E.nc.querySelector('.nc-time').textContent = t;
  E.nc.querySelector('.nc-date').textContent = ds;
  updateDynamicIcons(E.home);
  if (d.getMinutes() !== lastMin) { lastMin = d.getMinutes(); renderWidgets(); }
  emit('tick', d);
  if (screenOn && booted && settings.autoLock > 0 && keepAwake.size === 0 && Date.now() - lastActivity > settings.autoLock * 60000) screenOff();
  if (!battery.real && screenOn && d.getSeconds() === 0 && d.getMinutes() % 3 === 0) {
    battery.level = battery.charging ? Math.min(1, battery.level + 0.03) : Math.max(0.05, battery.level - 0.01);
    if (battery.level <= 0.1) battery.charging = true;
    if (battery.level >= 1) battery.charging = false;
    store.set('batt', battery.level);
  }
}
function setupBattery() {
  navigator.getBattery?.().then((b) => {
    battery.real = true;
    const upd = () => { battery.level = b.level; battery.charging = b.charging; renderStatus(); emit('battery'); };
    upd();
    b.addEventListener('levelchange', upd);
    b.addEventListener('chargingchange', upd);
  }).catch(() => {});
}
os.battery = battery;

// ---------- Ana ekran ----------
let pagesEl, dockEl, dotsEl;
function buildHome() {
  pagesEl = h('div.pages');
  dockEl = h('div.dock');
  dotsEl = h('div.dots');
  const home = h('div.layer', { id: 'home' }, pagesEl, dotsEl,
    h('div.search-pill', { onclick: (e) => { e.stopPropagation(); openSpotlight(); } }, h('span', { html: ic('search', 13, 2.6) }), 'Ara'),
    dockEl, h('button.done-btn', { onclick: (e) => { e.stopPropagation(); exitJiggle(); } }, 'Bitti'));
  setupHomePointer(home);
  return home;
}
function sanitizeLayout() {
  const all = Object.keys(os.apps);
  const seen = new Set([...layout.pages.flat(), ...layout.dock]);
  layout.pages = layout.pages.map((p) => p.filter((id) => id.startsWith('@') || os.apps[id]));
  layout.dock = layout.dock.filter((id) => os.apps[id]);
  const missing = all.filter((id) => !seen.has(id) && !os.apps[id].hidden);
  if (missing.length) layout.pages[layout.pages.length - 1].push(...missing);
  layout.pages = layout.pages.filter((p) => p.length);
}
function saveLayout() { store.set('layout', layout); }
function appTile(id) {
  const m = os.apps[id];
  const el = h('div.app', { dataset: { app: id } }, appIconEl(id), h('span.lbl', null, m.short || m.name));
  return el;
}
function renderHome() {
  pagesEl.innerHTML = '';
  layout.pages.forEach((pg) => {
    const p = h('div.page');
    for (const id of pg) {
      if (id === '@cal') p.append(h('div.widget.w-cal', { dataset: { widget: 'calendar' } }));
      else if (id === '@weather') p.append(h('div.widget.w-weather', { dataset: { widget: 'weather' } }));
      else if (os.apps[id]) p.append(appTile(id));
    }
    pagesEl.append(p);
  });
  dockEl.innerHTML = '';
  layout.dock.forEach((id) => dockEl.append(appTile(id)));
  dotsEl.innerHTML = '';
  layout.pages.forEach((_, i) => dotsEl.append(h('i' + (i === page ? '.on' : ''))));
  E.home.classList.toggle('has-dots', false);
  page = Math.min(page, layout.pages.length - 1);
  setPage(page, false);
  updateDynamicIcons(E.home);
  renderBadges();
  renderWidgets();
}
function setPage(p, anim = true) {
  page = clamp(p, 0, layout.pages.length - 1);
  pagesEl.classList.toggle('anim', anim);
  pagesEl.style.transform = `translateX(${-page * W()}px)`;
  $$('i', dotsEl).forEach((d, i) => d.classList.toggle('on', i === page));
}
function renderBadges() {
  for (const el of $$('.app', E.home)) {
    el.querySelector('.badge')?.remove();
    const n = badges[el.dataset.app];
    if (n) el.append(h('div.badge', null, n > 99 ? '99+' : n));
  }
}
function setBadge(id, n) {
  badges[id] = n;
  store.set('badges', badges);
  renderBadges();
}
function renderWidgets() {
  const cal = E.home?.querySelector('.w-cal');
  if (cal) {
    const d = new Date();
    const evs = (store.get('calendar:events', []) || []).filter((e) => e.date === d.toISOString().slice(0, 10)).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    cal.innerHTML = '';
    cal.append(h('div.wd', null, ['PAZAR', 'PAZARTESİ', 'SALI', 'ÇARŞAMBA', 'PERŞEMBE', 'CUMA', 'CUMARTESİ'][d.getDay()]), h('div.wn', null, d.getDate()));
    if (evs.length) evs.slice(0, 2).forEach((e) => cal.append(h('div.ev', null, e.title, h('small', null, e.time || 'Tüm gün'))));
    else cal.append(h('div.none', null, 'Bugün etkinlik yok'));
    cal.append(h('div.wlbl', null, 'Takvim'));
  }
  const w = E.home?.querySelector('.w-weather');
  if (w) {
    const c = store.get('weather:widget', null);
    w.innerHTML = '';
    if (c) {
      w.style.background = c.bg || '';
      w.append(h('div.city', null, c.city, h('span', { html: ic('location', 11) })), h('div.temp', null, c.temp + '°'), h('div.wicon', null, c.icon), h('div.cond', null, c.cond, h('br'), `Y:${c.hi}° D:${c.lo}°`));
    } else {
      w.append(h('div.city', null, 'Hava Durumu'), h('div.temp', null, '--°'), h('div.cond', null, 'Güncellemek için', h('br'), 'dokunun'));
    }
    w.append(h('div.wlbl', null, 'Hava Durumu'));
  }
}
on('widgets', renderWidgets);

// Ana ekran işaretçi yönetimi: sayfa kaydırma, dokunma, uzun basma, düzenleme
let ctxEl = null;
function setupHomePointer(home) {
  let st = null;
  home.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.search-pill,.done-btn,.ctx')) return;
    closeCtx();
    const p = local(e);
    const app = e.target.closest('.app,.widget');
    st = { x: p.x, y: p.y, t: Date.now(), app, mode: null, id: e.pointerId, lp: null, lastX: p.x, lastT: Date.now(), v: 0 };
    if (app && !jiggle) st.lp = setTimeout(() => { st.mode = 'longpress'; showCtx(app); }, 480);
    if (app && jiggle && app.classList.contains('app')) st.mode = 'drag-pending';
    home.setPointerCapture(e.pointerId);
  });
  home.addEventListener('pointermove', (e) => {
    if (!st) return;
    const p = local(e);
    const dx = p.x - st.x, dy = p.y - st.y;
    const now = Date.now();
    st.v = (p.x - st.lastX) / Math.max(1, now - st.lastT); st.lastX = p.x; st.lastT = now;
    if (st.mode === 'drag-pending' && Math.hypot(dx, dy) > 6) startDrag(st, p);
    if (st.mode === 'drag') { moveDrag(st, p); return; }
    if (st.mode === null && Math.hypot(dx, dy) > 8) {
      clearTimeout(st.lp);
      st.mode = Math.abs(dx) > Math.abs(dy) ? 'page' : dy > 0 && !jiggle ? 'pull' : 'none';
    }
    if (st.mode === 'page') {
      let x = -page * W() + dx;
      const max = 0, min = -(layout.pages.length - 1) * W();
      if (x > max) x = max + (x - max) * 0.3;
      if (x < min) x = min + (x - min) * 0.3;
      pagesEl.classList.remove('anim');
      pagesEl.style.transform = `translateX(${x}px)`;
    } else if (st.mode === 'pull' && dy > 60) { st.mode = 'done'; openSpotlight(); }
  });
  const end = (e) => {
    if (!st) return;
    clearTimeout(st.lp);
    const p = local(e);
    const dx = p.x - st.x;
    if (st.mode === 'page') {
      let np = page;
      if (dx < -W() * 0.2 || st.v < -0.4) np = page + 1;
      else if (dx > W() * 0.2 || st.v > 0.4) np = page - 1;
      setPage(np);
    } else if (st.mode === 'drag') endDrag(st);
    else if (st.mode === null || st.mode === 'drag-pending') {
      if (jiggle) { if (!st.app) exitJiggle(); }
      else if (st.app?.dataset.app) openApp(st.app.dataset.app);
      else if (st.app?.dataset.widget) openApp(st.app.dataset.widget);
    }
    st = null;
  };
  home.addEventListener('pointerup', end);
  home.addEventListener('pointercancel', (e) => { if (st?.mode === 'page') setPage(page); if (st?.mode === 'drag') endDrag(st); clearTimeout(st?.lp); st = null; });
}
function showCtx(tile) {
  closeCtx();
  const id = tile.dataset.app || tile.dataset.widget;
  const mod = os.apps[id];
  const r = relRect(tile);
  const items = [];
  if (tile.dataset.app && mod?.quickActions) for (const q of mod.quickActions) items.push([q.label, q.icon, () => openApp(id, q.args)]);
  if (tile.dataset.widget) items.push([mod.name + ' uygulamasını aç', 'external', () => openApp(id)]);
  items.push(['Ana Ekranı Düzenle', 'grid', enterJiggle]);
  if (tile.dataset.app) items.push(['Uygulamayı Paylaş', 'share', () => ui.toast('Bağlantı panoya kopyalandı')]);
  const menu = h('div.ctx', null, items.map(([t, icn, fn]) => h('button', { onclick: (e) => { e.stopPropagation(); closeCtx(); fn(); } }, h('span', null, t), h('span', { html: ic(icn, 19) }))));
  const below = r.y + r.h + 14 + items.length * 46 < H() - 40;
  menu.style.left = clamp(r.x - 6, 12, W() - 262) + 'px';
  menu.style.top = below ? r.y + r.h + 12 + 'px' : '';
  if (!below) menu.style.bottom = H() - r.y + 12 + 'px';
  const back = h('div.ctx-back', { onpointerdown: (e) => { e.stopPropagation(); closeCtx(); } });
  ctxEl = [back, menu];
  E.home.classList.add('ctx-on');
  tile.classList.add('ctx-focus');
  screen.append(back, menu);
  if (navigator.vibrate) navigator.vibrate(10);
}
function closeCtx() {
  if (!ctxEl) return;
  ctxEl.forEach((el) => el.remove());
  ctxEl = null;
  E.home.classList.remove('ctx-on');
  $$('.ctx-focus', E.home).forEach((e) => e.classList.remove('ctx-focus'));
}
function enterJiggle() { jiggle = true; E.home.classList.add('editing'); pagesEl.classList.add('jiggle'); dockEl.classList.add('jiggle'); }
function exitJiggle() {
  if (!jiggle) return;
  jiggle = false;
  E.home.classList.remove('editing'); pagesEl.classList.remove('jiggle'); dockEl.classList.remove('jiggle');
  saveLayoutFromDom();
}
function startDrag(st, p) {
  st.mode = 'drag';
  const el = st.app;
  const r = relRect(el);
  st.grab = { x: p.x - r.x, y: p.y - r.y };
  el.classList.add('dragging');
  st.edgeT = null;
}
function moveDrag(st, p) {
  const el = st.app;
  el.style.transform = '';
  const nat = relRect(el);
  el.style.transform = `translate(${p.x - st.grab.x - nat.x}px,${p.y - st.grab.y - nat.y}px)`;
  // sayfa kenarına sürükleyince sayfa değiştir
  if (p.x < 18 || p.x > W() - 18) {
    if (!st.edgeT) st.edgeT = setTimeout(() => {
      const np = page + (p.x < 18 ? -1 : 1);
      if (np >= 0) {
        if (np >= layout.pages.length) { layout.pages.push([]); pagesEl.append(h('div.page')); dotsEl.append(h('i')); }
        setPage(np);
        if (!el.closest('.dock')) pagesEl.children[np].append(el);
      }
      st.edgeT = null;
    }, 650);
  } else { clearTimeout(st.edgeT); st.edgeT = null; }
  const under = document.elementFromPoint(...clientFromLocal(p))?.closest('.app');
  const container = document.elementFromPoint(...clientFromLocal(p))?.closest('.page,.dock');
  if (under && under !== el) {
    const parent = under.parentElement;
    const idx = [...parent.children].indexOf(under);
    const myIdx = el.parentElement === parent ? [...parent.children].indexOf(el) : -1;
    if (parent.classList.contains('dock') && el.parentElement !== parent && parent.children.length >= 4) return;
    if (myIdx >= 0 && myIdx < idx) under.after(el); else under.before(el);
  } else if (container && container !== el.parentElement && !under) {
    if (container.classList.contains('dock') && container.children.length >= 4) return;
    container.append(el);
  }
}
function clientFromLocal(p) {
  const sr = screen.getBoundingClientRect(), s = sr.width / screen.offsetWidth;
  return [sr.left + p.x * s, sr.top + p.y * s];
}
function endDrag(st) {
  clearTimeout(st.edgeT);
  st.app.classList.remove('dragging');
  st.app.style.transform = '';
  saveLayoutFromDom();
}
function saveLayoutFromDom() {
  layout.pages = [...pagesEl.children].map((p) => [...p.children].map((c) => (c.dataset.app ? c.dataset.app : c.classList.contains('w-cal') ? '@cal' : '@weather'))).filter((p) => p.length);
  layout.dock = [...dockEl.children].map((c) => c.dataset.app);
  saveLayout();
  renderHome();
  if (jiggle) { pagesEl.classList.add('jiggle'); dockEl.classList.add('jiggle'); }
}

// ---------- Spotlight ----------
function buildSpotlight() {
  const input = h('input', { placeholder: 'Ara', type: 'search', enterkeyhint: 'search' });
  const res = h('div.sp-res');
  const el = h('div.layer', { id: 'spotlight' },
    h('div.sp-bar', null, h('div.sp-input', null, h('span', { html: ic('search', 17, 2.4) }), input), h('button.sp-cancel', { onclick: closeSpotlight }, 'Vazgeç')), res);
  const render = () => {
    const q = input.value.trim().toLocaleLowerCase('tr');
    res.innerHTML = '';
    const apps = Object.values(os.apps).filter((a) => !a.hidden && (!q || a.name.toLocaleLowerCase('tr').includes(q)));
    if (!q) res.append(h('div.sp-sec', null, 'Siri Önerileri'));
    else if (apps.length) res.append(h('div.sp-sec', null, 'Uygulamalar'));
    const grid = h('div.sp-apps');
    (q ? apps : order.concat(['safari', 'notes', 'camera', 'settings']).filter((v, i, a) => a.indexOf(v) === i && os.apps[v]).slice(0, 8).map((id) => os.apps[id])).forEach((a) => grid.append(appTile(a.id)));
    grid.addEventListener('click', (e) => { const t = e.target.closest('.app'); if (t) openApp(t.dataset.app); });
    res.append(grid);
    if (!q) return;
    // hesap
    if (/^[\d\s+\-*/().,%^]+$/.test(q) && /[+\-*/^%]/.test(q)) {
      try {
        const v = Function('"use strict";return (' + q.replace(/,/g, '.').replace(/\^/g, '**').replace(/%/g, '/100') + ')')();
        if (Number.isFinite(v)) {
          res.append(h('div.sp-sec', null, 'Hesap Makinesi'), h('div.sp-row', { onclick: () => openApp('calculator') }, appIconEl('calculator'), h('div', null, h('b', null, '= ' + (+v.toFixed(10)).toLocaleString('tr-TR')), h('small', null, q))));
        }
      } catch {}
    }
    const contacts = (store.get('contacts', []) || []).filter((c) => (c.first + ' ' + c.last).toLocaleLowerCase('tr').includes(q)).slice(0, 4);
    if (contacts.length) {
      res.append(h('div.sp-sec', null, 'Kişiler'));
      contacts.forEach((c) => res.append(h('div.sp-row', { onclick: () => openApp('contacts', { show: c.id }) }, h('div.avatar', { style: { width: '34px', height: '34px', fontSize: '14px' } }, (c.first[0] || '') + (c.last[0] || '')), h('div', null, h('b', null, c.first + ' ' + c.last), h('small', null, c.phone || '')))));
    }
    const notes = (store.get('notes', []) || []).filter((n) => n.text.toLocaleLowerCase('tr').includes(q)).slice(0, 4);
    if (notes.length) {
      res.append(h('div.sp-sec', null, 'Notlar'));
      notes.forEach((n) => res.append(h('div.sp-row', { onclick: () => openApp('notes', { open: n.id }) }, appIconEl('notes'), h('div', null, h('b', null, n.text.split('\n')[0].slice(0, 40) || 'Yeni Not'), h('small', null, relDate(n.updated))))));
    }
    res.append(h('div.sp-sec', null, 'Web'), h('div.sp-row', { onclick: () => openApp('safari', { search: input.value.trim() }) }, h('span', { html: ic('search', 20), style: { color: '#fff' } }), h('div', null, h('b', null, input.value.trim()), h('small', null, 'Safari ile ara'))));
  };
  input.addEventListener('input', render);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && input.value.trim()) openApp('safari', { search: input.value.trim() }); if (e.key === 'Escape') closeSpotlight(); });
  el.addEventListener('click', (e) => { if (e.target === el || e.target === res) closeSpotlight(); });
  el.render = render;
  el.input = input;
  return el;
}
function openSpotlight() {
  if (spotOpen) return;
  spotOpen = true;
  E.spot.input.value = '';
  E.spot.render();
  E.spot.classList.add('open');
  E.home.classList.add('blurred');
  setTimeout(() => E.spot.input.focus(), 200);
  updateChrome();
}
function closeSpotlight() {
  if (!spotOpen) return;
  spotOpen = false;
  E.spot.input.blur();
  E.spot.classList.remove('open');
  E.home.classList.remove('blurred');
  updateChrome();
}

// ---------- Pencere yönetimi ----------
function setT(win, r) {
  if (!r) { win.style.transform = ''; win.style.borderRadius = ''; return; }
  const sx = r.w / W(), sy = r.h / H(), rad = r.rad ?? 15;
  win.style.transform = `translate(${r.x}px,${r.y}px) scale(${sx},${sy})`;
  win.style.borderRadius = `${rad / sx}px / ${rad / sy}px`;
}
function iconRect(id) {
  const away = E.home.classList.contains('away');
  const prevT = E.home.style.transition;
  if (away) { E.home.style.transition = 'none'; E.home.classList.remove('away'); }
  const el = dockEl.querySelector(`.app[data-app="${id}"] .app-icon-img`) || pagesEl.children[page]?.querySelector(`.app[data-app="${id}"] .app-icon-img`);
  const r = el ? relRect(el) : { x: W() / 2 - 31, y: H() / 2 - 31, w: 62, h: 62 };
  if (away) { E.home.classList.add('away'); E.home.offsetWidth; E.home.style.transition = prevT; }
  return r;
}
function createWindow(id, args) {
  const mod = os.apps[id];
  const root = h('div.app-root');
  const splash = h('div.splash', { style: { background: (appIconsBg(id)) } }, appIconEl(id));
  const win = h('div.win' + (mod.forceDark ? '.force-dark' : ''), { dataset: { app: id } }, root, splash);
  E.apps.append(win);
  const r = { id, win, root, splash, inst: null };
  running.set(id, r);
  try { r.inst = mod.mount(root, os, args || {}) || {}; } catch (e) { console.error(e); r.inst = {}; root.append(h('div.empty-state', null, h('b', null, 'Uygulama açılamadı'), String(e))); }
  return r;
}
function appIconsBg(id) { const el = appIconEl(id); return el.style.background; }
function touchOrder(id) { order = [id, ...order.filter((x) => x !== id)]; }
function openApp(id, args) {
  const mod = os.apps[id];
  if (!mod) return;
  if (!screenOn) wake();
  if (locked) { pendingOpen = [id, args]; if (settings.passcode) { E.lock.classList.add('gone'); showPasscode(); } else unlock(); return; }
  closeSpotlight(); closeCC(); closeNC(); closeCtx(); exitJiggle();
  if (switcherOpen) { closeSwitcherTo(id, args); return; }
  let r = running.get(id);
  if (!r) r = createWindow(id, args);
  else if (args && Object.keys(args).length) r.inst.onArgs?.(args);
  touchOrder(id);
  if (current === id) return;
  const prev = current ? running.get(current) : null;
  current = id;
  const win = r.win;
  win.classList.remove('anim');
  win.style.opacity = '';
  win.classList.add('show');
  win.style.zIndex = 2;
  setT(win, prev ? { x: W() * 0.1, y: H() * 0.1, w: W() * 0.8, h: H() * 0.8, rad: 40 } : iconRect(id));
  r.splash.style.transition = 'none';
  r.splash.style.opacity = prev ? 0 : 1;
  win.offsetWidth;
  r.splash.style.transition = '';
  win.classList.add('anim');
  setT(win, null);
  r.splash.style.opacity = 0;
  if (prev) {
    prev.win.style.zIndex = 1;
    prev.inst.onHide?.();
    setTimeout(() => { if (current !== prev.id && !switcherOpen) prev.win.classList.remove('show'); }, 420);
  }
  E.home.classList.add('away');
  E.wall.classList.add('dim');
  r.inst.onShow?.();
  updateChrome();
  emit('app', id);
}
function goHome() {
  closeCtx();
  if (spotOpen) return closeSpotlight();
  if (switcherOpen) return closeSwitcherHome();
  if (ccOpen) return closeCC();
  if (ncOpen) return closeNC();
  if (!current) { if (jiggle) exitJiggle(); else setPage(0); return; }
  const id = current;
  const r = running.get(id);
  current = null;
  r.inst.onHide?.();
  const to = iconRect(id);
  E.home.classList.remove('away');
  E.wall.classList.remove('dim');
  r.win.classList.add('anim');
  r.splash.style.transition = 'opacity .25s';
  r.splash.style.opacity = 1;
  setT(r.win, to);
  setTimeout(() => {
    if (current !== id && !switcherOpen) { r.win.classList.remove('show', 'anim'); setT(r.win, null); }
  }, 430);
  updateChrome();
  emit('app', null);
}
function killApp(id) {
  const r = running.get(id);
  if (!r) return;
  try { r.inst.onHide?.(); r.inst.onDestroy?.(); } catch (e) { console.error(e); }
  r.win.remove();
  running.delete(id);
  order = order.filter((x) => x !== id);
}

// ---------- Uygulama değiştirici ----------
let swOff = 0;
const swLabels = new Map();
function cardGeom(i) {
  const s = 0.64, cw = W() * s, ch = H() * s, step = cw + 18;
  return { x: (W() - cw) / 2 - (i - swOff) * step, y: (H() - ch) / 2 - 10, w: cw, h: ch, rad: 40, step };
}
function layoutSwitcher() {
  order.forEach((id, i) => {
    const r = running.get(id);
    if (!r) return;
    const g = cardGeom(i);
    g.y += r.dragY || 0;
    setT(r.win, g);
    r.win.style.opacity = r.dragY ? clamp(1 + r.dragY / 500, 0.2, 1) : '';
    const lab = swLabels.get(id);
    if (lab) lab.style.transform = `translate(${g.x + 8}px,${g.y - 40}px)`;
  });
}
function openSwitcher() {
  closeSpotlight(); closeCC(); closeNC(); closeCtx(); exitJiggle();
  switcherOpen = true;
  const cur = current;
  if (cur) running.get(cur).inst.onHide?.();
  current = null;
  swOff = 0;
  E.switcher.classList.add('open');
  E.apps.classList.add('switching');
  E.home.classList.remove('away');
  E.home.classList.add('blurred');
  E.switcher.innerHTML = '';
  swLabels.clear();
  if (!order.length) E.switcher.append(h('div.empty', null, 'Açık uygulama yok'));
  order.forEach((id, i) => {
    const r = running.get(id);
    r.win.style.zIndex = 100 - i;
    r.splash.style.opacity = 0;
    if (!r.win.classList.contains('show')) {
      r.win.classList.add('show');
      const g = cardGeom(i);
      setT(r.win, { ...g, y: g.y + 120 });
      r.win.style.opacity = 0;
    }
    const lab = h('div.sw-label', null, appIconEl(id), os.apps[id].name);
    swLabels.set(id, lab);
    E.switcher.append(lab);
  });
  E.apps.offsetWidth;
  layoutSwitcher();
  updateChrome();
}
function closeSwitcherTo(id, args) {
  switcherOpen = false;
  E.switcher.classList.remove('open');
  E.home.classList.remove('blurred');
  swLabels.forEach((l) => l.remove());
  swLabels.clear();
  const r = running.get(id);
  current = id;
  touchOrder(id);
  for (const [oid, o] of running) {
    o.dragY = 0;
    if (oid !== id) { o.win.style.opacity = 0; setTimeout(() => { if (current !== oid && !switcherOpen) { o.win.classList.remove('show'); o.win.style.opacity = ''; setT(o.win, null); } }, 380); }
  }
  r.win.style.zIndex = 200;
  r.win.style.opacity = '';
  setT(r.win, null);
  setTimeout(() => { E.apps.classList.remove('switching'); r.win.style.borderRadius = ''; }, 380);
  E.home.classList.add('away');
  E.wall.classList.add('dim');
  if (args) r.inst.onArgs?.(args);
  r.inst.onShow?.();
  updateChrome();
}
function closeSwitcherHome() {
  switcherOpen = false;
  E.switcher.classList.remove('open');
  E.home.classList.remove('blurred', 'away');
  E.wall.classList.remove('dim');
  swLabels.forEach((l) => l.remove());
  swLabels.clear();
  for (const [, o] of running) {
    o.dragY = 0;
    o.win.style.opacity = 0;
    const g = cardGeom(order.indexOf(o.id));
    setT(o.win, { ...g, y: g.y + 200, x: g.x, w: g.w * 0.8, h: g.h * 0.8 });
  }
  setTimeout(() => {
    if (switcherOpen) return;
    E.apps.classList.remove('switching');
    for (const [id, o] of running) if (id !== current) { o.win.classList.remove('show'); o.win.style.opacity = ''; setT(o.win, null); }
  }, 380);
  updateChrome();
}
function setupSwitcher() {
  let st = null;
  const sw = E.switcher;
  sw.addEventListener('pointerdown', (e) => {
    const p = local(e);
    st = { x: p.x, y: p.y, off: swOff, mode: null, card: cardAt(p), lastX: p.x, lastT: Date.now(), v: 0, vy: 0, lastY: p.y };
    sw.setPointerCapture(e.pointerId);
  });
  sw.addEventListener('pointermove', (e) => {
    if (!st) return;
    const p = local(e);
    const dx = p.x - st.x, dy = p.y - st.y, now = Date.now(), dt = Math.max(1, now - st.lastT);
    st.v = (p.x - st.lastX) / dt; st.vy = (p.y - st.lastY) / dt; st.lastX = p.x; st.lastY = p.y; st.lastT = now;
    if (!st.mode && Math.hypot(dx, dy) > 8) st.mode = Math.abs(dx) > Math.abs(dy) || !st.card ? 'h' : 'v';
    if (st.mode) E.apps.classList.add('dragging');
    if (st.mode === 'h') {
      const step = cardGeom(0).step;
      let o = st.off + dx / step;
      const max = Math.max(0, order.length - 1);
      if (o < 0) o *= 0.3; if (o > max) o = max + (o - max) * 0.3;
      swOff = o;
      layoutSwitcher();
    } else if (st.mode === 'v') {
      const r = running.get(st.card);
      r.dragY = Math.min(dy, dy * 0.2);
      layoutSwitcher();
    }
  });
  sw.addEventListener('pointerup', (e) => {
    if (!st) return;
    E.apps.classList.remove('dragging');
    const p = local(e);
    if (!st.mode) {
      const c = cardAt(p);
      if (c) closeSwitcherTo(c); else closeSwitcherHome();
    } else if (st.mode === 'h') {
      swOff = clamp(Math.round(swOff - st.v * 2), 0, Math.max(0, order.length - 1));
      layoutSwitcher();
    } else if (st.mode === 'v') {
      const r = running.get(st.card);
      if (r.dragY < -140 || st.vy < -0.6) {
        const id = st.card;
        r.dragY = -H();
        layoutSwitcher();
        setTimeout(() => {
          killApp(id);
          swLabels.get(id)?.remove(); swLabels.delete(id);
          swOff = clamp(swOff, 0, Math.max(0, order.length - 1));
          if (!order.length) closeSwitcherHome(); else layoutSwitcher();
        }, 260);
      } else { r.dragY = 0; layoutSwitcher(); }
    }
    st = null;
  });
  function cardAt(p) {
    for (let i = 0; i < order.length; i++) {
      const g = cardGeom(i);
      if (p.x >= g.x && p.x <= g.x + g.w && p.y >= g.y && p.y <= g.y + g.h) return order[i];
    }
    return null;
  }
}

// ---------- Alt jest çubuğu ----------
function setupGesture() {
  const g = E.gesture;
  let st = null;
  g.addEventListener('dblclick', () => { if (!locked) openSwitcher(); });
  g.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    if (!screenOn) return;
    if (locked) { lockDrag.start(e); st = { lock: true }; g.setPointerCapture(e.pointerId); return; }
    const p = local(e);
    st = { x: p.x, y: p.y, t: Date.now(), lastY: p.y, lastT: Date.now(), vy: 0, still: Date.now(), hold: false, moved: false };
    g.setPointerCapture(e.pointerId);
    if (ccOpen || ncOpen || spotOpen || switcherOpen || jiggle) { st.closeOnly = true; return; }
    if (current) {
      st.win = running.get(current).win;
      st.win.classList.remove('anim');
    }
  });
  g.addEventListener('pointermove', (e) => {
    if (!st) return;
    if (st.lock) return lockDrag.move(e);
    const p = local(e);
    const dy = st.y - p.y, dx = p.x - st.x;
    const now = Date.now();
    const vy = (st.lastY - p.y) / Math.max(1, now - st.lastT);
    st.vy = st.vy * 0.5 + vy * 0.5;
    if (Math.abs(st.lastY - p.y) > 2.5) st.still = now;
    st.lastY = p.y; st.lastT = now;
    if (Math.hypot(dx, dy) > 6) st.moved = true;
    if (st.closeOnly || !st.win) {
      if (!current && !st.closeOnly && dy > 60 && now - st.still > 260 && !st.hold) { st.hold = true; openSwitcher(); }
      return;
    }
    const prog = clamp(dy / H(), 0, 1);
    const s = 1 - prog * 0.75;
    const cw = W() * s, ch = H() * s;
    const cy = H() / 2 - dy * 0.6 + (H() - ch) * 0.25;
    setT(st.win, { x: W() / 2 - cw / 2 + dx * 0.8, y: cy - ch / 2, w: cw, h: ch, rad: 40 * Math.min(1, prog * 8) + 0.1 });
    E.home.classList.toggle('away', prog < 0.03);
    E.wall.classList.toggle('dim', prog < 0.03);
    const holding = dy > 70 && now - st.still > 220;
    if (holding !== st.hold) { st.hold = holding; E.switcher.classList.toggle('open', holding); if (holding && navigator.vibrate) navigator.vibrate(8); }
  });
  const end = (e) => {
    if (!st) return;
    if (st.lock) { lockDrag.end(e); st = null; return; }
    const p = local(e);
    const dy = st.y - p.y, dx = p.x - st.x;
    if (st.closeOnly) {
      if (dy > 30 || !st.moved) { if (ccOpen) closeCC(); else if (ncOpen) closeNC(); else if (spotOpen) closeSpotlight(); else if (switcherOpen) closeSwitcherHome(); else if (jiggle) exitJiggle(); }
      st = null; return;
    }
    if (!st.win) {
      if (!st.hold && !st.moved && Date.now() - st.t < 300) { /* tek dokunuş */ }
      else if (!st.hold && dy > 30) setPage(0);
      st = null; return;
    }
    const win = st.win;
    const id = current;
    if (st.hold && st.vy < 0.4) { E.switcher.classList.remove('open'); openSwitcher(); }
    else if (dy > 110 || st.vy > 0.5) { E.switcher.classList.remove('open'); goHome(); }
    else if (Math.abs(dx) > 90 && dy < 70 && order.length > 1) {
      E.switcher.classList.remove('open');
      const next = dx < 0 ? order[1] : order[order.length - 1];
      win.classList.add('anim');
      setT(win, null);
      if (next && next !== id) openApp(next);
    } else {
      E.switcher.classList.remove('open');
      win.classList.add('anim');
      setT(win, null);
      E.home.classList.add('away');
      E.wall.classList.add('dim');
    }
    st = null;
  };
  g.addEventListener('pointerup', end);
  g.addEventListener('pointercancel', end);
}

// ---------- Kilit ekranı ----------
function renderLost() {
  const el = E.lock?.querySelector('.lk-lost');
  if (!el) return;
  const l = store.get('cloud:lost', null);
  el.innerHTML = '';
  el.classList.toggle('on', !!l); E.lock.classList.toggle('lost', !!l);
  if (l) el.append(h('b', null, 'Kayıp Modu'), h('div', null, l.msg), l.phone ? h('a', { href: 'tel:' + l.phone.replace(/\s/g, ''), onclick: (e) => e.stopPropagation() }, l.phone) : null);
}
on('lostmode', renderLost);
let lockDrag;
function buildLock() {
  const notifs = h('div.lk-notifs');
  const player = h('div.lk-player');
  notifs.append(player);
  const flash = h('button.lk-btn', { html: ic('flashlight', 22), onclick: (e) => { e.stopPropagation(); set('flashlight', !settings.flashlight); } });
  const cam = h('button.lk-btn', { html: ic('camera', 22), onclick: (e) => { e.stopPropagation(); unlock(true); openApp('camera'); } });
  const el = h('div.layer', { id: 'lock' },
    h('div.lk-wall', { 'data-wall': '' }),
    h('div.lk-icon', { html: ic('lock', 18, 2.2) }),
    h('div.lk-date'), h('div.lk-time'), h('div.lk-lost'), notifs,
    h('div.lk-btns', null, flash, cam),
    h('div.lk-hint', null, 'Açmak için yukarı kaydırın'));
  el.flashBtn = flash;
  el.notifs = notifs;
  el.player = player;
  let st = null;
  lockDrag = {
    start(e) {
      const p = local(e);
      st = { y: p.y, lastY: p.y, lastT: Date.now(), vy: 0 };
      el.classList.add('drag');
    },
    move(e) {
      if (!st) return;
      const p = local(e);
      const dy = Math.max(0, st.y - p.y);
      const now = Date.now();
      st.vy = (st.lastY - p.y) / Math.max(1, now - st.lastT); st.lastY = p.y; st.lastT = now;
      el.style.transform = `translateY(${-dy}px)`;
      if (settings.passcode && dy > 20) E.pass.classList.add('open'), E.pass.style.opacity = clamp(dy / (H() * 0.4), 0, 1);
    },
    end(e) {
      if (!st) return;
      const p = local(e);
      const dy = st.y - p.y;
      el.classList.remove('drag');
      el.style.transform = '';
      E.pass.style.opacity = '';
      if (dy > H() * 0.18 || (st.vy > 0.6 && dy > 30)) {
        if (settings.passcode) { el.classList.add('gone'); showPasscode(); } else unlock();
      } else E.pass.classList.remove('open');
      st = null;
    },
  };
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.lk-btn,.notif,.lk-player')) return;
    el.setPointerCapture(e.pointerId);
    lockDrag.start(e);
  });
  el.addEventListener('pointermove', (e) => lockDrag.move(e));
  el.addEventListener('pointerup', (e) => lockDrag.end(e));
  el.addEventListener('pointercancel', (e) => lockDrag.end(e));
  return el;
}
function unlock(skipHomeAnim) {
  locked = false;
  E.pass.classList.remove('open');
  E.lock.classList.add('gone');
  E.lock.querySelector('.lk-icon').innerHTML = ic('unlock', 18, 2.2);
  if (pendingOpen) {
    const [id, args] = pendingOpen;
    pendingOpen = null;
    setTimeout(() => openApp(id, args), 60);
  } else if (current) {
    running.get(current)?.inst.onShow?.();
  } else if (!skipHomeAnim) {
    E.home.style.transition = 'none';
    E.home.style.transform = 'scale(1.15)'; E.home.style.opacity = '0';
    E.home.offsetWidth;
    E.home.style.transition = ''; E.home.style.transform = ''; E.home.style.opacity = '';
  }
  updateChrome();
  renderStatus();
  emit('unlock');
}
function lockNow() {
  locked = true;
  closeSpotlight(); closeCC(); closeNC(); closeCtx(); exitJiggle();
  if (switcherOpen) closeSwitcherHome();
  if (current) running.get(current)?.inst.onHide?.();
  E.lock.classList.add('drag');
  E.lock.classList.remove('gone');
  E.lock.querySelector('.lk-icon').innerHTML = ic('lock', 18, 2.2);
  E.lock.offsetWidth;
  E.lock.classList.remove('drag');
  E.pass.classList.remove('open');
  resetPasscode();
  updateChrome();
  renderStatus();
  emit('lock');
}
function screenOff() {
  if (!screenOn) return;
  lockNow();
  screenOn = false;
  E.off.classList.add('on');
  if (settings.flashlight) set('flashlight', false);
  sfx([1200], 0.04, { gain: 0.06 });
  emit('screen', false);
}
function wake() {
  if (screenOn) return;
  screenOn = true;
  lastActivity = Date.now();
  E.off.classList.remove('on');
  emit('screen', true);
}

// Parola ekranı
let pcVal = '';
function buildPasscode() {
  const dots = h('div.pc-dots');
  const keys = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], null, ['0', ''], null];
  const pad = h('div.pc-pad', null, keys.map((k) => (k ? h('button.pc-key', { onclick: () => pcPress(k[0]) }, h('b', null, k[0]), h('small', null, k[1] || ' ')) : h('span'))));
  const del = h('button', { onclick: () => { if (pcVal) { pcVal = pcVal.slice(0, -1); renderPc(); } else cancelPasscode(); } }, 'İptal');
  const el = h('div.layer', { id: 'passcode' }, h('div.pc-bg', { 'data-wall': '' }), h('div', { html: ic('lock', 22), style: { marginBottom: '14px' } }), h('h3', null, 'Parolayı Girin'), dots, pad,
    h('div.pc-foot', null, h('button', { onclick: () => ui.toast('Acil durum araması (simülasyon)') }, 'Acil Durum'), del));
  el.dots = dots; el.del = del;
  return el;
}
function showPasscode() { resetPasscode(); E.pass.classList.add('open'); }
function cancelPasscode() { E.pass.classList.remove('open'); E.lock.classList.remove('gone'); pendingOpen = null; }
function resetPasscode() { pcVal = ''; renderPc(); }
function renderPc() {
  const n = (settings.passcode || '000000').length;
  E.pass.dots.innerHTML = '';
  for (let i = 0; i < n; i++) E.pass.dots.append(h('i' + (i < pcVal.length ? '.on' : '')));
  E.pass.del.textContent = pcVal ? 'Sil' : 'İptal';
}
function pcPress(d) {
  if (!settings.passcode) return;
  if (settings.keyClicks) sfx([1400], 0.03, { gain: 0.05 });
  pcVal += d;
  renderPc();
  if (pcVal.length >= settings.passcode.length) {
    if (pcVal === settings.passcode) setTimeout(unlock, 120);
    else {
      E.pass.dots.classList.add('shake');
      if (navigator.vibrate) navigator.vibrate([40, 40, 40]);
      setTimeout(() => { E.pass.dots.classList.remove('shake'); resetPasscode(); }, 450);
    }
  }
}

// ---------- Bildirimler ----------
function notify({ app, title, body, args, silent }) {
  const n = { id: uid(), app, title, body, args, ts: Date.now() };
  if (!settings.notifications) return n;
  notifications.unshift(n);
  notifications = notifications.slice(0, 40);
  store.set('notifications', notifications);
  renderNotifs();
  if (settings.dnd) return n;
  if (!silent) sfx([1046.5, 1318.5], 0.12, { gain: 0.12 }), setTimeout(() => sfx([1568], 0.18, { gain: 0.1 }), 120);
  if (navigator.vibrate) navigator.vibrate(30);
  if (!screenOn) { wake(); }
  if (!locked && current !== app) showBanner(n);
  return n;
}
function notifEl(n, onClick) {
  const preview = settings.previews || !locked;
  return h('div.notif', { onclick: onClick },
    appIconEl(n.app),
    h('div.n-b', null, h('div.n-h', null, h('b', null, n.title || os.apps[n.app]?.name), h('small', null, relDate(n.ts) === fmtTime(new Date(n.ts)) ? agoText(n.ts) : relDate(n.ts))),
      h('div.n-t', null, preview ? n.body : 'Bildirim')));
}
function agoText(ts) {
  const m = Math.floor((Date.now() - ts) / 60000);
  return m < 1 ? 'şimdi' : m < 60 ? `${m} dk önce` : fmtTime(new Date(ts));
}
let bannerT;
function showBanner(n) {
  const el = notifEl(n, () => { E.banner.classList.remove('show'); removeNotif(n.id); openApp(n.app, n.args); });
  E.banner.replaceChildren(el);
  E.banner.classList.add('show');
  clearTimeout(bannerT);
  bannerT = setTimeout(() => E.banner.classList.remove('show'), 4500);
  let sy = null;
  E.banner.onpointerdown = (e) => (sy = e.clientY);
  E.banner.onpointerup = (e) => { if (sy != null && sy - e.clientY > 20) { E.banner.classList.remove('show'); } sy = null; };
}
function removeNotif(id) {
  notifications = notifications.filter((x) => x.id !== id);
  store.set('notifications', notifications);
  renderNotifs();
}
function clearNotifications(app) {
  notifications = app ? notifications.filter((x) => x.app !== app) : [];
  store.set('notifications', notifications);
  renderNotifs();
}
function renderNotifs() {
  const lk = E.lock?.notifs;
  if (lk) {
    $$('.notif', lk).forEach((n) => n.remove());
    notifications.slice(0, 6).reverse().forEach((n) => lk.prepend(notifEl(n, () => { removeNotif(n.id); openApp(n.app, n.args); })));
    lk.append(E.lock.player);
  }
  const list = E.nc?.querySelector('.nc-items');
  if (list) {
    list.innerHTML = '';
    if (!notifications.length) list.append(h('div.nc-empty', null, 'Bildirim Yok'));
    notifications.forEach((n) => list.append(notifEl(n, () => { removeNotif(n.id); closeNC(); openApp(n.app, n.args); })));
  }
}
on('settings', (k) => { if (k === 'previews') renderNotifs(); });

// ---------- Bildirim Merkezi ----------
function buildNC() {
  const el = h('div.layer', { id: 'nc' },
    h('div.nc-bg', { 'data-wall': '' }), h('div.nc-date'), h('div.nc-time'),
    h('div.nc-list', null, h('div.nc-head', null, h('span', null, 'Bildirim Merkezi'), h('button.nc-clear', { html: ic('x', 14, 3), onclick: () => clearNotifications() })), h('div.nc-items', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } })),
    h('div.nc-handle'));
  let st = null;
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('.notif,.nc-clear')) return;
    st = { y: local(e).y };
    el.setPointerCapture(e.pointerId);
    el.classList.add('drag');
  });
  el.addEventListener('pointermove', (e) => { if (!st) return; const dy = Math.min(0, local(e).y - st.y); el.style.transform = `translateY(${dy}px)`; st.dy = dy; });
  el.addEventListener('pointerup', () => {
    if (!st) return;
    el.classList.remove('drag');
    el.style.transform = '';
    if ((st.dy || 0) < -60 || st.dy === undefined) closeNC();
    st = null;
  });
  return el;
}
function openNC() { if (ncOpen) return; closeCC(); closeCtx(); ncOpen = true; renderNotifs(); E.nc.classList.add('open'); updateChrome(); renderStatus(); }
function closeNC() { if (!ncOpen) return; ncOpen = false; E.nc.classList.remove('open'); updateChrome(); renderStatus(); }

function setupTopEdge(el, which) {
  let st = null;
  el.addEventListener('pointerdown', (e) => {
    if (!screenOn) return;
    st = { y: local(e).y, moved: false };
    el.setPointerCapture(e.pointerId);
    if (which === 'nc') { E.nc.classList.add('drag'); }
  });
  el.addEventListener('pointermove', (e) => {
    if (!st) return;
    const dy = local(e).y - st.y;
    if (dy > 6) st.moved = true;
    if (which === 'nc' && st.moved && !ncOpen) E.nc.style.transform = `translateY(${-H() + clamp(dy, 0, H())}px)`;
    if (which === 'cc' && st.moved && !ccOpen) { E.cc.style.opacity = clamp(dy / 160, 0, 1); E.cc.style.pointerEvents = 'auto'; }
    st.dy = dy;
  });
  const end = () => {
    if (!st) return;
    E.nc.classList.remove('drag');
    E.nc.style.transform = '';
    E.cc.style.opacity = ''; E.cc.style.pointerEvents = '';
    const go = !st.moved || st.dy > 60;
    if (go) {
      if (which === 'nc') (ncOpen ? closeNC() : openNC());
      else (ccOpen ? closeCC() : openCC());
    }
    st = null;
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
}

// ---------- Denetim Merkezi ----------
let ccRefs = {};
function buildCC() {
  const btn = (key, icon, color, fn) => {
    const b = h('button.cc-btn' + (color ? '.' + color : ''), { html: ic(icon, 24), onclick: (e) => { e.stopPropagation(); fn ? fn() : set(key, !settings[key]); } });
    ccRefs[key] = b;
    return b;
  };
  const conn = h('div.ccm.cc-conn', null, btn('airplane', 'plane', 'orange'), btn('cellular', 'antenna', 'green'), btn('wifi', 'wifi', 'blue', () => { if (settings.airplane && !settings.wifi) { settings.wifi = true; store.set('settings', settings); applySettings(); emit('settings', 'wifi'); } else set('wifi', !settings.wifi); }), btn('bluetooth', 'bluetooth', 'blue'));
  const music = h('div.ccm.cc-music', null, h('div', null, h('b.cc-mt', null, 'Çalmıyor'), h('br'), h('small.cc-ma', null, 'Müzik')),
    h('div.ctl', null, h('button', { html: ic('prev', 22), onclick: (e) => { e.stopPropagation(); emit('media', 'prev'); } }), h('button.cc-mp', { html: ic('play', 30), onclick: (e) => { e.stopPropagation(); emit('media', 'toggle'); } }), h('button', { html: ic('next', 22), onclick: (e) => { e.stopPropagation(); emit('media', 'next'); } })));
  music.addEventListener('click', () => openApp('music'));
  const tile = (key, icon, fn) => { const t = h('div.ccm.tile', { html: ic(icon, 26), onclick: (e) => { e.stopPropagation(); fn ? fn() : set(key, !settings[key]); } }); ccRefs[key] = t; return t; };
  const slider = (key, icon, color) => {
    const fill = h('div.fill');
    const s = h('div.ccm.cc-slider', null, fill, h('div.ico', { html: ic(icon, 26) }));
    let sy = null, start = 0;
    s.addEventListener('pointerdown', (e) => { e.stopPropagation(); s.setPointerCapture(e.pointerId); sy = local(e).y; start = settings[key]; });
    s.addEventListener('pointermove', (e) => {
      if (sy == null) return;
      const hgt = s.offsetHeight;
      const v = clamp(start + (sy - local(e).y) / hgt, 0, 1);
      if (key === 'brightness') set(key, Math.max(0.05, v)); else { set(key, v); showVolume(); }
    });
    s.addEventListener('pointerup', () => (sy = null));
    s.addEventListener('click', (e) => e.stopPropagation());
    ccRefs[key] = fill;
    return s;
  };
  const focus = h('div.ccm.cc-focus', { onclick: (e) => { e.stopPropagation(); set('dnd', !settings.dnd); ui.toast(settings.dnd ? 'Rahatsız Etme açık' : 'Rahatsız Etme kapalı'); } }, btn('dnd', 'moon', 'purple', () => set('dnd', !settings.dnd)), h('span', null, 'Odak'));
  const el = h('div.layer', { id: 'cc' },
    h('div.cc-status', null, h('span.cc-carrier', null, 'elma TR'), h('span.cc-stat')),
    h('div.cc-wrap', null, conn, music,
      tile('rotationLock', 'rotateLock'), tile('silent', 'bellSlash'), slider('brightness', 'sun'), slider('volume', 'speaker'),
      focus,
      tile('flashlight', 'flashlight'), tile('timer', 'timer', () => openApp('clock', { tab: 'timer' })), tile('calc', 'calc', () => openApp('calculator')), tile('cam', 'camera', () => openApp('camera')),
      tile('dark', 'moon', () => set('appearance', isDark() ? 'light' : 'dark')), tile('memos', 'mic', () => openApp('memos')), tile('lowPower', 'battery'), tile('fullscreen', 'expand', () => { closeCC(); toggleFullscreen(); })),
    h('div.cc-hint', null, 'Kapatmak için boş alana dokunun'));
  el.addEventListener('click', (e) => { if (e.target === el || e.target.classList.contains('cc-wrap') || e.target.classList.contains('cc-hint')) closeCC(); });
  ccRefs.music = music;
  return el;
}
function renderCC() {
  if (!E.cc) return;
  for (const k of ['airplane', 'cellular', 'wifi', 'bluetooth', 'rotationLock', 'silent', 'flashlight', 'dnd', 'lowPower']) ccRefs[k]?.classList.toggle('on', !!settings[k]);
  ccRefs.dark?.classList.toggle('on', isDark());
  if (ccRefs.brightness) ccRefs.brightness.style.height = settings.brightness * 100 + '%';
  if (ccRefs.volume) ccRefs.volume.style.height = settings.volume * 100 + '%';
  E.cc.querySelector('.cc-stat').innerHTML = '';
  E.cc.querySelector('.cc-carrier').textContent = settings.airplane ? 'Uçak Modu' : settings.cellular ? 'elma TR' + (settings.wifi ? '' : ' 5G') : 'Servis Yok';
  E.lock?.flashBtn.classList.toggle('on', !!settings.flashlight);
}
function openCC() { if (ccOpen) return; closeNC(); closeCtx(); ccOpen = true; renderCC(); E.cc.classList.add('open'); updateChrome(); renderStatus(); }
function closeCC() { if (!ccOpen) return; ccOpen = false; E.cc.classList.remove('open'); updateChrome(); renderStatus(); }
on('nowplaying', (np) => {
  if (!E.cc) return;
  E.cc.querySelector('.cc-mt').textContent = np ? np.title : 'Çalmıyor';
  E.cc.querySelector('.cc-ma').textContent = np ? np.artist : 'Müzik';
  E.cc.querySelector('.cc-mp').innerHTML = ic(np?.playing ? 'pause' : 'play', 30);
  const pl = E.lock.player;
  pl.classList.toggle('on', !!np);
  if (np) {
    pl.innerHTML = '';
    pl.append(h('div.mp-row', null, h('div.mp-art', { style: { background: np.art } }), h('div.mp-t', null, h('b', null, np.title), h('small', null, np.artist))),
      h('div.mp-prog', null, h('i', { style: { width: (np.progress || 0) * 100 + '%' } })),
      h('div.mp-ctrl', null, h('button', { html: ic('prev', 24), onclick: () => emit('media', 'prev') }), h('button', { html: ic(np.playing ? 'pause' : 'play', 32), onclick: () => emit('media', 'toggle') }), h('button', { html: ic('next', 24), onclick: () => emit('media', 'next') })));
  }
});

// ---------- Donanım tuşları ----------
function showVolume() {
  const v = settings.volume;
  os.island.flash(`<span style="color:#fff">${ic(v === 0 ? 'speakerOff' : 'speaker', 20)}</span><div class="isl-vol"><i style="width:${v * 100}%"></i></div>`, 1400);
}
function setupHardware() {
  const press = (k) => {
    lastActivity = Date.now();
    if (k === 'power') return screenOn ? screenOff() : wake();
    if (!screenOn && k !== 'action') return;
    if (k === 'volup') { set('volume', clamp(Math.round((settings.volume + 1 / 16) * 16) / 16, 0, 1)); showVolume(); }
    if (k === 'voldown') { set('volume', clamp(Math.round((settings.volume - 1 / 16) * 16) / 16, 0, 1)); showVolume(); }
    if (k === 'action') {
      set('silent', !settings.silent);
      os.island.flash(`<span style="color:${settings.silent ? '#ff9f0a' : '#fff'}">${ic(settings.silent ? 'bellSlash' : 'bell', 22)}</span><b style="font-size:15px;flex:1">${settings.silent ? 'Sessiz Mod Açık' : 'Sessiz Mod Kapalı'}</b>`, 1600);
      if (navigator.vibrate) navigator.vibrate(20);
    }
  };
  for (const b of $$('.hw')) b.addEventListener('click', () => press(b.dataset.hw));
  os.press = press;
}
function onKey(e) {
  const typing = e.target.closest?.('input,textarea,[contenteditable]');
  if (e.key === 'Escape') { if (typing) e.target.blur(); if (E.pass.classList.contains('open')) cancelPasscode(); else if (!locked) goHome(); return; }
  if (E.pass.classList.contains('open') && /^\d$/.test(e.key)) { pcPress(e.key); return; }
  if (E.pass.classList.contains('open') && e.key === 'Backspace') { pcVal = pcVal.slice(0, -1); renderPc(); return; }
  if (typing) return;
  if (locked && screenOn && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowUp')) { if (settings.passcode) { E.lock.classList.add('gone'); showPasscode(); } else unlock(); }
  if (e.key === 'F1' || (e.altKey && e.key === 'l')) { e.preventDefault(); os.press('power'); }
  if (e.key === 'f' || e.key === 'F') { toggleFullscreen(); return; }
  if (e.altKey && e.key === 's') { e.preventDefault(); if (!locked) openSwitcher(); }
}
os.openSwitcher = () => openSwitcher();
os.openCC = () => openCC();
os.openNC = () => openNC();
os.renderHome = () => renderHome();
