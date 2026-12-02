import { h, idb, uid, store, TR_MONTHS, fmtTime, readFileAsDataURL, downscaleImage } from '../util.js';
import { ic } from '../icons.js';
import { seg, confirm, toast, sheet } from '../ui.js';

// İlk açılışta birkaç örnek "fotoğraf" üret
function sampleImage(i) {
  const c = document.createElement('canvas');
  c.width = 900; c.height = 1200;
  const g = c.getContext('2d');
  const palettes = [['#ff9a8b', '#ff6a88', '#2b1055'], ['#a1c4fd', '#c2e9fb', '#3b6978'], ['#fbc2eb', '#a6c1ee', '#5f4b8b'], ['#f6d365', '#fda085', '#7f4f24'], ['#84fab0', '#8fd3f4', '#1d4e89'], ['#30cfd0', '#330867', '#0f0c29'], ['#fddb92', '#d1fdff', '#3d5a80'], ['#e0c3fc', '#8ec5fc', '#22223b']];
  const [a, b, d] = palettes[i % palettes.length];
  const gr = g.createLinearGradient(0, 0, 0, 1200);
  gr.addColorStop(0, a); gr.addColorStop(0.55, b); gr.addColorStop(1, d);
  g.fillStyle = gr; g.fillRect(0, 0, 900, 1200);
  g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(200 + i * 70, 300 + (i % 3) * 60, 80 + (i % 2) * 30, 0, 7); g.fill();
  for (let l = 0; l < 3; l++) {
    g.fillStyle = `rgba(0,0,0,${0.15 + l * 0.15})`;
    g.beginPath(); g.moveTo(0, 1200);
    for (let x = 0; x <= 900; x += 30) g.lineTo(x, 700 + l * 140 + Math.sin(x / (80 + l * 30) + i + l) * (60 - l * 10));
    g.lineTo(900, 1200); g.fill();
  }
  return c.toDataURL('image/jpeg', 0.8);
}

