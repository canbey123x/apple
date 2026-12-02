import { h, store, uid, relDate } from '../util.js';
import { ic } from '../icons.js';
import { sheet, modal, group, row, seg, toast, confirm } from '../ui.js';

const ENGINES = {
  google: (q) => 'https://www.google.com/search?igu=1&q=' + encodeURIComponent(q),
  bing: (q) => 'https://www.bing.com/search?q=' + encodeURIComponent(q),
  duckduckgo: (q) => 'https://duckduckgo.com/?q=' + encodeURIComponent(q),
  wikipedia: (q) => 'https://tr.wikipedia.org/w/index.php?search=' + encodeURIComponent(q),
  yandex: (q) => 'https://yandex.com.tr/search/?text=' + encodeURIComponent(q),
};
const ENGINE_NAMES = { google: 'Google', bing: 'Bing', duckduckgo: 'DuckDuckGo', wikipedia: 'Vikipedi', yandex: 'Yandex' };
// Gömülmeyi (iframe) engellediği bilinen siteler
const BLOCKED = /(^|\.)(youtube\.com|youtu\.be|facebook\.com|instagram\.com|twitter\.com|x\.com|github\.com|reddit\.com|amazon\.[a-z.]+|linkedin\.com|netflix\.com|apple\.com|microsoft\.com|tiktok\.com|whatsapp\.com|duckduckgo\.com|yandex\.com(\.tr)?|stackoverflow\.com|twitch\.tv|spotify\.com|chatgpt\.com|openai\.com|claude\.ai|trendyol\.com|hepsiburada\.com|sahibinden\.com|eksisozluk\.com)$/i;
const DEFAULT_BM = [
  { title: 'elmaOS Rehberi', url: location.origin + location.pathname.replace(/[^/]*$/, '') + 'pages/welcome.html', color: '#7a4fe0' },
  { title: 'Vikipedi', url: 'https://tr.m.wikipedia.org/', color: '#636366' },
  { title: 'Google', url: 'https://www.google.com/webhp?igu=1', color: '#4285f4' },
  { title: 'OpenStreetMap', url: 'https://www.openstreetmap.org/export/embed.html?bbox=28.9,40.98,29.1,41.08&layer=mapnik', color: '#7ebc6f' },
  { title: 'Example', url: 'https://example.com/', color: '#ff9500' },
  { title: 'Bing', url: 'https://www.bing.com/', color: '#00a4ef' },
  { title: 'Internet Archive', url: 'https://archive.org/', color: '#333' },
  { title: 'MDN', url: 'https://developer.mozilla.org/tr/', color: '#000' },
];

