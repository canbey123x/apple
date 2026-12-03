import { h, idb, uid, audio } from '../util.js';
import { ic } from '../icons.js';
import { toast } from '../ui.js';

// Kamera erişimi yoksa kullanılan canlı "demo" görüntü
export function demoStream() {
  const c = document.createElement('canvas');
  c.width = 720; c.height = 960;
  const g = c.getContext('2d');
  let t = 0, raf;
  const draw = () => {
    t += 0.016;
    const sky = g.createLinearGradient(0, 0, 0, 960);
    sky.addColorStop(0, `hsl(${210 + Math.sin(t / 3) * 10},70%,${55 + Math.sin(t / 5) * 5}%)`);
    sky.addColorStop(0.6, '#f9c784'); sky.addColorStop(1, '#e07a5f');
    g.fillStyle = sky; g.fillRect(0, 0, 720, 960);
    g.fillStyle = '#fff3b0'; g.beginPath(); g.arc(360 + Math.sin(t / 4) * 40, 520, 90, 0, 7); g.fill();
    for (let i = 0; i < 3; i++) {
      g.fillStyle = `rgba(255,255,255,${0.7 - i * 0.15})`;
      const x = ((t * (20 + i * 12) + i * 260) % 1000) - 150;
      g.beginPath(); g.ellipse(x, 160 + i * 90, 90, 30, 0, 0, 7); g.ellipse(x + 50, 145 + i * 90, 60, 35, 0, 0, 7); g.fill();
    }
    g.fillStyle = '#3d405b';
    g.beginPath(); g.moveTo(0, 700); for (let x = 0; x <= 720; x += 40) g.lineTo(x, 640 + Math.sin(x / 90) * 60); g.lineTo(720, 960); g.lineTo(0, 960); g.fill();
    g.fillStyle = '#2a2c45';
    g.beginPath(); g.moveTo(0, 820); for (let x = 0; x <= 720; x += 40) g.lineTo(x, 780 + Math.cos(x / 70 + 1) * 40); g.lineTo(720, 960); g.lineTo(0, 960); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '600 28px sans-serif'; g.textAlign = 'center';
    g.fillText('Demo kamera', 360, 900);
    raf = requestAnimationFrame(draw);
  };
  draw();
  const s = c.captureStream(30);
  s.stopDemo = () => cancelAnimationFrame(raf);
  return s;
}

