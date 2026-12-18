/* Языки интерфейса: русский (исходный) и кыргызский.
   Перевод делается поверх готовой страницы: каждый новый текст на экране
   сверяется со словарём I18N_KG (точное совпадение, шаблон с числами, затем фразы внутри текста). */
(function (global) {
  const KEY = 'skyboard-lang';
  let lang = 'ru';
  try { lang = localStorage.getItem(KEY) || 'ru'; } catch (e) { }
  if (lang !== 'kg') lang = 'ru';
  const I18N = global.I18N = {
    lang,
    set(l) { try { localStorage.setItem(KEY, l); } catch (e) { } location.reload(); },
    t: s => s
  };
  document.documentElement.lang = lang === 'kg' ? 'ky' : 'ru';
  if (lang !== 'kg') return;

  const D = global.I18N_KG || {};
  const CY = /[А-Яа-яЁё]/;
  const exact = new Map(), tmpl = new Map();
  const norm = s => s.replace(/\s+/g, ' ').trim();
  for (const k in D) { (k.includes('#') ? tmpl : exact).set(norm(k), D[k]); }
  // фразы для поиска внутри длинного текста (самые длинные первыми)
  const frags = [...exact.keys()].filter(k => k.length >= 4).sort((a, b) => b.length - a.length);
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  let fragRe = null;
  const L = /[А-Яа-яЁёA-Za-z]/;
  const bound = k => (L.test(k[0]) ? '(?<![А-Яа-яЁёA-Za-z])' : '') + esc(k) + (L.test(k[k.length - 1]) ? '(?![А-Яа-яЁёA-Za-z])' : '');
  try { fragRe = new RegExp(frags.map(bound).join('|'), 'g'); } catch (e) { fragRe = null; }

  function tr(s) {
    if (!s || !CY.test(s)) return s;
    const n = norm(s);
    if (exact.has(n)) return keepSpace(s, exact.get(n));
    const nums = [];
    const tk = n.replace(/\d+/g, m => { nums.push(m); return '#'; });
    if (nums.length && tmpl.has(tk)) { let i = 0; return keepSpace(s, tmpl.get(tk).replace(/#/g, () => nums[i++])); }
    if (!fragRe) return s;
    return s.replace(fragRe, m => exact.get(norm(m)) || m);
  }
  function keepSpace(orig, out) {
    const a = orig.match(/^\s*/)[0], b = orig.match(/\s*$/)[0];
    return a + out + b;
  }
  I18N.t = tr;

  const ATTRS = ['title', 'placeholder', 'aria-label'];
  const SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, INPUT: 1 };
  function doText(t) {
    const p = t.parentNode; if (!p || SKIP[p.nodeName]) return;
    const v = t.nodeValue; if (!CY.test(v)) return;
    const o = tr(v); if (o !== v) t.nodeValue = o;
  }
  function doEl(el) {
    for (const a of ATTRS) { const v = el.getAttribute && el.getAttribute(a); if (v && CY.test(v)) { const o = tr(v); if (o !== v) el.setAttribute(a, o); } }
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1 || SKIP[root.nodeName]) return;
    doEl(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n; while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n); }
  }
  const mo = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'characterData') doText(m.target);
      else if (m.type === 'attributes') doEl(m.target);
      else m.addedNodes.forEach(walk);
    }
  });
  function start() {
    document.title = tr(document.title);
    walk(document.body);
    mo.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);

  // системные окна тоже на кыргызском
  const P = global.prompt, A = global.alert, C = global.confirm;
  global.prompt = (m, d) => P.call(global, tr(String(m || '')), d);
  global.alert = m => A.call(global, tr(String(m || '')));
  global.confirm = m => C.call(global, tr(String(m || '')));
})(window);
