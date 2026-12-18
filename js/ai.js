/* ИИ-соперник: альфа-бета с квисценс-поиском и таблицами позиций */
(function (global) {
  'use strict';
  const Chess = global.Chess || (typeof require !== 'undefined' ? require('./chess.js') : null);
  const VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };
  const MATE = 100000;
  // таблицы с точки зрения белых, индекс 0 = a8
  const PST = {
    p: [0, 0, 0, 0, 0, 0, 0, 0, 50, 50, 50, 50, 50, 50, 50, 50, 10, 10, 20, 30, 30, 20, 10, 10, 5, 5, 10, 25, 25, 10, 5, 5, 0, 0, 0, 20, 20, 0, 0, 0, 5, -5, -10, 0, 0, -10, -5, 5, 5, 10, 10, -20, -20, 10, 10, 5, 0, 0, 0, 0, 0, 0, 0, 0],
    n: [-50, -40, -30, -30, -30, -30, -40, -50, -40, -20, 0, 0, 0, 0, -20, -40, -30, 0, 10, 15, 15, 10, 0, -30, -30, 5, 15, 20, 20, 15, 5, -30, -30, 0, 15, 20, 20, 15, 0, -30, -30, 5, 10, 15, 15, 10, 5, -30, -40, -20, 0, 5, 5, 0, -20, -40, -50, -40, -30, -30, -30, -30, -40, -50],
    b: [-20, -10, -10, -10, -10, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 10, 10, 5, 0, -10, -10, 5, 5, 10, 10, 5, 5, -10, -10, 0, 10, 10, 10, 10, 0, -10, -10, 10, 10, 10, 10, 10, 10, -10, -10, 5, 0, 0, 0, 0, 5, -10, -20, -10, -10, -10, -10, -10, -10, -20],
    r: [0, 0, 0, 0, 0, 0, 0, 0, 5, 10, 10, 10, 10, 10, 10, 5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, -5, 0, 0, 0, 0, 0, 0, -5, 0, 0, 0, 5, 5, 0, 0, 0],
    q: [-20, -10, -10, -5, -5, -10, -10, -20, -10, 0, 0, 0, 0, 0, 0, -10, -10, 0, 5, 5, 5, 5, 0, -10, -5, 0, 5, 5, 5, 5, 0, -5, 0, 0, 5, 5, 5, 5, 0, -5, -10, 5, 5, 5, 5, 5, 0, -10, -10, 0, 5, 0, 0, 0, 0, -10, -20, -10, -10, -5, -5, -10, -10, -20],
    k: [-30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -30, -40, -40, -50, -50, -40, -40, -30, -20, -30, -30, -40, -40, -30, -30, -20, -10, -20, -20, -20, -20, -20, -20, -10, 20, 20, 0, 0, 0, 0, 20, 20, 20, 30, 10, 0, 0, 10, 30, 20],
    ke: [-50, -40, -30, -20, -20, -30, -40, -50, -30, -20, -10, 0, 0, -10, -20, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 30, 40, 40, 30, -10, -30, -30, -10, 20, 30, 30, 20, -10, -30, -30, -30, 0, 0, 0, 0, -30, -30, -50, -30, -30, -30, -30, -30, -30, -50]
  };

  function evaluate(ch) {
    const b = ch.board;
    let score = 0, nonPawn = 0;
    for (let i = 0; i < 64; i++) { const p = b[i]; if (p && 'nbrqNBRQ'.includes(p)) nonPawn += VAL[p.toLowerCase()]; }
    const endgame = nonPawn <= 1600;
    let wk = -1, bk = -1;
    for (let i = 0; i < 64; i++) {
      const p = b[i];
      if (!p) continue;
      const t = p.toLowerCase(), white = p !== t;
      const idx = white ? i : (7 - (i >> 3)) * 8 + (i & 7);
      const tbl = t === 'k' ? (endgame ? PST.ke : PST.k) : PST[t];
      const v = VAL[t] + tbl[idx];
      score += white ? v : -v;
      if (p === 'K') wk = i; if (p === 'k') bk = i;
    }
    // в эндшпиле прижимаем одинокого короля к краю
    if (endgame && wk >= 0 && bk >= 0) {
      const edge = (k) => { const r = k >> 3, c = k & 7; return Math.max(3 - r, r - 4) + Math.max(3 - c, c - 4); };
      const dist = Math.abs((wk >> 3) - (bk >> 3)) + Math.abs((wk & 7) - (bk & 7));
      if (score > 300) score += edge(bk) * 15 + (14 - dist) * 6;
      if (score < -300) score -= edge(wk) * 15 + (14 - dist) * 6;
    }
    return ch.turn === 'w' ? score : -score;
  }

  function orderMoves(moves, best) {
    for (const m of moves) {
      let s = 0;
      if (best && m.from === best.from && m.to === best.to && m.promo === best.promo) s = 1e6;
      if (m.captured) s += 10 * VAL[m.captured.toLowerCase()] - VAL[m.piece.toLowerCase()] + 1000;
      if (m.promo) s += VAL[m.promo] + 800;
      m._s = s;
    }
    moves.sort((a, b) => b._s - a._s);
    return moves;
  }

  class Searcher {
    constructor(opts) { this.deadline = opts.deadline || Infinity; this.nodes = 0; this.stopped = false; }
    timeUp() {
      if ((++this.nodes & 1023) === 0 && Date.now() > this.deadline) this.stopped = true;
      return this.stopped;
    }
    quiesce(ch, alpha, beta, qd) {
      if (this.timeUp()) return 0;
      const stand = evaluate(ch);
      if (stand >= beta) return beta;
      if (stand > alpha) alpha = stand;
      if (qd > 6) return alpha;
      const moves = orderMoves(ch.moves({ captures: true }).filter(m => m.captured || m.promo));
      for (const m of moves) {
        ch._make(m);
        const sc = -this.quiesce(ch, -beta, -alpha, qd + 1);
        ch._unmake();
        if (sc >= beta) return beta;
        if (sc > alpha) alpha = sc;
      }
      return alpha;
    }
    search(ch, depth, alpha, beta, ply) {
      if (this.timeUp()) return 0;
      const moves = ch.moves();
      if (!moves.length) return ch.inCheck() ? -MATE + ply : 0;
      if (ply > 0 && (ch.half >= 100 || ch.isRepetitionLite())) return 0;
      if (depth <= 0) return this.quiesce(ch, alpha, beta, 0);
      orderMoves(moves);
      for (const m of moves) {
        ch._make(m);
        const sc = -this.search(ch, depth - 1, -beta, -alpha, ply + 1);
        ch._unmake();
        if (this.stopped) return 0;
        if (sc >= beta) return beta;
        if (sc > alpha) alpha = sc;
      }
      return alpha;
    }
  }

  // быстрая проверка повторения внутри поиска (по истории)
  Chess.prototype.isRepetitionLite = function () {
    const k = this._key();
    return (this.posCounts[k] || 0) >= 2;
  };

  /* Оценка всех корневых ходов. Возвращает [{move, score}] по убыванию */
  function analyse(fen, opts) {
    opts = opts || {};
    const ch = new Chess(fen);
    if (opts.posCounts) ch.posCounts = Object.assign({}, opts.posCounts);
    const maxDepth = opts.depth || 3;
    const deadline = Date.now() + (opts.timeMs || 1500);
    const s = new Searcher({ deadline });
    let moves = ch.moves();
    if (!moves.length) return [];
    let results = moves.map(m => ({ move: m, score: 0 }));
    let best = null;
    for (let d = 1; d <= maxDepth; d++) {
      const cur = [];
      orderMoves(moves, best);
      let alpha = -Infinity;
      for (const m of moves) {
        ch._make(m);
        // полное окно для честных оценок всех ходов (нужно для подсказок и «ошибок»)
        const sc = -s.search(ch, d - 1, -MATE - 1, MATE + 1, 1);
        ch._unmake();
        if (s.stopped) break;
        cur.push({ move: m, score: sc });
        if (sc > alpha) alpha = sc;
      }
      if (s.stopped && d > 1) break;
      if (cur.length === moves.length) {
        results = cur.sort((a, b) => b.score - a.score);
        best = results[0].move;
        moves = results.map(r => r.move);
        if (results[0].score > MATE - 100) break; // нашли мат
      }
    }
    return results;
  }

  const LEVELS = {
    1: { depth: 1, timeMs: 400, noise: 120, blunder: 0.25 },
    2: { depth: 2, timeMs: 800, noise: 40, blunder: 0.08 },
    3: { depth: 3, timeMs: 1500, noise: 12, blunder: 0 },
    4: { depth: 4, timeMs: 2500, noise: 0, blunder: 0 }
  };

  function pickMove(fen, level, posCounts) {
    const cfg = LEVELS[level] || LEVELS[2];
    const res = analyse(fen, { depth: cfg.depth, timeMs: cfg.timeMs, posCounts });
    if (!res.length) return null;
    // мат — всегда находим
    if (res[0].score > MATE - 100) return res[0].move;
    if (cfg.blunder && Math.random() < cfg.blunder) {
      const pool = res.slice(0, Math.min(res.length, 6));
      return pool[Math.floor(Math.random() * pool.length)].move;
    }
    let bestS = -Infinity, best = res[0].move;
    for (const r of res) {
      const s = r.score + (Math.random() * 2 - 1) * cfg.noise;
      if (s > bestS) { bestS = s; best = r.move; }
    }
    return best;
  }

  const AI = { analyse, pickMove, evaluate, LEVELS, MATE, VAL };
  global.ChessAI = AI;
  if (typeof module !== 'undefined') module.exports = AI;
})(typeof window !== 'undefined' ? window : globalThis);
