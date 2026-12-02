import { h, idb, uid, pad, relDate, audio } from '../util.js';
import { ic } from '../icons.js';
import { prompt, confirm, toast, alert } from '../ui.js';

const fmt = (s) => Math.floor(s / 60) + ':' + pad(Math.floor(s % 60));

export default {
  id: 'memos', name: 'Ses Kayıtları', short: 'Ses Kayıt.',
  mount(root, os) {
    root.classList.add('memos');
    let memos = [], openId = null, player = null, urls = new Map();
    const list = h('div.vm-list');
    const recPanel = h('div.vm-rec');
    const canvas = h('canvas.vm-wave', { width: 600, height: 120 });
    const recTime = h('div.vm-time', null, '0:00,0');
    const recBtn = h('button.vm-btn', { onclick: () => (rec ? stop() : start()) }, h('i'));
    recPanel.append(h('b.vm-rtitle', null, 'Yeni Kayıt'), recTime, canvas, recBtn);
    root.append(h('div.vm-scroll', null, h('div.vm-head', null, h('h1', null, 'Tüm Kayıtlar')), list), recPanel);

    const url = (m) => { if (!urls.has(m.id)) urls.set(m.id, URL.createObjectURL(m.blob)); return urls.get(m.id); };
    async function load() { memos = (await idb.all('memos').catch(() => [])).sort((a, b) => b.ts - a.ts); draw(); }
    function draw() {
      list.innerHTML = '';
      if (!memos.length) list.append(h('div.empty-state', null, h('b', null, 'Kayıt Yok'), 'Ses kaydetmeye başlamak için kırmızı düğmeye dokunun.'));
      for (const m of memos) {
        const open = m.id === openId;
        const item = h('div.vm-item' + (open ? '.open' : ''), null,
          h('div.vm-top', { onclick: () => { openId = open ? null : m.id; if (!open) stopPlay(); draw(); } }, h('div', null, h('b', null, m.name), h('small', null, relDate(m.ts))), h('span.vm-dur', null, fmt(m.dur || 0))));
        if (open) {
          const prog = h('input.range', { type: 'range', min: 0, max: m.dur || 1, step: 0.1, value: 0 });
          const tl = h('span', null, '0:00'), tr = h('span', null, '-' + fmt(m.dur || 0));
          const playB = h('button.vm-play', { html: ic('play', 34) });
          const a = new Audio(url(m));
          const upd = () => { prog.value = a.currentTime; prog.style.setProperty('--p', (a.currentTime / (m.dur || 1)) * 100 + '%'); tl.textContent = fmt(a.currentTime); tr.textContent = '-' + fmt(Math.max(0, (m.dur || 0) - a.currentTime)); };
          a.ontimeupdate = upd;
          a.onended = () => { playB.innerHTML = ic('play', 34); };
          a.volume = os.settings.volume;
          prog.addEventListener('input', () => { a.currentTime = +prog.value; upd(); });
          playB.onclick = () => { if (a.paused) { stopPlay(); player = a; a.play(); playB.innerHTML = ic('pause', 34); } else { a.pause(); playB.innerHTML = ic('play', 34); } };
          item.append(h('div.vm-ctl', null, prog, h('div.vm-times', null, tl, tr),
            h('div.vm-btns', null,
              h('button', { html: ic('compose', 22), onclick: async () => { const n = await prompt('Kaydı Adlandır', '', m.name); if (n?.trim()) { m.name = n.trim(); await idb.put('memos', m); draw(); } } }),
              h('button', { onclick: () => { a.currentTime = Math.max(0, a.currentTime - 15); upd(); } }, '−15'), playB, h('button', { onclick: () => { a.currentTime = Math.min(m.dur || 0, a.currentTime + 15); upd(); } }, '+15'),
              h('button', { html: ic('trash', 22), style: { color: 'var(--tint)' }, onclick: async () => { if (await confirm('Kayıt silinsin mi?', m.name, 'Sil', true)) { stopPlay(); await idb.del('memos', m.id); load(); } } }))));
        }
        list.append(item);
      }
    }
    function stopPlay() { if (player) { player.pause(); player = null; } }

    // ---- Kayıt ----
    let rec = null, stream = null, chunks = [], t0 = 0, raf, an;
    async function start() {
      stopPlay();
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
      catch { return alert({ title: 'Mikrofon erişimi yok', message: 'Ses kaydı için tarayıcınızın mikrofon iznini vermeniz gerekir.' }); }
      if (!window.MediaRecorder) return alert({ title: 'Desteklenmiyor', message: 'Bu tarayıcı ses kaydını desteklemiyor.' });
      chunks = [];
      rec = new MediaRecorder(stream);
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = async () => {
        const dur = (Date.now() - t0) / 1000;
        const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
        const n = memos.length + 1;
        await idb.put('memos', { id: uid(), ts: Date.now(), name: 'Yeni Kayıt ' + n, blob, dur });
        rec = null;
        load();
        toast('Kayıt kaydedildi');
      };
      rec.start(200);
      t0 = Date.now();
      recPanel.classList.add('on');
      os.keepAwake('memo', true);
      const a = audio();
      const src = a.createMediaStreamSource(stream);
      an = a.createAnalyser(); an.fftSize = 1024;
      src.connect(an);
      const data = new Uint8Array(an.fftSize);
      const g = canvas.getContext('2d');
      const bars = [];
      const loop = () => {
        an.getByteTimeDomainData(data);
        let peak = 0; for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
        bars.push(peak / 128); if (bars.length > 100) bars.shift();
        g.clearRect(0, 0, 600, 120);
        g.fillStyle = '#ff375f';
        bars.forEach((b, i) => { const hh = Math.max(3, b * 110); g.fillRect(i * 6, 60 - hh / 2, 3, hh); });
        const s = (Date.now() - t0) / 1000;
        recTime.textContent = fmt(s) + ',' + Math.floor((s * 10) % 10);
        os.island.set('memo', { app: 'memos', left: '<span class="isl-dot" style="background:#ff3b30"></span>', right: fmt(s) });
        raf = requestAnimationFrame(loop);
      };
      loop();
    }
    function stop() {
      cancelAnimationFrame(raf);
      try { rec?.stop(); } catch {}
      stream?.getTracks().forEach((t) => t.stop());
      stream = null;
      recPanel.classList.remove('on');
      os.island.clear('memo');
      os.keepAwake('memo', false);
    }
    load();
    return { onHide: () => stopPlay(), onDestroy: () => { if (rec) stop(); urls.forEach((u) => URL.revokeObjectURL(u)); } };
  },
};
