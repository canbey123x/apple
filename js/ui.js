// iOS benzeri ortak arayüz bileşenleri
import { h, clamp } from './util.js';
import { ic } from './icons.js';

let host;
export function setHost(el) { host = el; }

export function overlay(extra = '') {
  const o = h('div.overlay' + extra);
  host.append(o);
  requestAnimationFrame(() => requestAnimationFrame(() => o.classList.add('show')));
  return o;
}
export function closeOverlay(o) {
  o.classList.remove('show');
  setTimeout(() => o.remove(), 380);
}

export function alert({ title = '', message = '', buttons = [{ text: 'Tamam', bold: true }], input } = {}) {
  return new Promise((res) => {
    const o = overlay();
    let inp;
    if (input) {
      inp = h('input', { value: input.value || '', placeholder: input.placeholder || '', type: input.type || 'text' });
      if (input.maxlength) inp.maxLength = input.maxlength;
    }
    const done = (index) => { closeOverlay(o); res({ index, value: inp ? inp.value : undefined }); };
    const box = h('div.alert', null,
      h('div.a-b', null, title && h('h4', null, title), message && h('p', null, message), inp),
      h('div.a-btns' + (buttons.length > 2 ? '.v' : ''), null,
        buttons.map((b, i) => h('button', { class: (b.bold ? 'bold ' : '') + (b.red ? 'red' : ''), onclick: () => done(i) }, b.text))));
    o.append(box);
    if (inp) {
      setTimeout(() => inp.focus(), 280);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(buttons.length - 1); });
    }
  });
}
export const confirm = (title, message, okText = 'Tamam', destructive = false) =>
  alert({ title, message, buttons: [{ text: 'Vazgeç' }, { text: okText, bold: !destructive, red: destructive }] }).then((r) => r.index === 1);
export const prompt = (title, message = '', value = '', placeholder = '', type = 'text') =>
  alert({ title, message, input: { value, placeholder, type }, buttons: [{ text: 'Vazgeç' }, { text: 'Tamam', bold: true }] }).then((r) => (r.index === 1 ? r.value : null));

export function sheet({ title, actions = [] }) {
  return new Promise((res) => {
    const o = overlay('.bottom');
    const done = (i) => { closeOverlay(o); res(i); if (i >= 0) actions[i].onClick?.(); };
    o.addEventListener('click', (e) => { if (e.target === o) done(-1); });
    o.append(h('div.sheet', null,
      h('div.s-grp', null, title && h('div.s-title', null, title), actions.map((a, i) => h('button', { class: a.red ? 'red' : '', onclick: () => done(i) }, a.text))),
      h('div.s-grp', null, h('button.cancel', { onclick: () => done(-1) }, 'Vazgeç'))));
  });
}

export function modal({ title = '', left, right, content }) {
  const o = overlay();
  const close = () => closeOverlay(o);
  const mk = (b) => b && h('button.tbtn' + (b.bold ? '.b' : ''), { onclick: () => (b.onClick ? b.onClick(close) : close()) }, b.text);
  const body = h('div.m-body', null, content);
  const m = h('div.modal', null, h('div.m-bar', null, mk(left) || h('span'), h('span', null, title), mk(right) || h('span')), body);
  o.append(m);
  o.addEventListener('click', (e) => { if (e.target === o) close(); });
  return { close, el: m, body };
}

let toastEl, toastT;
export function toast(msg, ms = 1800) {
  if (!toastEl) { toastEl = h('div.toast'); host.append(toastEl); }
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => toastEl.classList.remove('show'), ms);
}

export function sw(on, onChange) {
  const el = h('div.sw' + (on ? '.on' : ''), { role: 'switch' });
  el.set = (v) => el.classList.toggle('on', !!v);
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    const v = !el.classList.contains('on');
    el.set(v);
    onChange?.(v);
  });
  return el;
}

export function row({ icon, iconBg, title, sub, value, chevron, onClick, right, cls = '', check, html } = {}) {
  const ico = icon && h('div.r-ico', { style: { background: iconBg || 'var(--gray)' }, html: icon.startsWith('<') ? icon : ic(icon, 19, 2.2) });
  const el = h('div.row' + (onClick ? '.tap' : '') + (ico ? '.ico' : ''), { class: cls || null, onclick: onClick },
    ico,
    h('div.r-main', null,
      h('div.r-t', html ? { html } : null, html ? null : title, sub != null && h('small', null, sub)),
      (value != null || chevron || right || check != null) &&
        h('div.r-v', null, value != null && h('span.val', null, value), right, check && h('span.check', { html: ic('check', 20, 2.6) }), chevron && h('span.chev', { html: ic('chevronRight', 16, 2.6) }))));
  return el;
}
export function group(header, rows, footer) {
  return h('div.group', null, header && h('div.group-h', null, header), h('div.list', null, rows), footer && h('div.group-f', null, footer));
}
export function seg(options, value, onChange) {
  const el = h('div.seg');
  const render = () => {
    el.innerHTML = '';
    options.forEach(([v, label]) => el.append(h('button' + (v === value ? '.on' : ''), { onclick: () => { value = v; render(); onChange(v); } }, label)));
  };
  render();
  el.set = (v) => { value = v; render(); };
  return el;
}
export function range(value, onInput, { min = 0, max = 1, step = 0.01 } = {}) {
  const el = h('input.range', { type: 'range', min, max, step });
  el.value = value;
  const paint = () => el.style.setProperty('--p', ((el.value - min) / (max - min)) * 100 + '%');
  paint();
  el.addEventListener('input', () => { paint(); onInput(+el.value); });
  el.addEventListener('pointerdown', (e) => e.stopPropagation());
  el.set = (v) => { el.value = v; paint(); };
  return el;
}
export function searchField(placeholder = 'Ara', onInput) {
  const inp = h('input', { placeholder, type: 'search' });
  inp.addEventListener('input', () => onInput(inp.value.trim()));
  const el = h('div.search-field', null, h('span', { html: ic('search', 17, 2.4) }), inp);
  el.input = inp;
  return el;
}
export function tabbar(tabs, active, onChange) {
  const el = h('div.tabbar');
  const render = () => {
    el.innerHTML = '';
    tabs.forEach(([id, label, icon]) => el.append(h('button' + (id === active ? '.on' : ''), { onclick: () => { active = id; render(); onChange(id); } }, h('span', { html: ic(icon, 26, 2) }), label)));
  };
  render();
  el.set = (id) => { active = id; render(); };
  return el;
}

