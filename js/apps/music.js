import { h, store, audio, pad, clamp } from '../util.js';
import { ic } from '../icons.js';
import { range, toast } from '../ui.js';

// Tüm parçalar tarayıcıda, WebAudio ile anlık olarak üretilir (özgün, telifsiz).
const TRACKS = [
  { id: 't1', title: 'Gece Yürüyüşü', artist: 'Elma Synth', bpm: 92, root: 57, minor: true, prog: [0, 5, 3, 4], seed: 11, art: 'linear-gradient(135deg,#ff6f8e,#7a4fe0 60%,#101a52)' },
  { id: 't2', title: 'Boğaz Esintisi', artist: 'Mavi Dalga', bpm: 104, root: 60, minor: false, prog: [0, 4, 5, 3], seed: 23, art: 'linear-gradient(135deg,#38bdf8,#1d4ed8 60%,#0b1446)' },
  { id: 't3', title: 'Neon Sokaklar', artist: 'Retro 86', bpm: 118, root: 55, minor: true, prog: [0, 3, 5, 4], seed: 37, art: 'linear-gradient(135deg,#f472b6,#a21caf 50%,#1e1b4b)' },
  { id: 't4', title: 'Sabah Kahvesi', artist: 'Lo-Fi Elma', bpm: 80, root: 62, minor: false, prog: [0, 5, 1, 4], seed: 41, art: 'linear-gradient(135deg,#fcd34d,#f59e0b 50%,#7c2d12)' },
  { id: 't5', title: 'Yıldız Tozu', artist: 'Kozmik', bpm: 96, root: 52, minor: true, prog: [0, 6, 5, 6], seed: 59, art: 'linear-gradient(135deg,#a5b4fc,#4338ca 55%,#020617)' },
  { id: 't6', title: 'Yaz Festivali', artist: 'Güneşli Günler', bpm: 124, root: 64, minor: false, prog: [0, 3, 4, 3], seed: 73, art: 'linear-gradient(135deg,#86efac,#16a34a 55%,#052e16)' },
];
const BARS = 32;
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function compose(tr) {
  const r = rng(tr.seed);
  const scale = tr.minor ? [0, 2, 3, 5, 7, 8, 10] : [0, 2, 4, 5, 7, 9, 11];
  const penta = tr.minor ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9];
  const chords = tr.prog.map((d) => [0, 2, 4].map((k) => tr.root + scale[(d + k) % 7] + 12 * Math.floor((d + k) / 7)));
  // 2 barlık motifleri tekrar eden melodi
  const motifs = [0, 1].map(() => {
    let p = 2; const m = [];
    for (let s = 0; s < 32; s++) {
      if (s % 2 === 0 && r() < 0.55) { p = clamp(p + Math.floor(r() * 5) - 2, 0, 9); m.push(tr.root + 12 + penta[p % 5] + 12 * Math.floor(p / 5)); }
      else m.push(null);
    }
    return m;
  });
  const bassPat = Array.from({ length: 16 }, (_, s) => s === 0 || s === 8 || (s === 10 && r() < 0.6) || (s === 14 && r() < 0.4));
  const stepDur = 60 / tr.bpm / 4;
  return { chords, motifs, bassPat, stepDur, total: BARS * 16 };
}

