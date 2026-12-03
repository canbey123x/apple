import { h, store, relDate } from '../util.js';
import { ic } from '../icons.js';
import { Nav, group, row, sw, confirm, prompt, toast, alert } from '../ui.js';
import { loadLeaflet } from './maps.js';
import { isSignedIn, me, deviceId, reportDevice, liveFast } from './cloud.js';

// Bul: ElmaCloud hesabına bağlı tüm cihazların konumu, ses çalma ve Kayıp Modu.
const ago = (ts) => { const s = Math.floor(Date.now() / 1000 - ts); return s < 90 ? 'Şimdi' : s < 3600 ? Math.round(s / 60) + ' dk önce' : relDate(ts * 1000); };
function distKm(a, b) {
  const R = 6371, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLon = (b.lon - a.lon) * r;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

export default {
  id: 'findmy', name: 'Bul',
  mount(root, os) {
    root.classList.add('fm-app');
    const mapEl = h('div.fm-map');
    const msg = h('div.fm-msg');
    const panel = h('div.fm-panel');
    root.append(mapEl, msg, panel);
    let map, L, markers = {}, devices = {}, selected = null, timer = null, visible = true;
    const nav = new Nav(panel);
    const mine = () => devices[deviceId()];
    const call = (a, data) => os.cloud.call(a, { data });

    const listPage = nav.push({
      title: 'Cihazlar',
      render() {
        if (!isSignedIn()) return h('div', null, h('div.empty-state', null, h('b', null, 'Bul'), 'Cihazlarını haritada görmek, ses çaldırmak ve Kayıp Modu\'nu açmak için ElmaCloud\'a giriş yap.'),
          group('', [row({ title: 'ElmaCloud\'a Giriş Yap', cls: 'tint center', onClick: () => os.openApp('cloud') })]));
        const ids = Object.keys(devices).sort((a, b) => (a === deviceId() ? -1 : b === deviceId() ? 1 : devices[b].ts - devices[a].ts));
        const here = mine();
        return h('div', null,
          group(`${me().name || me().user} adlı kişinin cihazları`, ids.length ? ids.map((id) => {
            const d = devices[id];
            const far = here?.lat != null && d.lat != null && id !== deviceId() ? distKm(here, d) : null;
            const where = d.lat == null ? 'Konum yok' : id === deviceId() ? 'Bu cihaz' : far < 1 ? 'Yakında' : Math.round(far) + ' km';
            return row({ icon: 'device', iconBg: d.lost ? '#ff3b30' : '#34c759', title: d.name + (d.lost ? ' · Kayıp' : ''), sub: `${where} · ${ago(d.ts)} · %${Math.round((d.battery || 0) * 100)}`, chevron: true, onClick: () => detail(id) });
          }) : [row({ title: 'Cihaz yükleniyor…' })]),
          group('Bu Cihaz', [row({ icon: 'location', iconBg: '#0a84ff', title: 'Konumumu Paylaş', sub: 'Bul ile bu cihazı haritada göster', right: sw(store.get('cloud:findmy', true) !== false, (v) => { store.set('cloud:findmy', v); if (v) reportDevice(true).then(load); }) })],
            'Konum yalnızca senin ElmaCloud hesabınla paylaşılır. Tarayıcı konum izni gerekir.'));
      },
    });
    function detail(id) {
      selected = id; focus(id);
      nav.push({
        title: devices[id]?.name || 'Cihaz', large: false, backTitle: 'Cihazlar',
        render() {
          const d = devices[id];
          if (!d) return h('div.empty-state', null, 'Cihaz kaldırıldı');
          const isMe = id === deviceId();
          return h('div', null,
            h('div.fm-sub', null, `${d.lat == null ? 'Konum bilinmiyor' : 'Konum: ' + d.lat.toFixed(4) + ', ' + d.lon.toFixed(4)} · ${ago(d.ts)}`, h('br'), `Pil %${Math.round((d.battery || 0) * 100)}${d.charging ? ' ⚡' : ''}`),
            group('', [
              row({ icon: 'speaker', iconBg: '#0a84ff', title: 'Ses Çal', sub: isMe ? 'Bu cihazda ses çalar' : 'Cihaz açıkken birkaç saniye içinde çalar', onClick: () => cmd(id, 'sound') }),
              d.lat != null && row({ icon: 'location', iconBg: '#0a84ff', title: 'Haritada Göster', onClick: () => focus(id, true) }),
              d.lat != null && row({ icon: 'external', iconBg: '#0a84ff', title: 'Yol Tarifi', sub: 'Harita sitesinde açar', onClick: () => window.open(`https://www.openstreetmap.org/directions?to=${d.lat},${d.lon}`, '_blank') }),
            ]),
            group('Kayıp Modu', [d.lost
              ? row({ icon: 'lock', iconBg: '#ff3b30', title: 'Kayıp Modu Açık', sub: d.lost.msg, right: h('button.tbtn', { onclick: () => cmd(id, 'found') }, 'Kapat') })
              : row({ icon: 'lock', iconBg: '#ff3b30', title: 'Kayıp Olarak İşaretle', sub: 'Cihazı kilitler, kilit ekranında mesajını gösterir', chevron: true, onClick: () => lost(id) })]),
            group('', [row({ title: 'Bu Cihazı Kaldır', cls: 'danger center', onClick: async () => { if (await confirm(`“${d.name}” kaldırılsın mı?`, 'Cihaz tekrar açıldığında listeye geri eklenir.', 'Kaldır', true)) { await call('dev_cmd', { device: id, cmd: 'remove' }).catch(() => {}); nav.pop(); load(); } } })]));
        },
        onDestroy: () => { selected = null; },
      });
    }
    async function cmd(id, c, extra = {}) {
      try {
        await call('dev_cmd', { device: id, cmd: c, ...extra });
        os.cloud.pollNow();
        toast(c === 'sound' ? 'Ses çalınıyor…' : c === 'found' ? 'Kayıp Modu kapatıldı' : 'Kayıp Modu açıldı');
        setTimeout(load, 1500);
      } catch (e) { alert({ title: 'Komut gönderilemedi', message: e.message }); }
    }
    async function lost(id) {
      const m = await prompt('Kayıp Modu', 'Bu mesaj cihazın kilit ekranında görünecek.', 'Bu cihaz kayboldu. Lütfen benimle iletişime geçin.', 'Mesaj');
      if (m === null) return;
      const p = await prompt('Telefon Numarası', 'Bulan kişinin seni araması için (isteğe bağlı).', '', '+90 5xx xxx xx xx', 'tel');
      if (p === null) return;
      cmd(id, 'lost', { msg: m, phone: p });
    }
    function focus(id, zoom) {
      const d = devices[id];
      if (map && d?.lat != null) map.flyTo([d.lat, d.lon], zoom ? 16 : Math.max(map.getZoom(), 13), { duration: 0.8 });
    }
    function drawMarkers() {
      if (!map) return;
      for (const [id, d] of Object.entries(devices)) {
        if (d.lat == null) continue;
        const icon = L.divIcon({ className: '', html: `<div class="fm-pin${id === deviceId() ? ' me' : ''}${d.lost ? ' lost' : ''}"><span>${ic('device', 18)}</span><b>${d.name.replace(/[<>&]/g, '')}</b></div>`, iconSize: [44, 44], iconAnchor: [22, 22] });
        if (markers[id]) markers[id].setLatLng([d.lat, d.lon]).setIcon(icon);
        else markers[id] = L.marker([d.lat, d.lon], { icon }).addTo(map).on('click', () => { if (selected !== id) { nav.popToRoot(); setTimeout(() => detail(id), 30); } });
      }
      for (const id of Object.keys(markers)) if (!devices[id] || devices[id].lat == null) { markers[id].remove(); delete markers[id]; }
    }
    let first = true;
    async function load() {
      if (!isSignedIn()) { devices = {}; listPage.refresh(); return; }
      try {
        devices = (await call('devices')).devices || {};
        if (map || !L) msg.textContent = msg.textContent.startsWith('Harita') ? msg.textContent : '';
      } catch (e) { msg.textContent = e.message; }
      listPage.refresh();
      nav.top?.refresh?.();
      drawMarkers();
      if (first && map) {
        const pts = Object.values(devices).filter((d) => d.lat != null).map((d) => [d.lat, d.lon]);
        if (pts.length) { first = false; pts.length === 1 ? map.setView(pts[0], 14) : map.fitBounds(pts, { padding: [40, 40], maxZoom: 15 }); }
      }
    }
    (async () => {
      try {
        L = await loadLeaflet();
        map = L.map(mapEl, { zoomControl: false }).setView([39.0, 35.2], 5);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
        setTimeout(() => map.invalidateSize(), 450);
        drawMarkers();
      } catch { msg.textContent = 'Harita yüklenemedi (internet bağlantısı gerekli)'; }
      if (isSignedIn()) { await reportDevice(true); }
      load();
    })();
    let fastOn = false;
    const setFast = (v) => { if (v !== fastOn) { fastOn = v; liveFast(v); } };
    setFast(true);
    timer = setInterval(() => { if (visible) load(); }, 10000);
    const offs = [os.on('cloud:login', () => { first = true; load(); }), os.on('lostmode', load)];
    return {
      onShow: () => { visible = true; setFast(true); setTimeout(() => map?.invalidateSize(), 450); reportDevice(true).then(load); },
      onHide: () => { visible = false; setFast(false); },
      onDestroy: () => { clearInterval(timer); setFast(false); offs.forEach((f) => f()); map?.remove(); },
    };
  },
};
