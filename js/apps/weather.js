import { h, store, pad, TR_DAYS_SHORT } from '../util.js';
import { ic } from '../icons.js';
import { modal, group, row, toast, searchField } from '../ui.js';

const WMO = {
  0: ['Açık', '☀️', '🌙'], 1: ['Çoğunlukla Açık', '🌤️', '🌙'], 2: ['Parçalı Bulutlu', '⛅', '☁️'], 3: ['Kapalı', '☁️', '☁️'],
  45: ['Sisli', '🌫️', '🌫️'], 48: ['Kırağılı Sis', '🌫️', '🌫️'], 51: ['Hafif Çisenti', '🌦️', '🌧️'], 53: ['Çisenti', '🌦️', '🌧️'], 55: ['Yoğun Çisenti', '🌧️', '🌧️'],
  56: ['Donan Çisenti', '🌧️', '🌧️'], 57: ['Donan Çisenti', '🌧️', '🌧️'], 61: ['Hafif Yağmur', '🌦️', '🌧️'], 63: ['Yağmurlu', '🌧️', '🌧️'], 65: ['Şiddetli Yağmur', '🌧️', '🌧️'],
  66: ['Donan Yağmur', '🌧️', '🌧️'], 67: ['Donan Yağmur', '🌧️', '🌧️'], 71: ['Hafif Kar', '🌨️', '🌨️'], 73: ['Karlı', '❄️', '❄️'], 75: ['Yoğun Kar', '❄️', '❄️'], 77: ['Kar Taneleri', '🌨️', '🌨️'],
  80: ['Sağanak', '🌦️', '🌧️'], 81: ['Sağanak', '🌧️', '🌧️'], 82: ['Şiddetli Sağanak', '⛈️', '⛈️'], 85: ['Kar Sağanağı', '🌨️', '🌨️'], 86: ['Kar Sağanağı', '🌨️', '🌨️'],
  95: ['Gök Gürültülü', '⛈️', '⛈️'], 96: ['Dolu ve Fırtına', '⛈️', '⛈️'], 99: ['Dolu ve Fırtına', '⛈️', '⛈️'],
};
const cond = (c, day = 1) => { const w = WMO[c] || ['—', '🌡️', '🌡️']; return { text: w[0], icon: day ? w[1] : w[2] }; };
function bgFor(code, day) {
  if (!day) return 'linear-gradient(180deg,#0b1026 0%,#1c2541 60%,#3a506b 100%)';
  if (code >= 95) return 'linear-gradient(180deg,#2c3e50 0%,#4b5d6b 100%)';
  if (code >= 51) return 'linear-gradient(180deg,#4b6a88 0%,#7f97ad 100%)';
  if (code >= 45 || code === 3) return 'linear-gradient(180deg,#6b7f95 0%,#a1b0c0 100%)';
  return 'linear-gradient(180deg,#2f80d1 0%,#56a8f0 55%,#8cc8f7 100%)';
}
const DEFAULT_CITY = { name: 'İstanbul', lat: 41.0082, lon: 28.9784, country: 'Türkiye' };
const API = (c) => `https://api.open-meteo.com/v1/forecast?latitude=${c.lat}&longitude=${c.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day,pressure_msl&hourly=temperature_2m,weather_code,is_day,precipitation_probability&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max&timezone=auto&forecast_days=10`;

async function fetchCity(c) {
  const key = 'weather:cache:' + c.lat.toFixed(2) + ',' + c.lon.toFixed(2);
  const cached = store.get(key, null);
  if (cached && Date.now() - cached.ts < 15 * 60e3) return cached.data;
  const r = await fetch(API(c));
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const data = await r.json();
  store.set(key, { ts: Date.now(), data });
  return data;
}
function cachedCity(c) { return store.get('weather:cache:' + c.lat.toFixed(2) + ',' + c.lon.toFixed(2), null)?.data; }
function updateWidget(os, c, d) {
  const cc = cond(d.current.weather_code, d.current.is_day);
  store.set('weather:widget', { city: c.name, temp: Math.round(d.current.temperature_2m), cond: cc.text, icon: cc.icon, hi: Math.round(d.daily.temperature_2m_max[0]), lo: Math.round(d.daily.temperature_2m_min[0]), bg: bgFor(d.current.weather_code, d.current.is_day) });
  os.emit('widgets');
}