export default {
  id: 'photos', name: 'Fotoğraflar',
  async service(os) {
    if (store.get('photos:seeded')) return;
    store.set('photos:seeded', true);
    const now = Date.now();
    for (let i = 0; i < 8; i++) await idb.put('photos', { id: 'seed' + i, ts: now - (8 - i) * 86400e3 * 3, type: 'image', data: sampleImage(i), fav: i === 2 }).catch(() => {});
  },
  mount(root, os) {
    let items = [], filter = 'all', urls = new Map();
    const grid = h('div.ph-grid');
    const countEl = h('div.ph-count');
    const fileIn = h('input', { type: 'file', accept: 'image/*,video/*', multiple: true, style: { display: 'none' } });
    const header = h('div.ph-head', null, h('div', null, h('h1', null, 'Fotoğraflar'), h('small.ph-sub')), h('div.ph-hbtns', null, h('button.ph-pill', { onclick: () => fileIn.click() }, h('span', { html: ic('plus', 16, 2.6) }), 'İçe Aktar')));
    const segEl = seg([['all', 'Tümü'], ['fav', 'Favoriler'], ['video', 'Videolar']], filter, (v) => { filter = v; render(); });
    const scroll = h('div.ph-scroll', null, header, grid, countEl);
    root.append(scroll, h('div.ph-segwrap', null, segEl), fileIn);
    root.classList.add('photos');

    fileIn.addEventListener('change', async () => {
      for (const f of fileIn.files) {
        if (f.type.startsWith('video')) await idb.put('photos', { id: uid(), ts: Date.now(), type: 'video', blob: f, poster: '' });
        else await idb.put('photos', { id: uid(), ts: Date.now(), type: 'image', data: await downscaleImage(await readFileAsDataURL(f), 1600, 0.88) });
      }
      fileIn.value = '';
      toast('İçe aktarıldı');
      load();
    });
    const src = (p) => (p.type === 'video' ? p.poster : p.data);
    const vurl = (p) => { if (!urls.has(p.id)) urls.set(p.id, URL.createObjectURL(p.blob)); return urls.get(p.id); };
    const shown = () => items.filter((p) => (filter === 'fav' ? p.fav : filter === 'video' ? p.type === 'video' : true));
    async function load() {
      items = (await idb.all('photos').catch(() => [])).sort((a, b) => a.ts - b.ts);
      render();
    }
    function render() {
      const list = shown();
      grid.innerHTML = '';
      list.forEach((p, i) => grid.append(h('div.ph-cell', { onclick: () => viewer(i) },
        p.type === 'video' && !p.poster ? h('div.ph-vid') : h('img', { src: src(p), loading: 'lazy' }),
        p.fav && h('span.ph-heart', { html: ic('heartFill', 14) }),
        p.type === 'video' && h('span.ph-dur', null, p.dur ? `0:${String(p.dur).padStart(2, '0')}` : '▶'))));
      const ni = items.filter((p) => p.type === 'image').length, nv = items.length - ni;
      countEl.textContent = `${ni} Fotoğraf${nv ? `, ${nv} Video` : ''}`;
      const last = items[items.length - 1];
      root.querySelector('.ph-sub').textContent = last ? `${new Date(items[0].ts).getDate()} ${TR_MONTHS[new Date(items[0].ts).getMonth()]} – ${new Date(last.ts).getDate()} ${TR_MONTHS[new Date(last.ts).getMonth()]}` : '';
      if (!list.length) grid.append(h('div.empty-state', { style: { gridColumn: '1/-1' } }, h('b', null, filter === 'fav' ? 'Favori Yok' : 'Fotoğraf Yok'), filter === 'fav' ? 'Bir fotoğrafı açıp kalbe dokunun.' : 'Kamera ile çektiğiniz fotoğraflar burada görünür.'));
      requestAnimationFrame(() => (scroll.scrollTop = scroll.scrollHeight));
    }
    function viewer(idx) {
      const list = shown();
      let i = idx;
      const stage = h('div.pv-stage');
      const title = h('div.pv-title');
      const favB = h('button', { onclick: () => toggleFav() });
      const v = h('div.pv', null,
        h('div.pv-top', null, h('button.tbtn', { onclick: () => close() }, h('span', { html: ic('chevronLeft', 26, 2.6) }), 'Tümü'), title, h('button.tbtn', { onclick: () => edit() }, 'Düzenle')),
        stage,
        h('div.pv-bot', null, h('button', { html: ic('share', 24), onclick: () => share() }), favB, h('button', { html: ic('info', 24), onclick: () => info() }), h('button', { html: ic('trash', 24), onclick: () => del() })));
      const draw = () => {
        const p = list[i];
        if (!p) return close();
        stage.innerHTML = '';
        stage.append(p.type === 'video' ? h('video', { src: vurl(p), controls: true, autoplay: true, playsInline: true }) : h('img', { src: p.data, draggable: 'false' }));
        const d = new Date(p.ts);
        title.innerHTML = `<b>${d.getDate()} ${TR_MONTHS[d.getMonth()]}</b><small>${fmtTime(d)}</small>`;
        favB.innerHTML = ic(p.fav ? 'heartFill' : 'heart', 24);
        favB.style.color = p.fav ? '#ff375f' : '';
      };
      const close = () => { v.classList.remove('in'); setTimeout(() => v.remove(), 300); document.removeEventListener('keydown', kd); render(); };
      const toggleFav = async () => { const p = list[i]; p.fav = !p.fav; await idb.put('photos', p); draw(); };
      const share = () => { const p = list[i]; const a = document.createElement('a'); a.href = p.type === 'video' ? vurl(p) : p.data; a.download = `elmaos-${p.id}.${p.type === 'video' ? 'webm' : 'jpg'}`; a.click(); toast('İndiriliyor'); };
      const info = () => { const p = list[i]; const d = new Date(p.ts); toast(`${d.toLocaleDateString('tr-TR')} ${fmtTime(d)} · ${p.type === 'video' ? 'Video' : 'Fotoğraf'}`, 2500); };
      const del = async () => {
        const p = list[i];
        if (!(await confirm('Bu öğe silinsin mi?', '', p.type === 'video' ? 'Videoyu Sil' : 'Fotoğrafı Sil', true))) return;
        await idb.del('photos', p.id);
        items = items.filter((x) => x.id !== p.id);
        list.splice(i, 1);
        os.emit('photos');
        if (!list.length) return close();
        i = Math.min(i, list.length - 1);
        draw();
      };
      const edit = () => sheet({ title: 'Düzenle', actions: [
        { text: 'Siyah Beyaz Yap', onClick: () => applyFilter('grayscale(1)') },
        { text: 'Sıcak Ton', onClick: () => applyFilter('sepia(.45) saturate(1.3)') },
        { text: 'Canlı', onClick: () => applyFilter('saturate(1.6) contrast(1.1)') },
        { text: 'Sola Döndür', onClick: () => rotate() },
        { text: 'Duvar Kağıdı Yap', onClick: async () => { await os.setCustomWallpaper(await downscaleImage(list[i].data, 1200)); toast('Duvar kağıdı ayarlandı'); } },
      ] });
      const applyFilter = (f) => transform((g, img, c) => { g.filter = f; g.drawImage(img, 0, 0); });
      const rotate = () => transform((g, img, c) => { g.translate(0, c.height); g.rotate(-Math.PI / 2); g.drawImage(img, 0, 0); }, true);
      const transform = (fn, swap) => {
        const p = list[i];
        if (p.type !== 'image') return toast('Videolar düzenlenemez');
        const img = new Image();
        img.onload = async () => {
          const c = document.createElement('canvas');
          c.width = swap ? img.height : img.width; c.height = swap ? img.width : img.height;
          fn(c.getContext('2d'), img, c);
          p.data = c.toDataURL('image/jpeg', 0.88);
          await idb.put('photos', p);
          draw(); toast('Kaydedildi');
        };
        img.src = p.data;
      };
      // kaydırma ile gezinme
      let sx = null;
      stage.addEventListener('pointerdown', (e) => (sx = e.clientX));
      stage.addEventListener('pointerup', (e) => {
        if (sx == null) return;
        const dx = e.clientX - sx; sx = null;
        if (dx < -40 && i < list.length - 1) { i++; draw(); }
        else if (dx > 40 && i > 0) { i--; draw(); }
        else if (Math.abs(dx) < 5) v.classList.toggle('bare');
      });
      const kd = (e) => { if (e.key === 'ArrowRight' && i < list.length - 1) { i++; draw(); } if (e.key === 'ArrowLeft' && i > 0) { i--; draw(); } };
      document.addEventListener('keydown', kd);
      root.append(v);
      draw();
      requestAnimationFrame(() => v.classList.add('in'));
    }
    const off = os.on('photos', load);
    load();
    return { onShow: load, onDestroy: () => { off(); urls.forEach((u) => URL.revokeObjectURL(u)); } };
  },
};
