import { h, store } from '../util.js';
import { ic } from '../icons.js';
import { toast } from '../ui.js';

let leafletP;
export function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  leafletP ||= new Promise((res, rej) => {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';
    document.head.append(css);
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';
    s.onload = () => res(window.L);
    s.onerror = () => { leafletP = null; rej(new Error('Leaflet yüklenemedi')); };
    document.head.append(s);
  });
  return leafletP;
}
const LAYERS = {
  standard: ['https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', '© OpenStreetMap'],
  satellite: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', '© Esri'],
  topo: ['https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', '© OpenTopoMap'],
};

export default {
  id: 'maps', name: 'Haritalar',
  mount(root, os) {
    const mapEl = h('div.mp-map');
    const input = h('input', { placeholder: 'Haritalar\'da Ara', type: 'search', enterkeyhint: 'search' });
    const results = h('div.mp-results');
    const sheetEl = h('div.mp-sheet', null, h('div.mp-grab'), h('div.mp-search', null, h('span', { html: ic('search', 18, 2.4) }), input), results);
    const ctrls = h('div.mp-ctrls', null, h('button', { html: ic('wallpaper', 20), title: 'Harita türü', onclick: () => cycleLayer() }), h('button', { html: ic('location', 20), onclick: () => locate() }));
    const msg = h('div.mp-msg');
    root.append(mapEl, ctrls, sheetEl, msg);
    root.classList.add('maps');
    let map, L, tile, layer = store.get('maps:layer', 'standard'), marker, meMarker;
    const recents = () => store.get('maps:recents', [{ name: 'Galata Kulesi', lat: 41.0256, lon: 28.9742 }, { name: 'Anıtkabir', lat: 39.9254, lon: 32.8369 }, { name: 'Efes Antik Kenti', lat: 37.9395, lon: 27.3408 }]);
    const showRecents = () => {
      results.innerHTML = '';
      results.append(h('small.mp-h', null, 'Son Aramalar'), ...recents().map((p) => resultRow(p.name, p.sub || '', p.lat, p.lon)));
    };
    const resultRow = (name, sub, lat, lon) => h('div.mp-row', { onclick: () => pick({ name, sub, lat, lon }) }, h('div.mp-pin', { html: ic('location', 14) }), h('div', null, h('b', null, name), sub && h('small', null, sub)));
    function pick(p) {
      if (!map) return;
      map.flyTo([p.lat, p.lon], 15, { duration: 1.2 });
      marker?.remove();
      marker = L.marker([p.lat, p.lon], { icon: pinIcon('#ff3b30') }).addTo(map).bindPopup(`<b>${p.name}</b>${p.sub ? '<br>' + p.sub : ''}`).openPopup();
      const r = recents().filter((x) => x.name !== p.name);
      r.unshift(p); store.set('maps:recents', r.slice(0, 8));
      sheetEl.classList.remove('up'); input.blur();
    }
    const pinIcon = (color) => L.divIcon({ className: 'mp-divpin', html: `<div style="--c:${color}"></div>`, iconSize: [30, 40], iconAnchor: [15, 38], popupAnchor: [0, -34] });
    let searchT;
    input.addEventListener('focus', () => sheetEl.classList.add('up'));
    input.addEventListener('input', () => {
      clearTimeout(searchT);
      const q = input.value.trim();
      if (!q) return showRecents();
      searchT = setTimeout(async () => {
        try {
          const r = await (await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&accept-language=tr&q=${encodeURIComponent(q)}`)).json();
          results.innerHTML = '';
          if (!r.length) results.append(h('div.mp-empty', null, 'Sonuç bulunamadı'));
          r.forEach((x) => results.append(resultRow(x.name || x.display_name.split(',')[0], x.display_name.split(',').slice(1, 4).join(',').trim(), +x.lat, +x.lon)));
        } catch { results.innerHTML = ''; results.append(h('div.mp-empty', null, 'Arama başarısız')); }
      }, 400);
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') results.querySelector('.mp-row')?.click(); });
    let sy = null;
    sheetEl.querySelector('.mp-grab').addEventListener('pointerdown', (e) => (sy = e.clientY));
    sheetEl.addEventListener('pointerup', (e) => { if (sy == null) return; if (e.clientY - sy > 30) { sheetEl.classList.remove('up'); input.blur(); } else if (sy - e.clientY > 30) sheetEl.classList.add('up'); sy = null; });
    function cycleLayer() {
      const keys = Object.keys(LAYERS);
      layer = keys[(keys.indexOf(layer) + 1) % keys.length];
      store.set('maps:layer', layer);
      setLayer();
      toast({ standard: 'Standart', satellite: 'Uydu', topo: 'Topoğrafik' }[layer]);
    }
    function setLayer() {
      tile?.remove();
      tile = L.tileLayer(LAYERS[layer][0], { maxZoom: 19, attribution: LAYERS[layer][1] }).addTo(map);
      mapEl.classList.toggle('sat', layer !== 'standard');
    }
    function locate() {
      if (!map) return;
      if (!os.settings.location) return os.ui.alert({ title: 'Konum Servisleri Kapalı', message: 'Ayarlar > Gizlilik ve Güvenlik bölümünden açabilirsiniz.' });
      navigator.geolocation?.getCurrentPosition((p) => {
        const ll = [p.coords.latitude, p.coords.longitude];
        meMarker?.remove();
        meMarker = L.circleMarker(ll, { radius: 9, color: '#fff', weight: 3, fillColor: '#0a84ff', fillOpacity: 1 }).addTo(map);
        map.flyTo(ll, 15);
      }, () => toast('Konum izni verilmedi'), { timeout: 10000 });
    }
    async function init() {
      if (!os.online()) { msg.textContent = 'İnternet bağlantısı yok'; msg.classList.add('on'); return; }
      try {
        L = await loadLeaflet();
        msg.classList.remove('on');
        const v = store.get('maps:view', { c: [41.015, 28.979], z: 12 });
        map = L.map(mapEl, { zoomControl: false, attributionControl: true }).setView(v.c, v.z);
        setLayer();
        map.on('moveend', () => store.set('maps:view', { c: [map.getCenter().lat, map.getCenter().lng], z: map.getZoom() }));
        map.on('click', () => { sheetEl.classList.remove('up'); input.blur(); });
        setTimeout(() => map.invalidateSize(), 450);
      } catch (e) { msg.textContent = 'Harita yüklenemedi'; msg.classList.add('on'); }
    }
    showRecents();
    init();
    const off = os.on('settings', (k) => { if (['airplane', 'wifi', 'cellular'].includes(k) && !map && os.online()) init(); });
    return { onShow: () => setTimeout(() => map?.invalidateSize(), 450), onDestroy: () => { off(); map?.remove(); } };
  },
};
