import { h, store, uid, pad, relDate } from '../util.js';
import { ic } from '../icons.js';
import { Nav, group, row, modal, toast, alert, sheet } from '../ui.js';
import { getContacts, fullName, initials, avatarColor } from '../contacts-data.js';
import { isSignedIn, sendEvent, lookupUser, liveFast } from './cloud.js';
import { demoStream } from './camera.js';

// FaceTime: WebRTC ile iki ElmaCloud kullanıcısı arasında gerçek görüntülü/sesli arama.
// Sinyalleşme (teklif/yanıt) ElmaCloud olay kuyruğu üzerinden yapılır; ses ve görüntü doğrudan tarayıcılar arasında akar.
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
const low = (s) => String(s || '').toLocaleLowerCase('tr');
let OS = null, call = null, view = null; // view: uygulama açıkken çağrı ekranını çizen fonksiyon
const recents = () => store.get('facetime:recents', []);
function addRecent(r) { store.set('facetime:recents', [r, ...recents()].slice(0, 60)); OS?.emit('facetime:recents'); }
function nameFor(user, fallback) {
  const c = getContacts().find((x) => x.elma && low(x.elma) === low(user));
  return c ? fullName(c) : fallback || user;
}
function contactFor(user, name) {
  const c = getContacts().find((x) => x.elma && low(x.elma) === low(user));
  if (c) return c;
  const [first, ...rest] = String(name || user).split(' ');
  return { id: user, first, last: rest.join(' ') };
}
const fmtDur = (s) => pad(Math.floor(s / 60)) + ':' + pad(s % 60);

async function getMedia(video) {
  const md = navigator.mediaDevices;
  try { if (md?.getUserMedia) return await md.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: video ? { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } : false }); } catch {}
  // Kamera/mikrofon yoksa: sessiz ses + demo görüntü
  const out = new MediaStream();
  try { if (md?.getUserMedia) (await md.getUserMedia({ audio: true })).getTracks().forEach((t) => out.addTrack(t)); } catch {}
  if (!out.getAudioTracks().length) { const ac = new AudioContext(); const d = ac.createMediaStreamDestination(); out.addTrack(d.stream.getAudioTracks()[0]); out._ac = ac; }
  if (video) { const s = demoStream(); out.addTrack(s.getVideoTracks()[0]); out._demo = s; }
  out._fake = true;
  return out;
}
const waitIce = (pc) => new Promise((res) => {
  if (pc.iceGatheringState === 'complete') return res();
  const t = setTimeout(res, 3500);
  pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
});
function newPC() {
  const pc = new RTCPeerConnection({ iceServers: ICE });
  call.remote = new MediaStream();
  pc.ontrack = (e) => { call.remote.addTrack(e.track); redraw(); };
  pc.onconnectionstatechange = () => {
    if (!call || call.pc !== pc) return;
    if (pc.connectionState === 'connected' && call.state !== 'connected') { call.state = 'connected'; call.start = Date.now(); clearTimeout(call.timeout); stopTone(); OS.sfx([880, 1320], 0.08, { gain: 0.05 }); redraw(); }
    if (pc.connectionState === 'failed') finish('Bağlantı kurulamadı', true);
  };
  return pc;
}
let toneI = null;
function ringTone(incoming) {
  stopTone();
  const play = () => (incoming ? OS.sfx([1318.5, 1568, 1318.5, 1568, 2093], 0.13, { gain: 0.14 }) : OS.sfx([440, 480], 1.2, { gain: 0.04 }));
  play(); toneI = setInterval(play, incoming ? 2200 : 3000);
  if (incoming && navigator.vibrate) navigator.vibrate([400, 200, 400]);
}
function stopTone() { clearInterval(toneI); toneI = null; }
let tickI = null;
function startTick() {
  clearInterval(tickI);
  tickI = setInterval(() => {
    if (!call) return clearInterval(tickI);
    const t = call.state === 'connected' ? fmtDur(Math.floor((Date.now() - call.start) / 1000)) : '…';
    OS.island.set('facetime', { app: 'facetime', left: `<span style="color:#30d158">${ic(call.video ? 'video' : 'phone', 16)}</span>`, right: `<span style="color:#30d158">${t}</span>` });
    view?.tick?.();
  }, 500);
}
const redraw = () => { view?.draw?.(); OS?.emit('chrome'); };

