/* Интерактивная доска: клики и перетаскивание, подсветка, звёзды, стрелки, превращение */
(function (global) {
  'use strict';
  const GLYPH = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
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
      this.el.innerHTML = '<div class="board"></div><svg class="arrows" viewBox="0 0 800 800"></svg><div class="promo hidden"></div>';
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
          const p = ch.board[sq];
          let inner = '';
          if (this.stars.has(sq)) inner += '<span class="star">★</span>';
          if (p) {
            const col = Chess.colorOf(p) === 'w' ? 'pw' : 'pb';
            inner += `<span class="piece ${col}${this.popSq === sq ? ' pop' : ''}" data-sq="${sq}">${GLYPH[p.toLowerCase()]}&#xFE0E;</span>`;
          }
          if (legalTargets.has(sq) || dots.has(sq)) inner += `<span class="${p ? 'ring' : 'dot'}"></span>`;
          if (c === 0) inner += `<span class="coord rank">${8 - (sq >> 3)}</span>`;
          if (r === 7) inner += `<span class="coord file">${FILES[sq & 7]}</span>`;
          html += `<div class="${cls.join(' ')}" data-sq="${sq}">${inner}</div>`;
        }
      }
      this.grid.innerHTML = html;
      // плавное скольжение фигуры
      if (this.popSq !== null && this.popSq !== undefined && this.last && this.last[1] === this.popSq && !this.noAnim) {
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
      this.noAnim = false;
      this.popSq = null;
      this._renderArrows();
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
      const n = this.grid.querySelector(`[data-sq="${sq}"]`);
      if (!n) return;
      n.classList.add(kind === 'good' ? 'flash-good' : 'flash-bad');
      if (kind !== 'good') this.el.classList.add('shake');
      setTimeout(() => { this.el.classList.remove('shake'); }, 450);
    }

    _bindPointer() {
      let drag = null;
      const sqFromPoint = (x, y) => {
        const n = document.elementFromPoint(x, y);
        const sqEl = n && n.closest && n.closest('.sq');
        return sqEl && this.grid.contains(sqEl) ? +sqEl.dataset.sq : null;
      };
      this.grid.addEventListener('pointerdown', (e) => {
        if (!this.opts.interactive || !this.chess || this.busy) return;
        const sqEl = e.target.closest('.sq');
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
      const pcs = ['q', 'r', 'b', 'n'];
      this.promoEl.innerHTML = '<div class="promo-title">Во что превратить пешку?</div><div class="promo-row">' +
        pcs.map(p => `<button data-p="${p}" class="piece ${color === 'w' ? 'pw' : 'pb'}">${GLYPH[p]}&#xFE0E;</button>`).join('') + '</div>';
      this.promoEl.classList.remove('hidden');
      this.promoEl.querySelectorAll('button').forEach(b => b.onclick = () => {
        this.promoEl.classList.add('hidden');
        cb(b.dataset.p);
      });
    }
  }

  BoardView.GLYPH = GLYPH;
  global.BoardView = BoardView;
})(window);