export default {
  id: 'weather', name: 'Hava Durumu', short: 'Hava', statusBar: 'light',
  service(os) {
    const refresh = async () => {
      if (!os.online()) return;
      const c = (store.get('weather:cities', null) || [DEFAULT_CITY])[0];
      try { updateWidget(os, c, await fetchCity(c)); } catch {}
    };
    refresh();
    setInterval(refresh, 20 * 60e3);
  },
  mount(root, os) {
    let cities = store.get('weather:cities', null) || [DEFAULT_CITY];
    let idx = 0;
    const saveCities = () => store.set('weather:cities', cities);
    const main = h('div.wx-main');
    const dots = h('div.wx-dots');
    root.append(main, h('div.wx-bar', null, h('button', { html: ic('location', 20), onclick: () => locate() }), dots, h('button', { html: ic('list', 24), onclick: () => cityList() })));
    root.classList.add('weather');
    let sx = null;
    main.addEventListener('pointerdown', (e) => (sx = e.clientX));
    main.addEventListener('pointerup', (e) => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (dx < -60 && idx < cities.length - 1) { idx++; load(); } else if (dx > 60 && idx > 0) { idx--; load(); } });

    async function load() {
      const c = cities[idx];
      dots.innerHTML = '';
      cities.forEach((_, i) => dots.append(h('i' + (i === idx ? '.on' : ''))));
      const cached = cachedCity(c);
      if (cached) render(c, cached);
      else main.replaceChildren(h('div.wx-loading', null, h('div.wx-city', null, c.name), h('p', null, 'Yükleniyor…')));
      if (!os.online()) { if (!cached) main.replaceChildren(h('div.wx-loading', null, h('div.wx-city', null, c.name), h('p', null, 'İnternet bağlantısı yok. Hava durumu güncellenemedi.'))); return; }
      try {
        const d = await fetchCity(c);
        if (cities[idx] === c) render(c, d);
        if (idx === 0) updateWidget(os, c, d);
      } catch (e) {
        if (!cached) main.replaceChildren(h('div.wx-loading', null, h('div.wx-city', null, c.name), h('p', null, 'Veri alınamadı. Daha sonra tekrar deneyin.'), h('button.wx-retry', { onclick: load }, 'Tekrar Dene')));
      }
    }
    function render(c, d) {
      const cur = d.current, day = d.daily;
      const cc = cond(cur.weather_code, cur.is_day);
      root.style.background = bgFor(cur.weather_code, cur.is_day);
      const nowIdx = Math.max(0, d.hourly.time.findIndex((t) => t >= cur.time.slice(0, 13)));
      const hours = d.hourly.time.slice(nowIdx, nowIdx + 25).map((t, i) => {
        const j = nowIdx + i;
        return h('div.wx-hour', null, h('small', null, i === 0 ? 'Şimdi' : t.slice(11, 13)), h('span', null, cond(d.hourly.weather_code[j], d.hourly.is_day[j]).icon), d.hourly.precipitation_probability?.[j] >= 30 ? h('em', null, d.hourly.precipitation_probability[j] + '%') : null, h('b', null, Math.round(d.hourly.temperature_2m[j]) + '°'));
      });
      const gMin = Math.min(...day.temperature_2m_min), gMax = Math.max(...day.temperature_2m_max);
      const days = day.time.map((t, i) => {
        const lo = day.temperature_2m_min[i], hi = day.temperature_2m_max[i];
        const l = ((lo - gMin) / (gMax - gMin || 1)) * 100, w = ((hi - lo) / (gMax - gMin || 1)) * 100;
        return h('div.wx-day', null, h('span.wd', null, i === 0 ? 'Bugün' : TR_DAYS_SHORT[new Date(t + 'T12:00').getDay()]), h('span.wi', null, cond(day.weather_code[i]).icon), h('span.lo', null, Math.round(lo) + '°'),
          h('div.wx-range', null, h('i', { style: { left: l + '%', width: Math.max(w, 6) + '%' } }), i === 0 && h('b', { style: { left: ((cur.temperature_2m - gMin) / (gMax - gMin || 1)) * 100 + '%' } })), h('span.hi', null, Math.round(hi) + '°'));
      });
      const tile = (icon, label, val, sub) => h('div.wx-tile', null, h('small', null, icon + ' ' + label), h('b', null, val), sub && h('p', null, sub));
      main.replaceChildren(h('div.wx-scroll', null,
        h('div.wx-hero', null, h('div.wx-city', null, c.name), h('div.wx-temp', null, Math.round(cur.temperature_2m) + '°'), h('div.wx-cond', null, cc.text), h('div.wx-hl', null, `Y:${Math.round(day.temperature_2m_max[0])}°  D:${Math.round(day.temperature_2m_min[0])}°`)),
        h('div.wx-card', null, h('p.wx-sum', null, `${cc.text} bekleniyor. Rüzgâr ${Math.round(cur.wind_speed_10m)} km/sa.`), h('div.wx-hours', null, hours)),
        h('div.wx-card', null, h('small.wx-ch', null, '📅  10 GÜNLÜK TAHMİN'), days),
        h('div.wx-tiles', null,
          tile('🌡️', 'HİSSEDİLEN', Math.round(cur.apparent_temperature) + '°', Math.abs(cur.apparent_temperature - cur.temperature_2m) < 2 ? 'Gerçek sıcaklığa benzer.' : cur.apparent_temperature < cur.temperature_2m ? 'Rüzgâr nedeniyle daha soğuk hissediliyor.' : 'Nem nedeniyle daha sıcak hissediliyor.'),
          tile('💧', 'NEM', cur.relative_humidity_2m + '%', ''),
          tile('💨', 'RÜZGÂR', Math.round(cur.wind_speed_10m) + ' km/sa', ''),
          tile('☀️', 'UV İNDEKSİ', Math.round(day.uv_index_max[0]), day.uv_index_max[0] < 3 ? 'Düşük' : day.uv_index_max[0] < 6 ? 'Orta' : 'Yüksek'),
          tile('🌅', 'GÜN DOĞUMU', day.sunrise[0].slice(11, 16), 'Gün batımı: ' + day.sunset[0].slice(11, 16)),
          tile('⏱️', 'BASINÇ', Math.round(cur.pressure_msl) + ' hPa', '')),
        h('p.wx-src', null, 'Veri: Open-Meteo.com')));
    }
    function cityList() {
      const body = h('div');
      let m;
      const draw = (results) => {
        body.innerHTML = '';
        const sf = searchField('Şehir ara', async (q) => {
          if (q.length < 2) return draw();
          try {
            const r = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=8&language=tr`)).json();
            draw(r.results || []);
            const i = body.querySelector('input'); i.value = q; i.focus();
          } catch { toast('Arama başarısız'); }
        });
        body.append(sf);
        if (results) {
          body.append(group('Sonuçlar', results.length ? results.map((r) => row({ title: r.name, sub: [r.admin1, r.country].filter(Boolean).join(', '), onClick: () => { cities.push({ name: r.name, lat: r.latitude, lon: r.longitude, country: r.country }); saveCities(); idx = cities.length - 1; m.close(); load(); } })) : [row({ title: 'Sonuç bulunamadı' })]));
          return;
        }
        body.append(h('div.wx-cards', null, cities.map((c, i) => {
          const d = cachedCity(c);
          const cc = d ? cond(d.current.weather_code, d.current.is_day) : null;
          return h('div.wx-ccard', { style: { background: d ? bgFor(d.current.weather_code, d.current.is_day) : '#4a6a8a' }, onclick: () => { idx = i; m.close(); load(); } },
            h('div', null, h('b', null, c.name), h('small', null, cc ? cc.text : '—')), h('div.wx-ct', null, d ? Math.round(d.current.temperature_2m) + '°' : '--'),
            cities.length > 1 && h('button.wx-cdel', { html: ic('x', 12, 3), onclick: (e) => { e.stopPropagation(); cities.splice(i, 1); saveCities(); idx = 0; draw(); load(); } }));
        })));
      };
      m = modal({ title: 'Hava Durumu', right: { text: 'Bitti', bold: true }, content: body });
      m.el.classList.add('force-dark');
      draw();
    }
    function locate() {
      if (!os.settings.location) return os.ui.alert({ title: 'Konum Servisleri Kapalı', message: 'Ayarlar > Gizlilik ve Güvenlik bölümünden açabilirsiniz.' });
      if (!navigator.geolocation) return toast('Konum desteklenmiyor');
      toast('Konum alınıyor…');
      navigator.geolocation.getCurrentPosition((p) => {
        const c = { name: 'Konumum', lat: p.coords.latitude, lon: p.coords.longitude, here: true };
        cities = [c, ...cities.filter((x) => !x.here)];
        saveCities(); idx = 0; load();
      }, () => toast('Konum izni verilmedi'), { timeout: 10000 });
    }
    load();
    const off = os.on('settings', (k) => { if (['airplane', 'wifi', 'cellular'].includes(k)) load(); });
    return { onShow: load, onDestroy: off };
  },
};
