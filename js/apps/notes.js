import { h, store, uid, relDate, TR_MONTHS, fmtTime } from '../util.js';
import { ic } from '../icons.js';
import { Nav, group, row, confirm, sheet } from '../ui.js';

const SAMPLE = [
  { id: 'n1', text: 'elmaOS\'a hoş geldin! 👋\n\nBu notlar cihazında (tarayıcıda) saklanır.\n• Yeni not için sağ alttaki kaleme dokun\n• Not silmek için not içindeki çöp kutusunu kullan', updated: Date.now() - 3600e3, pinned: true },
  { id: 'n2', text: 'Alışveriş listesi\n\n- Elma 🍎\n- Süt\n- Ekmek\n- Kahve', updated: Date.now() - 86400e3 * 2 },
];

export default {
  id: 'notes', name: 'Notlar',
  quickActions: [{ label: 'Yeni Not', icon: 'compose', args: { new: true } }],
  mount(root, os, args) {
    let notes = store.get('notes', null) || SAMPLE;
    const save = () => store.set('notes', notes);
    save();
    const nav = new Nav(root);
    let q = '';
    const title = (n) => n.text.trim().split('\n')[0].slice(0, 60) || 'Yeni Not';
    const preview = (n) => n.text.trim().split('\n').slice(1).join(' ').trim().slice(0, 60) || 'Ek metin yok';
    const countEl = h('span.notes-count');
    const listPage = nav.push({
      title: 'Notlar',
      search: { placeholder: 'Ara', onInput: (v) => { q = v.toLocaleLowerCase('tr'); listPage.refresh(); } },
      footer: h('div.toolbar.notes-tb', null, h('span'), countEl, h('button', { html: ic('compose', 24), onclick: () => openEditor(null) })),
      render() {
        const ns = notes.filter((n) => !q || n.text.toLocaleLowerCase('tr').includes(q)).sort((a, b) => b.updated - a.updated);
        countEl.textContent = notes.length + ' Not';
        if (!ns.length) return h('div.empty-state', null, h('b', null, q ? 'Sonuç yok' : 'Not Yok'), q ? '' : 'Yeni bir not oluşturmak için kaleme dokunun.');
        const mk = (n) => row({ title: h('b', null, title(n)), sub: `${relDate(n.updated)}  ${preview(n)}`, onClick: () => openEditor(n.id) });
        const pinned = ns.filter((n) => n.pinned), rest = ns.filter((n) => !n.pinned);
        return h('div', null, pinned.length && group('Sabitlenmiş', pinned.map(mk)), rest.length && group(pinned.length ? 'Notlar' : '', rest.map(mk)));
      },
    });
    function openEditor(id) {
      let n = notes.find((x) => x.id === id);
      if (!n) { n = { id: uid(), text: '', updated: Date.now() }; notes.push(n); }
      const ta = h('textarea.note-ta', { placeholder: 'Yazmaya başlayın…' });
      ta.value = n.text;
      ta.addEventListener('input', () => { n.text = ta.value; n.updated = Date.now(); save(); });
      const d = new Date(n.updated);
      const doneBtn = h('button.tbtn.b', { onclick: () => ta.blur() }, 'Bitti');
      doneBtn.style.visibility = 'hidden';
      ta.addEventListener('focus', () => (doneBtn.style.visibility = 'visible'));
      ta.addEventListener('blur', () => (doneBtn.style.visibility = 'hidden'));
      const more = h('button.tbtn', { html: ic('ellipsisCircle', 24), onclick: () => sheet({ title: title(n), actions: [
        { text: n.pinned ? 'Sabitlemeyi Kaldır' : 'Notu Sabitle', onClick: () => { n.pinned = !n.pinned; save(); os.ui.toast(n.pinned ? 'Sabitlendi' : 'Sabitleme kaldırıldı'); } },
        { text: 'Kopyala', onClick: () => navigator.clipboard?.writeText(n.text).then(() => os.ui.toast('Kopyalandı')) },
        { text: 'Notu Sil', red: true, onClick: del },
      ] }) });
      const del = async () => {
        if (n.text.trim() && !(await confirm('Not silinsin mi?', 'Bu işlem geri alınamaz.', 'Sil', true))) return;
        notes = notes.filter((x) => x.id !== n.id); save(); nav.pop();
      };
      nav.push({
        title: '', large: false, backTitle: 'Notlar',
        right: [more, doneBtn],
        footer: h('div.toolbar.notes-tb', null, h('button', { html: ic('trash', 22), onclick: del }), h('button', { html: ic('list', 22), onclick: () => { ta.focus(); ta.setRangeText('\n• ', ta.selectionStart, ta.selectionEnd, 'end'); ta.dispatchEvent(new Event('input')); } }), h('button', { html: ic('compose', 24), onclick: () => { nav.pop(); setTimeout(() => openEditor(null), 450); } })),
        content: [h('div.note-date', null, `${d.getDate()} ${TR_MONTHS[d.getMonth()]} ${d.getFullYear()} ${fmtTime(d)}`), ta],
        onDestroy() { if (!n.text.trim()) { notes = notes.filter((x) => x.id !== n.id); save(); } },
      });
      if (!id) setTimeout(() => ta.focus(), 450);
    }
    const handle = (a) => {
      if (a?.new) { nav.popToRoot(); setTimeout(() => openEditor(null), 50); }
      if (a?.open) { nav.popToRoot(); setTimeout(() => openEditor(a.open), 50); }
    };
    handle(args);
    return { onArgs: handle };
  },
};