export async function startCall(user, name, video = true) {
  if (call) { toast('Zaten bir arama sürüyor'); return; }
  if (!isSignedIn()) return alert({ title: 'FaceTime', message: 'FaceTime için Ayarlar › ElmaCloud\'dan giriş yapın.' });
  if (!window.RTCPeerConnection) return alert({ title: 'FaceTime', message: 'Bu tarayıcı görüntülü aramayı desteklemiyor.' });
  call = { cid: uid() + uid(), peer: user, name: name || nameFor(user), video, role: 'caller', state: 'calling', muted: false, camOff: false };
  liveFast(true); OS.keepAwake('facetime', true); startTick(); redraw();
  try {
    if (!name) lookupUser(user).then((r) => { if (call?.peer === user) { call.peer = r.user; call.name = nameFor(r.user, r.name); redraw(); } }, (e) => { finish(e.message, true); });
    call.local = await getMedia(video);
    if (!call) return;
    redraw();
    const pc = (call.pc = newPC());
    call.local.getTracks().forEach((t) => pc.addTrack(t, call.local));
    await pc.setLocalDescription(await pc.createOffer());
    await waitIce(pc);
    if (!call || call.pc !== pc) return;
    await sendEvent('signal', call.peer, { cid: call.cid, type: 'offer', sdp: pc.localDescription.sdp, video });
    if (!call) return;
    call.state = 'ringing'; ringTone(false); redraw();
    call.timeout = setTimeout(() => { if (call && call.state !== 'connected') { sendEvent('signal', call.peer, { cid: call.cid, type: 'end' }).catch(() => {}); finish('Yanıt yok', true); } }, 45000);
  } catch (e) { finish(e.message || 'Arama başlatılamadı', true); }
}
async function accept() {
  if (!call || call.role !== 'callee' || call.state !== 'incoming') return;
  stopTone(); call.state = 'connecting'; redraw();
  sendEvent('signal', store.get('cloud:auth').user, { cid: call.cid, type: 'handled' }).catch(() => {});
  try {
    call.local = await getMedia(call.video);
    const pc = (call.pc = newPC());
    call.local.getTracks().forEach((t) => pc.addTrack(t, call.local));
    await pc.setRemoteDescription({ type: 'offer', sdp: call.offer });
    await pc.setLocalDescription(await pc.createAnswer());
    await waitIce(pc);
    if (!call || call.pc !== pc) return;
    await sendEvent('signal', call.peer, { cid: call.cid, type: 'answer', sdp: pc.localDescription.sdp });
    call.timeout = setTimeout(() => { if (call && call.state !== 'connected') finish('Bağlantı kurulamadı', true); }, 25000);
    redraw();
  } catch (e) { finish(e.message || 'Bağlanılamadı', true); }
}
function decline() {
  if (!call) return;
  sendEvent('signal', call.peer, { cid: call.cid, type: 'decline' }).catch(() => {});
  sendEvent('signal', store.get('cloud:auth').user, { cid: call.cid, type: 'handled' }).catch(() => {});
  finish('Reddedildi', false, 'declined');
}
export function hangup() {
  if (!call) return;
  sendEvent('signal', call.peer, { cid: call.cid, type: 'end' }).catch(() => {});
  finish('Arama bitti');
}
function finish(msg, err, kind) {
  if (!call) return;
  const c = call;
  call = null;
  stopTone(); clearTimeout(c.timeout); clearInterval(tickI);
  try { c.pc?.close(); } catch {}
  c.local?.getTracks().forEach((t) => t.stop()); c.local?._demo?.stopDemo?.(); c.local?._ac?.close();
  OS.island.clear('facetime'); OS.keepAwake('facetime', false); liveFast(false);
  OS.sfx([480, 620], 0.25, { gain: 0.05 });
  const dur = c.start ? Math.floor((Date.now() - c.start) / 1000) : 0;
  addRecent({ peer: c.peer, name: c.name, video: c.video, ts: Date.now(), dir: c.role === 'caller' ? 'out' : dur ? 'in' : kind === 'declined' ? 'declined' : 'missed', dur });
  view?.ended?.(c, msg, err);
  setTimeout(() => OS.emit('chrome'), 1600);
}
function onSignal(e) {
  const d = e.data || {};
  if (d.type === 'offer') {
    if (e.age > 40) return;
    if (call) { if (call.cid !== d.cid) sendEvent('signal', e.from, { cid: d.cid, type: 'busy' }).catch(() => {}); return; }
    call = { cid: d.cid, peer: e.from, name: nameFor(e.from, d.fromName), video: d.video !== false, role: 'callee', state: 'incoming', offer: d.sdp, muted: false, camOff: false };
    liveFast(true); OS.keepAwake('facetime', true); ringTone(true); startTick();
    call.timeout = setTimeout(() => { if (call?.state === 'incoming') { finish('Cevapsız'); OS.notify({ app: 'facetime', title: 'Cevapsız FaceTime', body: call?.name || nameFor(e.from, d.fromName) }); } }, 40000);
    if (OS.locked) OS.notify({ app: 'facetime', title: call.name, body: `FaceTime ${call.video ? 'Görüntülü' : 'Sesli'} arıyor…`, args: { show: 1 }, silent: true });
    else OS.openApp('facetime', { show: 1 });
    redraw();
    return;
  }
  if (!call || call.cid !== d.cid || e.age > 60) return;
  if (d.type === 'answer' && call.role === 'caller' && call.pc && !call.answered) {
    call.answered = true; stopTone(); call.state = 'connecting'; redraw();
    call.pc.setRemoteDescription({ type: 'answer', sdp: d.sdp }).catch(() => finish('Bağlantı kurulamadı', true));
  }
  if (d.type === 'handled' && call.role === 'callee' && call.state === 'incoming') { call.state = 'x'; finish('Başka cihazda yanıtlandı', false, 'declined'); }
  if (d.type === 'decline') finish(`${call.name} meşgul`, true);
  if (d.type === 'busy') finish(`${call.name} başka bir aramada`, true);
  if (d.type === 'end') finish(call.state === 'incoming' ? 'Cevapsız' : 'Arama bitti');
}

