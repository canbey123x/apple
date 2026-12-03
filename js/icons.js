// Arayüz glifleri (24x24, currentColor). Hepsi bu proje için çizildi.
const S = (d, extra = '') => `<path d="${d}" ${extra}/>`;
const G = {
  chevronRight: S('M9 5l7 7-7 7'),
  chevronLeft: S('M15 5l-7 7 7 7'),
  chevronDown: S('M5 9l7 7 7-7'),
  plus: S('M12 5v14M5 12h14'),
  x: S('M6 6l12 12M18 6L6 18'),
  check: S('M5 12.5l4.5 4.5L19 7'),
  search: '<circle cx="10.5" cy="10.5" r="6.5"/>' + S('M15.5 15.5L20.5 20.5'),
  share: S('M12 3v12M8 7l4-4 4 4M7 10H6a2 2 0 00-2 2v7a2 2 0 002 2h12a2 2 0 002-2v-7a2 2 0 00-2-2h-1'),
  book: S('M3 5.5C5.5 4 9 4 12 6c3-2 6.5-2 9-.5V19c-2.5-1.5-6-1.5-9 .5-3-2-6.5-2-9-.5zM12 6v13.5'),
  tabs: '<rect x="8" y="3" width="13" height="13" rx="2.5"/>' + S('M16 17v1.5a2.5 2.5 0 01-2.5 2.5h-8A2.5 2.5 0 013 18.5v-8A2.5 2.5 0 015.5 8H7'),
  reload: S('M19.5 12a7.5 7.5 0 11-2.2-5.3M19.5 4v5h-5'),
  trash: S('M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3'),
  compose: S('M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4'),
  heart: S('M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0112 7a4.3 4.3 0 017.5 2.8C19.5 15.4 12 20 12 20z'),
  heartFill: S('M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0112 7a4.3 4.3 0 017.5 2.8C19.5 15.4 12 20 12 20z', 'fill="currentColor"'),
  star: S('M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z'),
  starFill: S('M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z', 'fill="currentColor"'),
  play: S('M7 4.5v15l12.5-7.5z', 'fill="currentColor" stroke="none"'),
  pause: '<rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/>',
  next: S('M2.5 6v12l9-6zM12.5 6v12l9-6z', 'fill="currentColor" stroke="none"'),
  prev: S('M21.5 6v12l-9-6zM11.5 6v12l-9-6z', 'fill="currentColor" stroke="none"'),
  bluetooth: S('M7 7.5l10 9-5 4.5V3l5 4.5-10 9'),
  plane: S('M21 15.5v-2l-8-5V3.8a1.5 1.5 0 00-3 0v4.7l-8 5v2l8-2.5V18l-2 1.5V21l3.5-1 3.5 1v-1.5L13 18v-5z', 'fill="currentColor" stroke="none"'),
  antenna: '<circle cx="12" cy="9" r="1.6" fill="currentColor"/>' + S('M12 11v10M8.5 5.5a5 5 0 000 7M15.5 5.5a5 5 0 010 7M5.5 3a8.5 8.5 0 000 12M18.5 3a8.5 8.5 0 010 12'),
  wifi: S('M2.5 9a14 14 0 0119 0M5.5 12.3a9.5 9.5 0 0113 0M8.6 15.6a5 5 0 016.8 0') + '<circle cx="12" cy="19" r="1.4" fill="currentColor"/>',
  moon: S('M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z', 'fill="currentColor"'),
  sun: '<circle cx="12" cy="12" r="4"/>' + S('M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4'),
  flashlight: S('M8 2.5h8V6l-2 3v12.5h-4V9L8 6zM8 6h8M12 13v2.5'),
  camera: S('M4 8h3l2-3h6l2 3h3a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1z') + '<circle cx="12" cy="13.5" r="3.5"/>',
  speaker: S('M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12'),
  speakerOff: S('M4 9h4l5-4v14l-5-4H4zM17 9.5l5 5M22 9.5l-5 5'),
  bell: S('M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 20.5a2 2 0 004 0'),
  bellSlash: S('M6 16v-5a6 6 0 0112 0v5l2 2H4zM10 20.5a2 2 0 004 0M3 3l18 18'),
  lock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/>' + S('M8 11V7.5a4 4 0 018 0V11'),
  unlock: '<rect x="5" y="11" width="14" height="10" rx="2.5"/>' + S('M8 11V7.5a4 4 0 017.6-1.7'),
  phone: S('M6.6 10.8a15 15 0 006.6 6.6l2.2-2.2a1 1 0 011-.25 11.4 11.4 0 003.6.6 1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.6 3.6a1 1 0 01-.25 1z', 'fill="currentColor" stroke="none"'),
  bubble: S('M12 3C6.5 3 2 6.6 2 11c0 2.4 1.3 4.6 3.4 6.1L4.5 21l4.2-2.3c1 .2 2.1.3 3.3.3 5.5 0 10-3.6 10-8s-4.5-8-10-8z', 'fill="currentColor" stroke="none"'),
  location: S('M3 11l18-8-8 18-2-8z', 'fill="currentColor" stroke="none"'),
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/>' + S('M5.5 11a6.5 6.5 0 0013 0M12 17.5V21'),
  clock: '<circle cx="12" cy="12" r="9"/>' + S('M12 7v5l3.5 2'),
  timer: '<circle cx="12" cy="13.5" r="7.5"/>' + S('M12 9.5v4l2.5 2M9.5 2.5h5M18 6l1.5-1.5'),
  stopwatch: '<circle cx="12" cy="13.5" r="7.5"/>' + S('M12 13.5l3-3M10 2.5h4M12 2.5V6'),
  alarm: '<circle cx="12" cy="13" r="7.5"/>' + S('M12 9v4.5l3 1.5M4 5l3-2.5M20 5l-3-2.5'),
  globe: '<circle cx="12" cy="12" r="9"/>' + S('M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18'),
  person: '<circle cx="12" cy="8" r="4"/>' + S('M4 21a8 8 0 0116 0'),
  personFill: '<circle cx="12" cy="8" r="4.5" fill="currentColor" stroke="none"/>' + S('M3.5 21.5a8.5 8.5 0 0117 0z', 'fill="currentColor" stroke="none"'),
  keypad: [5, 12, 19].flatMap((y) => [5, 12, 19].map((x) => `<circle cx="${x}" cy="${y}" r="1.8" fill="currentColor" stroke="none"/>`)).join(''),
  ellipsis: '<circle cx="5" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.8" fill="currentColor" stroke="none"/>',
  ellipsisCircle: '<circle cx="12" cy="12" r="9.5"/><circle cx="7.5" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="16.5" cy="12" r="1.3" fill="currentColor" stroke="none"/>',
  rotateLock: S('M4.5 12a7.5 7.5 0 0112.8-5.3L19.5 9M19.5 12a7.5 7.5 0 01-12.8 5.3L4.5 15M19.5 4.5V9H15M4.5 19.5V15H9') + '<rect x="9.5" y="11" width="5" height="4" rx="1" fill="currentColor"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="3"/>' + S('M8.5 7.5h7M8.5 12h1M12 12h0M15.5 12h0M8.5 16h1M12 16h0M15.5 16h0'),
  minus: S('M5 12h14'),
  stop: '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none"/>',
  record: '<circle cx="12" cy="12" r="7" fill="currentColor" stroke="none"/>',
  flip: S('M4 8h3l2-3h6l2 3h3a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1V9a1 1 0 011-1zM9 12.5a3.3 3.3 0 015.6-1.5l.9.9M15 15a3.3 3.3 0 01-5.6 1.5l-.9-.9M15.5 10v2h-2M8.5 17.5v-2h2'),
  info: '<circle cx="12" cy="12" r="9"/>' + S('M12 11v6M12 7.5v.5'),
  download: S('M12 3v12M7 10l5 5 5-5M4 20h16'),
  external: S('M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 01-1 1H5a1 1 0 01-1-1V7a1 1 0 011-1h5'),
  home: S('M3 11l9-7.5 9 7.5M5.5 9v11h13V9'),
  list: S('M9 6h11M9 12h11M9 18h11') + '<circle cx="4.5" cy="6" r="1.2" fill="currentColor"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor"/>',
  folder: S('M3 6.5A1.5 1.5 0 014.5 5h5l2 2.5h8A1.5 1.5 0 0121 9v9.5a1.5 1.5 0 01-1.5 1.5h-15A1.5 1.5 0 013 18.5z'),
  photo: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.8"/>' + S('M3.5 17l5-5 4 4 3-3 5 5'),
  hand: S('M8 13V5.5a1.5 1.5 0 013 0V11M11 10V4a1.5 1.5 0 013 0v6M14 10.5V5.5a1.5 1.5 0 013 0V14c0 4-2.5 7-6.5 7-3 0-4.5-2-6-4.5l-1.8-3.2a1.5 1.5 0 012.5-1.6L8 14'),
  battery: '<rect x="2.5" y="7" width="17" height="10" rx="2.5"/>' + S('M22 10.5v3'),
  textSize: S('M4 19l5-14 5 14M5.8 14h6.4M15 19l3-8 3 8M16 16.5h4'),
  shield: S('M12 3l8 3v6c0 4.5-3.5 8-8 9-4.5-1-8-4.5-8-9V6z'),
  sparkle: S('M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z'),
  touch: S('M12 3a6 6 0 016 6M12 6a3 3 0 013 3') + '<circle cx="12" cy="9" r="1" fill="currentColor"/>' + S('M9 12v6a3 3 0 003 3h3'),
  speaker2: S('M4 9h4l5-4v14l-5-4H4z'),
  sliders: S('M4 6h10M18 6h2M4 12h3M11 12h9M4 18h12M20 18h0') + '<circle cx="16" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="18" cy="18" r="2"/>',
  wallpaper: '<rect x="3" y="3" width="18" height="18" rx="4"/>' + S('M3 15c4-4 7-4 10 0s5 3 8-1'),
  hourglass: S('M6 3h12M6 21h12M7 3c0 5 5 6 5 9s-5 4-5 9M17 3c0 5-5 6-5 9s5 4 5 9'),
  gear: '<circle cx="12" cy="12" r="3"/>' + S('M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1'),
  dial: '<circle cx="12" cy="12" r="9"/>' + S('M12 12l4-4'),
  shuffle: S('M3 7h3.5c5 0 6 10 11 10H21M3 17h3.5c2 0 3.2-1.5 4.2-3.5M13.3 10.5C14.3 8.5 15.5 7 17.5 7H21M18.5 4.5L21 7l-2.5 2.5M18.5 14.5L21 17l-2.5 2.5'),
  repeat: S('M4 11V9a3 3 0 013-3h13M17 3l3 3-3 3M20 13v2a3 3 0 01-3 3H4M7 21l-3-3 3-3'),
  sidebar: '<rect x="3" y="4" width="18" height="16" rx="3"/>' + S('M9 4v16'),
  video: S('M3 7.5A1.5 1.5 0 014.5 6h9A1.5 1.5 0 0115 7.5v9a1.5 1.5 0 01-1.5 1.5h-9A1.5 1.5 0 013 16.5zM15 10.5l5.2-3.1a.5.5 0 01.8.4v8.4a.5.5 0 01-.8.4L15 13.5z', 'fill="currentColor" stroke="none"'),
  videoOff: S('M3 7.5A1.5 1.5 0 014.5 6h9A1.5 1.5 0 0115 7.5v9a1.5 1.5 0 01-1.5 1.5h-9A1.5 1.5 0 013 16.5zM15 10.5l5.2-3.1a.5.5 0 01.8.4v8.4a.5.5 0 01-.8.4L15 13.5z') + S('M3 3l18 18'),
  micOff: S('M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3zM6 11a6 6 0 0012 0M12 17v4M3 3l18 18'),
  radar: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>',
  device: S('M8 2.5h8A1.5 1.5 0 0117.5 4v16a1.5 1.5 0 01-1.5 1.5H8A1.5 1.5 0 016.5 20V4A1.5 1.5 0 018 2.5zM10.5 19h3'),
  expand: S('M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5'),
  collapse: S('M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5'),
  aA: S('M3 18l4-11 4 11M4.3 14.5h5.4M14 13.5a3 3 0 116 0V18M20 15.5c-4-1-6 0-6 1.3 0 1.8 4.5 2 6-1.3'),
};
export function ic(name, size = 22, sw = 2) {
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${G[name] || ''}</svg>`;
}

// Durum çubuğu ikonları
export function signalSvg(on = true, color = 'currentColor') {
  const op = (i) => (on ? (i < 4 ? 1 : 1) : 0.3);
  return `<svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx=".8" fill="${color}" opacity="${op(1)}"/><rect x="5" y="5.5" width="3" height="6.5" rx=".8" fill="${color}" opacity="${op(2)}"/><rect x="10" y="3" width="3" height="9" rx=".8" fill="${color}" opacity="${op(3)}"/><rect x="15" y="0" width="3" height="12" rx=".8" fill="${color}" opacity="${on ? 1 : 0.3}"/></svg>`;
}
export function wifiSvg(color = 'currentColor') {
  return `<svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 11.6L5.4 8.7a3.8 3.8 0 015.2 0z" fill="${color}"/><path d="M3.6 6.8a6.4 6.4 0 018.8 0l-1.2 1.3a4.6 4.6 0 00-6.4 0z" fill="${color}"/><path d="M1.2 4.2a9.8 9.8 0 0113.6 0l-1.2 1.3a8 8 0 00-11.2 0z" fill="${color}"/></svg>`;
}
export function batterySvg(level = 1, { charging = false, low = false, color = 'currentColor' } = {}) {
  const w = Math.max(1.5, 20 * level);
  const fill = charging ? '#34c759' : low ? '#ffcc00' : level <= 0.2 ? '#ff3b30' : color;
  return `<svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.6" fill="none" stroke="${color}" opacity=".4"/><rect x="2" y="2" width="${w}" height="9" rx="2.2" fill="${fill}"/><path d="M25 4.5v4c.8-.3 1.4-1.1 1.4-2s-.6-1.7-1.4-2z" fill="${color}" opacity=".45"/>${charging ? `<path d="M13 2.2l-4 5h3l-1 3.6 4-5h-3z" fill="${level > 0.5 ? '#000' : color}" stroke="${level > 0.5 ? '#fff' : 'none'}" stroke-width=".3"/>` : ''}</svg>`;
}

