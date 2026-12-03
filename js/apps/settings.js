import { h, store, idb, readFileAsDataURL, downscaleImage } from '../util.js';
import { ic } from '../icons.js';
import { Nav, group, row, sw, range, seg, prompt, confirm, alert, toast, modal } from '../ui.js';

const NETWORKS = [['ElmaNet 5G', 4, true], ['Kafe_Misafir', 3, false], ['TurkNet_8F2A', 3, true], ['Superonline_X7', 2, true], ['Komşu WiFi', 1, true]];
const BT = [['Elma Kulaklık Pro', 'headphones'], ['Akıllı Saat', 'watch'], ['Araç Ses Sistemi', 'car'], ['Kablosuz Hoparlör', 'speaker']];
const RINGTONES = { Radar: [[880, 1175], 0.12], Yansıma: [[659, 988], 0.2], Kristal: [[1319, 1568], 0.1], Sabah: [[523, 659, 784], 0.25], Klasik: [[440, 554], 0.3] };
const ENGINES = { google: 'Google', bing: 'Bing', duckduckgo: 'DuckDuckGo', wikipedia: 'Vikipedi', yandex: 'Yandex' };

export default {
  id: 'settings', name: 'Ayarlar',
  quickActions: [{ label: 'Wi-Fi', icon: 'wifi', args: { page: 'wifi' } }, { label: 'Pil', icon: 'battery', args: { page: 'battery' } }, { label: 'Duvar Kağıdı', icon: 'wallpaper', args: { page: 'wallpaper' } }],
  mount(root, os, args) {
    const S = os.settings;
    const nav = new Nav(root);
    const tog = (key, after) => sw(S[key], (v) => { os.set(key, v); after?.(v); });
    let q = '';

    const P = {};
    const initials = (n) => n.split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase();
    const entries = () => [
      [
        { id: 'airplane', icon: 'plane', bg: '#ff9500', title: 'Uçak Modu', right: () => tog('airplane', () => rootPage.refresh()) },
        { id: 'wifi', icon: 'wifi', bg: '#007aff', title: 'Wi-Fi', value: () => (S.wifi ? S.wifiNet : 'Kapalı') },
        { id: 'bluetooth', icon: 'bluetooth', bg: '#007aff', title: 'Bluetooth', value: () => (S.bluetooth ? 'Açık' : 'Kapalı') },
        { id: 'cellular', icon: 'antenna', bg: '#34c759', title: 'Hücresel', value: () => (S.airplane ? 'Uçak Modu' : S.cellular ? '' : 'Kapalı') },
        { id: 'hotspot', icon: 'globe', bg: '#34c759', title: 'Kişisel Erişim Noktası', value: () => (S.hotspot ? 'Açık' : 'Kapalı') },
      ],
      [
        { id: 'notifications', icon: 'bell', bg: '#ff3b30', title: 'Bildirimler' },
        { id: 'sounds', icon: 'speaker', bg: '#ff2d55', title: 'Sesler ve Dokunuş' },
        { id: 'focus', icon: 'moon', bg: '#5856d6', title: 'Odak', value: () => (S.dnd ? 'Rahatsız Etme' : '') },
      ],
      [
        { id: 'general', icon: 'gear', bg: '#8e8e93', title: 'Genel' },
        { id: 'display', icon: 'aA', bg: '#007aff', title: 'Ekran ve Parlaklık' },
        { id: 'wallpaper', icon: 'wallpaper', bg: '#30b0c7', title: 'Duvar Kağıdı' },
        { id: 'homescreen', icon: 'grid', bg: '#5856d6', title: 'Ana Ekran' },
        { id: 'passcode', icon: 'lock', bg: '#ff3b30', title: 'Parola' },
        { id: 'battery', icon: 'battery', bg: '#34c759', title: 'Pil' },
        { id: 'privacy', icon: 'hand', bg: '#007aff', title: 'Gizlilik ve Güvenlik' },
      ],
      [
        { id: 'cloudS', icon: 'download', bg: '#30b0c7', title: 'ElmaCloud', value: () => (os.cloud?.auth() ? 'Açık' : 'Kapalı') },
        { id: 'safari', icon: 'globe', bg: '#007aff', title: 'Safari' },
        { id: 'messagesS', icon: 'bubble', bg: '#34c759', title: 'Mesajlar' },
        { id: 'photosS', icon: 'photo', bg: '#ff9500', title: 'Fotoğraflar' },
      ],
    ];
    const toRow = (e) => row({ icon: e.icon, iconBg: e.bg, title: e.title, value: e.value?.() || null, right: e.right?.(), chevron: !e.right, onClick: e.right ? null : () => open(e.id) });
    const rootPage = nav.push({
      title: 'Ayarlar',
      search: { placeholder: 'Ara', onInput: (v) => { q = v.toLocaleLowerCase('tr'); rootPage.refresh(); } },
      render() {
        if (q) {
          const m = entries().flat().filter((e) => e.title.toLocaleLowerCase('tr').includes(q));
          return m.length ? group('', m.map(toRow)) : h('div.empty-state', null, 'Sonuç yok');
        }
        return h('div', null,
          group('', [h('div.row.tap.st-profile', { onclick: () => os.openApp('cloud') }, h('div.avatar', { style: { width: '60px', height: '60px', fontSize: '24px', marginLeft: '-2px' } }, initials(S.userName)), h('div.r-main', null, h('div.r-t', null, h('span', { style: { fontSize: '20px' } }, S.userName), h('small', null, os.cloud?.auth() ? 'ElmaCloud · @' + os.cloud.auth().user : 'ElmaCloud\'a giriş yap')), h('span.chev', { html: ic('chevronRight', 16, 2.6) })))]),
          ...entries().map((g) => group('', g.map(toRow))));
      },
    });

    function open(id) { (P[id] || (() => toast('Yakında')))(); }

    P.cloudS = () => os.openApp('cloud');
    P.profile = () => nav.push({
      title: 'Elma Kimliği', large: false,
      render: () => h('div', null,
        h('div.st-hero', null, h('div.avatar', { style: { width: '90px', height: '90px', fontSize: '36px' } }, initials(S.userName)), h('h2', null, S.userName), h('small', null, 'kullanici@elmaos.web')),
        group('', [row({ title: 'Ad', value: S.userName, chevron: true, onClick: async () => { const v = await prompt('Adınız', '', S.userName); if (v?.trim()) os.set('userName', v.trim()); nav.top.refresh(); } }),
          row({ title: 'Cihaz Adı', value: S.deviceName, chevron: true, onClick: async () => { const v = await prompt('Cihaz Adı', '', S.deviceName); if (v?.trim()) os.set('deviceName', v.trim()); nav.top.refresh(); } })]),
        group('', [row({ title: 'Oturumu Kapat', cls: 'danger center', onClick: () => toast('Bu bir simülasyondur 🙂') })])),
    });

    P.wifi = () => {
      const page = nav.push({
        title: 'Wi-Fi',
        render: () => h('div', null,
          group('', [row({ title: 'Wi-Fi', right: sw(S.wifi, (v) => { os.set('wifi', v); page.refresh(); }) }),
            S.wifi && row({ html: `<span style="display:flex;align-items:center;gap:8px"><span style="color:var(--tint)">${ic('check', 18, 2.8)}</span>${S.wifiNet}</span>`, right: h('span', { style: { display: 'flex', gap: '8px', alignItems: 'center' }, html: ic('lock', 15) + ic('wifi', 18) + `<span style="color:var(--tint)">${ic('info', 22)}</span>` }) })], S.wifi ? '' : 'Wi-Fi kapalıyken konum doğruluğu düşer.'),
          S.wifi && group('Ağlar', NETWORKS.filter(([n]) => n !== S.wifiNet).map(([n, , lockd]) => row({ title: n, right: h('span', { style: { display: 'flex', gap: '8px', alignItems: 'center' }, html: (lockd ? ic('lock', 15) : '') + ic('wifi', 18) }), onClick: async () => {
            if (lockd) {
              const r = await alert({ title: `"${n}" için parolayı girin`, input: { type: 'password', placeholder: 'Parola' }, buttons: [{ text: 'Vazgeç' }, { text: 'Katıl', bold: true }] });
              if (r.index !== 1) return;
              if ((r.value || '').length < 8) return alert({ title: 'Yanlış parola', message: `"${n}" ağına katılınamadı.` });
            }
            os.set('wifiNet', n); toast(n + ' ağına bağlanıldı'); page.refresh();
          } }))),
          S.wifi && group('', [row({ title: 'Ağlara Katılmayı Sor', value: 'Bildir', chevron: true }), row({ title: 'Erişim Noktasına Otomatik Katıl', value: 'Katılmayı Sor', chevron: true })])),
      });
    };
    P.bluetooth = () => {
      const conn = store.get('bt:conn', {});
      const page = nav.push({
        title: 'Bluetooth',
        render: () => h('div', null,
          group('', [row({ title: 'Bluetooth', right: sw(S.bluetooth, (v) => { os.set('bluetooth', v); page.refresh(); }) })], `Bu telefon şu anda "${S.deviceName}" olarak bulunabilir.`),
          S.bluetooth && group('Aygıtlarım', BT.map(([n]) => row({ title: n, value: conn[n] ? 'Bağlı' : 'Bağlı Değil', right: h('span', { style: { color: 'var(--tint)' }, html: ic('info', 22) }), onClick: () => { conn[n] = !conn[n]; store.set('bt:conn', conn); toast(conn[n] ? n + ' bağlandı' : n + ' bağlantısı kesildi'); page.refresh(); } })))),
      });
    };
    P.cellular = () => {
      const page = nav.push({
        title: 'Hücresel',
        render: () => h('div', null,
          group('', [row({ title: 'Hücresel Veri', right: sw(S.cellular, (v) => { os.set('cellular', v); page.refresh(); }) }), row({ title: 'Hücresel Veri Seçenekleri', value: 'Dolaşım Kapalı', chevron: true }), row({ title: 'Ses ve Veri', value: '5G Otomatik', chevron: true })], S.airplane ? 'Uçak Modu açık.' : ''),
          group('Geçerli Dönem', [row({ title: 'Kullanılan', value: '12,4 GB' }), row({ title: 'Dolaşımda', value: '0 bayt' })])),
      });
    };
    P.hotspot = () => {
      const page = nav.push({
        title: 'Kişisel Erişim Noktası',
        render: () => h('div', null, group('', [row({ title: 'Başkalarının Katılmasına İzin Ver', right: sw(S.hotspot, (v) => os.set('hotspot', v)) }), row({ title: 'Wi-Fi Parolası', value: 'elma1234', chevron: true })], `Diğer aygıtlar "${S.deviceName}" ağını arayabilir.`)),
      });
    };
    P.notifications = () => nav.push({
      title: 'Bildirimler',
      render: () => h('div', null,
        group('', [row({ title: 'Bildirimlere İzin Ver', right: tog('notifications') }), row({ title: 'Önizlemeleri Göster', sub: 'Kilitliyken gizlenebilir', right: tog('previews') })]),
        group('Bildirim Stili', Object.values(os.apps).filter((a) => !a.hidden).sort((a, b) => a.name.localeCompare(b.name, 'tr')).map((a) => row({ html: '', title: a.name, sub: 'Anlık İletiler, Sesler, Kilit Ekranı', icon: '', right: null }))),
        group('', [row({ title: 'Tüm Bildirimleri Temizle', cls: 'danger', onClick: () => { os.clearNotifications(); toast('Bildirimler temizlendi'); } })])),
    });
    P.sounds = () => {
      const page = nav.push({
        title: 'Sesler ve Dokunuş',
        render: () => h('div', null,
          group('Zil ve Uyarılar', [h('div.row', null, h('div.r-main', null, h('span', { html: ic('speakerOff', 20), style: { color: 'var(--label2)' } }), range(S.volume, (v) => os.set('volume', v)), h('span', { html: ic('speaker', 20), style: { color: 'var(--label2)' } })))]),
          group('', [row({ title: 'Sessiz Mod', right: tog('silent') }), row({ title: 'Klavye Tıklamaları', right: tog('keyClicks') })], 'Sessiz mod, yan taraftaki eylem tuşuyla da açılıp kapatılabilir.'),
          group('Zil Sesi', Object.keys(RINGTONES).map((n) => row({ title: n, check: S.ringtone === n, onClick: () => { os.set('ringtone', n); const [f, d] = RINGTONES[n]; for (let i = 0; i < 3; i++) os.sfx(f, d, { when: i * (d + 0.08), force: true }); page.refresh(); } })))),
      });
    };
    P.focus = () => nav.push({ title: 'Odak', render: () => h('div', null, group('', [row({ icon: 'moon', iconBg: '#5856d6', title: 'Rahatsız Etme', right: tog('dnd') })], 'Rahatsız Etme açıkken bildirimler sessize alınır ve anlık ileti gösterilmez; Bildirim Merkezi\'nde görünmeye devam eder.')) });

    P.general = () => nav.push({
      title: 'Genel',
      render: () => h('div', null,
        group('', [row({ title: 'Hakkında', chevron: true, onClick: P.about }), row({ title: 'Yazılım Güncelleme', chevron: true, onClick: () => nav.push({ title: 'Yazılım Güncelleme', large: false, content: h('div.empty-state', null, h('div', { html: ic('gear', 60), style: { display: 'grid', placeItems: 'center', color: 'var(--gray)', marginBottom: '14px' } }), h('b', null, 'elmaOS 1.0'), 'elmaOS güncel.') }) })]),
        group('', [row({ title: 'Tarih ve Saat', chevron: true, onClick: P.datetime }), row({ title: 'Dil ve Bölge', value: 'Türkçe', chevron: true, onClick: () => toast('Şimdilik yalnızca Türkçe') }), row({ title: 'Klavye', value: 'Sistem', chevron: true, onClick: () => toast('Cihazınızın klavyesi kullanılır') })]),
        group('', [row({ title: 'Aktar veya Sıfırla', chevron: true, onClick: P.reset })])),
    });
    P.about = async () => {
      let est = null;
      try { est = await navigator.storage?.estimate(); } catch {}
      const photos = await idb.all('photos').catch(() => []);
      const used = est ? est.usage : os.store.size();
      const fmtB = (b) => (b > 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b > 1e6 ? (b / 1e6).toFixed(1) + ' MB' : (b / 1e3).toFixed(0) + ' KB');
      nav.push({
        title: 'Hakkında', large: false, backTitle: 'Genel',
        render: () => h('div', { style: { paddingTop: '8px' } },
          group('', [row({ title: 'Ad', value: S.deviceName, chevron: true, onClick: async () => { const v = await prompt('Cihaz Adı', '', S.deviceName); if (v?.trim()) { os.set('deviceName', v.trim()); nav.top.refresh(); } } }),
            row({ title: 'elmaOS Sürümü', value: '1.0' }), row({ title: 'Model Adı', value: 'Elma Telefon Web' }), row({ title: 'Model Numarası', value: 'EW-' + (screen.width || 393) + 'X' }),
            row({ title: 'Ekran', value: `${root.offsetWidth} × ${root.offsetHeight}` }), row({ title: 'Tarayıcı', value: (navigator.userAgent.match(/(Firefox|Edg|OPR|Chrome|Safari)\/[\d.]+/) || ['Bilinmiyor'])[0].replace('/', ' ').replace(/\.[\d.]+$/, '') })]),
          group('', [row({ title: 'Uygulamalar', value: String(Object.keys(os.apps).length) }), row({ title: 'Fotoğraflar', value: String(photos.length) }), row({ title: 'Notlar', value: String((store.get('notes', []) || []).length) }),
            row({ title: 'Kullanılan Alan', value: fmtB(used) }), row({ title: 'Kapasite', value: est?.quota ? fmtB(est.quota) : '—' })])),
      });
    };
    P.datetime = () => nav.push({ title: 'Tarih ve Saat', large: false, backTitle: 'Genel', render: () => h('div', { style: { paddingTop: '8px' } }, group('', [row({ title: '24 Saat Biçimi', right: tog('h24') }), row({ title: 'Otomatik Olarak Ayarla', right: sw(true, () => toast('Saat cihazınızdan alınır')) }), row({ title: 'Saat Dilimi', value: Intl.DateTimeFormat().resolvedOptions().timeZone })])) });
    P.reset = () => nav.push({
      title: 'Aktar veya Sıfırla', large: false, backTitle: 'Genel',
      render: () => h('div', { style: { paddingTop: '8px' } },
        group('', [row({ title: 'Tüm Ayarları Sıfırla', cls: 'tint', onClick: async () => { if (await confirm('Tüm ayarlar sıfırlansın mı?', 'Verileriniz silinmez.', 'Sıfırla', true)) { os.store.del('settings'); location.reload(); } } }),
          row({ title: 'Ana Ekran Düzenini Sıfırla', cls: 'tint', onClick: async () => { if (await confirm('Ana Ekran sıfırlansın mı?', '', 'Sıfırla')) { os.setLayoutDefault(); toast('Ana Ekran sıfırlandı'); } } })]),
        group('', [row({ title: 'Tüm İçeriği ve Ayarları Sil', cls: 'danger', onClick: async () => {
          if (!(await confirm('Bu telefon silinsin mi?', 'Tüm fotoğraflar, notlar, mesajlar ve ayarlar kalıcı olarak silinecek.', 'Telefonu Sil', true))) return;
          os.store.clearAll();
          await Promise.all(['photos', 'memos', 'blobs'].map((s) => idb.clear(s).catch(() => {})));
          location.reload();
        } })])),
    });

    P.display = () => {
      const page = nav.push({
        title: 'Ekran ve Parlaklık',
        render: () => {
          const dark = S.appearance === 'dark' || (S.appearance === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
          const card = (mode, label) => h('button.st-appear' + ((mode === 'dark') === dark ? '.on' : ''), { onclick: () => { os.set('appearance', mode); page.refresh(); } },
            h('div.st-mini.' + mode, { 'data-wall': '' }, h('i'), h('i'), h('i')), h('span', null, label), h('span.st-radio', { html: (mode === 'dark') === dark ? ic('check', 14, 3) : '' }));
          const el = h('div', null,
            group('Görünüm', [h('div.st-appear-row', null, card('light', 'Açık'), card('dark', 'Koyu')), row({ title: 'Otomatik', sub: 'Cihazınızın temasını izler', right: sw(S.appearance === 'auto', (v) => { os.set('appearance', v ? 'auto' : dark ? 'dark' : 'light'); page.refresh(); }) })]),
            group('Parlaklık', [h('div.row', null, h('div.r-main', null, h('span', { html: ic('sun', 16), style: { color: 'var(--label2)' } }), range(S.brightness, (v) => os.set('brightness', Math.max(0.1, v))), h('span', { html: ic('sun', 24), style: { color: 'var(--label2)' } })))]),
            group('', [row({ title: 'Otomatik Kilit', value: S.autoLock === 0 ? 'Asla' : S.autoLock < 1 ? '30 saniye' : S.autoLock + ' dakika', chevron: true, onClick: P.autolock })]),
            group('Metin', [h('div.row', null, h('div.r-main', null, h('span', { style: { fontSize: '13px' } }, 'A'), range(S.textScale, (v) => os.set('textScale', v), { min: 0.85, max: 1.3, step: 0.05 }), h('span', { style: { fontSize: '22px' } }, 'A'))), row({ title: 'Kalın Metin', right: tog('boldText') })]));
          setTimeout(() => os.emit('wallrefresh'), 0);
          return el;
        },
      });
    };
    P.autolock = () => {
      const page = nav.push({ title: 'Otomatik Kilit', large: false, backTitle: 'Geri', render: () => h('div', { style: { paddingTop: '8px' } }, group('', [[0.5, '30 saniye'], [1, '1 dakika'], [2, '2 dakika'], [3, '3 dakika'], [5, '5 dakika'], [0, 'Asla']].map(([v, l]) => row({ title: l, check: S.autoLock === v, onClick: () => { os.set('autoLock', v); page.refresh(); } })))) });
    };
    P.wallpaper = () => {
      const fileIn = h('input', { type: 'file', accept: 'image/*', style: { display: 'none' } });
      fileIn.addEventListener('change', async () => {
        const f = fileIn.files[0]; if (!f) return;
        const data = await downscaleImage(await readFileAsDataURL(f), 1200, 0.85);
        await os.setCustomWallpaper(data); toast('Duvar kağıdı ayarlandı'); page.refresh();
      });
      const page = nav.push({
        title: 'Duvar Kağıdı',
        render: () => h('div', null,
          h('div.st-walls', null, Object.keys(os.WALLPAPERS).map((k) => h('button.st-wall' + (S.wallpaper === k ? '.on' : ''), { onclick: () => { os.set('wallpaper', k); page.refresh(); } }, h('div.st-wprev', { style: { background: os.WALLPAPERS[k] } }, h('span', null, '09:41')), h('small', null, os.WALLPAPER_NAMES[k])))),
          group('', [row({ icon: 'photo', iconBg: '#ff9500', title: 'Fotoğraflar\'dan Seç', chevron: true, onClick: pickFromPhotos }), row({ icon: 'folder', iconBg: '#007aff', title: 'Dosyadan Yükle', chevron: true, onClick: () => fileIn.click() }), fileIn], S.wallpaper === 'custom' ? 'Şu anda kendi fotoğrafınız kullanılıyor.' : '')),
      });
      async function pickFromPhotos() {
        const photos = (await idb.all('photos').catch(() => [])).sort((a, b) => b.ts - a.ts);
        if (!photos.length) return alert({ title: 'Fotoğraf yok', message: 'Önce Kamera ile bir fotoğraf çekin.' });
        const m = modal({ title: 'Fotoğraf Seç', left: { text: 'Vazgeç' }, content: h('div.ph-grid', null, photos.map((p) => h('img', { src: p.data, onclick: async () => { m.close(); await os.setCustomWallpaper(await downscaleImage(p.data, 1200)); toast('Duvar kağıdı ayarlandı'); page.refresh(); } }))) });
      }
    };
    P.homescreen = () => nav.push({ title: 'Ana Ekran', render: () => h('div', null, group('', [row({ title: 'Ana Ekranı Düzenle', cls: 'tint', onClick: () => { os.goHome(); toast('Bir simgeye basılı tutun ve "Ana Ekranı Düzenle"yi seçin', 3000); } }), row({ title: 'Düzeni Sıfırla', cls: 'tint', onClick: () => { os.setLayoutDefault(); toast('Ana Ekran sıfırlandı'); } })], 'Simgeleri sürükleyerek yer değiştirebilir, kenara sürükleyerek başka sayfaya taşıyabilirsiniz.')) });
    P.battery = () => {
      const b = os.battery;
      nav.push({
        title: 'Pil',
        render: () => {
          const bars = h('div.st-bars', null, Array.from({ length: 24 }, (_, i) => h('i', { style: { height: 10 + Math.abs(Math.sin(i * 1.7 + 1) * 60) + '%' } })));
          return h('div', null,
            group('', [row({ title: 'Pil Yüzdesi', right: tog('batteryPct') }), row({ title: 'Düşük Güç Modu', right: tog('lowPower') })], 'Düşük Güç Modu, pil şarj olana kadar arka plan etkinliğini azaltır.'),
            group('Pil Seviyesi', [h('div.st-batt', null, h('div.st-batt-big', null, Math.round(b.level * 100) + '%'), h('div', null, b.charging ? 'Şarj oluyor' : b.real ? 'Cihaz pili' : 'Simüle edilmiş pil'), bars)]),
            group('', [row({ title: 'Pil Sağlığı ve Şarj', value: '%100', chevron: true })]));
        },
      });
    };
    P.privacy = () => nav.push({
      title: 'Gizlilik ve Güvenlik',
      render: () => h('div', null,
        group('', [row({ icon: 'location', iconBg: '#007aff', title: 'Konum Servisleri', right: tog('location') })], 'Hava Durumu ve Haritalar, konumunuzu yalnızca izin verirseniz kullanır.'),
        group('', [row({ icon: 'camera', iconBg: '#8e8e93', title: 'Kamera', value: 'Tarayıcı izni' }), row({ icon: 'mic', iconBg: '#ff9500', title: 'Mikrofon', value: 'Tarayıcı izni' })], 'Tüm verileriniz yalnızca bu tarayıcıda saklanır; hiçbir sunucuya gönderilmez.')),
    });
    P.passcode = () => {
      const page = nav.push({
        title: 'Parola',
        render: () => h('div', null,
          group('', S.passcode ? [row({ title: 'Parolayı Kapat', cls: 'tint', onClick: async () => { if (await verify()) { os.set('passcode', null); toast('Parola kapatıldı'); page.refresh(); } } }), row({ title: 'Parolayı Değiştir', cls: 'tint', onClick: async () => { if (await verify()) { await setNew(); page.refresh(); } } })]
            : [row({ title: 'Parolayı Aç', cls: 'tint', onClick: async () => { await setNew(); page.refresh(); } })], 'Parola, kilit ekranını açarken sorulur. Unutursanız "Genel > Aktar veya Sıfırla" ile sıfırlayabilirsiniz.'),
          group('', [row({ title: 'Parola İste', value: 'Hemen' })])),
      });
    };
    function pcEntry(title, len) {
      return new Promise((res) => {
        let v = '';
        const dots = h('div.spc-dots');
        const draw = () => { dots.innerHTML = ''; for (let i = 0; i < len; i++) dots.append(h('i' + (i < v.length ? '.on' : ''))); };
        const sub = h('p', null, '');
        let m;
        const press = (d) => {
          if (d === 'del') v = v.slice(0, -1); else if (v.length < len) v += d;
          draw();
          if (v.length === len) setTimeout(() => { m.close(); document.removeEventListener('keydown', kd); res(v); }, 150);
        };
        const kd = (e) => { if (/^\d$/.test(e.key)) press(e.key); if (e.key === 'Backspace') press('del'); };
        document.addEventListener('keydown', kd);
        m = modal({ title: 'Parola', left: { text: 'Vazgeç', onClick: (close) => { close(); document.removeEventListener('keydown', kd); res(null); } },
          content: h('div.spc', null, h('h3', null, title), sub, dots, h('div.spc-pad', null, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((k) => (k ? h('button', { onclick: () => press(k), html: k === 'del' ? ic('chevronLeft', 24) : k }) : h('span'))))) });
        draw();
      });
    }
    async function verify() {
      const v = await pcEntry('Parolanızı girin', S.passcode.length);
      if (v == null) return false;
      if (v !== S.passcode) { alert({ title: 'Yanlış parola' }); return false; }
      return true;
    }
    async function setNew() {
      const r = await alert({ title: 'Parola Uzunluğu', buttons: [{ text: '4 Haneli' }, { text: '6 Haneli', bold: true }] });
      const len = r.index === 0 ? 4 : 6;
      const a = await pcEntry('Bir parola girin', len);
      if (a == null) return;
      const b = await pcEntry('Parolayı doğrulayın', len);
      if (b == null) return;
      if (a !== b) return alert({ title: 'Parolalar eşleşmedi', message: 'Lütfen tekrar deneyin.' });
      os.set('passcode', a);
      toast('Parola ayarlandı 🔒');
    }
    P.safari = () => {
      const page = nav.push({
        title: 'Safari',
        render: () => h('div', null,
          group('Arama', Object.entries(ENGINES).map(([k, n]) => row({ title: n, check: S.searchEngine === k, onClick: () => { os.set('searchEngine', k); page.refresh(); } }))),
          group('Gizlilik ve Güvenlik', [row({ title: 'Geçmişi ve Web Sitesi Verilerini Sil', cls: 'tint', onClick: async () => { if (await confirm('Geçmiş silinsin mi?', 'Geçmiş, sekmeler ve sık ziyaret edilenler silinecek.', 'Sil', true)) { store.del('safari:history'); store.del('safari:tabs'); os.emit('safari:clear'); toast('Geçmiş silindi'); } } })],
            'Bazı web siteleri başka sayfalara gömülmeyi engeller; bu sitelerde "Yeni sekmede aç" seçeneğini kullanabilirsiniz.')),
      });
    };
    P.messagesS = () => nav.push({ title: 'Mesajlar', render: () => h('div', null, group('', [row({ title: 'Tüm Mesajları Sil', cls: 'danger', onClick: async () => { if (await confirm('Tüm mesajlar silinsin mi?', '', 'Sil', true)) { store.set('messages', {}); os.setBadge('messages', 0); toast('Mesajlar silindi'); } } })])) });
    P.photosS = () => nav.push({ title: 'Fotoğraflar', render: () => h('div', null, group('', [row({ title: 'Tüm Fotoğrafları Sil', cls: 'danger', onClick: async () => { if (await confirm('Tüm fotoğraflar silinsin mi?', 'Bu işlem geri alınamaz.', 'Sil', true)) { await idb.clear('photos'); store.del('photos:seeded'); os.emit('photos'); toast('Fotoğraflar silindi'); } } })])) });

    const handle = (a) => { if (a?.page) { nav.popToRoot(); setTimeout(() => open(a.page), 30); } };
    handle(args);
    const off = os.on('settings', () => { if (nav.top === rootPage) rootPage.refresh(); });
    const off2 = os.on('wallrefresh', () => { const bg = os.WALLPAPERS[S.wallpaper] ? os.WALLPAPERS[S.wallpaper] : null; root.querySelectorAll('.st-mini').forEach((el) => (el.style.background = bg || document.getElementById('wallpaper').style.background)); });
    return { onArgs: handle, onShow: () => nav.top.refresh(), onDestroy: () => { off(); off2(); } };
  },
};
