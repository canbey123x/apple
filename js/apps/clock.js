import { h, store, uid, pad, fmtTime } from '../util.js';
import { ic } from '../icons.js';
import { tabbar, modal, group, row, sw, toast, alert } from '../ui.js';

const CITIES = [['İstanbul', 'Europe/Istanbul'], ['Ankara', 'Europe/Istanbul'], ['Londra', 'Europe/London'], ['Paris', 'Europe/Paris'], ['Berlin', 'Europe/Berlin'], ['Roma', 'Europe/Rome'], ['Madrid', 'Europe/Madrid'], ['Moskova', 'Europe/Moscow'], ['Atina', 'Europe/Athens'], ['Dubai', 'Asia/Dubai'], ['Bakü', 'Asia/Baku'], ['Tahran', 'Asia/Tehran'], ['Delhi', 'Asia/Kolkata'], ['Bangkok', 'Asia/Bangkok'], ['Pekin', 'Asia/Shanghai'], ['Hong Kong', 'Asia/Hong_Kong'], ['Tokyo', 'Asia/Tokyo'], ['Seul', 'Asia/Seoul'], ['Sidney', 'Australia/Sydney'], ['Auckland', 'Pacific/Auckland'], ['Kahire', 'Africa/Cairo'], ['Lagos', 'Africa/Lagos'], ['New York', 'America/New_York'], ['Chicago', 'America/Chicago'], ['Denver', 'America/Denver'], ['Los Angeles', 'America/Los_Angeles'], ['Toronto', 'America/Toronto'], ['Meksiko', 'America/Mexico_City'], ['São Paulo', 'America/Sao_Paulo'], ['Buenos Aires', 'America/Argentina/Buenos_Aires'], ['Honolulu', 'Pacific/Honolulu']];

function tzParts(tz, d = new Date()) {
  const f = new Intl.DateTimeFormat('tr-TR', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false, day: 'numeric', month: 'numeric', year: 'numeric' }).formatToParts(d);
  const g = (t) => +f.find((p) => p.type === t)?.value;
  return { h: g('hour') % 24, m: g('minute'), day: g('day'), month: g('month'), year: g('year') };
}
function tzOffsetHours(tz) {
  const d = new Date();
  const a = tzParts(tz, d);
  const asUTC = Date.UTC(a.year, a.month - 1, a.day, a.h, a.m);
  return Math.round((asUTC - (d.getTime() - d.getSeconds() * 1000 - d.getMilliseconds())) / 3600e3 + d.getTimezoneOffset() / 60);
}
const fmtMs = (ms) => { const cs = Math.floor(ms / 10); return pad(Math.floor(cs / 6000)) + ':' + pad(Math.floor(cs / 100) % 60) + ',' + pad(cs % 100); };
const fmtHMS = (s) => { s = Math.max(0, Math.ceil(s)); const hh = Math.floor(s / 3600), mm = Math.floor(s / 60) % 60, ss = s % 60; return (hh ? hh + ':' + pad(mm) : pad(mm)) + ':' + pad(ss); };

let ringing = null;
function ring(os, title, body) {
  if (ringing) return;
  const play = () => { os.sfx([880, 1320], 0.18, { force: true, gain: 0.2 }); os.sfx([880, 1320], 0.18, { force: true, gain: 0.2, when: 0.3 }); };
  play();
  const iv = setInterval(play, 1200);
  ringing = iv;
  os.notify({ app: 'clock', title, body, silent: true });
  if (navigator.vibrate) navigator.vibrate([400, 200, 400, 200, 400]);
  os.ui.alert({ title, message: body, buttons: [{ text: 'Durdur', bold: true }] }).then(() => { clearInterval(iv); ringing = null; });
  setTimeout(() => { clearInterval(iv); ringing = null; }, 60000);
}