// Uygulama ikonları: arkaplan + glif. Tümü bu proje için tasarlandı.
const W = '#fff';
export const appIcons = {
  phone: { bg: 'linear-gradient(180deg,#6ef07f,#1fbe3c)', svg: `<svg viewBox="0 0 24 24" width="62%" height="62%" fill="${W}">${G.phone.replace('fill="currentColor"', '')}</svg>` },
  safari: {
    bg: 'linear-gradient(180deg,#fff,#e6e6ec)',
    svg: `<svg viewBox="0 0 60 60" width="88%" height="88%"><defs><linearGradient id="sfg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2fc3ff"/><stop offset="1" stop-color="#1259e0"/></linearGradient></defs><circle cx="30" cy="30" r="26" fill="url(#sfg)"/>${Array.from({ length: 36 }, (_, i) => { const a = (i * 10 * Math.PI) / 180; const r1 = i % 3 ? 23 : 21; return `<line x1="${30 + Math.cos(a) * r1}" y1="${30 + Math.sin(a) * r1}" x2="${30 + Math.cos(a) * 24.5}" y2="${30 + Math.sin(a) * 24.5}" stroke="#fff" stroke-width="${i % 3 ? 0.6 : 1}" opacity=".85"/>`; }).join('')}<path d="M30 30L44 16 33.5 33.5z" fill="#ff3b30"/><path d="M30 30L16 44 26.5 26.5z" fill="#fff"/><path d="M44 16L26.5 26.5 33.5 33.5z" fill="#ff5a4f"/></svg>`,
  },
  messages: { bg: 'linear-gradient(180deg,#6ef07f,#1fbe3c)', svg: `<svg viewBox="0 0 24 24" width="68%" height="68%" fill="${W}">${G.bubble.replace('fill="currentColor"', '')}</svg>` },
  music: { bg: 'linear-gradient(180deg,#ff6a81,#fa233b)', svg: `<svg viewBox="0 0 24 24" width="58%" height="58%" fill="${W}"><path d="M9 17.5V6.2l11-2.7v11.3"/><path d="M9 7.6l11-2.6V3.2L9 5.8z"/><path d="M9.2 6v11.5M19.8 3.6v11.2" stroke="#fff" stroke-width="1.6"/><ellipse cx="6.6" cy="17.6" rx="2.8" ry="2.3"/><ellipse cx="17.4" cy="15" rx="2.8" ry="2.3"/></svg>` },
  camera: { bg: 'linear-gradient(180deg,#e3e3e8,#9c9ca3)', svg: `<svg viewBox="0 0 60 60" width="80%" height="80%"><rect x="8" y="17" width="44" height="30" rx="6" fill="#2b2b2e"/><path d="M22 17l3-5h10l3 5z" fill="#2b2b2e"/><circle cx="30" cy="32" r="10.5" fill="#bdbdc3"/><circle cx="30" cy="32" r="8" fill="#1b1b1d"/><circle cx="30" cy="32" r="4.5" fill="#3a4a6a"/><circle cx="27.5" cy="29.5" r="1.6" fill="#fff" opacity=".7"/><circle cx="45" cy="22.5" r="1.8" fill="#ffcc00"/></svg>` },
  photos: {
    bg: '#fff',
    svg: `<svg viewBox="0 0 60 60" width="86%" height="86%">${['#fdb913', '#f68e1f', '#ee3c3c', '#c64a9b', '#7f5fc2', '#3a8fd9', '#36b37e', '#9ccd3a'].map((c, i) => `<ellipse cx="30" cy="17" rx="7.5" ry="12" fill="${c}" opacity=".88" transform="rotate(${i * 45} 30 30)" style="mix-blend-mode:multiply"/>`).join('')}</svg>`,
  },
  clock: { bg: '#000', dynamic: 'clock' },
  calendar: { bg: '#fff', dynamic: 'calendar' },
  weather: { bg: 'linear-gradient(180deg,#3aa0ff,#1a6fe0)', svg: `<svg viewBox="0 0 60 60" width="84%" height="84%"><circle cx="24" cy="24" r="10" fill="#ffd60a"/><path d="M20 46h22a8 8 0 000-16 11 11 0 00-21 3 6.5 6.5 0 00-1 13z" fill="#fff"/></svg>` },
  maps: {
    bg: '#e9f2de',
    svg: `<svg viewBox="0 0 60 60" width="100%" height="100%"><rect width="60" height="60" fill="#dfeccf"/><path d="M0 40L60 18V30L0 52z" fill="#bfe1a8"/><path d="M38 0h22v14L44 22z" fill="#9fd0f5"/><path d="M-2 26L62 8" stroke="#fff" stroke-width="5"/><path d="M18 -2L30 62" stroke="#fff" stroke-width="5"/><path d="M18 -2L30 62" stroke="#f7c843" stroke-width="2.5"/><path d="M40 36a8 8 0 00-16 0c0 6 8 13 8 13s8-7 8-13z" fill="#ff3b30"/><circle cx="32" cy="36" r="3" fill="#fff"/></svg>`,
  },
  notes: {
    bg: '#fff',
    svg: `<svg viewBox="0 0 60 60" width="100%" height="100%"><rect width="60" height="17" fill="#ffcf33"/><rect y="17" width="60" height="1" fill="#e2b521"/>${[27, 36, 45, 54].map((y) => `<rect x="0" y="${y}" width="60" height="1" fill="#d5d5da"/>`).join('')}<g fill="#c9a116"><circle cx="8" cy="8" r="1.2"/><circle cx="14" cy="8" r="1.2"/><circle cx="20" cy="8" r="1.2"/><circle cx="26" cy="8" r="1.2"/><circle cx="32" cy="8" r="1.2"/><circle cx="38" cy="8" r="1.2"/><circle cx="44" cy="8" r="1.2"/><circle cx="50" cy="8" r="1.2"/></g></svg>`,
  },
  reminders: {
    bg: '#fff',
    svg: `<svg viewBox="0 0 60 60" width="100%" height="100%">${[['#0a84ff', 16], ['#ff3b30', 30], ['#ff9500', 44]].map(([c, y]) => `<circle cx="15" cy="${y}" r="4.5" fill="${c}"/><circle cx="15" cy="${y}" r="2.2" fill="#fff"/><rect x="25" y="${y - 1}" width="24" height="2.2" rx="1.1" fill="#d6d6da"/>`).join('')}</svg>`,
  },
  settings: {
    bg: 'linear-gradient(180deg,#a3a3aa,#6c6c73)',
    svg: `<svg viewBox="0 0 60 60" width="86%" height="86%"><g fill="#3c3c41">${Array.from({ length: 24 }, (_, i) => `<rect x="28.3" y="4" width="3.4" height="9" rx="1" transform="rotate(${i * 15} 30 30)"/>`).join('')}</g><circle cx="30" cy="30" r="20" fill="#3c3c41"/><circle cx="30" cy="30" r="17" fill="#d7d7dc"/><circle cx="30" cy="30" r="14" fill="#8e8e94"/>${Array.from({ length: 6 }, (_, i) => `<rect x="29" y="16" width="2" height="14" rx="1" fill="#d7d7dc" transform="rotate(${i * 60} 30 30)"/>`).join('')}<circle cx="30" cy="30" r="5.5" fill="#3c3c41"/><circle cx="30" cy="30" r="3" fill="#8e8e94"/></svg>`,
  },
  calculator: {
    bg: 'linear-gradient(180deg,#3a3a3e,#1b1b1d)',
    svg: `<svg viewBox="0 0 60 60" width="78%" height="78%">${[0, 1, 2, 3].flatMap((r) => [0, 1, 2, 3].map((c) => `<circle cx="${12 + c * 12}" cy="${12 + r * 12}" r="5" fill="${c === 3 ? '#ff9f0a' : r === 0 ? '#a5a5aa' : '#5c5c61'}"/>`)).join('')}</svg>`,
  },
  contacts: { bg: 'linear-gradient(180deg,#d9d9de,#9fa0a6)', svg: `<svg viewBox="0 0 60 60" width="100%" height="100%"><rect x="50" y="10" width="5" height="9" rx="1.5" fill="#ff9500"/><rect x="50" y="22" width="5" height="9" rx="1.5" fill="#34c759"/><rect x="50" y="34" width="5" height="9" rx="1.5" fill="#0a84ff"/><circle cx="27" cy="24" r="9" fill="#fff"/><path d="M11 48a16 16 0 0132 0z" fill="#fff"/></svg>` },
  facetime: { bg: 'linear-gradient(180deg,#6ef07f,#1fbe3c)', svg: `<svg viewBox="0 0 24 24" width="66%" height="66%" fill="${W}"><rect x="2.5" y="6" width="12.5" height="12" rx="3"/><path d="M16 10.4l4.6-3a.6.6 0 01.9.5v8.2a.6.6 0 01-.9.5L16 13.6z"/></svg>` },
  findmy: { bg: 'linear-gradient(180deg,#5fd25f,#23a53c)', svg: `<svg viewBox="0 0 60 60" width="88%" height="88%"><circle cx="30" cy="30" r="21" fill="none" stroke="#fff" stroke-width="3.2" opacity=".55"/><circle cx="30" cy="30" r="13" fill="none" stroke="#fff" stroke-width="3.2" opacity=".8"/><circle cx="30" cy="30" r="5.5" fill="#fff"/></svg>` },
  cloud: { bg: 'linear-gradient(180deg,#fff,#e6eefc)', svg: `<svg viewBox="0 0 60 60" width="84%" height="84%"><defs><linearGradient id="clgi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5ac8fa"/><stop offset="1" stop-color="#007aff"/></linearGradient></defs><path d="M17 46h28a10 10 0 001.5-19.9A14 14 0 0019.4 23 11.5 11.5 0 0017 46z" fill="url(#clgi)"/></svg>` },
  memos: { bg: '#000', svg: `<svg viewBox="0 0 60 60" width="84%" height="84%">${[4, 9, 16, 24, 14, 30, 20, 10, 26, 18, 8, 12, 5].map((v, i) => `<rect x="${6 + i * 3.8}" y="${30 - v / 2}" width="2.2" height="${v}" rx="1.1" fill="#ff375f"/>`).join('')}</svg>` },
};

