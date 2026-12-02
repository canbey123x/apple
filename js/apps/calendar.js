import { h, store, uid, pad, TR_MONTHS, TR_DAYS, fmtTime } from '../util.js';
import { ic } from '../icons.js';
import { modal, group, row, sw, sheet, toast } from '../ui.js';

const iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const HOLIDAYS = { '01-01': 'Yılbaşı', '04-23': 'Ulusal Egemenlik ve Çocuk Bayramı', '05-01': 'Emek ve Dayanışma Günü', '05-19': 'Atatürk\'ü Anma, Gençlik ve Spor Bayramı', '07-15': 'Demokrasi ve Millî Birlik Günü', '08-30': 'Zafer Bayramı', '10-29': 'Cumhuriyet Bayramı' };

export default {
  id: 'calendar', name: 'Takvim',
  quickActions: [{ label: 'Etkinlik Ekle', icon: 'plus', args: { add: true } }],
  service(os) {
    let last = '';
    os.on('tick', (d) => {
      const k = iso(d) + ' ' + fmtTime(d);
      if (k === last) return;
      last = k;
      for (const e of store.get('calendar:events', [])) if (e.time && e.date + ' ' + e.time === k) os.notify({ app: 'calendar', title: e.title, body: 'Şimdi · ' + e.time });
    });
  },
  mount(root, os, args) {
    let events = store.get('calendar:events', null);
    if (!events) { const t = new Date(); events = [{ id: uid(), title: 'elmaOS keşif turu 🎉', date: iso(t), time: '18:00' }]; }
    const save = () => { store.set('calendar:events', events); os.emit('widgets'); };
    save();
    const today = new Date();
    let view = new Date(today.getFullYear(), today.getMonth(), 1);
    let sel = iso(today);
    const title = h('div.cal-title');
    const grid = h('div.cal-grid');
    const list = h('div.cal-list');
    root.append(h('div.cal', null,
      h('div.cal-top', null, h('button.tbtn', { onclick: () => move(-1) }, h('span', { html: ic('chevronLeft', 24, 2.6) }), ''), title, h('div', { style: { display: 'flex', gap: '14px' } }, h('button.tbtn', { onclick: () => move(1), html: ic('chevronRight', 24, 2.6) }), h('button.tbtn', { html: ic('plus', 24, 2.4), onclick: () => add() }))),
      h('div.cal-wd', null, ['P', 'S', 'Ç', 'P', 'C', 'C', 'P'].map((d, i) => h('span', { class: i > 4 ? 'we' : '' }, d))),
      grid, list,
      h('div.toolbar.cal-tb', null, h('button.tbtn', { onclick: () => { view = new Date(today.getFullYear(), today.getMonth(), 1); sel = iso(today); draw(); } }, 'Bugün'), h('button.tbtn', { onclick: () => listAll() }, 'Gelen Kutusu'))));
    let sx = null;
    grid.addEventListener('pointerdown', (e) => (sx = e.clientX));
    grid.addEventListener('pointerup', (e) => { if (sx != null && Math.abs(e.clientX - sx) > 50) move(e.clientX < sx ? 1 : -1); sx = null; });
    function move(n) { view = new Date(view.getFullYear(), view.getMonth() + n, 1); draw(); }
    function draw() {
      title.innerHTML = `<b>${TR_MONTHS[view.getMonth()]}</b> ${view.getFullYear()}`;
      grid.innerHTML = '';
      const startDow = (view.getDay() + 6) % 7;
      const days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
      for (let i = 0; i < startDow; i++) grid.append(h('span'));
      for (let d = 1; d <= days; d++) {
        const dt = new Date(view.getFullYear(), view.getMonth(), d);
        const k = iso(dt);
        const has = events.some((e) => e.date === k) || HOLIDAYS[k.slice(5)];
        grid.append(h('button.cal-day' + (k === iso(today) ? '.today' : '') + (k === sel ? '.sel' : '') + ([0, 6].includes(dt.getDay()) ? '.we' : ''), { onclick: () => { sel = k; draw(); } }, h('span', null, d), has && h('i')));
      }
      drawList();
    }
    function drawList() {
      const d = new Date(sel + 'T00:00');
      const evs = events.filter((e) => e.date === sel).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      const hol = HOLIDAYS[sel.slice(5)];
      list.innerHTML = '';
      list.append(h('div.cal-lh', null, `${d.getDate()} ${TR_MONTHS[d.getMonth()]} ${TR_DAYS[d.getDay()]}`));
      if (hol) list.append(h('div.cal-ev.hol', null, h('i'), h('div', null, h('b', null, hol), h('small', null, 'Resmî tatil · Tüm gün'))));
      if (!evs.length && !hol) list.append(h('div.cal-none', null, 'Etkinlik yok'));
      evs.forEach((e) => list.append(h('div.cal-ev', { onclick: () => sheet({ title: e.title, actions: [{ text: 'Düzenle', onClick: () => add(e) }, { text: 'Etkinliği Sil', red: true, onClick: () => { events = events.filter((x) => x.id !== e.id); save(); draw(); } }] }) }, h('i'), h('div', null, h('b', null, e.title), h('small', null, e.time || 'Tüm gün')))));
    }
    function add(ev) {
      const cur = ev ? { ...ev } : { id: uid(), title: '', date: sel, time: '12:00' };
      let allDay = !cur.time;
      const tin = h('input.inp', { placeholder: 'Başlık', value: cur.title });
      const din = h('input.inp.cal-in', { type: 'date', value: cur.date });
      const timeIn = h('input.inp.cal-in', { type: 'time', value: cur.time || '12:00' });
      const timeRow = h('div.row', null, h('div.r-main', null, h('span', null, 'Saat'), timeIn));
      timeRow.style.display = allDay ? 'none' : '';
      modal({
        title: ev ? 'Etkinliği Düzenle' : 'Yeni Etkinlik', left: { text: 'Vazgeç' },
        right: { text: ev ? 'Bitti' : 'Ekle', bold: true, onClick: (close) => {
          if (!tin.value.trim()) return toast('Başlık girin');
          cur.title = tin.value.trim(); cur.date = din.value || sel; cur.time = allDay ? null : timeIn.value;
          events = events.filter((x) => x.id !== cur.id); events.push(cur); save();
          sel = cur.date; const d = new Date(sel + 'T00:00'); view = new Date(d.getFullYear(), d.getMonth(), 1);
          close(); draw();
        } },
        content: h('div', { style: { paddingTop: '10px' } }, group('', [h('div.row', null, h('div.r-main', null, tin))]),
          group('', [row({ title: 'Tüm gün', right: sw(allDay, (v) => { allDay = v; timeRow.style.display = v ? 'none' : ''; }) }), h('div.row', null, h('div.r-main', null, h('span', null, 'Tarih'), din)), timeRow])),
      });
      setTimeout(() => tin.focus(), 400);
    }
    function listAll() {
      const up = events.filter((e) => e.date >= iso(today)).sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')));
      modal({ title: 'Yaklaşan Etkinlikler', right: { text: 'Bitti', bold: true }, content: up.length ? group('', up.map((e) => row({ title: e.title, sub: `${new Date(e.date + 'T00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })} · ${e.time || 'Tüm gün'}` }))) : h('div.empty-state', null, 'Yaklaşan etkinlik yok') });
    }
    draw();
    const handle = (a) => { if (a?.add) setTimeout(() => add(), 50); };
    handle(args);
    return { onArgs: handle, onShow: () => { events = store.get('calendar:events', events); draw(); } };
  },
};
