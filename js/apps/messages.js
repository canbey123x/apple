import { h, store, uid, idb, relDate, fmtTime, TR_DAYS, downscaleImage, readFileAsDataURL } from '../util.js';
import { isSignedIn, sendEvent, lookupUser, liveFast } from './cloud.js';
import { ic } from '../icons.js';
import { Nav, group, row, confirm, sheet, modal, toast, alert } from '../ui.js';
import { getContacts, fullName, initials, avatarColor } from '../contacts-data.js';

const SEED = () => ({
  c1: { msgs: [{ from: 'them', text: 'Selam! elmaOS nasıl gidiyor? 😊', ts: Date.now() - 5400e3 }], unread: 1 },
  c2: { msgs: [{ from: 'me', text: 'Yarın toplantı saat kaçta?', ts: Date.now() - 86400e3 }, { from: 'them', text: '10:00\'da, unutma 👍', ts: Date.now() - 86000e3 }], unread: 0 },
});

function botReply(text, name) {
  const t = text.toLocaleLowerCase('tr');
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  if (/(merhaba|selam|sa\b|hey|günaydın|iyi akşamlar)/.test(t)) return pick(['Merhaba! 👋', 'Selaam! Nasılsın?', 'Hey! Ne var ne yok?']);
  if (/(nasılsın|naber|ne haber|nasıl gidiyor)/.test(t)) return pick(['İyiyim, teşekkürler! Sen nasılsın? 😊', 'Harika gidiyor, sen?', 'Fena değil, yoğun bir gün 😅']);
  if (/(iyiyim|ben de iyi|süper|harika)/.test(t)) return pick(['Sevindim! 😄', 'Çok güzel 🙌']);
  if (/saat kaç/.test(t)) return 'Şu an saat ' + fmtTime() + ' ⏰';
  if (/(bugün günlerden|hangi gün)/.test(t)) return 'Bugün ' + TR_DAYS[new Date().getDay()] + '.';
  if (/(teşekkür|sağ ol|sağol|eyvallah)/.test(t)) return pick(['Rica ederim! 🙏', 'Ne demek 😊']);
  if (/(görüşürüz|bay|hoşça kal|iyi geceler)/.test(t)) return pick(['Görüşürüz! 👋', 'Hoşça kal 🌙']);
  if (/\?$/.test(t)) return pick(['Hmm, iyi soru 🤔', 'Bilmiyorum, sen ne düşünüyorsun?', 'Bence evet!', 'Sanırım hayır 😄']);
  if (/(haha|hahah|😂|lol|ahah)/.test(t)) return pick(['😂😂', 'Hahaha çok iyi']);
  return pick(['Anladım 👍', 'Tamamdır!', 'Olur, haberleşiriz.', 'Gerçekten mi? 😮', 'Süper 😄', 'Peki, sonra konuşalım mı?', `${name.split(' ')[0]} burada, mesajını aldım!`]);
}