export default {
  id: 'camera', name: 'Kamera', forceDark: true, statusBar: 'light',
  quickActions: [{ label: 'Selfie Çek', icon: 'person', args: { facing: 'user' } }, { label: 'Video Kaydet', icon: 'record', args: { mode: 'video' } }],
  mount(root, os, args) {
    let stream = null, facing = args.facing || 'environment', mode = args.mode || 'photo', zoom = 1, flashOn = false, recorder = null, recStart = 0, recT, demo = false, active = false;
    const video = h('video', { autoplay: true, muted: true, playsInline: true });
    video.setAttribute('playsinline', '');
    const view = h('div.cam-view', null, video, h('div.cam-grid'));
    const flashBtn = h('button.cam-top-btn', { html: ic('flashlight', 20), onclick: () => { flashOn = !flashOn; flashBtn.classList.toggle('on', flashOn); toast(flashOn ? 'Flaş açık' : 'Flaş kapalı'); } });
    const timer = h('div.cam-rec', null, '00:00');
    const top = h('div.cam-top', null, flashBtn, timer, h('button.cam-top-btn', { html: ic('grid', 20), onclick: () => view.classList.toggle('grid-on') }));
    const zoomEl = h('div.cam-zoom', null, [1, 2, 3].map((z) => h('button' + (z === 1 ? '.on' : ''), { onclick: (e) => { zoom = z; zoomEl.querySelectorAll('button').forEach((b) => b.classList.remove('on')); e.currentTarget.classList.add('on'); video.style.transform = `scale(${zoom})${facing === 'user' ? ' scaleX(-1)' : ''}`; } }, z + '×')));
    const modes = h('div.cam-modes', null, [['video', 'VİDEO'], ['photo', 'FOTOĞRAF'], ['square', 'KARE']].map(([m, l]) => h('button' + (m === mode ? '.on' : ''), { dataset: { m }, onclick: () => setMode(m) }, l)));
    const thumb = h('button.cam-thumb', { onclick: () => os.openApp('photos') });
    const shutter = h('button.cam-shutter', { onclick: () => shoot() }, h('i'));
    const flip = h('button.cam-flip', { html: ic('reload', 26, 2.2), onclick: () => { facing = facing === 'user' ? 'environment' : 'user'; flip.classList.add('spin'); setTimeout(() => flip.classList.remove('spin'), 500); start(); } });
    const msg = h('div.cam-msg');
    root.append(h('div.cam', null, top, view, msg, zoomEl, modes, h('div.cam-bottom', null, thumb, shutter, flip)));

    function setMode(m) {
      if (recorder) return;
      mode = m;
      modes.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.m === m));
      root.querySelector('.cam').classList.toggle('video', m === 'video');
      view.classList.toggle('square', m === 'square');
    }
    async function start() {
      stop();
      if (!active) return;
      msg.textContent = '';
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('desteklenmiyor');
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false });
        demo = false;
      } catch (e) {
        stream = demoStream();
        demo = true;
        msg.textContent = 'Kamera erişimi yok — demo görüntü kullanılıyor';
        setTimeout(() => (msg.textContent = ''), 3500);
      }
      if (!active) return stop();
      video.srcObject = stream;
      video.style.transform = `scale(${zoom})${facing === 'user' && !demo ? ' scaleX(-1)' : ''}`;
      video.play().catch(() => {});
      os.island.set('cam', { left: '', right: '<span class="isl-dot" style="background:#30d158"></span>' });
    }
    function stop() {
      if (stream) { stream.getTracks().forEach((t) => t.stop()); stream.stopDemo?.(); stream = null; }
      os.island.clear('cam');
    }
    function shutterSound() {
      if (os.settings.silent) return;
      try {
        const a = audio();
        const len = a.sampleRate * 0.06;
        const buf = a.createBuffer(1, len, a.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
        const src = a.createBufferSource();
        const g = a.createGain(); g.gain.value = 0.5 * os.settings.volume;
        src.buffer = buf; src.connect(g); g.connect(a.destination); src.start();
        setTimeout(() => { const s2 = a.createBufferSource(); s2.buffer = buf; s2.connect(g); s2.start(); }, 90);
      } catch {}
    }
    async function shoot() {
      if (!stream) return;
      if (mode === 'video') return recorder ? stopRec() : startRec();
      const vw = video.videoWidth, vh = video.videoHeight;
      if (!vw) return;
      let sw = vw / zoom, sh = vh / zoom;
      if (mode === 'square') sw = sh = Math.min(sw, sh);
      const c = document.createElement('canvas');
      c.width = Math.round(sw); c.height = Math.round(sh);
      const g = c.getContext('2d');
      if (facing === 'user' && !demo) { g.translate(c.width, 0); g.scale(-1, 1); }
      g.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, c.width, c.height);
      if (flashOn) os.flash();
      view.classList.add('snap'); setTimeout(() => view.classList.remove('snap'), 150);
      shutterSound();
      const data = c.toDataURL('image/jpeg', 0.86);
      const p = { id: uid(), ts: Date.now(), type: 'image', data, fav: false };
      await idb.put('photos', p);
      os.emit('photos');
      setThumb(data);
    }
    function startRec() {
      if (!window.MediaRecorder) return toast('Video kaydı bu tarayıcıda desteklenmiyor');
      const chunks = [];
      try { recorder = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9') ? 'video/webm;codecs=vp9' : MediaRecorder.isTypeSupported('video/webm') ? 'video/webm' : '' }); }
      catch { recorder = new MediaRecorder(stream); }
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onstop = async () => {
        const blob = new Blob(chunks, { type: recorder?.mimeType || 'video/webm' });
        const poster = grabPoster();
        await idb.put('photos', { id: uid(), ts: Date.now(), type: 'video', blob, poster, dur: Math.round((Date.now() - recStart) / 1000) });
        os.emit('photos');
        setThumb(poster);
        recorder = null;
      };
      recorder.start(250);
      recStart = Date.now();
      shutter.classList.add('rec');
      timer.classList.add('on');
      recT = setInterval(() => { const s = Math.floor((Date.now() - recStart) / 1000); timer.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); }, 300);
      os.island.set('rec', { app: 'camera', left: '<span class="isl-dot" style="background:#ff3b30"></span>', right: 'REC' });
    }
    function stopRec() {
      clearInterval(recT);
      shutter.classList.remove('rec');
      timer.classList.remove('on'); timer.textContent = '00:00';
      os.island.clear('rec');
      try { recorder?.stop(); } catch { recorder = null; }
    }
    function grabPoster() {
      const c = document.createElement('canvas');
      c.width = 240; c.height = 320;
      try { c.getContext('2d').drawImage(video, 0, 0, 240, 320); } catch {}
      return c.toDataURL('image/jpeg', 0.7);
    }
    function setThumb(src) { thumb.style.backgroundImage = src ? `url(${src})` : ''; }
    idb.all('photos').then((ps) => { const l = ps.sort((a, b) => b.ts - a.ts)[0]; if (l) setThumb(l.type === 'video' ? l.poster : l.data); }).catch(() => {});
    setMode(mode);
    const onKey = (e) => { if (active && (e.key === ' ' || e.key === 'Enter') && !e.target.closest?.('input,textarea')) { e.preventDefault(); shoot(); } };
    document.addEventListener('keydown', onKey);
    return {
      onShow() { active = true; start(); },
      onHide() { active = false; if (recorder) stopRec(); stop(); },
      onArgs(a) { if (a.facing && a.facing !== facing) { facing = a.facing; start(); } if (a.mode) setMode(a.mode); },
      onDestroy() { document.removeEventListener('keydown', onKey); },
    };
  },
};