export default {
  id: 'facetime', name: 'FaceTime', statusBar: () => (call || document.querySelector('.ft-call') ? 'light' : 'auto'),
  quickActions: [{ label: 'Yeni FaceTime', icon: 'video', args: { compose: true } }],
  service(os) {
    OS = os;
    os.on('cloud:signal', onSignal);
  },
  mount(root, os, args) {
    root.classList.add('ft-app');
    const nav = new Nav(root);
    const page = nav.push({
      title: 'FaceTime',
      render() {
        if (!isSignedIn()) return h('div', null, h('div.ft-hero', null, h('div.ft-logo', { html: ic('video', 52) }), h('b', null, 'FaceTime'), h('p', null, 'ElmaCloud hesabı olan arkadaşlarınla görüntülü ve sesli görüş.')),
          group('', [row({ title: 'ElmaCloud\'a Giriş Yap', cls: 'tint', chevron: true, onClick: () => os.openApp('cloud') })]));
        const r = recents();
        return h('div', null,
          h('div.ft-top', null, h('button.ft-new', { onclick: compose }, h('span', { html: ic('video', 22) }), 'Yeni FaceTime')),
          r.length ? group('Son Aramalar', r.map((x, i) => {
            const ct = contactFor(x.peer, x.name);
            const label = { out: 'Giden', in: 'Gelen', missed: 'Cevapsız', declined: 'Reddedildi' }[x.dir] + (x.video ? ' · Görüntülü' : ' · Sesli') + (x.dur ? ' · ' + fmtDur(x.dur) : '');
            return row({ html: `<div style="display:flex;align-items:center;gap:12px;width:100%"><div class="avatar" style="width:40px;height:40px;font-size:15px;background:${avatarColor(ct)}">${initials(ct)}</div><div style="flex:1;min-width:0"><div style="${x.dir === 'missed' ? 'color:var(--red)' : ''}">${nameFor(x.peer, x.name)}</div><small style="color:var(--label2)">${label}</small></div><small style="color:var(--label2)">${relDate(x.ts)}</small></div>`,
              onClick: () => startCall(x.peer, nameFor(x.peer, x.name), x.video) });
          }), h('span', null, h('button.tbtn', { style: { padding: '6px 0' }, onclick: () => { store.del('facetime:recents'); page.refresh(); } }, 'Listeyi Temizle'))) : h('div.empty-state', null, h('b', null, 'Arama yok'), 'Yeni bir FaceTime başlatmak için yukarıdaki düğmeye dokunun.'));
      },
    });
    function compose() {
      const to = h('input.inp', { placeholder: 'ElmaCloud kullanıcı adı', autocapitalize: 'off', enterkeyhint: 'go' });
      const err = h('div.group-f', { style: { color: 'var(--red)' } });
      const go = async (video) => {
        const u = to.value.trim().replace(/^@/, '');
        if (!u) return;
        err.textContent = 'Aranıyor…';
        try { const r = await lookupUser(u); m.close(); startCall(r.user, nameFor(r.user, r.name), video); } catch (e) { err.textContent = e.message; }
      };
      to.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(true); });
      const people = getContacts().filter((c) => c.elma);
      const m = modal({ title: 'Yeni FaceTime', left: { text: 'Vazgeç' }, content: h('div', null,
        group('Kime:', [h('div.row', null, h('div.r-main', null, to)), h('div.row.ft-btnrow', null, h('button.ft-pill', { onclick: () => go(false) }, h('span', { html: ic('phone', 18) }), 'Sesli'), h('button.ft-pill.green', { onclick: () => go(true) }, h('span', { html: ic('video', 18) }), 'FaceTime'))]), err,
        people.length ? group('Kişiler', people.map((c) => row({ html: `<div style="display:flex;align-items:center;gap:12px;width:100%"><div class="avatar" style="width:34px;height:34px;font-size:13px;background:${avatarColor(c)}">${initials(c)}</div><span style="flex:1">${fullName(c)}</span><small style="color:var(--label2)">@${c.elma}</small></div>`, onClick: async () => { m.close(); const i = await sheet({ title: fullName(c), actions: [{ text: 'FaceTime Görüntülü' }, { text: 'FaceTime Sesli' }] }); if (i >= 0) startCall(c.elma, fullName(c), i === 0); } }))) : h('div.group-f', null, 'Kişiler\'de ElmaCloud kullanıcı adı girdiğin kişiler burada görünür.')) });
      setTimeout(() => to.focus(), 400);
    }

    // ----- Çağrı ekranı -----
    let scr = null, els = null;
    const mkVideo = (muted) => { const v = h('video', { autoplay: true, playsInline: true }); v.muted = muted; v.setAttribute('playsinline', ''); return v; };
    function draw() {
      if (!call) return;
      if (!scr) {
        const remoteV = mkVideo(false), localV = mkVideo(true);
        const remoteA = h('audio', { autoplay: true });
        const name = h('div.ft-name'), status = h('div.ft-status');
        const btn = (icon, label, fn, cls = '') => { const b = h('button.ft-btn' + cls, { onclick: (e) => { e.stopPropagation(); fn(b); } }, h('span', { html: ic(icon, 26) }), h('small', null, label)); return b; };
        const mute = btn('micOff', 'sessiz', (b) => { call.muted = !call.muted; call.local?.getAudioTracks().forEach((t) => (t.enabled = !call.muted)); b.classList.toggle('on', call.muted); });
        const cam = btn('videoOff', 'kamera', (b) => { call.camOff = !call.camOff; call.local?.getVideoTracks().forEach((t) => (t.enabled = !call.camOff)); b.classList.toggle('on', call.camOff); localV.style.opacity = call.camOff ? 0 : 1; });
        const end = btn('x', 'bitir', () => hangup(), '.red');
        const inc = h('div.ft-incoming', null, btn('x', 'Reddet', decline, '.red'), btn('video', 'Kabul Et', accept, '.green'));
        const avatar = h('div.avatar.ft-av');
        scr = h('div.ft-call', null, remoteV, remoteA, h('div.ft-shade'), h('div.ft-head', null, avatar, name, status), localV, h('div.ft-bar', null, mute, cam, end), inc);
        localV.className = 'ft-local';
        remoteV.className = 'ft-remote';
        root.append(scr);
        requestAnimationFrame(() => scr.classList.add('in'));
        els = { remoteV, localV, remoteA, name, status, inc, avatar, cam };
      }
      const ct = contactFor(call.peer, call.name);
      els.avatar.textContent = initials(ct); els.avatar.style.background = avatarColor(ct);
      els.name.textContent = call.name;
      scr.classList.toggle('incoming', call.state === 'incoming');
      scr.classList.toggle('connected', call.state === 'connected' && call.video);
      scr.classList.toggle('audio', !call.video);
      els.cam.style.display = call.video ? '' : 'none';
      if (call.local && els.localV.srcObject !== call.local) els.localV.srcObject = call.local;
      if (call.remote && els.remoteV.srcObject !== call.remote) { els.remoteV.srcObject = call.remote; els.remoteA.srcObject = call.remote; els.remoteV.play?.().catch(() => {}); els.remoteA.play?.().catch(() => {}); }
      tick();
    }
    function tick() {
      if (!call || !els) return;
      els.status.textContent = { calling: 'bağlanıyor…', ringing: 'FaceTime çalıyor…', incoming: `FaceTime ${call.video ? 'Görüntülü' : 'Sesli'}`, connecting: 'bağlanıyor…', connected: fmtDur(Math.floor((Date.now() - call.start) / 1000)) }[call.state] || '';
    }
    function ended(c, msg) {
      if (!scr) { page.refresh(); return; }
      els.status.textContent = msg;
      scr.classList.remove('connected', 'incoming');
      const s = scr; scr = null; els = null;
      setTimeout(() => { s.classList.remove('in'); setTimeout(() => s.remove(), 350); page.refresh(); }, 1100);
    }
    view = { draw, tick, ended };
    const offR = os.on('facetime:recents', () => page.refresh());
    const offL = os.on('cloud:login', () => page.refresh());
    const handle = (a) => {
      if (a?.call) startCall(a.call, a.name, a.video !== false);
      if (a?.compose) setTimeout(compose, 30);
      draw();
    };
    handle(args);
    return { onArgs: handle, onShow: () => { draw(); page.refresh(); os.clearNotifications('facetime'); }, onDestroy: () => { hangup(); if (call?.state === 'incoming') decline(); view = null; offR(); offL(); } };
  },
};