export function appIconEl(id) {
  const spec = appIcons[id] || { bg: '#888' };
  const el = document.createElement('div');
  el.className = 'app-icon-img';
  el.style.background = spec.bg;
  if (spec.dynamic === 'calendar') {
    el.classList.add('dyn-cal');
    el.innerHTML = '<span class="cal-d"></span><span class="cal-n"></span>';
  } else if (spec.dynamic === 'clock') {
    el.classList.add('dyn-clock');
    el.innerHTML = `<svg viewBox="0 0 60 60" width="100%" height="100%"><circle cx="30" cy="30" r="25" fill="#fff"/>${Array.from({ length: 12 }, (_, i) => `<rect x="29.5" y="7" width="1" height="${i % 3 ? 3 : 4.5}" fill="#000" transform="rotate(${i * 30} 30 30)"/>`).join('')}<g class="hh"><rect x="28.8" y="16" width="2.4" height="15" rx="1.2" fill="#000"/></g><g class="mh"><rect x="29.2" y="9" width="1.6" height="22" rx=".8" fill="#000"/></g><g class="sh"><rect x="29.6" y="8" width=".8" height="27" fill="#ff9500"/><circle cx="30" cy="30" r="1.6" fill="#ff9500"/></g></svg>`;
  } else {
    el.innerHTML = spec.svg || '';
  }
  if (spec.dynamic) { const w = document.createElement('div'); w.append(el); updateDynamicIcons(w); w.removeChild(el); }
  return el;
}
export function updateDynamicIcons(root = document) {
  const d = new Date();
  for (const el of root.querySelectorAll('.dyn-cal')) {
    el.querySelector('.cal-d').textContent = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'][d.getDay()];
    el.querySelector('.cal-n').textContent = d.getDate();
  }
  const s = d.getSeconds(), m = d.getMinutes() + s / 60, hr = (d.getHours() % 12) + m / 60;
  for (const el of root.querySelectorAll('.dyn-clock')) {
    el.querySelector('.hh').setAttribute('transform', `rotate(${hr * 30} 30 30)`);
    el.querySelector('.mh').setAttribute('transform', `rotate(${m * 6} 30 30)`);
    el.querySelector('.sh').setAttribute('transform', `rotate(${s * 6} 30 30)`);
  }
}
