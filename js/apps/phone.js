import { h, store, pad, relDate, audio, uid } from '../util.js';
import { ic } from '../icons.js';
import { Nav, group, row, tabbar, toast } from '../ui.js';
import { getContacts, fullName, initials, avatarColor, findByPhone, saveContacts } from '../contacts-data.js';
import { contactsPages } from './contacts.js';

const DTMF = { 1: [697, 1209], 2: [697, 1336], 3: [697, 1477], 4: [770, 1209], 5: [770, 1336], 6: [770, 1477], 7: [852, 1209], 8: [852, 1336], 9: [852, 1477], '*': [941, 1209], 0: [941, 1336], '#': [941, 1477] };
const LET = { 2: 'ABC', 3: 'DEF', 4: 'GHİ', 5: 'JKL', 6: 'MNO', 7: 'PRS', 8: 'TUV', 9: 'WXYZ', 0: '+', 1: '' };

let callState = null; // tek aktif arama

export default {
  id: 'phone', name: 'Telefon',
  quickActions: [{ label: 'Tuş Takımı', icon: 'keypad', args: { tab: 'keypad' } }, { label: 'Son Aramalar', icon: 'clock', args: { tab: 'recents' } }],
  mount(root, os, args) {
    let tab = store.get('phone:tab', 'keypad');
    const views = {};
    const body = h('div.ph-body');
    const tb = tabbar([['favs', 'Favoriler', 'starFill'], ['recents', 'Son Aramalar', 'clock'], ['contacts', 'Kişiler', 'person'], ['keypad', 'Tuş Takımı', 'keypad']], tab, (t) => show(t));
    root.append(body, tb);
    const recents = () => store.get('phone:recents', []);

    function show(t) {
      tab = t; store.set('phone:tab', t); tb.set(t);
      for (const v of Object.values(views)) v.style.display = 'none';
      if (!views[t]) { views[t] = h('div.ph-view'); body.append(views[t]); build(t, views[t]); }
      else if (views[t].refresh) views[t].refresh();
      views[t].style.display = '';
    }
    function build(t, el) {
      if (t === 'keypad') buildKeypad(el);
      else if (t === 'contacts') { const nav = new Nav(el); contactsPages(nav, os); el.refresh = () => nav.top.refresh(); }
      else {
        const nav = new Nav(el);
        const page = nav.push(t === 'favs' ? {
          title: 'Favoriler',
          render: () => {
            const favs = getContacts().filter((c) => c.fav);
            if (!favs.length) return h('div.empty-state', null, h('b', null, 'Favori Yok'), 'Kişiler uygulamasından favori ekleyebilirsiniz.');
            return group('', favs.map((c) => row({ html: `<div style="display:flex;align-items:center;gap:12px"><div class="avatar" style="background:${avatarColor(c)}">${initials(c)}</div><div><b style="font-weight:500">${fullName(c)}</b><small>cep</small></div></div>`, right: h('span', { html: ic('info', 22), style: { color: 'var(--tint)' }, onclick: (e) => { e.stopPropagation(); os.openApp('contacts', { show: c.id }); } }), onClick: () => startCall(c.phone, fullName(c)) })));
          },
        } : {
          title: 'Son Aramalar',
          right: [h('button.tbtn', { onclick: () => { store.set('phone:recents', []); page.refresh(); } }, 'Temizle')],
          render: () => {
            const r = recents();
            if (!r.length) return h('div.empty-state', null, h('b', null, 'Son Arama Yok'));
            return group('', r.map((c) => row({
              html: `<b style="font-weight:500;${c.type === 'missed' ? 'color:var(--red)' : ''}">${c.name || c.number}</b><small>${c.type === 'out' ? '↗ giden' : c.type === 'missed' ? 'cevapsız' : '↙ gelen'}${c.dur ? ' · ' + fmtDur(c.dur) : ''}</small>`,
              value: relDate(c.ts), onClick: () => startCall(c.number, c.name),
            })));
          },
        });
        el.refresh = () => page.refresh();
      }
    }
    function buildKeypad(el) {
      let num = '';
      const disp = h('div.kp-num');
      const sub = h('button.kp-add', { onclick: () => { const all = getContacts(); all.push({ id: uid(), first: 'Yeni', last: 'Kişi', phone: num }); saveContacts(all); toast('Kişi eklendi'); render(); } }, 'Numarayı Ekle');
      const del = h('button.kp-del', { html: '<svg width="30" height="22" viewBox="0 0 30 22"><path d="M9 1h18a2 2 0 012 2v16a2 2 0 01-2 2H9L1 11z" fill="currentColor"/><path d="M14 7l8 8M22 7l-8 8" stroke="var(--bg)" stroke-width="2.2" stroke-linecap="round"/></svg>', onclick: () => { num = num.slice(0, -1); render(); } });
      let lpT;
      del.addEventListener('pointerdown', () => (lpT = setTimeout(() => { num = ''; render(); }, 600)));
      del.addEventListener('pointerup', () => clearTimeout(lpT));
      const render = () => {
        disp.textContent = num;
        disp.style.fontSize = num.length > 13 ? '28px' : '38px';
        const c = num.length > 6 && findByPhone(num);
        sub.textContent = c ? fullName(c) : 'Numarayı Ekle';
        sub.style.visibility = num ? 'visible' : 'hidden';
        del.style.visibility = num ? 'visible' : 'hidden';
      };
      const keys = h('div.kp-grid', null, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((k) => h('button.kp-key', {
        onclick: () => { if (num.length < 20) num += k; render(); dtmf(k); },
      }, h('b', null, k), h('small', null, LET[k] ?? ''))));
      const call = h('button.kp-call', { html: ic('phone', 34), onclick: () => {
        if (!num) { const r = recents().find((x) => x.type === 'out'); if (r) { num = r.number; render(); } return; }
        const c = findByPhone(num); startCall(num, c ? fullName(c) : null);
      } });
      el.append(h('div.kp', null, h('div.kp-top', null, disp, sub), keys, h('div.kp-bottom', null, h('span'), call, del)));
      render();
      el.typeKey = (k) => { if (DTMF[k]) { num += k; render(); dtmf(k); } else if (k === 'Backspace') { num = num.slice(0, -1); render(); } else if (k === 'Enter') call.click(); };
    }
    function dtmf(k) {
      if (!DTMF[k]) return;
      os.sfx(DTMF[k], 0.16, { gain: 0.08, force: false });
    }

    // ---- Arama ekranı ----
    function startCall(number, name) {
      if (!number) return;
      if (callState) return toast('Zaten bir görüşmedesiniz');
      if (os.settings.airplane || !os.settings.cellular) return os.ui.alert({ title: 'Arama Başarısız', message: os.settings.airplane ? 'Arama yapmak için Uçak Modu\'nu kapatın.' : 'Hücresel veri kapalı.' });
      const c = findByPhone(number);
      name = name || (c ? fullName(c) : number);
      const st = { number, name, start: null, muted: false, speaker: false, connected: false };
      callState = st;
      os.keepAwake('call', true);
      const status = h('div.cl-status', null, 'aranıyor…');
      const btn = (icon, label, fn) => { const b = h('button.cl-btn', null, h('span', { html: ic(icon, 30) }), h('small', null, label)); b.addEventListener('click', () => fn(b)); return b; };
      const kpDisp = h('div.cl-kpd');
      const keypad = h('div.cl-keypad', null, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'].map((k) => h('button.kp-key.dark', { onclick: () => { kpDisp.textContent += k; dtmf(k); } }, h('b', null, k))));
      const btns = h('div.cl-btns', null,
        btn('speakerOff', 'sessiz', (b) => { st.muted = !st.muted; b.classList.toggle('on', st.muted); }),
        btn('keypad', 'tuş takımı', () => { scr.classList.toggle('kp-on'); }),
        btn('speaker', 'hoparlör', (b) => { st.speaker = !st.speaker; b.classList.toggle('on', st.speaker); }),
        btn('plus', 'arama ekle', () => toast('Konferans araması desteklenmiyor')),
        btn('camera', 'görüntülü', () => toast('Görüntülü arama kullanılamıyor')),
        btn('person', 'kişiler', () => os.openApp('contacts')));
      const end = h('button.cl-end', { html: ic('phone', 36), onclick: () => hang() });
      const scr = h('div.call', null, h('div.cl-top', null, h('div.cl-name', null, name), status), kpDisp, btns, keypad, h('div.cl-endrow', null, h('button.cl-hide', { onclick: () => scr.classList.remove('kp-on') }, 'Gizle'), end));
      root.append(scr);
      requestAnimationFrame(() => scr.classList.add('in'));
      // çalma sesi (425 Hz, Türkiye çağrı sinyali)
      let ringI = setInterval(() => os.sfx([425], 1, { gain: 0.06 }), 4000);
      os.sfx([425], 1, { gain: 0.06 });
      const answerT = setTimeout(() => {
        clearInterval(ringI);
        st.connected = true; st.start = Date.now();
        os.sfx([880, 1320], 0.08, { gain: 0.05 });
      }, 2500 + Math.random() * 3000);
      const tickI = setInterval(() => {
        if (!st.connected) return;
        const s = Math.floor((Date.now() - st.start) / 1000);
        status.textContent = fmtDur(s);
        os.island.set('call', { app: 'phone', left: `<span style="color:#30d158">${ic('phone', 16)}</span>`, right: `<span style="color:#30d158">${fmtDur(s)}</span>` });
      }, 500);
      st.hang = () => hang();
      function hang() {
        clearTimeout(answerT); clearInterval(ringI); clearInterval(tickI);
        os.sfx([480, 620], 0.25, { gain: 0.05 });
        const dur = st.connected ? Math.floor((Date.now() - st.start) / 1000) : 0;
        const r = recents(); r.unshift({ number, name: c ? fullName(c) : name !== number ? name : null, ts: Date.now(), type: 'out', dur });
        store.set('phone:recents', r.slice(0, 50));
        status.textContent = 'Arama bitti';
        os.island.clear('call');
        os.keepAwake('call', false);
        callState = null;
        setTimeout(() => { scr.classList.remove('in'); setTimeout(() => scr.remove(), 350); views.recents?.refresh?.(); }, 600);
      }
    }
    function fmtDur(s) { return pad(Math.floor(s / 60)) + ':' + pad(s % 60); }

    let visible = false;
    const onKey = (e) => { if (!visible || tab !== 'keypad' || e.target.closest?.('input,textarea') || root.querySelector('.call')) return; views.keypad?.typeKey?.(e.key); };
    document.addEventListener('keydown', onKey);
    const handle = (a) => {
      if (a?.tab) show(a.tab);
      if (a?.call) startCall(a.call, a.name);
    };
    show(tab);
    handle(args);
    return { onArgs: handle, onShow: () => { visible = true; views[tab]?.refresh?.(); }, onHide: () => (visible = false), onDestroy: () => { document.removeEventListener('keydown', onKey); callState?.hang?.(); } };
  },
};
