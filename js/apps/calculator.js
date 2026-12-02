import { h } from '../util.js';

export default {
  id: 'calculator', name: 'Hesap Makinesi', short: 'Hesap Mak.', forceDark: true, statusBar: 'light',
  mount(root, os) {
    let cur = '0', fresh = true, tokens = [], lastOp = null, lastVal = null, activeOp = null;
    const disp = h('div.calc-disp');
    const grid = h('div.calc-grid');
    root.append(h('div.calc', null, disp, grid));

    const numStr = (v) => {
      if (!Number.isFinite(v)) return 'Hata';
      if (v !== 0 && (Math.abs(v) >= 1e9 || Math.abs(v) < 1e-8)) return v.toExponential(5).replace(/\.?0+e/, 'e');
      return String(+v.toPrecision(9));
    };
    const fmt = (s) => {
      if (s === 'Hata' || /e/.test(s)) return s.replace('.', ',');
      let [i, d] = s.split('.');
      const neg = i.startsWith('-');
      if (neg) i = i.slice(1);
      i = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      return (neg ? '-' : '') + i + (d !== undefined ? ',' + d : '');
    };
    const calc = (a, b, o) => (o === '+' ? a + b : o === '-' ? a - b : o === '*' ? a * b : b === 0 ? NaN : a / b);
    const evalT = (t) => {
      const s = [...t];
      for (let i = 1; i < s.length; i += 2) {
        if (s[i] === '*' || s[i] === '/') { s.splice(i - 1, 3, calc(+s[i - 1], +s[i + 1], s[i])); i -= 2; }
      }
      let r = +s[0];
      for (let i = 1; i < s.length; i += 2) r = calc(r, +s[i + 1], s[i]);
      return r;
    };
    const render = () => {
      const txt = fmt(cur);
      disp.textContent = txt;
      const len = txt.length;
      disp.style.fontSize = (len <= 6 ? 88 : len <= 7 ? 78 : len <= 8 ? 70 : len <= 9 ? 62 : len <= 11 ? 52 : 42) + 'px';
      for (const b of grid.querySelectorAll('[data-op]')) b.classList.toggle('sel', fresh && activeOp === b.dataset.op);
      const ac = grid.querySelector('[data-k="ac"]');
      ac.textContent = !fresh && cur !== '0' ? 'C' : 'AC';
    };
    const press = (k) => {
      if (os.settings.keyClicks) os.sfx([1600], 0.02, { gain: 0.03 });
      if (cur === 'Hata' && k !== 'ac') { cur = '0'; tokens = []; fresh = true; }
      if (/^[0-9.]$/.test(k)) {
        if (fresh) { cur = k === '.' ? '0.' : k; fresh = false; }
        else {
          if (k === '.' && cur.includes('.')) return;
          if (cur.replace(/[-.]/g, '').length >= 9) return;
          cur = cur === '0' && k !== '.' ? k : cur === '-0' && k !== '.' ? '-' + k : cur + k;
        }
      } else if (['+', '-', '*', '/'].includes(k)) {
        if (fresh && tokens.length && activeOp) tokens[tokens.length - 1] = k;
        else {
          tokens.push(cur, k);
          const t = tokens.slice(0, -1);
          if (k === '+' || k === '-') cur = numStr(evalT(t));
          else {
            let i = t.length - 1;
            while (i >= 2 && (t[i - 1] === '*' || t[i - 1] === '/')) i -= 2;
            cur = numStr(evalT(t.slice(i)));
          }
        }
        activeOp = k; fresh = true; lastOp = null;
      } else if (k === '=') {
        if (tokens.length) {
          tokens.push(cur);
          lastOp = tokens[tokens.length - 2]; lastVal = cur;
          cur = numStr(evalT(tokens));
          tokens = [];
        } else if (lastOp) cur = numStr(calc(+cur, +lastVal, lastOp));
        fresh = true; activeOp = null;
      } else if (k === 'ac') {
        if (!fresh && cur !== '0') { cur = '0'; fresh = true; }
        else { cur = '0'; tokens = []; activeOp = null; lastOp = null; fresh = true; }
      } else if (k === 'neg') {
        cur = cur.startsWith('-') ? cur.slice(1) : '-' + cur;
        if (fresh && activeOp) { cur = '-0'; fresh = false; }
      } else if (k === '%') {
        const lastO = tokens[tokens.length - 1];
        if (tokens.length && (lastO === '+' || lastO === '-')) cur = numStr((evalT(tokens.slice(0, -1)) * +cur) / 100);
        else cur = numStr(+cur / 100);
      } else if (k === 'back') {
        if (fresh) return;
        cur = cur.length > 1 && cur !== '-0' ? cur.slice(0, -1) : '0';
        if (cur === '-') cur = '0';
      }
      render();
    };
    const keys = [['ac', 'AC', 'fn'], ['neg', '±', 'fn'], ['%', '%', 'fn'], ['/', '÷', 'op'], ['7', '7'], ['8', '8'], ['9', '9'], ['*', '×', 'op'], ['4', '4'], ['5', '5'], ['6', '6'], ['-', '−', 'op'], ['1', '1'], ['2', '2'], ['3', '3'], ['+', '+', 'op'], ['0', '0', 'zero'], ['.', ','], ['=', '=', 'op']];
    for (const [k, l, c] of keys) {
      grid.append(h('button.ck' + (c ? '.' + c : ''), { dataset: { k, ...(c === 'op' && k !== '=' ? { op: k } : {}) }, onclick: () => press(k) }, l));
    }
    // Ekranı yana kaydırarak son haneyi sil
    let sx = null;
    disp.addEventListener('pointerdown', (e) => (sx = e.clientX));
    disp.addEventListener('pointerup', (e) => { if (sx != null && Math.abs(e.clientX - sx) > 30) press('back'); sx = null; });
    disp.addEventListener('dblclick', () => { navigator.clipboard?.writeText(fmt(cur)).then(() => os.ui.toast('Kopyalandı')); });
    let visible = false;
    const onKey = (e) => {
      if (!visible || e.target.closest?.('input,textarea')) return;
      const map = { Enter: '=', '=': '=', Escape: null, Backspace: 'back', Delete: 'ac', ',': '.', x: '*', X: '*' };
      const k = e.key in map ? map[e.key] : e.key;
      if (k && /^([0-9.+\-*/%=]|back|ac)$/.test(k)) { e.preventDefault(); press(k); }
    };
    document.addEventListener('keydown', onKey);
    render();
    return {
      onShow: () => (visible = true),
      onHide: () => (visible = false),
      onDestroy: () => document.removeEventListener('keydown', onKey),
    };
  },
};
