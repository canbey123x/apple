import { h, store, uid } from '../util.js';
import { ic } from '../icons.js';
import { Nav, group, row, prompt, confirm, sheet } from '../ui.js';

const COLORS = ['#0a84ff', '#ff3b30', '#ff9500', '#34c759', '#af52de', '#ff2d55', '#8e8e93'];
const DEF = [
  { id: 'l1', name: 'Anımsatıcılar', color: '#0a84ff', items: [{ id: 'r1', text: 'elmaOS\'u keşfet', done: false }, { id: 'r2', text: 'Duvar kağıdını değiştir', done: false }, { id: 'r3', text: 'Anımsatıcı ekle', done: true }] },
  { id: 'l2', name: 'İş', color: '#ff9500', items: [{ id: 'r4', text: 'Toplantı notlarını gönder', done: false, flag: true }] },
];

export default {
  id: 'reminders', name: 'Anımsatıcılar',
  mount(root, os) {
    let lists = store.get('reminders', null) || DEF;
    const save = () => { store.set('reminders', lists); updateBadge(); };
    const updateBadge = () => os.setBadge('reminders', lists.reduce((s, l) => s + l.items.filter((i) => !i.done && i.flag).length, 0));
    save();
    const nav = new Nav(root);
    const smart = (label, color, icon, count, onClick) => h('div.rm-smart', { onclick: onClick }, h('div.rm-sico', { style: { background: color }, html: ic(icon, 18, 2.4) }), h('b', null, count), h('span', null, label));
    const rootPage = nav.push({
      title: '', large: false,
      right: [h('button.tbtn', { onclick: addList }, 'Liste Ekle')],
      render() {
        const all = lists.flatMap((l) => l.items.map((i) => ({ ...i, list: l })));
        return h('div', null,
          h('div.rm-grid', null,
            smart('Tümü', '#3a3a3c', 'list', all.filter((i) => !i.done).length, () => openList('all')),
            smart('İşaretli', '#ff9500', 'starFill', all.filter((i) => i.flag && !i.done).length, () => openList('flag')),
            smart('Tamamlanan', '#8e8e93', 'check', all.filter((i) => i.done).length, () => openList('done')),
            smart('Listeler', '#0a84ff', 'folder', lists.length, () => {})),
          h('div.large-title', { style: { fontSize: '22px', padding: '6px 20px 8px' } }, 'Listelerim'),
          group('', lists.map((l) => row({ icon: 'list', iconBg: l.color, title: l.name, value: String(l.items.filter((i) => !i.done).length), chevron: true, onClick: () => openList(l.id) }))));
      },
    });
    async function addList() {
      const name = await prompt('Yeni Liste', 'Liste adını girin', '', 'Liste adı');
      if (!name) return;
      lists.push({ id: uid(), name, color: COLORS[lists.length % COLORS.length], items: [] });
      save(); rootPage.refresh();
    }
    function openList(lid) {
      const isSmart = ['all', 'flag', 'done'].includes(lid);
      const L = lists.find((l) => l.id === lid);
      const name = L ? L.name : { all: 'Tümü', flag: 'İşaretli', done: 'Tamamlanan' }[lid];
      const color = L ? L.color : lid === 'flag' ? '#ff9500' : lid === 'done' ? '#8e8e93' : 'var(--label)';
      let showDone = lid === 'done';
      const page = nav.push({
        title: name, backTitle: 'Listeler',
        right: [h('button.tbtn', { html: ic('ellipsisCircle', 24), onclick: () => sheet({ actions: [
          { text: showDone ? 'Tamamlananları Gizle' : 'Tamamlananları Göster', onClick: () => { showDone = !showDone; page.refresh(); } },
          ...(L ? [{ text: 'Listeyi Yeniden Adlandır', onClick: async () => { const n = await prompt('Yeniden Adlandır', '', L.name); if (n) { L.name = n; save(); page.setTitle(n); } } },
            { text: 'Listeyi Sil', red: true, onClick: async () => { if (await confirm(`"${L.name}" silinsin mi?`, 'Bu listedeki tüm anımsatıcılar silinecek.', 'Sil', true)) { lists = lists.filter((x) => x !== L); save(); nav.pop(); } } }] : []),
        ] }) })],
        render() {
          const items = isSmart ? lists.flatMap((l) => l.items.map((i) => [i, l])) : L.items.map((i) => [i, L]);
          const shown = items.filter(([i]) => (lid === 'flag' ? i.flag : true) && (lid === 'done' ? i.done : showDone || !i.done));
          const wrap = h('div.rm-list');
          for (const [it, l] of shown) {
            const inp = h('input.rm-text', { value: it.text });
            inp.addEventListener('change', () => { it.text = inp.value.trim(); if (!it.text) l.items = l.items.filter((x) => x !== it); save(); });
            wrap.append(h('div.rm-item' + (it.done ? '.done' : ''), null,
              h('button.rm-check', { style: { '--c': l.color }, onclick: () => { it.done = !it.done; save(); setTimeout(() => page.refresh(), it.done ? 500 : 0); page.refresh(); } }),
              h('div.rm-body', null, inp, isSmart && h('small', { style: { color: l.color } }, l.name)),
              h('button.rm-flag' + (it.flag ? '.on' : ''), { html: ic(it.flag ? 'starFill' : 'star', 18), onclick: () => { it.flag = !it.flag; save(); page.refresh(); } }),
              h('button.rm-del', { html: ic('x', 16), onclick: () => { l.items = l.items.filter((x) => x !== it); save(); page.refresh(); } })));
          }
          if (!shown.length) wrap.append(h('div.empty-state', { style: { padding: '50px 20px' } }, lid === 'done' ? 'Tamamlanan anımsatıcı yok' : 'Anımsatıcı yok'));
          return wrap;
        },
        footer: lid !== 'done' && h('div.rm-add', null, h('button', { style: { color: L ? L.color : 'var(--tint)' }, onclick: async () => {
          const target = L || lists[0];
          const t = await prompt('Yeni Anımsatıcı', target.name, '', 'Başlık');
          if (t) { target.items.push({ id: uid(), text: t, done: false, flag: lid === 'flag' }); save(); page.refresh(); }
        } }, h('span', { html: ic('plus', 16, 3) }), 'Yeni Anımsatıcı')),
      });
      page.titleEl.style.color = color;
      page.largeEl.style.color = color;
    }
    return { onShow: () => nav.top.refresh() };
  },
};