// ---- Çalma motoru (uygulama kapalıyken de çalmaya devam eder) ----
const E = { idx: 0, playing: false, pos: 0, startAt: 0, next: 0, timer: null, master: null, song: null, shuffle: false, repeat: false, os: null };
let noiseBuf;
function noise(a) {
  if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate * 0.5, a.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = a.createBufferSource(); s.buffer = noiseBuf; return s;
}
function env(a, t, peak, attack, dur, dest) {
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(dest);
  return g;
}
function osc(a, type, f, t, dur, dest) { const o = a.createOscillator(); o.type = type; o.frequency.value = f; o.connect(dest); o.start(t); o.stop(t + dur + 0.05); return o; }
function scheduleStep(step, t) {
  const a = audio(), m = E.master, S = E.song;
  const bar = Math.floor(step / 16), s = step % 16;
  const sec = bar < 4 ? 'intro' : bar >= 28 ? 'outro' : 'main';
  const chord = S.chords[bar % S.chords.length];
  if (s === 0) {
    const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400; lp.connect(m);
    const g = env(a, t, 0.07, 0.35, S.stepDur * 16 + 0.3, lp);
    chord.forEach((n) => { osc(a, 'sawtooth', mtof(n), t, S.stepDur * 16 + 0.3, g); osc(a, 'triangle', mtof(n + 12) * 1.003, t, S.stepDur * 16 + 0.3, g); });
  }
  if (sec !== 'intro' && S.bassPat[s]) { const g = env(a, t, 0.22, 0.01, S.stepDur * 3, m); osc(a, 'triangle', mtof(chord[0] - 24), t, S.stepDur * 3, g); osc(a, 'sine', mtof(chord[0] - 24), t, S.stepDur * 3, g); }
  if (sec === 'main') {
    const note = S.motifs[Math.floor(bar / 2) % 2][(bar % 2) * 16 + s];
    if (note) { const g = env(a, t, 0.09, 0.01, S.stepDur * 2.5, m); osc(a, 'square', mtof(note), t, S.stepDur * 2.5, g); const g2 = env(a, t, 0.05, 0.01, S.stepDur * 3, m); osc(a, 'triangle', mtof(note + 12), t, S.stepDur * 3, g2); }
    if (s % 4 === 0) { const g = env(a, t, 0.5, 0.005, 0.25, m); const o = a.createOscillator(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.2); o.connect(g); o.start(t); o.stop(t + 0.3); }
    if (s === 4 || s === 12) { const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1800; bp.connect(m); const g = env(a, t, 0.25, 0.002, 0.16, bp); const n = noise(a); n.connect(g); n.start(t); n.stop(t + 0.2); }
  }
  if (sec !== 'outro' && s % 2 === 0) { const hp = a.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 7000; hp.connect(m); const g = env(a, t, s % 4 === 2 ? 0.09 : 0.04, 0.001, 0.05, hp); const n = noise(a); n.connect(g); n.start(t); n.stop(t + 0.06); }
}
function tick() {
  const a = audio();
  const horizon = a.currentTime + 0.25;
  while (E.startAt + E.next * E.song.stepDur < horizon) {
    if (E.next >= E.song.total) { onEnd(); return; }
    scheduleStep(E.next, E.startAt + E.next * E.song.stepDur);
    E.next++;
  }
}
function onEnd() {
  stopSched();
  E.playing = false;
  if (E.repeat) { E.pos = 0; play(); }
  else next(true);
}
function stopSched() { clearInterval(E.timer); E.timer = null; if (E.master) { try { E.master.gain.setTargetAtTime(0, audio().currentTime, 0.02); const m = E.master; setTimeout(() => m.disconnect(), 120); } catch {} E.master = null; } }
function load(i) { E.idx = (i + TRACKS.length) % TRACKS.length; E.song = compose(TRACKS[E.idx]); E.pos = 0; store.set('music:idx', E.idx); }
function play() {
  const a = audio();
  if (!E.song) load(E.idx);
  stopSched();
  E.master = a.createGain();
  E.master.gain.value = (E.os?.settings.volume ?? 0.6) * 0.7;
  E.master.connect(a.destination);
  E.startAt = a.currentTime + 0.05 - E.pos;
  E.next = Math.ceil(E.pos / E.song.stepDur);
  E.playing = true;
  E.timer = setInterval(tick, 60);
  tick();
  publish();
}
function pause() { if (!E.playing) return; E.pos = position(); E.playing = false; stopSched(); publish(); }
function position() { return E.playing ? clamp(audio().currentTime - E.startAt, 0, duration()) : E.pos; }
function duration() { return E.song ? E.song.total * E.song.stepDur : 0; }
function seek(p) { const was = E.playing; pause(); E.pos = clamp(p, 0, duration() - 0.1); if (was) play(); else publish(); }
function next(auto) { const was = E.playing || auto; pause(); load(E.shuffle ? Math.floor(Math.random() * TRACKS.length) : E.idx + 1); if (was) play(); else publish(); }
function prev() { const was = E.playing; if (position() > 3) return seek(0); pause(); load(E.idx - 1); if (was) play(); else publish(); }
function toggle() { E.playing ? pause() : play(); }
function publish() {
  const os = E.os;
  if (!os) return;
  const t = TRACKS[E.idx];
  const np = E.song || E.playing ? { title: t.title, artist: t.artist, art: t.art, playing: E.playing, progress: duration() ? position() / duration() : 0 } : null;
  os.emit('nowplaying', np);
  os.emit('music');
  if (E.playing && os.current !== 'music') os.island.set('music', { app: 'music', left: `<div class="isl-art" style="background:${t.art}"></div>`, right: '<div class="isl-bars"><i></i><i></i><i></i><i></i></div>' });
  else os.island.clear('music');
}

const fmt = (s) => Math.floor(s / 60) + ':' + pad(Math.floor(s % 60));