// ---------- iMesaj (ElmaCloud) ----------
// Konuşma anahtarı: ElmaCloud kimliği olan kişi için kişi kimliği, tanınmayan kullanıcı için "@kullanıcı".
const low = (s) => String(s || '').toLocaleLowerCase('tr');
const load = () => store.get('messages', null) || SEED();
let activeChat = null, appVisible = false, OS = null;
const typingUntil = {};
function keyForUser(user, name) {
  const c = getContacts().find((x) => x.elma && low(x.elma) === low(user));
  return c ? c.id : '@' + low(user);
}
function contactFor(id, convs) {
  const c = getContacts().find((x) => x.id === id);
  if (c) return c;
  const cv = convs?.[id];
  if (id.startsWith('@')) { const [first, ...rest] = String(cv?.name || id.slice(1)).split(' '); return { id, first, last: rest.join(' '), elma: cv?.elma || id.slice(1) }; }
  return { id, first: id, last: '' };
}
const handleOf = (id, convs) => contactFor(id, convs).elma || null;
function saveAll(convs) {
  store.set('messages', convs);
  OS?.setBadge('messages', Object.values(convs).reduce((s, c) => s + (c.unread || 0), 0));
  OS?.emit('messages:changed');
}
function preview(m) { return m.img ? (m.text ? '📷 ' + m.text : '📷 Fotoğraf') : m.text; }
export function sendRead(id) {
  const convs = load(), cv = convs[id], to = handleOf(id, convs);
  if (!cv || !to || !isSignedIn() || store.get('messages:receipts', true) === false) return;
  const mids = cv.msgs.filter((m) => m.from === 'them' && m.mid && !m.ackd).map((m) => m.mid).slice(-60);
  if (!mids.length) return;
  cv.msgs.forEach((m) => { if (m.from === 'them') m.ackd = 1; });
  store.set('messages', convs);
  sendEvent('read', to, { mids }).catch(() => {});
}
function cloudService(os) {
  OS = os;
  const upd = (fn) => { const convs = load(); if (fn(convs) !== false) saveAll(convs); };
  os.on('cloud:msg', (e) => upd((convs) => {
    const d = e.data || {};
    const id = keyForUser(e.from);
    const cv = (convs[id] ||= { msgs: [], unread: 0 });
    if (id.startsWith('@')) { cv.name = d.fromName || e.from; cv.elma = e.from; }
    if (d.mid && cv.msgs.some((m) => m.mid === d.mid)) return false;
    cv.msgs.push({ mid: d.mid || uid(), from: 'them', text: String(d.text || ''), img: d.img || null, ts: e.ts * 1000 });
    cv.msgs.sort((a, b) => a.ts - b.ts);
    delete typingUntil[id];
    const seen = appVisible && activeChat === id && !os.locked;
    if (seen) { os.sfx([1200, 1600], 0.08, { gain: 0.06 }); setTimeout(() => sendRead(id), 300); }
    else if (e.age < 7 * 86400) {
      cv.unread = (cv.unread || 0) + 1;
      if (e.age < 300) os.notify({ app: 'messages', title: fullName(contactFor(id, convs)), body: preview({ text: d.text, img: d.img }), args: { to: id } });
    }
  }));
  os.on('cloud:sent', (e) => upd((convs) => {
    const d = e.data || {};
    const id = keyForUser(d.to);
    const cv = (convs[id] ||= { msgs: [], unread: 0 });
    if (id.startsWith('@')) { cv.name ||= d.toName || d.to; cv.elma = d.to; }
    if (cv.msgs.some((m) => m.mid === d.mid)) return false;
    cv.msgs.push({ mid: d.mid, from: 'me', text: String(d.text || ''), img: d.img || null, ts: e.ts * 1000, st: 'sent' });
    cv.msgs.sort((a, b) => a.ts - b.ts);
  }));
  os.on('cloud:read', (e) => upd((convs) => {
    const set = new Set(e.data?.mids || []);
    let ch = false;
    for (const cv of Object.values(convs)) for (const m of cv.msgs) if (m.from === 'me' && set.has(m.mid) && m.st !== 'read') { m.st = 'read'; m.readTs = e.ts * 1000; ch = true; }
    return ch;
  }));
  os.on('cloud:readme', (e) => upd((convs) => {
    const cv = convs[keyForUser(e.data?.to)];
    if (!cv || !cv.unread) return false;
    cv.unread = 0; cv.msgs.forEach((m) => (m.ackd = 1));
  }));
  os.on('cloud:typing', (e) => {
    if (e.age > 8) return;
    const id = keyForUser(e.from);
    typingUntil[id] = Date.now() + 6000;
    os.emit('messages:typing', id);
  });
}
async function pickPhoto(os) {
  const i = await sheet({ actions: [{ text: 'Fotoğraflar\'dan Seç' }, { text: 'Dosyadan Seç' }] });
  if (i === 1) {
    return new Promise((res) => {
      const f = h('input', { type: 'file', accept: 'image/*' });
      f.onchange = async () => res(f.files[0] ? await readFileAsDataURL(f.files[0]) : null);
      f.click();
    });
  }
  if (i !== 0) return null;
  const photos = (await idb.all('photos').catch(() => [])).filter((p) => p.data && p.type !== 'video').sort((a, b) => b.ts - a.ts);
  if (!photos.length) { toast('Fotoğraf yok'); return null; }
  return new Promise((res) => {
    const m = modal({ title: 'Fotoğraflar', left: { text: 'Vazgeç', onClick: (c) => { c(); res(null); } },
      content: h('div.msg-pick', null, photos.slice(0, 120).map((p) => h('img', { src: p.data, onclick: () => { m.close(); res(p.data); } }))) });
  });
}

