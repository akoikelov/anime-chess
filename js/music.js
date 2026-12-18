/* Фоновая музыка: генерируется прямо в браузере (WebAudio), без аудиофайлов.
   4 темы: calm (меню/сюжет), focus (уроки/задачи), battle (партии), boss (боссы и турнир). */
(function (global) {
  'use strict';
  const NOTE = n => 440 * Math.pow(2, (n - 69) / 12); // MIDI -> Гц
  // аккорды: [бас, ...звуки аккорда] в MIDI
  const C = { F: [41, 65, 69, 72], G: [43, 67, 71, 74], Em: [40, 64, 67, 71], Am: [45, 69, 72, 76], C: [36, 64, 67, 72],
    Dm: [38, 62, 65, 69], Bb: [34, 62, 65, 70], A: [33, 61, 64, 69], Cm7: [36, 63, 67, 70],
    E5: [28, 52, 59, 64], F5: [29, 53, 60, 65], D5: [26, 50, 57, 62], G5: [31, 55, 62, 67] };
  const TRACKS = {
    calm: { bpm: 86, prog: ['F', 'G', 'Em', 'Am'], scale: [60, 62, 64, 67, 69, 72, 74, 76], drums: 'soft', arp: 'piano', lead: true, pad: .5 },
    focus: { bpm: 96, prog: ['Am', 'F', 'C', 'G'], scale: [57, 60, 62, 64, 67, 69, 72], drums: 'hats', arp: 'bell', lead: false, pad: .4 },
    battle: { bpm: 150, prog: ['Dm', 'Bb', 'C', 'A'], scale: [62, 64, 65, 67, 69, 72, 74, 76], drums: 'drive', arp: 'saw16', lead: true, pad: .35, bass8: true },
    boss: { bpm: 128, prog: ['E5', 'F5', 'E5', 'D5'], scale: [64, 65, 67, 69, 71, 72, 74, 76], drums: 'taiko', arp: 'strings', lead: true, pad: .45, bass8: true }
  };
  let ctx = null, master = null, comp = null, noiseBuf = null;
  let cur = null, curName = null, timer = null, nextTime = 0, step = 0, melody = null, volume = .5, enabled = true, wantName = null;

  function init() {
    if (ctx) return true;
    try {
      ctx = new (global.AudioContext || global.webkitAudioContext)();
      comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4;
      master = ctx.createGain(); master.gain.value = 0;
      master.connect(comp).connect(ctx.destination);
      const len = ctx.sampleRate; noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      return true;
    } catch (e) { return false; }
  }
  function rng(seed) { let x = seed; return () => (x = (x * 16807) % 2147483647) / 2147483647; }

  // ---------- инструменты ----------
  function env(g, t, a, peak, dec, sus, rel, end) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * sus), t + a + dec);
    g.gain.setValueAtTime(Math.max(0.0001, peak * sus), end);
    g.gain.exponentialRampToValueAtTime(0.0001, end + rel);
  }
  function osc(type, f, t, dur, vol, opts) {
    opts = opts || {};
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (opts.detune) o.detune.value = opts.detune;
    let node = o;
    if (opts.lp) { const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(opts.lp, t); if (opts.lpEnd) fl.frequency.exponentialRampToValueAtTime(opts.lpEnd, t + dur); fl.Q.value = opts.q || 1; node.connect(fl); node = fl; }
    if (opts.vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.5; lg.gain.value = f * .012; l.connect(lg).connect(o.frequency); l.start(t + .15); l.stop(t + dur + .3); }
    node.connect(g).connect(master);
    env(g, t, opts.a || .005, vol, opts.d || .1, opts.s == null ? .6 : opts.s, opts.r || .12, t + dur);
    o.start(t); o.stop(t + dur + (opts.r || .12) + .05);
  }
  function noise(t, dur, vol, type, freq, q) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q || 1;
    s.connect(f).connect(g).connect(master);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.start(t, Math.random() * .5); s.stop(t + dur + .02);
  }
  function kick(t, v, low) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(low ? 110 : 150, t); o.frequency.exponentialRampToValueAtTime(low ? 38 : 45, t + .14);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + (low ? .45 : .28)); o.connect(g).connect(master); o.start(t); o.stop(t + .5); }
  const snare = (t, v) => { noise(t, .16, v, 'bandpass', 1800, .7); osc('triangle', 190, t, .05, v * .6, { d: .05, s: .1, r: .05 }); };
  const hat = (t, v, open) => noise(t, open ? .18 : .045, v, 'highpass', 7500, .5);
  const tom = (t, v, f) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .55, t + .3);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + .4); o.connect(g).connect(master); o.start(t); o.stop(t + .45); };

  // ---------- мелодия: мотив из 2 тактов, повтор с вариацией ----------
  function makeMelody(T, seed) {
    const r = rng(seed), bars = [];
    const rhythm = T.bpm > 120 ? [0, 3, 4, 6, 8, 11, 12, 14] : [0, 4, 6, 8, 12];
    let idx = Math.floor(T.scale.length / 2);
    for (let b = 0; b < 2; b++) {
      const notes = [];
      rhythm.forEach((pos, i) => {
        if (i > 0 && r() < .22) return;
        idx = Math.max(0, Math.min(T.scale.length - 1, idx + Math.round((r() - .5) * 4)));
        notes.push({ pos, n: T.scale[idx], len: (rhythm[i + 1] || 16) - pos });
      });
      bars.push(notes);
    }
    return bars;
  }

  // ---------- шаг секвенсора (16-е доли) ----------
  function scheduleStep(t) {
    const T = cur, s16 = 60 / T.bpm / 4;
    const bar = Math.floor(step / 16), pos = step % 16;
    const chord = C[T.prog[bar % T.prog.length]];
    const loopBar = bar % 8;
    // пэд в начале такта
    if (pos === 0 && T.pad) chord.slice(1).forEach((n, i) => osc(T.arp === 'strings' ? 'sawtooth' : 'triangle', NOTE(n), t, s16 * 15, .05 * T.pad, { a: .25, d: .4, s: .7, r: .5, lp: T.arp === 'strings' ? 1400 : 2200, detune: (i - 1) * 6 }));
    // бас
    if (T.bass8 ? pos % 2 === 0 : (pos === 0 || pos === 8 || pos === 10)) {
      const bn = chord[0] + (T.bass8 && pos % 4 === 2 ? 12 : 0);
      osc('sawtooth', NOTE(bn + 12), t, s16 * (T.bass8 ? 1.6 : 5), T.bass8 ? .14 : .12, { lp: T.bass8 ? 900 : 600, lpEnd: 250, d: .1, s: .5 });
    }
    // арпеджио
    const tones = chord.slice(1);
    if (T.arp === 'piano' && pos % 2 === 0) osc('triangle', NOTE(tones[(pos / 2) % 3] + (pos >= 8 ? 12 : 0)), t, s16 * 2, .07, { d: .25, s: .15, r: .3 });
    if (T.arp === 'bell' && pos % 4 === 0) { osc('sine', NOTE(tones[(pos / 4) % 3] + 12), t, s16 * 3, .07, { d: .4, s: .1, r: .5 }); osc('sine', NOTE(tones[(pos / 4) % 3] + 24), t, s16, .015, { d: .2, s: .05 }); }
    if (T.arp === 'saw16') osc('square', NOTE(tones[pos % 3] + 12 + (pos % 6 === 5 ? 12 : 0)), t, s16 * .8, .03, { lp: 2600, lpEnd: 900, d: .06, s: .2 });
    if (T.arp === 'strings' && pos % 2 === 0) osc('sawtooth', NOTE(tones[(pos / 2) % 3] + (pos % 4 === 0 ? 0 : 12)), t, s16 * .9, .04, { lp: 1800, d: .08, s: .3 });
    // мелодия (такты 2-7 из 8, повтор мотива)
    if (T.lead && loopBar >= 2 && loopBar <= 7) {
      const mb = melody[loopBar % 2];
      const transpose = loopBar >= 6 ? 2 : 0;
      for (const m of mb) if (m.pos === pos) {
        let n = m.n;
        if (loopBar === 7 && m === mb[mb.length - 1]) n = chord[1] + 12 - 12 * (chord[1] > 66);
        osc(T.bpm > 120 ? 'square' : 'triangle', NOTE(n + transpose), t, s16 * Math.min(m.len, 6) * .9, T.bpm > 120 ? .045 : .08, { lp: 3200, a: .01, d: .15, s: .6, r: .15, vib: m.len >= 4 });
      }
    }
    // ударные
    const dr = T.drums;
    if (dr === 'soft') { if (pos === 0 || pos === 10) kick(t, .35); if (pos === 8) noise(t, .1, .05, 'bandpass', 2500, .6); if (pos % 4 === 2) hat(t, .025); }
    if (dr === 'hats') { if (pos % 4 === 2) hat(t, .03); if (pos === 0 && bar % 2 === 0) kick(t, .25); }
    if (dr === 'drive') {
      if (pos % 4 === 0) kick(t, .55);
      if (pos === 4 || pos === 12) snare(t, .22);
      if (pos % 2 === 1) hat(t, .05); else hat(t, .025);
      if (loopBar === 7 && pos >= 12) snare(t, .14 + (pos - 12) * .03);
      if (pos === 0 && loopBar === 0) noise(t, 1.2, .08, 'highpass', 5000, .3); // тарелка
    }
    if (dr === 'taiko') {
      if (pos === 0 || pos === 6 || pos === 8) kick(t, .65, true);
      if (pos === 4 || pos === 12) { tom(t, .35, 160); snare(t, .12); }
      if (pos === 14 || pos === 15) tom(t, .25, pos === 14 ? 130 : 100);
      if (pos % 4 === 2) hat(t, .03);
      if (pos === 0 && loopBar % 4 === 0) noise(t, 1.5, .09, 'highpass', 4000, .3);
    }
  }
  function tick() {
    if (!cur) return;
    const s16 = 60 / cur.bpm / 4;
    while (nextTime < ctx.currentTime + .15) { scheduleStep(nextTime); nextTime += s16; step++; }
  }

  function start(name) {
    if (!init()) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (curName === name && timer) return;
    const go = () => {
      clearInterval(timer);
      cur = TRACKS[name]; curName = name; step = 0; melody = makeMelody(cur, 7 + name.length * 131);
      nextTime = ctx.currentTime + .08;
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(0.0001, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume * .6), ctx.currentTime + 1.2);
      timer = setInterval(tick, 25); tick();
    };
    if (timer) { // плавно убрать старую тему
      master.gain.cancelScheduledValues(ctx.currentTime);
      master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
      master.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + .5);
      clearInterval(timer); timer = null; cur = null;
      setTimeout(go, 520);
    } else go();
  }
  function stop() {
    wantName = null;
    if (!ctx || !timer) { clearInterval(timer); timer = null; cur = null; curName = null; return; }
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setValueAtTime(master.gain.value, ctx.currentTime);
    master.gain.linearRampToValueAtTime(0.0001, ctx.currentTime + .4);
    clearInterval(timer); timer = null; cur = null; curName = null;
  }

  // браузер разрешает звук только после первого касания
  let unlocked = false;
  function unlock() {
    if (unlocked) return; unlocked = true;
    if (enabled && wantName) start(wantName);
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => document.addEventListener(ev, unlock, { once: false, passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.visibilityState === 'hidden') ctx.suspend(); else if (enabled && curName) ctx.resume();
  });

  global.Music = {
    TRACKS: Object.keys(TRACKS),
    play(name) {
      if (!TRACKS[name]) return;
      wantName = name;
      if (!enabled || !unlocked) return;
      start(name);
    },
    stop,
    setEnabled(on) { enabled = !!on; if (!on) { const w = wantName; stop(); wantName = w; } else if (wantName && unlocked) start(wantName); },
    setVolume(v) { volume = Math.max(0, Math.min(1, v)); if (ctx && timer) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.setTargetAtTime(Math.max(0.0001, volume * .6), ctx.currentTime, .1); } },
    get current() { return curName; },
    get enabled() { return enabled; }
  };
})(window);
