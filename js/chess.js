/* Шахматный движок: правила, генерация ходов, нотация. Без зависимостей. */
(function (global) {
  'use strict';
  const FILES = 'abcdefgh';
  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const KNIGHT = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const KING = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
  const ROOK_D = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const BISHOP_D = [[-1, -1], [-1, 1], [1, -1], [1, 1]];

  function sqName(i) { return FILES[i & 7] + (8 - (i >> 3)); }
  function sqIndex(s) { return (8 - parseInt(s[1], 10)) * 8 + FILES.indexOf(s[0]); }
  function colorOf(p) { return p === p.toUpperCase() ? 'w' : 'b'; }
  function typeOf(p) { return p.toLowerCase(); }
  function onBoard(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }

  class Chess {
    constructor(fen) { this.load(fen || START_FEN); }

    load(fen) {
      const parts = fen.trim().split(/\s+/);
      this.board = new Array(64).fill(null);
      let i = 0;
      for (const ch of parts[0]) {
        if (ch === '/') continue;
        if (/\d/.test(ch)) i += parseInt(ch, 10);
        else this.board[i++] = ch;
      }
      this.turn = parts[1] || 'w';
      this.castling = parts[2] && parts[2] !== '-' ? parts[2] : '';
      this.ep = parts[3] && parts[3] !== '-' ? sqIndex(parts[3]) : -1;
      this.half = parseInt(parts[4], 10) || 0;
      this.full = parseInt(parts[5], 10) || 1;
      this.history = [];
      this.posCounts = {};
      this._bump(1);
    }

    clone() { const c = new Chess(this.fen()); return c; }

    _key() { return this.board.map(p => p || '.').join('') + this.turn + this.castling + this.ep; }
    _bump(d) { const k = this._key(); this.posCounts[k] = (this.posCounts[k] || 0) + d; }

    fen() {
      let s = '';
      for (let r = 0; r < 8; r++) {
        let e = 0;
        for (let c = 0; c < 8; c++) {
          const p = this.board[r * 8 + c];
          if (!p) e++; else { if (e) { s += e; e = 0; } s += p; }
        }
        if (e) s += e;
        if (r < 7) s += '/';
      }
      return `${s} ${this.turn} ${this.castling || '-'} ${this.ep >= 0 ? sqName(this.ep) : '-'} ${this.half} ${this.full}`;
    }

    get(sq) { return this.board[typeof sq === 'string' ? sqIndex(sq) : sq]; }
    put(sq, p) { this.board[typeof sq === 'string' ? sqIndex(sq) : sq] = p; }

    kingSq(color) {
      const k = color === 'w' ? 'K' : 'k';
      return this.board.indexOf(k);
    }

    /* Атакована ли клетка sq стороной by */
    attacked(sq, by) {
      const r = sq >> 3, c = sq & 7, b = this.board;
      const isBy = p => p && colorOf(p) === by;
      // пешки
      const pr = by === 'w' ? r + 1 : r - 1;
      for (const dc of [-1, 1]) {
        if (onBoard(pr, c + dc)) { const p = b[pr * 8 + c + dc]; if (isBy(p) && typeOf(p) === 'p') return true; }
      }
      for (const [dr, dc] of KNIGHT) {
        if (onBoard(r + dr, c + dc)) { const p = b[(r + dr) * 8 + c + dc]; if (isBy(p) && typeOf(p) === 'n') return true; }
      }
      for (const [dr, dc] of KING) {
        if (onBoard(r + dr, c + dc)) { const p = b[(r + dr) * 8 + c + dc]; if (isBy(p) && typeOf(p) === 'k') return true; }
      }
      for (const [dr, dc] of ROOK_D) {
        let rr = r + dr, cc = c + dc;
        while (onBoard(rr, cc)) {
          const p = b[rr * 8 + cc];
          if (p) { if (isBy(p) && (typeOf(p) === 'r' || typeOf(p) === 'q')) return true; break; }
          rr += dr; cc += dc;
        }
      }
      for (const [dr, dc] of BISHOP_D) {
        let rr = r + dr, cc = c + dc;
        while (onBoard(rr, cc)) {
          const p = b[rr * 8 + cc];
          if (p) { if (isBy(p) && (typeOf(p) === 'b' || typeOf(p) === 'q')) return true; break; }
          rr += dr; cc += dc;
        }
      }
      return false;
    }

    inCheck(color) {
      color = color || this.turn;
      const k = this.kingSq(color);
      if (k < 0) return false;
      return this.attacked(k, color === 'w' ? 'b' : 'w');
    }

    _pseudo(color, onlyCaptures) {
      const moves = [], b = this.board, them = color === 'w' ? 'b' : 'w';
      const add = (from, to, extra) => {
        const m = { from, to, piece: b[from], captured: b[to] || null };
        if (extra) Object.assign(m, extra);
        moves.push(m);
      };
      for (let sq = 0; sq < 64; sq++) {
        const p = b[sq];
        if (!p || colorOf(p) !== color) continue;
        const t = typeOf(p), r = sq >> 3, c = sq & 7;
        if (t === 'p') {
          const dir = color === 'w' ? -1 : 1;
          const startRow = color === 'w' ? 6 : 1;
          const promoRow = color === 'w' ? 0 : 7;
          const pushPawn = (to, extra) => {
            if ((to >> 3) === promoRow) {
              for (const pr of ['q', 'r', 'b', 'n']) add(sq, to, Object.assign({ promo: pr }, extra));
            } else add(sq, to, extra);
          };
          const r1 = r + dir;
          if (onBoard(r1, c) && !onlyCaptures) {
            if (!b[r1 * 8 + c]) {
              pushPawn(r1 * 8 + c);
              const r2 = r + 2 * dir;
              if (r === startRow && !b[r2 * 8 + c]) add(sq, r2 * 8 + c, { double: true });
            }
          }
          for (const dc of [-1, 1]) {
            if (!onBoard(r1, c + dc)) continue;
            const to = r1 * 8 + c + dc;
            if (b[to] && colorOf(b[to]) === them) pushPawn(to);
            else if (to === this.ep && !b[to]) add(sq, to, { epCapture: true, captured: color === 'w' ? 'p' : 'P' });
          }
        } else if (t === 'n' || t === 'k') {
          for (const [dr, dc] of (t === 'n' ? KNIGHT : KING)) {
            if (!onBoard(r + dr, c + dc)) continue;
            const to = (r + dr) * 8 + c + dc;
            if (!b[to]) { if (!onlyCaptures) add(sq, to); }
            else if (colorOf(b[to]) === them) add(sq, to);
          }
          if (t === 'k' && !onlyCaptures) this._castles(color, sq, add);
        } else {
          const dirs = t === 'r' ? ROOK_D : t === 'b' ? BISHOP_D : ROOK_D.concat(BISHOP_D);
          for (const [dr, dc] of dirs) {
            let rr = r + dr, cc = c + dc;
            while (onBoard(rr, cc)) {
              const to = rr * 8 + cc;
              if (!b[to]) { if (!onlyCaptures) add(sq, to); }
              else { if (colorOf(b[to]) === them) add(sq, to); break; }
              rr += dr; cc += dc;
            }
          }
        }
      }
      return moves;
    }

    _castles(color, sq, add) {
      const b = this.board, them = color === 'w' ? 'b' : 'w';
      const home = color === 'w' ? 60 : 4;
      if (sq !== home) return;
      const K = color === 'w' ? 'K' : 'k', Q = color === 'w' ? 'Q' : 'q', R = color === 'w' ? 'R' : 'r';
      if (this.castling.includes(K) && b[home + 3] === R && !b[home + 1] && !b[home + 2] &&
        !this.attacked(home, them) && !this.attacked(home + 1, them) && !this.attacked(home + 2, them)) {
        add(home, home + 2, { castle: 'k' });
      }
      if (this.castling.includes(Q) && b[home - 4] === R && !b[home - 1] && !b[home - 2] && !b[home - 3] &&
        !this.attacked(home, them) && !this.attacked(home - 1, them) && !this.attacked(home - 2, them)) {
        add(home, home - 2, { castle: 'q' });
      }
    }

    /* Легальные ходы. opts.square — только с этой клетки; opts.captures — только взятия */
    moves(opts) {
      opts = opts || {};
      const color = this.turn;
      let list = this._pseudo(color, opts.captures);
      if (opts.square !== undefined) {
        const s = typeof opts.square === 'string' ? sqIndex(opts.square) : opts.square;
        list = list.filter(m => m.from === s);
      }
      if (this.kingSq(color) < 0) return list; // учебные позиции без короля
      const legal = [];
      for (const m of list) {
        this._make(m);
        if (!this.inCheck(color)) legal.push(m);
        this._unmake();
      }
      return legal;
    }

    _make(m) {
      const b = this.board, color = colorOf(m.piece);
      this.history.push({ m, castling: this.castling, ep: this.ep, half: this.half, full: this.full });
      b[m.to] = m.promo ? (color === 'w' ? m.promo.toUpperCase() : m.promo) : m.piece;
      b[m.from] = null;
      if (m.epCapture) b[m.to + (color === 'w' ? 8 : -8)] = null;
      if (m.castle === 'k') { b[m.to - 1] = b[m.to + 1]; b[m.to + 1] = null; }
      if (m.castle === 'q') { b[m.to + 1] = b[m.to - 2]; b[m.to - 2] = null; }
      // права рокировки
      if (this.castling) {
        const strip = (sq) => {
          if (sq === 60) this.castling = this.castling.replace(/[KQ]/g, '');
          if (sq === 4) this.castling = this.castling.replace(/[kq]/g, '');
          if (sq === 63) this.castling = this.castling.replace('K', '');
          if (sq === 56) this.castling = this.castling.replace('Q', '');
          if (sq === 7) this.castling = this.castling.replace('k', '');
          if (sq === 0) this.castling = this.castling.replace('q', '');
        };
        strip(m.from); strip(m.to);
      }
      this.ep = m.double ? (m.from + m.to) / 2 : -1;
      this.half = (typeOf(m.piece) === 'p' || m.captured) ? 0 : this.half + 1;
      if (color === 'b') this.full++;
      this.turn = color === 'w' ? 'b' : 'w';
    }

    _unmake() {
      const h = this.history.pop();
      if (!h) return null;
      const m = h.m, b = this.board, color = colorOf(m.piece);
      b[m.from] = m.piece;
      b[m.to] = null;
      if (m.epCapture) b[m.to + (color === 'w' ? 8 : -8)] = m.captured;
      else if (m.captured) b[m.to] = m.captured;
      if (m.castle === 'k') { b[m.to + 1] = b[m.to - 1]; b[m.to - 1] = null; }
      if (m.castle === 'q') { b[m.to - 2] = b[m.to + 1]; b[m.to + 1] = null; }
      this.castling = h.castling; this.ep = h.ep; this.half = h.half; this.full = h.full;
      this.turn = color;
      return m;
    }

    /* Публичный ход: принимает {from,to,promo} или uci-строку. Возвращает ход с SAN или null */
    move(mv) {
      if (typeof mv === 'string') mv = { from: mv.slice(0, 2), to: mv.slice(2, 4), promo: mv[4] };
      const from = typeof mv.from === 'string' ? sqIndex(mv.from) : mv.from;
      const to = typeof mv.to === 'string' ? sqIndex(mv.to) : mv.to;
      const legal = this.moves({ square: from }).filter(m => m.to === to);
      if (!legal.length) return null;
      let m = legal.find(x => !x.promo || x.promo === (mv.promo || 'q'));
      if (!m) return null;
      const san = this.san(m);
      this._make(m);
      this._bump(1);
      m = Object.assign({}, m, { san, uci: sqName(m.from) + sqName(m.to) + (m.promo || '') });
      this.history[this.history.length - 1].pub = m;
      return m;
    }

    undo() {
      if (!this.history.length) return null;
      this._bump(-1);
      const h = this.history[this.history.length - 1];
      this._unmake();
      return h.pub || h.m;
    }

    san(m) {
      const t = typeOf(m.piece);
      let s;
      if (m.castle) s = m.castle === 'k' ? 'O-O' : 'O-O-O';
      else {
        s = '';
        if (t !== 'p') {
          s += t.toUpperCase();
          const others = this.moves().filter(x => x.to === m.to && x.from !== m.from && x.piece === m.piece);
          if (others.length) {
            const sameFile = others.some(x => (x.from & 7) === (m.from & 7));
            const sameRank = others.some(x => (x.from >> 3) === (m.from >> 3));
            if (!sameFile) s += FILES[m.from & 7];
            else if (!sameRank) s += (8 - (m.from >> 3));
            else s += sqName(m.from);
          }
        } else if (m.captured) s += FILES[m.from & 7];
        if (m.captured) s += 'x';
        s += sqName(m.to);
        if (m.promo) s += '=' + m.promo.toUpperCase();
      }
      this._make(m);
      if (this.inCheck()) s += this.moves().length ? '+' : '#';
      this._unmake();
      return s;
    }

    isCheckmate() { return this.inCheck() && this.moves().length === 0; }
    isStalemate() { return !this.inCheck() && this.moves().length === 0; }
    isInsufficient() {
      const pcs = this.board.filter(p => p && typeOf(p) !== 'k');
      if (pcs.length === 0) return true;
      if (pcs.length === 1 && (typeOf(pcs[0]) === 'b' || typeOf(pcs[0]) === 'n')) return true;
      return false;
    }
    isRepetition() { return (this.posCounts[this._key()] || 0) >= 3; }

    /* null — игра идёт; иначе {result:'w'|'b'|'draw', reason} */
    status() {
      const n = this.moves().length;
      if (n === 0) {
        if (this.inCheck()) return { result: this.turn === 'w' ? 'b' : 'w', reason: 'mate' };
        return { result: 'draw', reason: 'stalemate' };
      }
      if (this.isInsufficient()) return { result: 'draw', reason: 'material' };
      if (this.half >= 100) return { result: 'draw', reason: 'fifty' };
      if (this.isRepetition()) return { result: 'draw', reason: 'repetition' };
      return null;
    }
  }

  Chess.START_FEN = START_FEN;
  Chess.sqName = sqName;
  Chess.sqIndex = sqIndex;
  Chess.colorOf = colorOf;
  Chess.typeOf = typeOf;

  global.Chess = Chess;
  if (typeof module !== 'undefined') module.exports = Chess;
})(typeof window !== 'undefined' ? window : globalThis);