// Gezinme denetleyicisi (iOS navigation controller)
export class Nav {
  constructor(root) {
    this.root = root;
    root.classList.add('nav');
    this.stack = [];
  }
  get top() { return this.stack[this.stack.length - 1]; }
  push(factory, animate = true) {
    const spec = typeof factory === 'function' ? factory(this) : factory;
    const prev = this.top;
    const el = h('div.nav-page');
    const bar = h('div.nav-bar' + (spec.large === false ? '.always' : ''));
    const left = h('div.nb-l');
    if (prev && !spec.noBack) {
      left.append(h('button.nb-back', { onclick: () => this.pop() }, h('span', { html: ic('chevronLeft', 28, 2.6) }), h('span', null, spec.backTitle || prev.title || 'Geri')));
    }
    if (spec.left) left.append(spec.left);
    const titleEl = h('div.nb-title', null, spec.title || '');
    const right = h('div.nb-r', null, spec.right);
    bar.append(left, titleEl, right);
    const scroll = h('div.nav-scroll');
    const content = h('div.nav-content');
    if (spec.large !== false) scroll.append(spec.largeEl = h('div.large-title', null, spec.title || ''));
    if (spec.search) scroll.append(searchField(spec.search.placeholder || 'Ara', spec.search.onInput));
    scroll.append(content);
    const th = spec.large === false ? 2 : 44;
    scroll.addEventListener('scroll', () => bar.classList.toggle('solid', scroll.scrollTop > th), { passive: true });
    el.append(bar, scroll);
    if (spec.footer) el.append(spec.footer);
    Object.assign(spec, { el, bar, titleEl, scroll, contentEl: content, rightEl: right });
    spec.refresh = () => {
      if (spec.render) { const st = scroll.scrollTop; content.replaceChildren(spec.render()); scroll.scrollTop = st; }
    };
    spec.setTitle = (t) => { spec.title = t; titleEl.textContent = t; if (spec.largeEl) spec.largeEl.textContent = t; };
    if (spec.render) content.append(spec.render());
    else if (spec.content) content.append(...[].concat(spec.content));
    this.stack.push(spec);
    this.root.append(el);
    this.attachEdgeSwipe(spec);
    if (prev && animate) {
      el.classList.add('right', 'top');
      el.offsetWidth;
      el.classList.remove('right');
      prev.el.classList.add('under');
      prev.onHide?.();
    } else if (prev) {
      prev.el.classList.add('under');
    }
    spec.onShow?.();
    return spec;
  }
  pop() {
    if (this.stack.length < 2) return;
    const top = this.stack.pop();
    const prev = this.top;
    top.el.classList.add('right');
    prev.el.classList.remove('under');
    prev.refresh();
    prev.onShow?.();
    top.onDestroy?.();
    setTimeout(() => top.el.remove(), 430);
  }
  popToRoot() { while (this.stack.length > 1) this.pop(); }
  attachEdgeSwipe(spec) {
    const el = spec.el;
    let sx = null, dx = 0, W = 0;
    el.addEventListener('pointerdown', (e) => {
      if (this.stack.length < 2 || this.top !== spec) return;
      const r = el.getBoundingClientRect();
      const scale = r.width / el.offsetWidth;
      if ((e.clientX - r.left) / scale > 22) return;
      sx = e.clientX; dx = 0; W = el.offsetWidth;
      el.setPointerCapture(e.pointerId);
      el.style.transition = 'none';
      this.stack[this.stack.length - 2].el.style.transition = 'none';
      this._scale = scale;
    });
    el.addEventListener('pointermove', (e) => {
      if (sx == null) return;
      dx = clamp((e.clientX - sx) / this._scale, 0, W);
      el.style.transform = `translateX(${dx}px)`;
      const prev = this.stack[this.stack.length - 2];
      prev.el.style.transform = `translateX(${-28 + (dx / W) * 28}%)`;
    });
    const end = () => {
      if (sx == null) return;
      sx = null;
      const prev = this.stack[this.stack.length - 2];
      el.style.transition = ''; prev.el.style.transition = '';
      el.style.transform = ''; prev.el.style.transform = '';
      if (dx > W * 0.35) this.pop();
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
}
