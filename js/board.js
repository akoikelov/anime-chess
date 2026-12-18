/* Интерактивная доска: клики и перетаскивание, подсветка, звёзды, стрелки, превращение */
(function (global) {
  'use strict';
  const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
  // содержимое фигуры: символ или аниме-SVG (набор «Аниме-отряд»)
  function pieceInner(t, color, set) {
    const b = document.body.classList;
    const s = set || (b.contains('pieces-anime') ? 'anime' : b.contains('pieces-manas') ? 'manas' : '');
    return (s === 'anime' || s === 'manas') && global.AnimePieces ? global.AnimePieces.svg(t, color, s) : GLYPH[t] + '&#xFE0E;';
  }
  const FILES = 'abcdefgh';

  class BoardView {
    constructor(el, opts) {
      this.el = el;
      this.opts = Object.assign({ orientation: 'w', interactive: true }, opts || {});
      this.chess = null;
      this.selected = null;
      this.stars = new Set();
      this.marks = [];
      this.last = null;
      this.hint = null;
      this.arrows = [];
      this.dotsFor = null; // клетка, для которой показать все ходы (обучение)
      this.onUserMove = null;
      this.canMove = () => true;
      this.el.classList.add('board-wrap');
      this.dangerFor = null;
      this.el.innerHTML = '<div class="magic-base"><i></i><i></i></div><div class="board"></div><canvas class="weather"></canvas><svg class="arrows" viewBox="0 0 800 800"></svg><div class="magic-dust">' + '<b></b>'.repeat(14) + '</div><div class="promo hidden"></div>';
      this.el.querySelectorAll('.magic-dust b').forEach(b => {
        b.style.left = (Math.random() * 100) + '%'; b.style.top = (Math.random() * 100) + '%';
        b.style.animationDelay = (-Math.random() * 6) + 's'; b.style.animationDuration = (4 + Math.random() * 4) + 's';
      });
      this.prevBoard = null;
      this._registerWeather();
      this.grid = this.el.querySelector('.board');
      this.svg = this.el.querySelector('.arrows');
      this.promoEl = this.el.querySelector('.promo');
      this._bindPointer();
    }

    setChess(ch) { this.chess = ch; this.selected = null; this.render(); }
    setOrientation(o) { this.opts.orientation = o; this.render(); }

    _sqAt(r, c) { // визуальные координаты -> индекс
      return this.opts.orientation === 'w' ? r * 8 + c : (7 - r) * 8 + (7 - c);
    }
    _rc(sq) {
      const r = sq >> 3, c = sq & 7;
      return this.opts.orientation === 'w' ? [r, c] : [7 - r, 7 - c];
    }

    render() {
      if (!this.chess) return;
      const ch = this.chess;
      const legalTargets = new Map();
      if (this.selected !== null) {
        for (const m of ch.moves({ square: this.selected })) legalTargets.set(m.to, m);
      }
      const dots = new Set();
      if (this.dotsFor) {
        const s = Chess.sqIndex(this.dotsFor);
        const c2 = ch.clone(); c2.turn = Chess.colorOf(c2.board[s] || 'P');
        for (const m of c2.moves({ square: s })) dots.add(m.to);
      }
      const checkSq = ch.inCheck() ? ch.kingSq(ch.turn) : -1;
      const danger = this._danger(ch);
      let html = '';
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const sq = this._sqAt(r, c);
          const light = ((sq >> 3) + (sq & 7)) % 2 === 0;
          const cls = ['sq', light ? 'light' : 'dark'];
          if (this.last && (this.last[0] === sq || this.last[1] === sq)) cls.push('last');
          if (this.selected === sq) cls.push('sel');
          if (this.hint && this.hint.includes(sq)) cls.push('hint');
          if (this.marks.includes(sq)) cls.push('mark');
          if (sq === checkSq) cls.push('check');
          if (danger.has(sq)) cls.push('danger');
          const p = ch.board[sq];
          let inner = '';
          if (this.stars.has(sq)) inner += '<span class="star">★</span>';
          if (p) {
            const col = Chess.colorOf(p) === 'w' ? 'pw' : 'pb';
            inner += `<span class="piece ${col}${this.popSq === sq ? ' pop' : ''}" data-sq="${sq}">${pieceInner(p.toLowerCase(), col === 'pw' ? 'w' : 'b')}</span>`;
          }
          if (legalTargets.has(sq) || dots.has(sq)) inner += `<span class="${p ? 'ring' : 'dot'}"></span>`;
          if (c === 0) inner += `<span class="coord rank">${8 - (sq >> 3)}</span>`;
          if (r === 7) inner += `<span class="coord file">${FILES[sq & 7]}</span>`;
          html += `<div class="${cls.join(' ')}" data-sq="${sq}">${inner}</div>`;
        }
      }
      this.grid.innerHTML = html;
      const is3d = document.body.classList.contains('mode3d');
      // волшебство в 3D-режиме: след заклинания и вспышка на клетке
      if (is3d && this.popSq !== null && this.popSq !== undefined && this.last && this.last[1] === this.popSq) {
        const prev = this.prevBoard && this.prevBoard[this.popSq];
        const cur = ch.board[this.popSq];
        const capture = !!(prev && cur && Chess.colorOf(prev) !== Chess.colorOf(cur));
        const mover = this.prevBoard && this.prevBoard[this.last[0]];
        this._spell(this.last[0], this.popSq, cur && Chess.colorOf(cur) === 'w', capture, {
          type: cur ? cur.toLowerCase() : 'p', captured: capture ? prev : null,
          promo: !!(mover && mover.toLowerCase() === 'p' && cur && cur.toLowerCase() !== 'p'),
          castle: !!(cur && cur.toLowerCase() === 'k' && Math.abs((this.popSq & 7) - (this.last[0] & 7)) === 2),
          check: ch.inCheck(), mate: ch.isCheckmate && ch.isCheckmate(), kingSq: ch.inCheck() ? ch.kingSq(ch.turn) : -1 });
      }
      // живые каменные шахматы: удар, раскол, пыль (в любом режиме)
      if (document.body.classList.contains('pieces-stone') && this.popSq !== null && this.popSq !== undefined && this.last && this.last[1] === this.popSq) {
        const prev = this.prevBoard && this.prevBoard[this.popSq], cur = ch.board[this.popSq];
        const capture = !!(prev && cur && Chess.colorOf(prev) !== Chess.colorOf(cur));
        this._stone(this.popSq, cur, capture ? prev : null, ch);
      }
      this.prevBoard = ch.board.slice();
      // плавное скольжение фигуры
      if (is3d && this.popSq !== null && this.popSq !== undefined && this.last && this.last[1] === this.popSq && !this.noAnim) {
        const pe = this.grid.querySelector(`.piece[data-sq="${this.popSq}"]`);
        const fromEl = this.grid.querySelector(`.sq[data-sq="${this.last[0]}"]`);
        const toEl = this.grid.querySelector(`.sq[data-sq="${this.popSq}"]`);
        const kind = (ch.board[this.popSq] || '').toLowerCase();
        if (pe && fromEl && toEl && pe.animate && (kind === 'n' || kind === 'q' || kind === 'r')) {
          this._move3d(pe, fromEl, toEl, kind, Chess.colorOf(ch.board[this.popSq]) === 'w');
        } else if (pe && fromEl && toEl) {
          pe.classList.remove('pop');
          pe.style.transition = 'none';
          pe.style.translate = `${fromEl.offsetLeft - toEl.offsetLeft}px ${fromEl.offsetTop - toEl.offsetTop}px 30px`;
          pe.style.zIndex = 6;
          pe.getBoundingClientRect();
          pe.style.transition = 'translate .38s cubic-bezier(.3,1.2,.5,1)';
          pe.style.translate = '';
          setTimeout(() => { pe.style.zIndex = ''; pe.style.transition = ''; }, 420);
        }
      } else if (this.popSq !== null && this.popSq !== undefined && this.last && this.last[1] === this.popSq && !this.noAnim) {
        const pe = this.grid.querySelector(`.piece[data-sq="${this.popSq}"]`);
        const fromEl = this.grid.querySelector(`.sq[data-sq="${this.last[0]}"]`);
        const toEl = this.grid.querySelector(`.sq[data-sq="${this.popSq}"]`);
        if (pe && fromEl && toEl) {
          const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
          pe.classList.remove('pop');
          pe.style.transition = 'none';
          pe.style.transform = `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(1.15)`;
          pe.style.zIndex = 6;
          pe.getBoundingClientRect();
          pe.style.transition = 'transform .26s cubic-bezier(.3,1.3,.5,1)';
          pe.style.transform = '';
          setTimeout(() => { pe.style.zIndex = ''; pe.style.transition = ''; }, 300);
        }
      }
      if (global.Board3D && Board3D.on) Board3D.sync(this);
      this.noAnim = false;
      this.popSq = null;
      this._renderArrows();
    }

    // фигуры под ударом: атакованы и не защищены, или атакованы пешкой
    _danger(ch) {
      const out = new Set();
      const col = this.dangerFor === 'turn' ? ch.turn : this.dangerFor;
      if (!col || !ch.attacked) return out;
      const them = col === 'w' ? 'b' : 'w';
      for (let sq = 0; sq < 64; sq++) {
        const p = ch.board[sq];
        if (!p || Chess.colorOf(p) !== col || p.toLowerCase() === 'k') continue;
        if (!ch.attacked(sq, them)) continue;
        let byPawn = false;
        if (p.toLowerCase() !== 'p') {
          const f = sq & 7, dir = col === 'w' ? -8 : 8, ep = col === 'w' ? 'p' : 'P';
          for (const df of [-1, 1]) { const t = sq + dir + df; if (f + df >= 0 && f + df <= 7 && t >= 0 && t < 64 && ch.board[t] === ep) byPawn = true; }
        }
        if (byPawn || !ch.attacked(sq, col)) out.add(sq);
      }
      return out;
    }
    // экранный прямоугольник клетки (в настоящем 3D — проекция с камеры)
    sqRect(sq) {
      const r3 = global.Board3D && Board3D.on && Board3D.rect(this, sq);
      if (r3) return r3;
      const e = this.grid.querySelector(`.sq[data-sq="${sq}"]`);
      return e ? e.getBoundingClientRect() : null;
    }
    // нажатие на клетку без перетаскивания (используется 3D-доской)
    tapSquare(sq) {
      if (!this.opts.interactive || !this.chess || this.busy) return;
      const p = this.chess.board[sq];
      if (this.selected !== null && this.selected !== sq) {
        const ok = this.chess.moves({ square: this.selected }).some(m => m.to === sq);
        if (ok) { this._tryMove(this.selected, sq); return; }
      }
      if (p && Chess.colorOf(p) === this.chess.turn && this.canMove(sq)) {
        this.selected = this.selected === sq ? null : sq; this.render();
      } else if (this.selected !== null) { this.selected = null; this.render(); }
    }
    _center(sq) {
      const r = this.sqRect(sq);
      if (!r) return null;
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width };
    }
    // 🔮 3D (CSS): конь крутится в прыжке, ферзь и ладья проходят через портал
    _move3d(pe, fromEl, toEl, kind, white) {
      const dx = fromEl.offsetLeft - toEl.offsetLeft, dy = fromEl.offsetTop - toEl.offsetTop;
      pe.classList.remove('pop'); pe.style.zIndex = 6;
      // слой эффектов в плоскости доски: не пропадает при перерисовке клеток
      const layer = this.el, ctr = el => [el.offsetLeft + el.offsetWidth / 2, el.offsetTop + el.offsetHeight / 2];
      const spark = (host, x, y, z, delay, color) => {
        const [cx, cy] = ctr(host);
        const b = document.createElement('i'); b.className = 'spark3d';
        b.style.cssText = `left:${cx}px;top:${cy}px;--x:${x}px;--y:${y}px;--z:${z}px;--c:${color};animation-delay:${delay}ms`;
        layer.appendChild(b); setTimeout(() => b.remove(), delay + 900);
      };
      if (kind === 'n') {
        const D = 760, col = white ? '#ffd36e' : '#c77dff';
        pe.animate([
          { translate: `${dx}px ${dy}px 30px`, transform: 'rotateY(0deg) rotateZ(0deg)' },
          { translate: `${dx * .5}px ${dy * .5}px 170px`, transform: 'rotateY(360deg) rotateZ(14deg)', offset: .5 },
          { translate: '0 -6% 0', transform: 'rotateY(720deg) rotateZ(0deg)' }
        ], { duration: D, easing: 'cubic-bezier(.45,.05,.4,1)' });
        for (let i = 0; i <= 14; i++) {
          const t = i / 14, a = t * 18, r = 18;
          spark(toEl, dx * (1 - t) + Math.cos(a) * r, dy * (1 - t) + Math.sin(a) * r, 40 + Math.sin(Math.PI * t) * 150, t * D, col);
        }
        setTimeout(() => { for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; spark(toEl, Math.cos(a) * 30, Math.sin(a) * 30, 20, 0, col); } }, D - 40);
        setTimeout(() => { pe.style.zIndex = ''; }, D + 20);
        return;
      }
      const D = 1050, pc = kind === 'q' ? (white ? '#ff7ad9' : '#b06bff') : (white ? '#5ee7ff' : '#7a5cff');
      const portal = (host, delay, life) => setTimeout(() => {
        const [cx, cy] = ctr(host), w = host.offsetWidth * 1.6;
        const p = document.createElement('div'); p.className = 'portal3d'; p.style.setProperty('--pc', pc); p.style.animationDuration = life + 'ms';
        p.style.cssText += `;left:${cx - w / 2}px;top:${cy - w / 2}px;width:${w}px;height:${w}px`;
        p.innerHTML = '<i></i><b></b>'; layer.appendChild(p); setTimeout(() => p.remove(), life);
        for (let i = 0; i < 8; i++) spark(host, (Math.random() - .5) * 40, (Math.random() - .5) * 40, 10 + Math.random() * 60, Math.random() * life * .6, pc);
      }, delay);
      portal(fromEl, 0, 620); portal(toEl, 380, 680);
      pe.animate([
        { translate: `${dx}px ${dy}px 30px`, transform: 'rotateY(0deg) scale(1)', opacity: 1, filter: 'brightness(1)' },
        { translate: `${dx}px ${dy}px 0px`, transform: 'rotateY(540deg) scale(.08)', opacity: 0, filter: `brightness(2.5) drop-shadow(0 0 12px ${pc})`, offset: .42 },
        { translate: '0 0 0', transform: 'rotateY(-540deg) scale(.08)', opacity: 0, filter: `brightness(2.5) drop-shadow(0 0 12px ${pc})`, offset: .55 },
        { translate: '0 -6% 0', transform: 'rotateY(0deg) scale(1)', opacity: 1, filter: 'brightness(1)' }
      ], { duration: D, easing: 'ease-in-out' });
      setTimeout(() => { pe.style.zIndex = ''; }, D + 20);
    }

    _fx(html, ms) {
      const layer = document.createElement('div'); layer.className = 'spell-layer';
      layer.innerHTML = html; document.body.appendChild(layer);
      layer.querySelectorAll('.spell-word').forEach(w => { // надпись не должна уходить за край экрана
        const r = w.getBoundingClientRect(), x = parseFloat(w.style.left), y = parseFloat(w.style.top);
        w.style.left = Math.min(Math.max(x, r.width / 2 + 8), innerWidth - r.width / 2 - 8) + 'px';
        w.style.top = Math.max(y, r.height / 2 + 70) + 'px';
      });
      setTimeout(() => layer.remove(), ms || 1600);
      return layer;
    }
    _bolt(ax, ay, bx, by, col, cls) {
      let pts = `${ax},${ay}`;
      const n = 7;
      for (let i = 1; i < n; i++) {
        const t = i / n, nx = -(by - ay), ny = bx - ax, l = Math.hypot(nx, ny) || 1, off = (Math.random() - .5) * 34;
        pts += ` ${ax + (bx - ax) * t + nx / l * off},${ay + (by - ay) * t + ny / l * off}`;
      }
      pts += ` ${bx},${by}`;
      return `<svg class="bolt ${cls || ''}" width="100%" height="100%"><polyline points="${pts}" stroke="${col}" /><polyline class="core" points="${pts}" /></svg>`;
    }
    _magic(from, to, white, o) {
      const A = this._center(from), B = this._center(to);
      if (!A || !B) return;
      const col = white ? '#ffd36e' : '#c77dff';
      let h = '';
      const sparks = (x, y, n, d, cols, delay) => {
        let q = '';
        for (let i = 0; i < n; i++) {
          const ang = Math.random() * Math.PI * 2, dd = d * (.5 + Math.random() * .7);
          q += `<i class="spark" style="left:${x}px;top:${y}px;--dx:${Math.cos(ang) * dd}px;--dy:${Math.sin(ang) * dd - 20}px;background:${cols[i % cols.length]};animation-delay:${delay || 0}s"></i>`;
        }
        return q;
      };
      const stone = document.body.classList.contains('pieces-stone');
      if (stone) o = Object.assign({}, o, { type: '-', captured: null, mate: false });
      // заклинание фигуры
      if (o.type === 'n') h += this._bolt(A.x, A.y, B.x, B.y, white ? '#fff27a' : '#9be7ff');
      if (o.type === 'b') {
        const len = Math.hypot(B.x - A.x, B.y - A.y), ang = Math.atan2(B.y - A.y, B.x - A.x) * 180 / Math.PI;
        h += `<i class="ray" style="left:${A.x}px;top:${A.y}px;width:${len}px;transform:rotate(${ang}deg);--c:${col}"></i>`;
      }
      if (o.type === 'r') {
        h += `<i class="quake" style="left:${B.x}px;top:${B.y}px;--s:${B.w * 1.2}px;--c:${col}"></i>`;
        for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; h += `<i class="rock" style="left:${B.x}px;top:${B.y}px;--dx:${Math.cos(a) * 70}px;--dy:${Math.sin(a) * 40 - 30}px"></i>`; }
      }
      if (o.type === 'q') {
        h += `<i class="star-burst" style="left:${B.x}px;top:${B.y}px"></i>`;
        h += sparks(B.x, B.y, 18, 90, ['#ff7eb6', '#ffd36e', '#7df9ff', '#b6ff8a', '#c77dff'], .25);
      }
      if (o.type === 'k' && !o.castle) h += `<i class="dome" style="left:${B.x}px;top:${B.y}px;--s:${B.w * 1.6}px;--c:${col}"></i>`;
      // рокировка: порталы для ладьи
      if (o.castle) {
        const rf = (to & 7) > (from & 7) ? from + 3 : from - 4, rt = (to & 7) > (from & 7) ? from + 1 : from - 1;
        const R1 = this._center(rf), R2 = this._center(rt);
        if (R1 && R2) h += `<i class="portal" style="left:${R1.x}px;top:${R1.y}px;--s:${R1.w * 1.3}px"></i><i class="portal" style="left:${R2.x}px;top:${R2.y}px;--s:${R2.w * 1.3}px;animation-delay:.2s"></i>`;
        h += `<b class="spell-word" style="left:${B.x}px;top:${B.y - 40}px">Телепорт!</b>`;
      }
      // превращение пешки: столб света
      if (o.promo) {
        h += `<i class="pillar" style="left:${B.x}px;top:${B.y}px;--s:${B.w}px"></i>` + sparks(B.x, B.y, 24, 110, ['#fff', '#ffd36e', '#7df9ff'], .3);
        h += `<b class="spell-word" style="left:${B.x}px;top:${B.y - 70}px">Превращение!</b>`;
      }
      // взятие: призрак съеденной фигуры улетает
      if (o.captured) {
        const g = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }[o.captured.toLowerCase()];
        h += `<span class="soul ${Chess.colorOf(o.captured) === 'w' ? 'w' : 'b'}" style="left:${B.x}px;top:${B.y}px;font-size:${B.w * .9}px">${g}&#xFE0E;</span>`;
        h += `<i class="flames" style="left:${B.x}px;top:${B.y}px;--s:${B.w}px"></i>`;
      }
      // шах: молния с неба в короля
      if (o.check && o.kingSq >= 0) {
        const K = this._center(o.kingSq);
        if (K) {
          h += this._bolt(K.x + (Math.random() - .5) * 120, Math.max(0, K.y - 420), K.x, K.y, '#ff4d7a', 'sky');
          h += `<i class="zap-flash"></i>` + sparks(K.x, K.y, 14, 70, ['#ff4d7a', '#fff', '#ffd36e'], .25);
        }
      }
      // мат: магический взрыв и портал
      if (o.mate && o.kingSq >= 0) {
        const K = this._center(o.kingSq);
        if (K) {
          h += `<i class="mate-portal" style="left:${K.x}px;top:${K.y}px"></i><i class="mate-portal p2" style="left:${K.x}px;top:${K.y}px"></i>`;
          h += sparks(K.x, K.y, 50, 260, ['#ff7eb6', '#ffd36e', '#7df9ff', '#c77dff', '#fff'], .35);
          h += `<b class="spell-word big" style="left:${K.x}px;top:${K.y - 60}px">МАТ!</b>`;
        }
      }
      if (h) this._fx(h, o.mate ? 2600 : 1700);
    }
    _stone(to, cur, captured, ch) {
      const delay = this.noAnim ? 0 : 330;
      const G = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
      const fire = (name, detail) => window.dispatchEvent(new CustomEvent('stonefx', { detail: Object.assign({ name }, detail || {}) }));
      setTimeout(() => {
        const B = this._center(to);
        if (!B) return;
        const pe = this.grid.querySelector(`.piece[data-sq="${to}"]`);
        let h = '';
        const dust = (x, y, n, spread, cls) => {
          let q = '';
          for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2, d = spread * (.4 + Math.random() * .8);
            q += `<i class="dust ${cls || ''}" style="left:${x}px;top:${y + B.w * .3}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d * .45 - 10}px;--sz:${8 + Math.random() * 16}px;animation-delay:${Math.random() * .08}s"></i>`;
          }
          return q;
        };
        if (captured) {
          if (pe) { pe.classList.add('strike'); setTimeout(() => pe.classList.remove('strike'), 600); }
          // осколки съеденной статуи
          const g = G[captured.toLowerCase()], wc = Chess.colorOf(captured) === 'w' ? 'w' : 'b';
          const shards = [[0, 0, 55, 0, 40, 45, 0, 35], [55, 0, 100, 0, 100, 40, 40, 45], [0, 35, 40, 45, 30, 75, 0, 70], [40, 45, 100, 40, 100, 70, 60, 72],
            [30, 75, 60, 72, 55, 100, 25, 100], [0, 70, 30, 75, 25, 100, 0, 100], [60, 72, 100, 70, 100, 100, 55, 100], [40, 45, 60, 72, 30, 75, 32, 60]];
          shards.forEach((c, i) => {
            const poly = `polygon(${c[0]}% ${c[1]}%, ${c[2]}% ${c[3]}%, ${c[4]}% ${c[5]}%, ${c[6]}% ${c[7]}%)`;
            const cx = (c[0] + c[2] + c[4] + c[6]) / 4 - 50, cy = (c[1] + c[3] + c[5] + c[7]) / 4 - 50;
            const dx = cx * (2.2 + Math.random() * 2) + (Math.random() - .5) * 40, up = -(40 + Math.random() * 70);
            h += `<span class="shard ${wc}" style="left:${B.x}px;top:${B.y}px;font-size:${B.w * .95}px;clip-path:${poly};--dx:${dx}px;--up:${up}px;--rot:${(Math.random() - .5) * 540}deg;animation-delay:.05s">${g}&#xFE0E;</span>`;
          });
          h += `<i class="crack-flash" style="left:${B.x}px;top:${B.y}px;--s:${B.w * 1.6}px"></i>` + dust(B.x, B.y, 18, B.w * 1.4);
          h += `<b class="spell-word stone-word" style="left:${B.x}px;top:${B.y - B.w}px">${['БАХ!', 'КРАК!', 'ХРЯСЬ!', 'БУМ!'][Math.floor(Math.random() * 4)]}</b>`;
          this.el.classList.add('stone-hit'); setTimeout(() => this.el.classList.remove('stone-hit'), 450);
          fire('crack', { big: captured.toLowerCase() !== 'p' });
        } else {
          h += dust(B.x, B.y, 7, B.w * .7, 'small');
          if (pe) { pe.classList.add('land'); setTimeout(() => pe.classList.remove('land'), 400); }
          fire('thud');
        }
        if (ch.inCheck()) {
          const K = this.grid.querySelector(`.piece[data-sq="${ch.kingSq(ch.turn)}"]`);
          if (K) K.classList.add('tremble');
        }
        if (ch.isCheckmate && ch.isCheckmate()) {
          const ks = ch.kingSq(ch.turn), KC = this._center(ks), KE = this.grid.querySelector(`.piece[data-sq="${ks}"]`);
          if (KC) {
            setTimeout(() => {
              if (KE) KE.classList.add('crumble');
              const g = G.k, wc = ch.turn === 'w' ? 'w' : 'b';
              let q = '';
              for (let i = 0; i < 14; i++) {
                const x0 = (i % 4) * 25, y0 = Math.floor(i / 4) * 25;
                q += `<span class="shard ${wc} slow" style="left:${KC.x}px;top:${KC.y}px;font-size:${KC.w * .95}px;clip-path:polygon(${x0}% ${y0}%, ${x0 + 30}% ${y0}%, ${x0 + 25}% ${y0 + 30}%, ${x0 - 3}% ${y0 + 26}%);--dx:${(x0 - 40) * 2.5}px;--up:${-30 - Math.random() * 60}px;--rot:${(Math.random() - .5) * 400}deg"></span>`.replace('></span>', `>${g}&#xFE0E;</span>`);
              }
              q += dust(KC.x, KC.y, 30, KC.w * 2.2) + `<b class="spell-word big stone-word" style="left:${KC.x}px;top:${KC.y - 70}px">Король повержен!</b>`;
              this._fx(q, 2600);
              fire('crumble');
            }, 500);
          }
        }
        if (h) this._fx(h, 1800);
      }, delay);
    }
    _spell(from, to, white, capture, o) {
      if (o) this._magic(from, to, white, o);
      const fe = this.grid.querySelector(`.sq[data-sq="${from}"]`), te = this.grid.querySelector(`.sq[data-sq="${to}"]`);
      if (!fe || !te) return;
      const a = fe.getBoundingClientRect(), b = te.getBoundingClientRect();
      const ax = a.left + a.width / 2, ay = a.top + a.height / 2, bx = b.left + b.width / 2, by = b.top + b.height / 2;
      const col = white ? ['#ffe27a', '#fff6c8', '#ffb347'] : ['#c77dff', '#7df9ff', '#ff7eb6'];
      const layer = document.createElement('div'); layer.className = 'spell-layer';
      let html = '';
      for (let i = 0; i < 16; i++) {
        const t = i / 15, x = ax + (bx - ax) * t + (Math.random() - .5) * 18, y = ay + (by - ay) * t + (Math.random() - .5) * 18 - Math.sin(t * Math.PI) * 26;
        html += `<i class="trail" style="left:${x}px;top:${y}px;background:${col[i % 3]};animation-delay:${(t * .3).toFixed(2)}s"></i>`;
      }
      const n = capture ? 26 : 12;
      for (let i = 0; i < n; i++) {
        const ang = Math.random() * Math.PI * 2, d = (capture ? 60 : 34) + Math.random() * (capture ? 70 : 30);
        html += `<i class="spark" style="left:${bx}px;top:${by}px;--dx:${Math.cos(ang) * d}px;--dy:${Math.sin(ang) * d - 20}px;background:${col[i % 3]};animation-delay:.3s"></i>`;
      }
      if (capture) html += `<i class="rune-flash" style="left:${bx}px;top:${by}px"></i>`;
      layer.innerHTML = html;
      document.body.appendChild(layer);
      setTimeout(() => layer.remove(), 1400);
      const ring = document.createElement('span'); ring.className = 'spell-ring' + (capture ? ' cap' : '') + (white ? ' w' : ' b');
      setTimeout(() => { const t2 = this.grid.querySelector(`.sq[data-sq="${to}"]`); if (t2) { t2.appendChild(ring); setTimeout(() => ring.remove(), 900); } }, 300);
    }

    _renderArrows() {
      let s = '<defs><marker id="ah" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="3.2" markerHeight="3.2" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke"/></marker></defs>';
      for (const a of this.arrows) {
        const f = typeof a[0] === 'string' ? Chess.sqIndex(a[0]) : a[0];
        const t = typeof a[1] === 'string' ? Chess.sqIndex(a[1]) : a[1];
        const [r1, c1] = this._rc(f), [r2, c2] = this._rc(t);
        const x1 = c1 * 100 + 50, y1 = r1 * 100 + 50, x2 = c2 * 100 + 50, y2 = r2 * 100 + 50;
        const len = Math.hypot(x2 - x1, y2 - y1), k = (len - 30) / len;
        const col = a[2] || 'rgba(255,90,160,.85)';
        s += `<line x1="${x1}" y1="${y1}" x2="${x1 + (x2 - x1) * k}" y2="${y1 + (y2 - y1) * k}" stroke="${col}" stroke-width="16" stroke-linecap="round" marker-end="url(#ah)" fill="${col}"/>`;
      }
      this.svg.innerHTML = s;
    }

    flash(sq, kind) {
      if (global.Board3D && Board3D.flash(this, sq, kind)) return;
      const n = this.grid.querySelector(`[data-sq="${sq}"]`);
      if (!n) return;
      n.classList.add(kind === 'good' ? 'flash-good' : 'flash-bad');
      if (kind !== 'good') this.el.classList.add('shake');
      setTimeout(() => { this.el.classList.remove('shake'); }, 450);
    }

    _bindPointer() {
      let drag = null;
      // в 3D-режиме клик может попасть в саму доску, а не в клетку: ищем клетку по координатам
      const sqByGeometry = (x, y) => {
        let best = null, bd = 1e9;
        this.grid.querySelectorAll('.sq').forEach(el => {
          const r = el.getBoundingClientRect();
          if (x < r.left || x > r.right || y < r.top || y > r.bottom) return;
          const d = Math.hypot(x - (r.left + r.width / 2), y - (r.top + r.height / 2));
          if (d < bd) { bd = d; best = el; }
        });
        return best;
      };
      const sqElAt = (target, x, y) => {
        const sqEl = target && target.closest && target.closest('.sq');
        if (sqEl && this.grid.contains(sqEl)) return sqEl;
        return target && (target === this.grid || this.el.contains(target)) ? sqByGeometry(x, y) : null;
      };
      const sqFromPoint = (x, y) => {
        const sqEl = sqElAt(document.elementFromPoint(x, y), x, y);
        return sqEl ? +sqEl.dataset.sq : null;
      };
      this.el.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.promo') || e.target.classList.contains('b3d')) return;
        if (document.body.classList.contains('mode3d')) {
          let q = '';
          for (let i = 0; i < 7; i++) { const a = Math.random() * Math.PI * 2, d = 20 + Math.random() * 25; q += `<i class="spark tap" style="left:${e.clientX}px;top:${e.clientY}px;--dx:${Math.cos(a) * d}px;--dy:${Math.sin(a) * d}px"></i>`; }
          this._fx(q, 700);
        }
        if (!this.opts.interactive || !this.chess || this.busy) return;
        const sqEl = sqElAt(e.target, e.clientX, e.clientY);
        if (!sqEl) return;
        const sq = +sqEl.dataset.sq;
        const p = this.chess.board[sq];
        // ход на выбранную клетку
        if (this.selected !== null && this.selected !== sq) {
          const ok = this.chess.moves({ square: this.selected }).some(m => m.to === sq);
          if (ok) { this._tryMove(this.selected, sq); return; }
        }
        if (p && Chess.colorOf(p) === this.chess.turn && this.canMove(sq)) {
          const was = this.selected === sq;
          this.selected = sq;
          this.render();
          const pieceEl = this.grid.querySelector(`.piece[data-sq="${sq}"]`);
          if (pieceEl) {
            const rect = pieceEl.getBoundingClientRect();
            const ghost = pieceEl.cloneNode(true);
            ghost.classList.add('ghost');
            ghost.style.width = rect.width + 'px'; ghost.style.height = rect.height + 'px';
            ghost.style.fontSize = getComputedStyle(pieceEl).fontSize;
            document.body.appendChild(ghost);
            drag = { from: sq, ghost, pieceEl, was, moved: false, sx: e.clientX, sy: e.clientY };
            this._moveGhost(drag, e.clientX, e.clientY);
            ghost.style.display = 'none';
          }
          e.preventDefault();
        } else if (this.selected !== null) {
          this.selected = null; this.render();
        }
      });
      window.addEventListener('pointermove', (e) => {
        if (!drag) return;
        if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6) {
          drag.moved = true; drag.ghost.style.display = ''; drag.pieceEl.style.opacity = '.25';
        }
        if (drag.moved) this._moveGhost(drag, e.clientX, e.clientY);
      });
      window.addEventListener('pointerup', (e) => {
        if (!drag) return;
        const d = drag; drag = null;
        d.ghost.remove();
        if (d.pieceEl) d.pieceEl.style.opacity = '';
        if (!d.moved) { if (d.was) { this.selected = null; this.render(); } return; }
        const to = sqFromPoint(e.clientX, e.clientY);
        if (to !== null && to !== d.from && this.chess.moves({ square: d.from }).some(m => m.to === to)) {
          this.noAnim = true;
          this._tryMove(d.from, to);
        } else this.render();
      });
    }
    _moveGhost(d, x, y) {
      d.ghost.style.left = (x - d.ghost.offsetWidth / 2) + 'px';
      d.ghost.style.top = (y - d.ghost.offsetHeight / 2) + 'px';
    }

    _tryMove(from, to) {
      const ms = this.chess.moves({ square: from }).filter(m => m.to === to);
      this.selected = null;
      if (!ms.length) { this.render(); return; }
      if (ms[0].promo) {
        this._askPromo(Chess.colorOf(ms[0].piece), (pr) => { if (this.onUserMove) this.onUserMove(from, to, pr); });
      } else if (this.onUserMove) this.onUserMove(from, to);
    }

    _askPromo(color, cb) {
      const pcs = [['q', 'Ферзь'], ['r', 'Ладья'], ['b', 'Слон'], ['n', 'Конь']];
      const old = document.querySelector('.promo-modal'); if (old) old.remove();
      const M = document.createElement('div');
      M.className = 'promo-modal';
      M.innerHTML = '<div class="promo-box"><div class="promo-title">👑 Во что превратить пешку?</div><div class="promo-row">' +
        pcs.map(([p, name]) => `<button data-p="${p}" class="promo-btn ${color === 'w' ? 'w' : 'b'}"><span>${pieceInner(p, color === 'w' ? 'w' : 'b')}</span><small>${name}</small></button>`).join('') + '</div></div>';
      document.body.appendChild(M);
      M.querySelectorAll('button').forEach(b => b.onclick = () => { M.remove(); cb(b.dataset.p); });
    }
  }

  /* ---------- Погода на доске ---------- */
  BoardView.weather = 'none';
  const WX = {
    snow: { n: 46, make: (w, h) => ({ x: Math.random() * w, y: Math.random() * h, r: 1.5 + Math.random() * 3, vy: .35 + Math.random() * .7, vx: (Math.random() - .5) * .4, ph: Math.random() * 6 }) },
    sakura: { n: 22, make: (w, h) => ({ x: Math.random() * w, y: Math.random() * h, r: 4 + Math.random() * 4, vy: .5 + Math.random() * .6, vx: .3 + Math.random() * .5, ph: Math.random() * 6, rot: Math.random() * 6 }) },
    leaves: { n: 18, make: (w, h) => ({ x: Math.random() * w, y: Math.random() * h, r: 5 + Math.random() * 4, vy: .6 + Math.random() * .7, vx: (Math.random() - .3) * .8, ph: Math.random() * 6, rot: Math.random() * 6, c: ['#ff9f43', '#ee5a24', '#f6b93b', '#c0392b'][Math.floor(Math.random() * 4)] }) },
    fireflies: { n: 16, make: (w, h) => ({ x: Math.random() * w, y: Math.random() * h, r: 2 + Math.random() * 2, vx: (Math.random() - .5) * .6, vy: (Math.random() - .5) * .6, ph: Math.random() * 6 }) },
    rain: { n: 70, make: (w, h) => ({ x: Math.random() * w * 1.2, y: Math.random() * h, l: 10 + Math.random() * 14, vy: 7 + Math.random() * 5 }) }
  };
  let flash = 0;
  function drawWeather(bv, t) {
    const cv = bv.el.querySelector('canvas.weather');
    if (!cv) return;
    const kind = BoardView.weather;
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, global.devicePixelRatio || 1);
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    if (!WX[kind]) { bv._wx = null; return; }
    if (!bv._wx || bv._wxKind !== kind) { bv._wx = Array.from({ length: WX[kind].n }, () => WX[kind].make(w, h)); bv._wxKind = kind; }
    for (const p of bv._wx) {
      if (kind === 'snow') {
        p.y += p.vy; p.x += p.vx + Math.sin(t / 900 + p.ph) * .3;
        g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, 7); g.fill();
      } else if (kind === 'sakura' || kind === 'leaves') {
        p.y += p.vy; p.x += p.vx + Math.sin(t / 700 + p.ph) * .5; p.rot += .02;
        g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, Math.abs(Math.sin(t / 500 + p.ph)) * .6 + .4);
        g.fillStyle = kind === 'sakura' ? 'rgba(255,170,205,.9)' : p.c;
        g.beginPath(); g.ellipse(0, 0, p.r, p.r * .6, 0, 0, 7); g.fill(); g.restore();
      } else if (kind === 'fireflies') {
        p.x += p.vx + Math.sin(t / 1200 + p.ph) * .4; p.y += p.vy + Math.cos(t / 1300 + p.ph) * .4;
        if (p.x < 0 || p.x > w) p.vx *= -1; if (p.y < 0 || p.y > h) p.vy *= -1;
        const a = .4 + .6 * Math.abs(Math.sin(t / 600 + p.ph));
        const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5);
        gr.addColorStop(0, `rgba(255,245,150,${a})`); gr.addColorStop(1, 'rgba(255,245,150,0)');
        g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r * 5, 0, 7); g.fill();
      } else if (kind === 'rain') {
        p.y += p.vy; p.x -= p.vy * .25;
        g.strokeStyle = 'rgba(170,200,255,.55)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + p.l * .25, p.y - p.l); g.stroke();
      }
      if (p.y > h + 12) { p.y = -12; p.x = Math.random() * w * (kind === 'rain' ? 1.2 : 1); }
      if (p.x > w + 12) p.x = -12; if (p.x < -12 && kind !== 'rain') p.x = w + 12;
    }
    if (kind === 'rain') {
      if (Math.random() < .0025) flash = 1;
      if (flash > 0) { g.fillStyle = `rgba(230,235,255,${flash * .55})`; g.fillRect(0, 0, w, h); flash -= .06; }
    }
  }
  const boards = new Set();
  BoardView.prototype._registerWeather = function () { boards.add(this); };
  function loop(t) {
    for (const bv of boards) { if (!document.body.contains(bv.el)) { boards.delete(bv); continue; } drawWeather(bv, t); }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  BoardView.GLYPH = GLYPH;
  BoardView.pieceInner = pieceInner;
  global.BoardView = BoardView;
})(window);
