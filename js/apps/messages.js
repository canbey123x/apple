import { h, store, uid, relDate, fmtTime, TR_DAYS } from '../util.js';
import { ic } from '../icons.js';
import { Nav, group, row, confirm, sheet, modal, toast } from '../ui.js';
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

export default {
  id: 'messages', name: 'Mesajlar',
  quickActions: [{ label: 'Yeni Mesaj', icon: 'compose', args: { compose: true } }],
  service(os) {
    const convs = store.get('messages', null) || SEED();
    store.set('messages', convs);
    os.setBadge('messages', Object.values(convs).reduce((s, c) => s + (c.unread || 0), 0));
  },
  mount(root, os, args) {
    let convs = store.get('messages', null) || SEED();
    const save = () => { store.set('messages', convs); os.setBadge('messages', Object.values(convs).reduce((s, c) => s + (c.unread || 0), 0)); };
    const contact = (id) => getContacts().find((c) => c.id === id) || { id, first: id, last: '' };
    let visible = false, openChat = null;
    const nav = new Nav(root);
    let q = '';
    const listPage = nav.push({
      title: 'Mesajlar',
      left: h('button.tbtn', { onclick: async () => { const i = await sheet({ actions: [{ text: 'Tümünü Okundu İşaretle' }, { text: 'Tüm Mesajları Sil', red: true }] }); if (i === 0) { Object.values(convs).forEach((c) => (c.unread = 0)); save(); listPage.refresh(); } if (i === 1 && (await confirm('Tüm konuşmalar silinsin mi?', '', 'Sil', true))) { convs = {}; save(); listPage.refresh(); } } }, 'Düzenle'),
      right: [h('button.tbtn', { html: ic('compose', 24), onclick: compose })],
      search: { placeholder: 'Ara', onInput: (v) => { q = v.toLocaleLowerCase('tr'); listPage.refresh(); } },
      render() {
        const items = Object.entries(convs).filter(([, c]) => c.msgs.length).map(([id, c]) => ({ id, c, last: c.msgs[c.msgs.length - 1], ct: contact(id) }))
          .filter((x) => !q || fullName(x.ct).toLocaleLowerCase('tr').includes(q) || x.c.msgs.some((m) => m.text.toLocaleLowerCase('tr').includes(q)))
          .sort((a, b) => b.last.ts - a.last.ts);
        if (!items.length) return h('div.empty-state', null, h('b', null, 'Mesaj Yok'), 'Yeni bir konuşma başlatmak için kaleme dokunun.');
        return h('div.msg-list', null, items.map(({ id, c, last, ct }) => h('div.msg-row', { onclick: () => chat(id) },
          h('div.msg-dot' + (c.unread ? '.on' : '')),
          h('div.avatar', { style: { width: '44px', height: '44px', background: avatarColor(ct) } }, initials(ct)),
          h('div.msg-body', null, h('div.msg-h', null, h('b', null, fullName(ct)), h('small', null, relDate(last.ts), h('span', { html: ic('chevronRight', 13, 2.6) }))), h('div.msg-p', null, (last.from === 'me' ? 'Siz: ' : '') + last.text)))));
      },
    });
    function compose() {
      const cs = getContacts();
      const m = modal({ title: 'Yeni Mesaj', left: { text: 'Vazgeç' }, content: group('Kime:', cs.map((c) => row({ html: `<div style="display:flex;align-items:center;gap:12px"><div class="avatar" style="width:34px;height:34px;font-size:13px;background:${avatarColor(c)}">${initials(c)}</div>${fullName(c)}</div>`, onClick: () => { m.close(); chat(c.id); } }))) });
    }
    function chat(id) {
      convs[id] ||= { msgs: [], unread: 0 };
      convs[id].unread = 0; save();
      const ct = contact(id);
      const scroller = h('div.chat-msgs');
      const typing = h('div.bubble.them.typing', null, h('i'), h('i'), h('i'));
      const input = h('input.chat-input', { placeholder: 'iMesaj', enterkeyhint: 'send' });
      const send = h('button.chat-send', { html: ic('chevronDown', 18, 3), style: { transform: 'rotate(180deg)' } });
      const doSend = () => {
        const text = input.value.trim();
        if (!text) return;
        input.value = '';
        convs[id].msgs.push({ from: 'me', text, ts: Date.now() });
        save(); render();
        os.sfx([1500, 900], 0.1, { gain: 0.06 });
        setTimeout(() => { if (openChat === id) { scroller.append(typing); scroller.scrollTop = 1e9; } }, 700);
        setTimeout(() => {
          typing.remove();
          const reply = botReply(text, fullName(ct));
          convs = store.get('messages', convs);
          convs[id] ||= { msgs: [], unread: 0 };
          convs[id].msgs.push({ from: 'them', text: reply, ts: Date.now() });
          const seen = visible && openChat === id && !os.locked;
          if (!seen) { convs[id].unread = (convs[id].unread || 0) + 1; os.notify({ app: 'messages', title: fullName(ct), body: reply, args: { to: id } }); }
          else os.sfx([1200, 1600], 0.08, { gain: 0.06 });
          save();
          if (openChat === id) render();
          listPage.refresh();
        }, 1800 + Math.random() * 2200);
      };
      send.addEventListener('click', doSend);
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSend(); });
      input.addEventListener('input', () => send.classList.toggle('on', !!input.value.trim()));
      const render = () => {
        scroller.innerHTML = '';
        let lastTs = 0;
        convs[id].msgs.forEach((m, i, arr) => {
          if (m.ts - lastTs > 3600e3) scroller.append(h('div.chat-time', null, relDate(m.ts) + (relDate(m.ts).includes(':') ? '' : ' ' + fmtTime(new Date(m.ts)))));
          lastTs = m.ts;
          const tail = !arr[i + 1] || arr[i + 1].from !== m.from;
          scroller.append(h('div.bubble.' + m.from + (tail ? '.tail' : ''), null, m.text));
        });
        const last = convs[id].msgs[convs[id].msgs.length - 1];
        if (last?.from === 'me') scroller.append(h('div.chat-read', null, 'İletildi'));
        requestAnimationFrame(() => (scroller.scrollTop = 1e9));
      };
      openChat = id;
      const page = nav.push({
        title: fullName(ct), large: false, backTitle: '',
        right: [h('button.tbtn', { html: ic('phone', 22), onclick: () => os.openApp('phone', { call: ct.phone, name: fullName(ct) }) })],
        content: h('div.chat', null, h('div.chat-head', null, h('div.avatar', { style: { width: '50px', height: '50px', fontSize: '20px', background: avatarColor(ct) } }, initials(ct)), h('small', null, fullName(ct), h('span', { html: ic('chevronRight', 11, 3) }))), scroller,
          h('div.chat-bar', null, h('button.chat-plus', { html: ic('plus', 20, 2.6), onclick: () => { input.value += ['😀', '👍', '❤️', '🎉', '😂', '🍎'][Math.floor(Math.random() * 6)]; input.dispatchEvent(new Event('input')); input.focus(); } }), h('div.chat-field', null, input, send))),
        onDestroy: () => { openChat = null; listPage.refresh(); },
      });
      page.el.classList.add('chat-page');
      page.titleEl.style.display = 'none';
      render();
      setTimeout(() => input.focus(), 450);
    }
    const handle = (a) => {
      if (a?.to) { nav.popToRoot(); setTimeout(() => chat(a.to), 30); }
      if (a?.compose) { nav.popToRoot(); setTimeout(compose, 30); }
    };
    handle(args);
    return {
      onArgs: handle,
      onShow: () => { visible = true; convs = store.get('messages', convs); if (openChat) { convs[openChat].unread = 0; save(); } listPage.refresh(); os.clearNotifications('messages'); },
      onHide: () => (visible = false),
    };
  },
};
