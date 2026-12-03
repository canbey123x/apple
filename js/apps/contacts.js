import { h, uid, store } from '../util.js';
import { ic } from '../icons.js';
import { Nav, group, row, confirm, toast } from '../ui.js';
import { getContacts, saveContacts, fullName, initials, avatarColor, sortContacts } from '../contacts-data.js';

// Kişi listesini başka uygulamalarda da kullanabilmek için dışa aktarılır (Telefon > Kişiler)
export function contactsPages(nav, os, { title = 'Kişiler' } = {}) {
  let q = '';
  const listPage = nav.push({
    title,
    right: [h('button.tbtn', { html: ic('plus', 24, 2.4), onclick: () => edit(null) })],
    search: { placeholder: 'Ara', onInput: (v) => { q = v.toLocaleLowerCase('tr'); listPage.refresh(); } },
    render() {
      const all = sortContacts(getContacts()).filter((c) => !q || (fullName(c) + ' ' + (c.phone || '')).toLocaleLowerCase('tr').includes(q));
      const me = h('div.ct-me', null, h('div.avatar', { style: { width: '60px', height: '60px', fontSize: '24px', background: 'linear-gradient(180deg,#a8adb8,#6b7080)' }, html: ic('personFill', 34) }), h('div', null, h('b', null, os.settings.userName), h('small', null, 'Kartım')));
      const groups = {};
      for (const c of all) { const L = (fullName(c)[0] || '#').toLocaleUpperCase('tr'); (groups[L] ||= []).push(c); }
      return h('div', null, !q && me,
        Object.keys(groups).sort((a, b) => a.localeCompare(b, 'tr')).map((L) => h('div.ct-sec', null, h('div.ct-letter', null, L), h('div.list.flat', null, groups[L].map((c) => row({ title: fullName(c), onClick: () => show(c.id) }))))),
        !all.length && h('div.empty-state', null, 'Kişi bulunamadı'),
        h('div.ct-count', null, all.length + ' Kişi'));
    },
  });
  function show(id) {
    const page = nav.push({
      title: '', large: false, backTitle: title,
      right: [h('button.tbtn', { onclick: () => edit(id) }, 'Düzenle')],
      render() {
        const c = getContacts().find((x) => x.id === id);
        if (!c) return h('div.empty-state', null, 'Kişi silindi');
        const act = (icon, label, fn) => h('button.ct-act', { onclick: fn }, h('span', { html: ic(icon, 22) }), label);
        return h('div', null,
          h('div.ct-head', null, h('div.avatar', { style: { width: '96px', height: '96px', fontSize: '38px', background: avatarColor(c) } }, initials(c)), h('h2', null, fullName(c)),
            h('div.ct-acts', null,
              act('bubble', 'mesaj', () => os.openApp('messages', { to: c.id })),
              act('phone', 'ara', () => os.openApp('phone', { call: c.phone, name: fullName(c) })),
              act('video', 'FaceTime', () => (c.elma ? os.openApp('facetime', { call: c.elma, name: fullName(c), video: true }) : toast('Bu kişinin ElmaCloud kimliği yok'))),
              act('globe', 'e-posta', () => (c.email ? (location.href = 'mailto:' + c.email) : toast('E-posta adresi yok'))),
              act(c.fav ? 'starFill' : 'star', c.fav ? 'favori' : 'favori ekle', () => { c.fav = !c.fav; saveContacts(getContacts().map((x) => (x.id === c.id ? c : x))); page.refresh(); }))),
          group('', [row({ title: 'cep', sub: null, html: `<small style="color:var(--label);font-size:13px">cep</small><span style="color:var(--tint)">${c.phone || '—'}</span>`, onClick: () => c.phone && os.openApp('phone', { call: c.phone, name: fullName(c) }) })]),
          c.elma && group('', [row({ html: `<small style="color:var(--label);font-size:13px">ElmaCloud · iMesaj ve FaceTime</small><span style="color:var(--tint)">@${c.elma}</span>`, onClick: () => os.openApp('messages', { to: c.id }) })]),
          c.email && group('', [row({ html: `<small style="color:var(--label);font-size:13px">e-posta</small><span style="color:var(--tint)">${c.email}</span>` })]),
          c.note && group('', [row({ html: `<small style="color:var(--label);font-size:13px">notlar</small>${c.note}` })]),
          group('', [row({ title: 'Mesaj Gönder', cls: 'tint', onClick: () => os.openApp('messages', { to: c.id }) }), row({ title: 'Kişiyi Paylaş', cls: 'tint', onClick: () => { navigator.clipboard?.writeText(`${fullName(c)} ${c.phone}`); toast('Panoya kopyalandı'); } })]));
      },
    });
  }
  function edit(id) {
    const list = getContacts();
    const c = id ? { ...list.find((x) => x.id === id) } : { id: uid(), first: '', last: '', phone: '', email: '', note: '' };
    const field = (k, ph, type = 'text') => { const i = h('input.inp', { placeholder: ph, value: c[k] || '', type }); i.addEventListener('input', () => (c[k] = i.value)); return h('div.row', null, h('div.r-main', null, i)); };
    nav.push({
      title: id ? 'Kişiyi Düzenle' : 'Yeni Kişi', large: false, noBack: true,
      left: h('button.tbtn', { onclick: () => nav.pop() }, 'Vazgeç'),
      right: [h('button.tbtn.b', { onclick: () => {
        if (!c.first.trim() && !c.last.trim() && !c.phone.trim()) return toast('Ad veya numara girin');
        c.elma = (c.elma || '').trim().replace(/^@/, '');
        if (c.elma) {
          // Bu kullanıcıyla daha önce bilinmeyen kişi olarak yapılan iMesaj konuşmasını kişiye taşı
          const convs = store.get('messages', {}), k = '@' + c.elma.toLocaleLowerCase('tr');
          if (convs[k]) { const cur = convs[c.id] || { msgs: [], unread: 0 }; cur.msgs = [...cur.msgs, ...convs[k].msgs].sort((a, b) => a.ts - b.ts); cur.unread = (cur.unread || 0) + (convs[k].unread || 0); convs[c.id] = cur; delete convs[k]; store.set('messages', convs); }
        }
        const all = getContacts();
        const i = all.findIndex((x) => x.id === c.id);
        if (i >= 0) all[i] = c; else all.push(c);
        saveContacts(all);
        nav.pop();
        if (!id) setTimeout(() => show(c.id), 450);
      } }, 'Bitti')],
      content: [
        h('div.ct-head', null, h('div.avatar', { style: { width: '96px', height: '96px', background: 'linear-gradient(180deg,#a8adb8,#6b7080)' }, html: ic('personFill', 56) })),
        group('', [field('first', 'Ad'), field('last', 'Soyad')]),
        group('', [field('phone', 'telefon', 'tel')]),
        group('', [field('email', 'e-posta', 'email')]),
        group('', [field('elma', 'ElmaCloud kullanıcı adı')], 'iMesaj ve FaceTime için kişinin ElmaCloud kullanıcı adı.'),
        group('', [field('note', 'Notlar')]),
        id && group('', [row({ title: 'Kişiyi Sil', cls: 'danger', onClick: async () => {
          if (!(await confirm('Kişi silinsin mi?', fullName(c), 'Kişiyi Sil', true))) return;
          saveContacts(getContacts().filter((x) => x.id !== id));
          nav.pop(); setTimeout(() => nav.pop(), 50);
        } })]),
      ],
    });
  }
  return { listPage, show, edit };
}

export default {
  id: 'contacts', name: 'Kişiler',
  quickActions: [{ label: 'Yeni Kişi', icon: 'plus', args: { new: true } }],
  mount(root, os, args) {
    const nav = new Nav(root);
    const api = contactsPages(nav, os);
    const handle = (a) => {
      if (a?.show) { nav.popToRoot(); setTimeout(() => api.show(a.show), 30); }
      if (a?.new) { nav.popToRoot(); setTimeout(() => api.edit(null), 30); }
    };
    handle(args);
    return { onArgs: handle, onShow: () => nav.top.refresh() };
  },
};