export default {
  id: 'messages', name: 'Mesajlar',
  quickActions: [{ label: 'Yeni Mesaj', icon: 'compose', args: { compose: true } }],
  service(os) {
    const convs = load();
    store.set('messages', convs);
    OS = os;
    os.setBadge('messages', Object.values(convs).reduce((s, c) => s + (c.unread || 0), 0));
    cloudService(os);
  },
  mount(root, os, args) {
    let convs = load();
    const save = () => saveAll(convs);
    const contact = (id) => contactFor(id, convs);
    const isCloud = (id) => !!contact(id).elma;
    let openChat = null, chatRender = null;
    const nav = new Nav(root);
    let q = '';
    const listPage = nav.push({
      title: 'Mesajlar',
      left: h('button.tbtn', { onclick: async () => { const i = await sheet({ actions: [{ text: 'Tümünü Okundu İşaretle' }, { text: 'Tüm Mesajları Sil', red: true }] }); if (i === 0) { Object.values(convs).forEach((c) => (c.unread = 0)); save(); listPage.refresh(); } if (i === 1 && (await confirm('Tüm konuşmalar silinsin mi?', '', 'Sil', true))) { convs = {}; save(); listPage.refresh(); } } }, 'Düzenle'),
      right: [h('button.tbtn', { html: ic('compose', 24), onclick: compose })],
      search: { placeholder: 'Ara', onInput: (v) => { q = low(v); listPage.refresh(); } },
      render() {
        const items = Object.entries(convs).filter(([, c]) => c.msgs.length).map(([id, c]) => ({ id, c, last: c.msgs[c.msgs.length - 1], ct: contact(id) }))
          .filter((x) => !q || low(fullName(x.ct)).includes(q) || x.c.msgs.some((m) => low(m.text).includes(q)))
          .sort((a, b) => b.last.ts - a.last.ts);
        if (!items.length) return h('div.empty-state', null, h('b', null, 'Mesaj Yok'), 'Yeni bir konuşma başlatmak için kaleme dokunun.');
        return h('div.msg-list', null, items.map(({ id, c, last, ct }) => h('div.msg-row', { onclick: () => chat(id) },
          h('div.msg-dot' + (c.unread ? '.on' : '')),
          h('div.avatar', { style: { width: '44px', height: '44px', background: avatarColor(ct) } }, initials(ct)),
          h('div.msg-body', null, h('div.msg-h', null, h('b', null, fullName(ct)), h('small', null, relDate(last.ts), h('span', { html: ic('chevronRight', 13, 2.6) }))),
            h('div.msg-p', null, (typingUntil[id] > Date.now() ? 'yazıyor…' : (last.from === 'me' ? 'Siz: ' : '') + preview(last)))))));
      },
    });
    function compose() {
      const cs = getContacts();
      const to = h('input.inp', { placeholder: 'ElmaCloud kullanıcı adı', autocapitalize: 'off', enterkeyhint: 'go' });
      const err = h('div.group-f', { style: { color: 'var(--red)' } });
      const go = async () => {
        const u = to.value.trim().replace(/^@/, '');
        if (!u) return;
        if (!isSignedIn()) { err.textContent = 'iMesaj için önce ElmaCloud\'a giriş yapın.'; return; }
        err.textContent = 'Aranıyor…';
        try {
          const r = await lookupUser(u);
          const id = keyForUser(r.user);
          convs = load();
          convs[id] ||= { msgs: [], unread: 0 };
          if (id.startsWith('@')) { convs[id].name = r.name; convs[id].elma = r.user; }
          save(); m.close(); chat(id);
        } catch (e) { err.textContent = e.message; }
      };
      to.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
      const m = modal({ title: 'Yeni Mesaj', left: { text: 'Vazgeç' }, content: h('div', null,
        group('Kime: (iMesaj)', [h('div.row', null, h('div.r-main', null, to), h('button.tbtn', { onclick: go, style: { fontWeight: 600 } }, 'Başlat'))]), err,
        group('Kişiler', cs.map((c) => row({ html: `<div style="display:flex;align-items:center;gap:12px;width:100%"><div class="avatar" style="width:34px;height:34px;font-size:13px;background:${avatarColor(c)}">${initials(c)}</div><span style="flex:1">${fullName(c)}</span>${c.elma ? '<small class="msg-im">iMesaj</small>' : ''}</div>`, onClick: () => { m.close(); chat(c.id); } })))) });
    }
    function chat(id) {
      convs = load();
      convs[id] ||= { msgs: [], unread: 0 };
      convs[id].unread = 0; save();
      const ct = contact(id);
      const cloud = isCloud(id);
      const scroller = h('div.chat-msgs' + (cloud ? '' : '.sms'));
      const typing = h('div.bubble.them.typing', null, h('i'), h('i'), h('i'));
      const input = h('input.chat-input', { placeholder: cloud ? 'iMesaj' : 'Metin Mesajı', enterkeyhint: 'send' });
      const send = h('button.chat-send', { html: ic('chevronDown', 18, 3), style: { transform: 'rotate(180deg)' } });
      let lastTyping = 0;
      const push = (text, img) => {
        const m = { mid: uid() + uid(), from: 'me', text, img: img || null, ts: Date.now(), st: cloud ? 'sending' : 'sent' };
        convs = load();
        convs[id] ||= { msgs: [], unread: 0 };
        convs[id].msgs.push(m);
        save(); render();
        os.sfx([1500, 900], 0.1, { gain: 0.06 });
        if (cloud) {
          const mark = (st) => { const c2 = load(); const x = c2[id]?.msgs.find((y) => y.mid === m.mid); if (x && x.st !== 'read') { x.st = st; convs = c2; save(); if (openChat === id) render(); } };
          if (!isSignedIn()) { mark('fail'); alert({ title: 'iMesaj gönderilemedi', message: 'iMesaj göndermek için Ayarlar › ElmaCloud\'dan giriş yapın.' }); return; }
          sendEvent('msg', ct.elma, { mid: m.mid, text, img: img || undefined }).then(() => mark('sent'), (e) => { mark('fail'); toast(e.message); });
          return;
        }
        setTimeout(() => { if (openChat === id) { scroller.append(typing); scroller.scrollTop = 1e9; } }, 700);
        setTimeout(() => {
          typing.remove();
          const reply = img && !text ? 'Güzel fotoğraf 😍' : botReply(text, fullName(ct));
          convs = load();
          convs[id] ||= { msgs: [], unread: 0 };
          convs[id].msgs.push({ from: 'them', text: reply, ts: Date.now() });
          const seen = appVisible && openChat === id && !os.locked;
          if (!seen) { convs[id].unread = (convs[id].unread || 0) + 1; os.notify({ app: 'messages', title: fullName(ct), body: reply, args: { to: id } }); }
          else os.sfx([1200, 1600], 0.08, { gain: 0.06 });
          save();
        }, 1800 + Math.random() * 2200);
      };
      const doSend = () => {
        const text = input.value.trim();
        if (!text) return;
        input.value = '';
        send.classList.remove('on');
        push(text);
      };
      send.addEventListener('click', doSend);
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSend(); });
      input.addEventListener('input', () => {
        send.classList.toggle('on', !!input.value.trim());
        if (cloud && isSignedIn() && input.value && Date.now() - lastTyping > 4000) { lastTyping = Date.now(); sendEvent('typing', ct.elma, {}).catch(() => {}); }
      });
      const plus = async () => {
        const i = await sheet({ actions: [{ text: 'Fotoğraf' }, { text: 'Emoji' }] });
        if (i === 1) { input.value += ['😀', '👍', '❤️', '🎉', '😂', '🍎'][Math.floor(Math.random() * 6)]; input.dispatchEvent(new Event('input')); input.focus(); }
        if (i === 0) { const src = await pickPhoto(os); if (src) push(input.value.trim(), await downscaleImage(src, 900, 0.75)); input.value = ''; }
      };
      const statusText = (m) => m.st === 'read' ? `Okundu ${fmtTime(new Date(m.readTs || m.ts))}` : m.st === 'sending' ? 'Gönderiliyor…' : m.st === 'fail' ? 'Gönderilemedi' : 'İletildi';
      const render = () => {
        const cv = convs[id] || { msgs: [] };
        scroller.innerHTML = '';
        let lastTs = 0;
        cv.msgs.forEach((m, i, arr) => {
          if (m.ts - lastTs > 3600e3) scroller.append(h('div.chat-time', null, relDate(m.ts) + (relDate(m.ts).includes(':') ? '' : ' ' + fmtTime(new Date(m.ts)))));
          lastTs = m.ts;
          const tail = !arr[i + 1] || arr[i + 1].from !== m.from;
          if (m.img) scroller.append(h('img.bubble-img.' + m.from, { src: m.img, onclick: () => os.openApp('photos') }));
          if (m.text) scroller.append(h('div.bubble.' + m.from + (tail ? '.tail' : '') + (m.st === 'fail' ? '.fail' : ''), null, m.text));
        });
        const last = cv.msgs[cv.msgs.length - 1];
        if (last?.from === 'me') {
          const st = h('div.chat-read' + (last.st === 'fail' ? '.fail' : ''), null, statusText(last));
          if (last.st === 'fail') st.onclick = () => { convs[id].msgs.pop(); save(); push(last.text, last.img); };
          scroller.append(st);
        }
        if (typingUntil[id] > Date.now()) scroller.append(typing);
        requestAnimationFrame(() => (scroller.scrollTop = 1e9));
      };
      chatRender = () => { convs = load(); render(); };
      openChat = id; activeChat = id;
      if (cloud) liveFast(true);
      const right = cloud
        ? [h('button.tbtn', { html: ic('video', 26), onclick: () => os.openApp('facetime', { call: ct.elma, name: fullName(ct), video: true }) })]
        : [h('button.tbtn', { html: ic('phone', 22), onclick: () => os.openApp('phone', { call: ct.phone, name: fullName(ct) }) })];
      const page = nav.push({
        title: fullName(ct), large: false, backTitle: '',
        right,
        content: h('div.chat', null, h('div.chat-head', null, h('div.avatar', { style: { width: '50px', height: '50px', fontSize: '20px', background: avatarColor(ct) } }, initials(ct)), h('small', null, fullName(ct), h('span', { html: ic('chevronRight', 11, 3) })), cloud ? h('em.chat-svc', null, 'iMesaj') : h('em.chat-svc', null, 'Metin Mesajı')), scroller,
          h('div.chat-bar', null, h('button.chat-plus', { html: ic('plus', 20, 2.6), onclick: plus }), h('div.chat-field', null, input, send))),
        onDestroy: () => { if (cloud) liveFast(false); openChat = null; activeChat = null; chatRender = null; listPage.refresh(); },
      });
      page.el.classList.add('chat-page');
      page.titleEl.style.display = 'none';
      render();
      sendRead(id);
      setTimeout(() => input.focus(), 450);
    }
    const offs = [
      os.on('messages:changed', () => {
        convs = load();
        if (openChat && appVisible && !os.locked && convs[openChat]?.unread) { convs[openChat].unread = 0; save(); sendRead(openChat); return; }
        chatRender?.(); listPage.refresh();
      }),
      os.on('messages:typing', (id) => { if (id === openChat) { chatRender?.(); setTimeout(() => chatRender?.(), 6100); } listPage.refresh(); setTimeout(() => listPage.refresh(), 6100); }),
    ];
    const handle = (a) => {
      if (a?.to) { nav.popToRoot(); setTimeout(() => chat(a.to), 30); }
      if (a?.compose) { nav.popToRoot(); setTimeout(compose, 30); }
    };
    handle(args);
    return {
      onArgs: handle,
      onShow: () => { appVisible = true; activeChat = openChat; convs = load(); if (openChat && convs[openChat]) { convs[openChat].unread = 0; save(); sendRead(openChat); } listPage.refresh(); os.clearNotifications('messages'); },
      onHide: () => { appVisible = false; activeChat = null; },
      onDestroy: () => { offs.forEach((f) => f()); appVisible = false; activeChat = null; },
    };
  },
};