export default {
  id: 'clock', name: 'Saat', forceDark: true, statusBar: 'light',
  quickActions: [{ label: 'Alarm Oluştur', icon: 'alarm', args: { tab: 'alarm', add: true } }, { label: 'Kronometreyi Başlat', icon: 'stopwatch', args: { tab: 'stopwatch', start: true } }, { label: 'Zamanlayıcı', icon: 'timer', args: { tab: 'timer' } }],
  service(os) {
    let lastCheck = '';
    os.on('tick', (d) => {
      // alarmlar
      const key = fmtTime(d);
      if (key !== lastCheck) {
        lastCheck = key;
        const alarms = store.get('clock:alarms', []);
        let changed = false;
        for (const a of alarms) if (a.on && a.time === key) { ring(os, 'Alarm', (a.label || 'Alarm') + ' · ' + a.time); if (!a.repeat) { a.on = false; changed = true; } }
        if (changed) { store.set('clock:alarms', alarms); os.emit('alarms'); }
      }
      // zamanlayıcı
      const t = store.get('clock:timer', null);
      if (t && t.end && !t.paused) {
        const left = (t.end - Date.now()) / 1000;
        if (left <= 0) { store.set('clock:timer', null); os.island.clear('timer'); ring(os, 'Zamanlayıcı', 'Süre doldu ⏰'); os.emit('timer'); }
        else os.island.set('timer', { app: 'clock', left: `<span style="color:#ff9f0a">${ic('timer', 16)}</span>`, right: `<span style="color:#ff9f0a;font-variant-numeric:tabular-nums">${fmtHMS(left)}</span>` });
      } else os.island.clear('timer');
    });
  },
  mount(root, os, args) {
    let tab = store.get('clock:tab', 'world');
    const views = {};
    const body = h('div.ck-body');
    const tb = tabbar([['world', 'Dünya Saati', 'globe'], ['alarm', 'Alarmlar', 'alarm'], ['stopwatch', 'Kronometre', 'stopwatch'], ['timer', 'Zamanlayıcı', 'timer']], tab, (t) => show(t));
    root.append(body, tb);
    const ticks = [];
    function show(t) {
      tab = t; store.set('clock:tab', t); tb.set(t);
      Object.values(views).forEach((v) => (v.style.display = 'none'));
      if (!views[t]) { views[t] = h('div.ck-view'); body.append(views[t]); ({ world, alarm, stopwatch, timer })[t](views[t]); }
      views[t].style.display = '';
      views[t].refresh?.();
    }

    function header(el, title, left, right) {
      el.append(h('div.ck-head', null, h('div.ck-hbtns', null, left || h('span'), right || h('span')), h('h1', null, title)));
    }
    function world(el) {
      let edit = false;
      const list = h('div.ck-list');
      const editB = h('button.tbtn', { onclick: () => { edit = !edit; editB.textContent = edit ? 'Bitti' : 'Düzenle'; draw(); } }, 'Düzenle');
      header(el, 'Dünya Saati', editB, h('button.tbtn', { html: ic('plus', 26, 2.2), onclick: add }));
      el.append(list);
      const cities = () => store.get('clock:cities', [['İstanbul', 'Europe/Istanbul'], ['Londra', 'Europe/London'], ['New York', 'America/New_York'], ['Tokyo', 'Asia/Tokyo']]);
      const draw = () => {
        list.innerHTML = '';
        const myOff = -new Date().getTimezoneOffset() / 60;
        cities().forEach(([name, tz], i) => {
          const p = tzParts(tz);
          const diff = tzOffsetHours(tz) - myOff;
          const now = new Date();
          const dayDiff = p.day !== now.getDate() ? (p.day > now.getDate() || (p.day === 1 && now.getDate() > 27) ? 'Yarın' : 'Dün') : 'Bugün';
          list.append(h('div.ck-city', null,
            edit && h('button.ck-del', { html: ic('minus', 16, 3), onclick: () => { const c = cities(); c.splice(i, 1); store.set('clock:cities', c); draw(); } }),
            h('div', null, h('small', null, `${dayDiff}, ${diff === 0 ? '+0' : (diff > 0 ? '+' : '') + diff} SA`), h('div.ck-cname', null, name)),
            h('div.ck-ctime', null, pad(p.h) + ':' + pad(p.m))));
        });
      };
      function add() {
        const m = modal({ title: 'Şehir Seçin', left: { text: 'Vazgeç' }, content: group('', CITIES.map(([n, tz]) => row({ title: n, sub: tz.replace(/_/g, ' '), onClick: () => { const c = cities(); c.push([n, tz]); store.set('clock:cities', c); m.close(); draw(); } }))) });
      }
      el.refresh = draw;
      ticks.push(() => tab === 'world' && draw());
    }
    function alarm(el) {
      let edit = false;
      const list = h('div.ck-list');
      const editB = h('button.tbtn', { onclick: () => { edit = !edit; editB.textContent = edit ? 'Bitti' : 'Düzenle'; draw(); } }, 'Düzenle');
      header(el, 'Alarmlar', editB, h('button.tbtn', { html: ic('plus', 26, 2.2), onclick: () => editAlarm(null) }));
      el.append(list);
      const alarms = () => store.get('clock:alarms', [{ id: 'a1', time: '07:30', label: 'Uyan', on: false, repeat: true }]);
      const draw = () => {
        list.innerHTML = '';
        const as = alarms().sort((a, b) => a.time.localeCompare(b.time));
        if (!as.length) list.append(h('div.empty-state', null, 'Alarm yok'));
        as.forEach((a) => list.append(h('div.ck-alarm' + (a.on ? '.on' : ''), { onclick: () => edit && editAlarm(a) },
          edit && h('button.ck-del', { html: ic('minus', 16, 3), onclick: (e) => { e.stopPropagation(); store.set('clock:alarms', alarms().filter((x) => x.id !== a.id)); draw(); } }),
          h('div', { style: { flex: 1 } }, h('div.ck-atime', null, a.time), h('small', null, (a.label || 'Alarm') + (a.repeat ? ', her gün' : ''))),
          !edit && sw(a.on, (v) => { const all = alarms(); all.find((x) => x.id === a.id).on = v; store.set('clock:alarms', all); draw(); if (v) toast(untilText(a.time)); }))));
      };
      const untilText = (t) => {
        const [hh, mm] = t.split(':').map(Number);
        const now = new Date(), d = new Date(); d.setHours(hh, mm, 0, 0);
        if (d <= now) d.setDate(d.getDate() + 1);
        const mins = Math.round((d - now) / 60000);
        return `Alarm ${Math.floor(mins / 60)} saat ${mins % 60} dakika sonra`;
      };
      function editAlarm(a) {
        const cur = a ? { ...a } : { id: uid(), time: fmtTime(new Date(Date.now() + 60000)), label: 'Alarm', on: true, repeat: false };
        const tin = h('input.ck-tin', { type: 'time', value: cur.time });
        const lin = h('input.inp', { value: cur.label, placeholder: 'Etiket' });
        const m = modal({
          title: a ? 'Alarmı Düzenle' : 'Alarm Ekle', left: { text: 'Vazgeç' },
          right: { text: 'Kaydet', bold: true, onClick: (close) => {
            cur.time = tin.value || cur.time; cur.label = lin.value.trim() || 'Alarm'; cur.on = true;
            const all = alarms().filter((x) => x.id !== cur.id); all.push(cur); store.set('clock:alarms', all);
            close(); draw(); toast(untilText(cur.time));
          } },
          content: h('div', null, h('div.ck-tpick', null, tin), group('', [h('div.row', null, h('div.r-main', null, h('span', null, 'Etiket'), lin)), row({ title: 'Her Gün Tekrarla', right: sw(cur.repeat, (v) => (cur.repeat = v)) })]),
            a && group('', [row({ title: 'Alarmı Sil', cls: 'danger center', onClick: () => { store.set('clock:alarms', alarms().filter((x) => x.id !== a.id)); m.close(); draw(); } })])),
        });
        m.el.classList.add('force-dark');
      }
      el.refresh = draw;
      el.add = () => editAlarm(null);
      os.on('alarms', draw);
    }
    function stopwatch(el) {
      // durum: {start, acc, running, laps:[ms]}
      const get = () => store.get('clock:sw', { start: 0, acc: 0, running: false, laps: [] });
      const set = (s) => store.set('clock:sw', s);
      const disp = h('div.ck-sw');
      const left = h('button.ck-rbtn.gray');
      const right = h('button.ck-rbtn');
      const laps = h('div.ck-laps');
      el.append(h('div.ck-swwrap', null, disp, h('div.ck-btnrow', null, left, right)), laps);
      const elapsed = (s) => s.acc + (s.running ? Date.now() - s.start : 0);
      const draw = () => {
        const s = get();
        const e = elapsed(s);
        disp.textContent = fmtMs(e);
        left.textContent = s.running ? 'Tur' : e ? 'Sıfırla' : 'Tur';
        left.disabled = !s.running && !e;
        right.textContent = s.running ? 'Durdur' : 'Başlat';
        right.className = 'ck-rbtn ' + (s.running ? 'red' : 'green');
      };
      const drawLaps = () => {
        const s = get();
        const all = [...s.laps];
        const cur = elapsed(s) - all.reduce((a, b) => a + b, 0);
        laps.innerHTML = '';
        const mn = all.length > 1 ? Math.min(...all) : -1, mx = all.length > 1 ? Math.max(...all) : -1;
        if (s.running || elapsed(s)) laps.append(h('div.ck-lap', null, h('span', null, 'Tur ' + (all.length + 1)), h('span.lapcur', null, fmtMs(cur))));
        all.map((l, i) => [l, i]).reverse().forEach(([l, i]) => laps.append(h('div.ck-lap' + (l === mn ? '.best' : l === mx ? '.worst' : ''), null, h('span', null, 'Tur ' + (i + 1)), h('span', null, fmtMs(l)))));
      };
      left.addEventListener('click', () => {
        const s = get();
        if (s.running) { s.laps.push(elapsed(s) - s.laps.reduce((a, b) => a + b, 0)); }
        else { s.acc = 0; s.laps = []; }
        set(s); draw(); drawLaps();
      });
      right.addEventListener('click', () => {
        const s = get();
        if (s.running) { s.acc += Date.now() - s.start; s.running = false; } else { s.start = Date.now(); s.running = true; }
        set(s); draw(); drawLaps();
      });
      let raf;
      const loop = () => { if (get().running && tab === 'stopwatch') { draw(); const lc = laps.querySelector('.lapcur'); if (lc) { const s = get(); lc.textContent = fmtMs(elapsed(s) - s.laps.reduce((a, b) => a + b, 0)); } } raf = requestAnimationFrame(loop); };
      loop();
      el.refresh = () => { draw(); drawLaps(); };
      el.start = () => { if (!get().running) right.click(); };
    }
    function timer(el) {
      const wheel = (max, label, init) => {
        const col = h('div.ck-wheel');
        for (let i = 0; i <= max; i++) col.append(h('div', null, i));
        const wrap = h('div.ck-wcol', null, col, h('span', null, label));
        col.value = () => Math.round(col.scrollTop / 40);
        setTimeout(() => (col.scrollTop = init * 40), 30);
        return [wrap, col];
      };
      const [hw, hc] = wheel(23, 'saat', 0), [mw, mc] = wheel(59, 'dk', 5), [sw2, sc] = wheel(59, 'sn', 0);
      const picker = h('div.ck-picker', null, h('div.ck-sel'), hw, mw, sw2);
      const ringC = h('div.ck-ring', null, h('svg', { html: '<circle cx="140" cy="140" r="130" class="bg"/><circle cx="140" cy="140" r="130" class="fg"/>', viewBox: '0 0 280 280' }), h('div.ck-rtime'), h('small.ck-rend'));
      const cancel = h('button.ck-rbtn.gray', null, 'Vazgeç');
      const main = h('button.ck-rbtn.green', null, 'Başlat');
      el.append(h('div.ck-tview', null, picker, ringC), h('div.ck-btnrow', { style: { padding: '0 18px' } }, cancel, main),
        group('', [row({ title: 'Bitince', value: os.settings.ringtone, chevron: true, onClick: () => os.openApp('settings', { page: 'sounds' }) })]));
      const get = () => store.get('clock:timer', null);
      const draw = () => {
        const t = get();
        picker.style.display = t ? 'none' : '';
        ringC.style.display = t ? '' : 'none';
        cancel.disabled = !t;
        if (!t) { main.textContent = 'Başlat'; main.className = 'ck-rbtn green'; return; }
        const left = t.paused != null ? t.paused / 1000 : (t.end - Date.now()) / 1000;
        ringC.querySelector('.ck-rtime').textContent = fmtHMS(left);
        ringC.querySelector('.fg').style.strokeDashoffset = 817 * (1 - left / (t.total / 1000));
        ringC.querySelector('.ck-rend').innerHTML = t.paused != null ? 'Duraklatıldı' : '🔔 ' + fmtTime(new Date(t.end));
        main.textContent = t.paused != null ? 'Devam' : 'Duraklat';
        main.className = 'ck-rbtn ' + (t.paused != null ? 'green' : 'orange');
      };
      main.addEventListener('click', () => {
        const t = get();
        if (!t) {
          const total = (hc.value() * 3600 + mc.value() * 60 + sc.value()) * 1000;
          if (!total) return toast('Bir süre seçin');
          store.set('clock:timer', { end: Date.now() + total, total, paused: null });
        } else if (t.paused != null) { t.end = Date.now() + t.paused; t.paused = null; store.set('clock:timer', t); }
        else { t.paused = t.end - Date.now(); store.set('clock:timer', t); }
        draw();
      });
      cancel.addEventListener('click', () => { store.set('clock:timer', null); os.island.clear('timer'); draw(); });
      el.refresh = draw;
      ticks.push(() => tab === 'timer' && draw());
      os.on('timer', draw);
    }
    const offTick = os.on('tick', () => ticks.forEach((f) => f()));
    show(tab);
    const handle = (a) => {
      if (a?.tab) show(a.tab);
      if (a?.add) setTimeout(() => views.alarm?.add?.(), 50);
      if (a?.start) setTimeout(() => views.stopwatch?.start?.(), 50);
    };
    handle(args);
    return { onArgs: handle, onDestroy: offTick, onShow: () => views[tab]?.refresh?.() };
  },
};