function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } }
function normalize(input, engine) {
  const t = input.trim();
  if (!t) return null;
  if (/^https?:\/\//i.test(t)) return fixUrl(t);
  if (/^[\w-]+(\.[\w-]+)+(:\d+)?(\/.*)?$/.test(t) && !/\s/.test(t)) return fixUrl('https://' + t);
  if (/^localhost(:\d+)?/.test(t)) return 'http://' + t;
  return (ENGINES[engine] || ENGINES.google)(t);
}
function fixUrl(u) {
  // YouTube izleme bağlantılarını gömülebilir hale getir
  const m = u.match(/youtube\.com\/watch\?v=([\w-]{6,})/) || u.match(/youtu\.be\/([\w-]{6,})/);
  if (m) return 'https://www.youtube.com/embed/' + m[1];
  if (/^https?:\/\/(www\.)?google\.[a-z.]+\/?(\?.*)?$/.test(u)) return 'https://www.google.com/webhp?igu=1';
  if (/google\.[a-z.]+\/search\?/.test(u) && !/igu=1/.test(u)) return u + '&igu=1';
  return u;
}
function isBlocked(u) {
  if (/youtube\.com\/embed\//.test(u)) return false;
  return BLOCKED.test(host(u));
}

export default {
  id: 'safari', name: 'Safari',
  quickActions: [{ label: 'Yeni Sekme', icon: 'plus', args: { newTab: true } }, { label: 'Yer İmleri', icon: 'book', args: { bookmarks: true } }],
  mount(root, os, args) {
    const S = os.settings;
    let tabs = store.get('safari:tabs', null) || [{ id: uid(), url: null }];
    let active = Math.min(store.get('safari:active', 0), tabs.length - 1);
    let history = store.get('safari:history', []);
    let bms = store.get('safari:bookmarks', null) || DEFAULT_BM;
    const saveTabs = () => { store.set('safari:tabs', tabs.map((t) => ({ id: t.id, url: t.url, title: t.title }))); store.set('safari:active', active); };
    const saveBm = () => store.set('safari:bookmarks', bms);

    const content = h('div.sf-content');
    const prog = h('div.sf-prog', null, h('i'));
    const addrText = h('span.sf-addr-t');
    const addrInput = h('input.sf-addr-in', { type: 'url', placeholder: 'Ara veya web sitesi adı girin', enterkeyhint: 'go', autocapitalize: 'off', autocomplete: 'off', spellcheck: 'false' });
    const lockIco = h('span.sf-lock', { html: ic('lock', 12, 2.6) });
    const reloadBtn = h('button.sf-reload', { html: ic('reload', 17, 2.4), onclick: (e) => { e.stopPropagation(); reload(); } });
    const aaBtn = h('button.sf-aa', { html: ic('aA', 20, 2), onclick: (e) => { e.stopPropagation(); pageMenu(); } });
    const addr = h('div.sf-addr', { onclick: () => focusAddr() }, aaBtn, h('div.sf-addr-mid', null, lockIco, addrText), addrInput, reloadBtn);
    const cancelBtn = h('button.sf-cancel', { onclick: () => blurAddr() }, 'Vazgeç');
    const backB = h('button', { html: ic('chevronLeft', 28, 2.4), onclick: () => goBack() });
    const fwdB = h('button', { html: ic('chevronRight', 28, 2.4), onclick: () => goFwd() });
    const tabsCount = h('span.sf-tabc');
    const toolbar = h('div.sf-tools', null, backB, fwdB, h('button', { html: ic('share', 24), onclick: () => share() }), h('button', { html: ic('book', 25), onclick: () => bookmarks() }), h('button.sf-tabsbtn', { html: ic('tabs', 25), onclick: () => tabOverview() }));
    const sugg = h('div.sf-sugg');
    const bar = h('div.sf-bar', null, prog, h('div.sf-addr-row', null, addr, cancelBtn), toolbar);
    root.append(content, sugg, bar);
    root.classList.add('safari');

    // ---- Sekme görünümü ----
    function tabEl(t) {
      if (!t.el) {
        t.el = h('div.sf-tab');
        t.nav ||= { back: [], fwd: [], internal: 0 };
        content.append(t.el);
        render(t);
      }
      return t.el;
    }
    function render(t) {
      const el = t.el;
      el.innerHTML = '';
      t.frame = null;
      if (!t.url) { el.append(startPage()); return; }
      if (!os.online()) { el.append(errorPage('İnternet bağlantınız yok', S.airplane ? 'Uçak Modu açık. İnternete bağlanmak için Uçak Modu\'nu kapatın veya Wi-Fi\'ye bağlanın.' : 'Safari, internete bağlı olmadığınız için sayfayı açamıyor.', null)); return; }
      if (isBlocked(t.url)) { el.append(errorPage('Bu sayfa burada açılamıyor', `"${host(t.url)}" diğer sitelerin içinde görüntülenmeye izin vermiyor. Sayfayı gerçek tarayıcınızda açabilirsiniz.`, t.url)); return; }
      const f = h('iframe', { src: t.url, referrerpolicy: 'no-referrer-when-downgrade', allow: 'autoplay; fullscreen; geolocation; clipboard-write; encrypted-media; picture-in-picture', sandbox: 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-presentation allow-downloads' });
      t.frame = f;
      t.loads = 0;
      loading(true);
      f.addEventListener('load', () => {
        t.loads++;
        if (t.loads > 1) {
          if (t.expectHist) { t.expectHist = false; }
          else { t.nav.internal++; t.nav.back.push({ internal: true }); t.nav.fwd = []; }
        }
        try { const d = f.contentDocument; if (d) { t.title = d.title || host(t.url); const u = f.contentWindow.location.href; if (u && u !== 'about:blank') t.url = u; } } catch { t.title = host(t.url); }
        loading(false);
        if (t === tabs[active]) updateBar();
        saveTabs();
      });
      el.append(f);
    }
    function startPage() {
      const fav = h('div.sf-favs', null, bms.slice(0, 12).map((b) => h('button.sf-fav', { onclick: () => go(b.url) }, h('div.sf-favi', { style: { background: b.color || '#8e8e93' } }, (b.title || host(b.url))[0].toUpperCase()), h('small', null, b.title || host(b.url)))));
      const freq = {};
      history.forEach((x) => { const k = host(x.url); freq[k] = freq[k] || { n: 0, url: x.url, title: x.title }; freq[k].n++; });
      const top = Object.values(freq).sort((a, b) => b.n - a.n).slice(0, 4);
      return h('div.sf-start', null,
        h('h2', null, 'Favoriler'), fav,
        top.length > 0 && h('h2', null, 'Sık Ziyaret Edilenler'),
        top.length > 0 && h('div.sf-favs', null, top.map((x) => h('button.sf-fav', { onclick: () => go(x.url) }, h('div.sf-favi', { style: { background: '#8e8e93' } }, host(x.url)[0].toUpperCase()), h('small', null, host(x.url))))),
        h('h2', null, 'Gizlilik Raporu'),
        h('div.sf-privacy', null, h('span', { html: ic('shield', 26) }), h('div', null, h('b', null, `Son yedi günde ${Math.max(3, history.length * 2)} izleyicinin profilinizi çıkarması engellendi.`))),
        h('p.sf-note', null, 'İpucu: Bazı siteler başka sayfaların içine gömülmeye izin vermez. Böyle bir sayfa boş görünürse ', h('b', null, 'aA'), ' menüsünden "Tarayıcıda Aç"ı kullanın.'));
    }
    function errorPage(title, msg, url) {
      return h('div.sf-error', null, h('div', { html: ic('globe', 56, 1.4) }), h('h3', null, title), h('p', null, msg),
        url && h('button.sf-errbtn', { onclick: () => window.open(url, '_blank', 'noopener') }, 'Tarayıcıda Aç ', h('span', { html: ic('external', 15) })),
        h('button.sf-errlink', { onclick: () => reload() }, 'Yeniden Dene'));
    }
    function showTab(i) {
      active = i;
      tabs.forEach((t, j) => { tabEl(t).style.display = j === i ? '' : 'none'; });
      updateBar(); saveTabs();
    }
    function updateBar() {
      const t = tabs[active];
      addrText.textContent = t.url ? (/[?&](q|search|text)=/.test(t.url) && /google|bing|wikipedia|duckduckgo|yandex/.test(t.url) ? decodeURIComponent((t.url.match(/[?&](?:q|search|text)=([^&]*)/) || [])[1] || '').replace(/\+/g, ' ') : host(t.url)) : 'Ara veya web sitesi adı girin';
      addr.classList.toggle('empty', !t.url);
      lockIco.style.display = t.url?.startsWith('https') ? '' : 'none';
      backB.disabled = !t.nav?.back.length;
      fwdB.disabled = !t.nav?.fwd.length;
      tabsCount.textContent = tabs.length;
    }
    let progT;
    function loading(on) {
      clearInterval(progT);
      const bar = prog.firstChild;
      if (on) {
        let p = 0.08;
        prog.classList.add('on');
        bar.style.width = '8%';
        progT = setInterval(() => { p += (0.9 - p) * 0.08; bar.style.width = p * 100 + '%'; }, 120);
      } else {
        bar.style.width = '100%';
        setTimeout(() => { prog.classList.remove('on'); bar.style.width = '0'; }, 300);
      }
    }

    // ---- Gezinme ----
    function go(input, opts = {}) {
      const url = normalize(input, S.searchEngine);
      if (!url) return;
      blurAddr();
      const t = tabs[active];
      if (!opts.fromHist) {
        if (t.url !== undefined) t.nav.back.push({ url: t.url, frameInternal: t.nav.internal });
        t.nav.fwd = [];
      }
      t.nav.internal = 0;
      t.nav.back = t.nav.back.filter((x) => !x.internal);
      t.url = url;
      t.title = host(url);
      render(t);
      history.unshift({ url, title: host(url), ts: Date.now() });
      history = history.slice(0, 200);
      store.set('safari:history', history);
      updateBar(); saveTabs();
    }
    function goBack() {
      const t = tabs[active];
      const last = t.nav.back.pop();
      if (!last) return;
      if (last.internal && t.frame) {
        t.nav.internal--; t.expectHist = true;
        t.nav.fwd.push({ internal: true });
        window.history.back();
        loading(true);
        setTimeout(() => loading(false), 1500);
      } else {
        t.nav.fwd.push({ url: t.url });
        t.url = last.url; t.nav.internal = 0;
        render(t);
      }
      updateBar(); saveTabs();
    }
    function goFwd() {
      const t = tabs[active];
      const nx = t.nav.fwd.pop();
      if (!nx) return;
      if (nx.internal && t.frame) {
        t.nav.internal++; t.expectHist = true;
        t.nav.back.push({ internal: true });
        window.history.forward();
      } else {
        t.nav.back = t.nav.back.filter((x) => !x.internal);
        t.nav.back.push({ url: t.url });
        t.url = nx.url; render(t);
      }
      updateBar();
    }
    function reload() {
      const t = tabs[active];
      t.nav.back = t.nav.back.filter((x) => !x.internal);
      t.nav.internal = 0;
      render(t); updateBar();
    }

    // ---- Adres çubuğu ----
    function focusAddr() {
      if (root.classList.contains('editing')) return;
      root.classList.add('editing');
      addrInput.value = tabs[active].url && !tabs[active].url.includes('/pages/welcome') ? tabs[active].url : '';
      renderSugg();
      setTimeout(() => { addrInput.focus(); addrInput.select(); }, 30);
    }
    function blurAddr() { root.classList.remove('editing'); addrInput.blur(); }
    function renderSugg() {
      const q = addrInput.value.trim().toLocaleLowerCase('tr');
      sugg.innerHTML = '';
      if (q) {
        sugg.append(group('', [row({ icon: 'search', iconBg: '#8e8e93', title: addrInput.value.trim(), sub: ENGINE_NAMES[S.searchEngine] + ' ile ara', onClick: () => go(addrInput.value) })]));
        const seen = new Set();
        const m = [...bms, ...history].filter((x) => (x.url + ' ' + (x.title || '')).toLowerCase().includes(q) && !seen.has(x.url) && seen.add(x.url)).slice(0, 6);
        if (m.length) sugg.append(group('Safari Önerileri', m.map((x) => row({ icon: 'globe', iconBg: '#007aff', title: x.title || host(x.url), sub: host(x.url), onClick: () => go(x.url) }))));
      } else {
        sugg.append(h('div.sf-start', null, h('h2', null, 'Favoriler'), h('div.sf-favs', null, bms.slice(0, 8).map((b) => h('button.sf-fav', { onclick: () => go(b.url) }, h('div.sf-favi', { style: { background: b.color || '#8e8e93' } }, (b.title || host(b.url))[0].toUpperCase()), h('small', null, b.title || host(b.url)))))));
      }
    }
    addrInput.addEventListener('input', renderSugg);
    addrInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(addrInput.value); if (e.key === 'Escape') blurAddr(); });

    // ---- Menüler ----
    function pageMenu() {
      const t = tabs[active];
      sheet({ title: t.url ? host(t.url) : 'Safari', actions: [
        ...(t.url ? [{ text: 'Tarayıcıda Aç ↗', onClick: () => window.open(t.url, '_blank', 'noopener') }, { text: 'Sayfayı Yenile', onClick: reload }] : []),
        { text: 'Masaüstü Web Sitesi İste', onClick: () => toast('Bu cihaz zaten masaüstü görünümünü destekliyor') },
        { text: 'Gizlilik Raporu', onClick: () => toast(`${Math.max(3, history.length * 2)} izleyici engellendi`) },
      ] });
    }
    function share() {
      const t = tabs[active];
      if (!t.url) return toast('Paylaşılacak sayfa yok');
      sheet({ title: t.title || host(t.url), actions: [
        { text: 'Bağlantıyı Kopyala', onClick: () => navigator.clipboard?.writeText(t.url).then(() => toast('Bağlantı kopyalandı')) },
        { text: 'Yer İmi Ekle', onClick: () => { bms.push({ title: t.title || host(t.url), url: t.url, color: ['#ff9500', '#34c759', '#007aff', '#af52de', '#ff2d55'][bms.length % 5] }); saveBm(); toast('Yer imi eklendi'); } },
        { text: 'Mesajlar ile Gönder', onClick: () => os.openApp('messages', { compose: true }) },
        { text: 'Tarayıcıda Aç ↗', onClick: () => window.open(t.url, '_blank', 'noopener') },
      ] });
    }
    function bookmarks() {
      let mode = 'bm';
      const body = h('div');
      const draw = () => {
        body.innerHTML = '';
        body.append(seg([['bm', 'Yer İmleri'], ['hist', 'Geçmiş']], mode, (v) => { mode = v; draw(); }));
        if (mode === 'bm') {
          body.append(group('', bms.map((b, i) => row({ icon: 'book', iconBg: b.color || '#007aff', title: b.title || host(b.url), sub: host(b.url), onClick: () => { m.close(); go(b.url); }, right: h('button', { html: ic('x', 16, 2.6), style: { color: 'var(--label3)', padding: '4px' }, onclick: (e) => { e.stopPropagation(); bms.splice(i, 1); saveBm(); draw(); } }) }))));
        } else {
          if (!history.length) body.append(h('div.empty-state', null, 'Geçmiş boş'));
          else body.append(group('', history.slice(0, 60).map((x) => row({ title: x.title || host(x.url), sub: x.url, value: relDate(x.ts), onClick: () => { m.close(); go(x.url); } }))),
            group('', [row({ title: 'Geçmişi Temizle', cls: 'danger center', onClick: async () => { if (await confirm('Geçmiş temizlensin mi?', '', 'Temizle', true)) { history = []; store.set('safari:history', history); draw(); } } })]));
        }
      };
      const m = modal({ title: '', right: { text: 'Bitti', bold: true }, content: body });
      draw();
    }
    function tabOverview() {
      blurAddr();
      const grid = h('div.sf-tgrid');
      const ov = h('div.sf-overview', null, grid, h('div.sf-tbar', null, h('button', { html: ic('plus', 26, 2.2), onclick: () => { newTab(); close(); } }), h('b', null, tabs.length + ' Sekme'), h('button.b', { onclick: () => close() }, 'Bitti')));
      const draw = () => {
        grid.innerHTML = '';
        tabs.forEach((t, i) => grid.append(h('div.sf-tcard' + (i === active ? '.on' : ''), { onclick: () => { showTab(i); close(); } },
          h('div.sf-tprev', null, h('div.sf-favi', { style: { background: t.url ? '#007aff' : '#8e8e93' } }, t.url ? host(t.url)[0].toUpperCase() : '★')),
          h('div.sf-tt', null, h('span', null, t.url ? t.title || host(t.url) : 'Başlangıç Sayfası')),
          h('button.sf-tx', { html: ic('x', 12, 3), onclick: (e) => { e.stopPropagation(); closeTab(i); if (!tabs.length) { newTab(); close(); } else draw(); ov.querySelector('.sf-tbar b').textContent = tabs.length + ' Sekme'; } }))));
      };
      const close = () => { ov.classList.remove('in'); setTimeout(() => ov.remove(), 300); };
      draw();
      root.append(ov);
      requestAnimationFrame(() => ov.classList.add('in'));
    }
    function newTab(url) {
      tabs.push({ id: uid(), url: null });
      showTab(tabs.length - 1);
      if (url) go(url); else setTimeout(focusAddr, 100);
    }
    function closeTab(i) {
      tabs[i].el?.remove();
      tabs.splice(i, 1);
      if (!tabs.length) return;
      active = Math.min(active, tabs.length - 1);
      showTab(active);
    }

    const offClear = os.on('safari:clear', () => { history = []; tabs.forEach((t) => t.el?.remove()); tabs = [{ id: uid(), url: null }]; showTab(0); });
    const offNet = os.on('settings', (k) => { if (['airplane', 'wifi', 'cellular'].includes(k)) { const t = tabs[active]; if (t.url && (!t.frame) === os.online()) render(t); } });
    showTab(active);
    const handle = (a) => {
      if (a?.search) { if (tabs[active].url) newTab(a.search); else go(a.search); }
      if (a?.url) go(a.url);
      if (a?.newTab) newTab();
      if (a?.bookmarks) bookmarks();
    };
    handle(args);
    return { onArgs: handle, onDestroy: () => { offClear(); offNet(); } };
  },
};