export default {
  id: 'music', name: 'Müzik',
  service(os) {
    E.os = os;
    E.idx = store.get('music:idx', 0);
    os.on('media', (c) => { if (c === 'toggle') toggle(); if (c === 'next') next(); if (c === 'prev') prev(); });
    os.on('settings', (k) => { if (k === 'volume' && E.master) E.master.gain.value = os.settings.volume * 0.7; });
    os.on('app', () => publish());
    setInterval(() => { if (E.playing) publish(); }, 1000);
  },
  mount(root, os) {
    root.classList.add('music');
    const list = h('div.mu-list');
    const feat = h('div.mu-feat');
    const mini = h('div.mu-mini');
    root.append(h('div.mu-scroll', null, h('h1.mu-h1', null, 'Şimdi Dinle'), h('h3.mu-h3', null, 'Senin İçin En İyiler', h('span', { html: ic('chevronRight', 16, 2.6) })), feat, h('h3.mu-h3', null, 'Şarkılar'), list), mini);
    TRACKS.slice(0, 4).forEach((t, i) => feat.append(h('div.mu-fcard', { onclick: () => start(i) }, h('div.mu-fart', { style: { background: t.art } }, h('span', null, t.title)), h('b', null, t.title), h('small', null, t.artist))));
    const draw = () => {
      list.innerHTML = '';
      TRACKS.forEach((t, i) => list.append(h('div.mu-row' + (i === E.idx && (E.playing || E.song) ? '.cur' : ''), { onclick: () => start(i) },
        h('div.mu-art', { style: { background: t.art } }, i === E.idx && E.playing && h('div.isl-bars', null, h('i'), h('i'), h('i'), h('i'))),
        h('div.mu-t', null, h('b', null, t.title), h('small', null, t.artist)), h('span.mu-d', null, fmt(BARS * 16 * (60 / t.bpm / 4))))));
      const t = TRACKS[E.idx];
      mini.innerHTML = '';
      mini.append(h('div.mu-art.sm', { style: { background: t.art } }), h('b', null, E.song ? t.title : 'Çalmıyor'),
        h('button', { html: ic(E.playing ? 'pause' : 'play', 26), onclick: (e) => { e.stopPropagation(); toggle(); } }),
        h('button', { html: ic('next', 24), onclick: (e) => { e.stopPropagation(); next(); } }));
      mini.onclick = () => player();
      if (pl) drawPlayer();
    };
    function start(i) { if (i === E.idx && E.song) { toggle(); } else { pause(); load(i); play(); } }
    let pl = null, plRefs;
    function player() {
      const art = h('div.mu-bigart');
      const title = h('b'), artist = h('small');
      const prog = range(0, (v) => seek(v * duration()), { min: 0, max: 1, step: 0.001 });
      const tl = h('span'), tr = h('span');
      const playB = h('button.mu-pp', { onclick: toggle });
      const shuf = h('button.mu-tog', { html: ic('shuffle', 20), onclick: () => { E.shuffle = !E.shuffle; drawPlayer(); } });
      const rep = h('button.mu-tog', { html: ic('repeat', 20), onclick: () => { E.repeat = !E.repeat; drawPlayer(); } });
      const vol = range(os.settings.volume, (v) => os.set('volume', v));
      pl = h('div.mu-player', null, h('div.mu-pbg'), h('button.mu-grab', { onclick: close }), art,
        h('div.mu-pinfo', null, h('div', null, title, artist), h('button', { html: ic('ellipsisCircle', 26), onclick: () => toast('Kitaplığa eklendi') })),
        prog, h('div.mu-times', null, tl, tr),
        h('div.mu-ctl', null, shuf, h('button', { html: ic('prev', 38), onclick: prev }), playB, h('button', { html: ic('next', 38), onclick: () => next() }), rep),
        h('div.mu-vol', null, h('span', { html: ic('speaker2', 16) }), vol, h('span', { html: ic('speaker', 18) })));
      plRefs = { art, title, artist, prog, tl, tr, playB, shuf, rep, vol };
      root.append(pl);
      let sy = null;
      pl.addEventListener('pointerdown', (e) => { if (!e.target.closest('input,button')) sy = e.clientY; });
      pl.addEventListener('pointerup', (e) => { if (sy != null && e.clientY - sy > 80) close(); sy = null; });
      requestAnimationFrame(() => pl.classList.add('in'));
      drawPlayer();
      function close() { pl.classList.remove('in'); const p = pl; pl = null; setTimeout(() => p.remove(), 350); }
    }
    function drawPlayer() {
      const t = TRACKS[E.idx], R = plRefs;
      R.art.style.background = t.art;
      R.art.classList.toggle('paused', !E.playing);
      pl.querySelector('.mu-pbg').style.background = t.art;
      R.title.textContent = t.title; R.artist.textContent = t.artist;
      const d = duration() || BARS * 16 * (60 / t.bpm / 4), p = position();
      if (!R.prog.matches(':active')) R.prog.set(d ? p / d : 0);
      R.tl.textContent = fmt(p); R.tr.textContent = '-' + fmt(d - p);
      R.playB.innerHTML = ic(E.playing ? 'pause' : 'play', 46);
      R.shuf.classList.toggle('on', E.shuffle); R.rep.classList.toggle('on', E.repeat);
      R.vol.set(os.settings.volume);
    }
    const off = os.on('music', draw);
    const iv = setInterval(() => pl && E.playing && drawPlayer(), 250);
    draw();
    return { onDestroy: () => { off(); clearInterval(iv); }, onShow: () => { publish(); draw(); } };
  },
};
