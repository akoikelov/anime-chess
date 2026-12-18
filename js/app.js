/* Главная логика приложения «Шахматная Стена» */
(function () {
  'use strict';
  const { CHARACTERS, LESSONS, CHAPTERS, PUZZLE_SETS, OPENINGS, ACHIEVEMENTS, RANKS, OPPONENTS } = GameData;
  const $ = (s, r) => (r || document).querySelector(s);
  const app = $('#app');

  /* ==================== Сохранение ==================== */
  const KEY = 'skyboard-chess-v1';
  const defaults = () => ({
    name: '', xp: 0, nodes: {}, steps: {}, lessons: {}, puzzles: {}, openings: {}, seenIntro: {}, achievements: {},
    stats: { wins: 0, losses: 0, draws: 0, mates: 0, streak: 0, bestStreak: 0, games: 0 },
    settings: { sound: true, voice: true, tts: false }
  });
  let S;
  try { S = Object.assign(defaults(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = defaults(); }
  S.stats = Object.assign(defaults().stats, S.stats);
  S.openings = S.openings || {};
  if (S.settings.voice === undefined) S.settings.voice = true;
  if (S.settings.tts === undefined) { S.settings.tts = false; S.settings.voice = true; }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* приватный режим */ } };

  const levelOf = xp => 1 + Math.floor(Math.sqrt(xp / 50));
  const xpFor = lvl => 50 * (lvl - 1) * (lvl - 1);
  const rankOf = lvl => RANKS[Math.min(lvl - 1, RANKS.length - 1)];

  const hooks = [];
  function emit(t, d) { hooks.forEach(h => { try { h(t, d); } catch (e) { console.error(e); } }); }
  function addCoins(n) { S.coins = (S.coins || 0) + n; save(); updateHeader(); }
  function addXP(n, why) {
    if (!n) return;
    S.coins = (S.coins || 0) + Math.ceil(n / 3);
    const before = levelOf(S.xp);
    S.xp += n;
    save();
    toast(`+${n} XP${why ? ' · ' + why : ''}`, 'xp');
    const after = levelOf(S.xp);
    if (after > before) {
      setTimeout(() => {
        sound('level');
        confetti();
        levelUpSplash(after);
        speak(`Новый уровень ${after}! ${rankOf(after)}!`, 'narrator');
        if (after >= 5) unlock('level5');
      }, 600);
    }
    updateHeader();
  }

  function unlock(id) {
    if (S.achievements[id]) return;
    const a = ACHIEVEMENTS.find(x => x.id === id);
    if (!a) return;
    S.achievements[id] = Date.now();
    save();
    setTimeout(() => { sound('ach'); toast(`${a.icon} Достижение: «${a.title}»`, 'ach'); }, 900);
  }

  /* ==================== Звук ==================== */
  let actx = null;
  function sound(kind) {
    if (!S.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const seq = {
        move: [[520, 0.05]], capture: [[330, 0.07], [260, 0.07]], check: [[880, 0.08], [660, 0.1]],
        good: [[660, 0.08], [880, 0.08], [1320, 0.14]], bad: [[220, 0.15], [180, 0.2]],
        level: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.25]], ach: [[988, 0.08], [1319, 0.2]],
        star: [[1200, 0.06], [1600, 0.1]], win: [[523, 0.12], [659, 0.12], [784, 0.12], [1047, 0.3]], lose: [[392, 0.2], [330, 0.2], [262, 0.35]]
      }[kind] || [[440, 0.05]];
      let t = actx.currentTime;
      for (const [f, d] of seq) {
        const o = actx.createOscillator(), g = actx.createGain();
        o.type = kind === 'bad' || kind === 'lose' ? 'triangle' : 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.18, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + d);
        o.connect(g).connect(actx.destination);
        o.start(t); o.stop(t + d + 0.02);
        t += d * 0.9;
      }
    } catch (e) { /* без звука */ }
  }
  // звуки каменных фигур: глухой удар и треск камня (шум)
  function stoneSound(kind, big) {
    if (!S.settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t = actx.currentTime;
      const thump = (f, d, v) => { const o = actx.createOscillator(), g = actx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .45, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(actx.destination); o.start(t); o.stop(t + d + .02); };
      const noise = (d, v, fc) => { const len = Math.floor(actx.sampleRate * d), buf = actx.createBuffer(1, len, actx.sampleRate), ch = buf.getChannelData(0);
        for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.5);
        const src = actx.createBufferSource(), fl = actx.createBiquadFilter(), g = actx.createGain(); src.buffer = buf; fl.type = 'bandpass'; fl.frequency.value = fc; fl.Q.value = .8; g.gain.value = v;
        src.connect(fl).connect(g).connect(actx.destination); src.start(t); };
      if (kind === 'thud') { thump(140, .16, .35); noise(.08, .25, 900); }
      if (kind === 'crack') { thump(90, .3, .5); noise(big ? .5 : .32, .7, 1800); noise(.25, .4, 500); }
      if (kind === 'crumble') { thump(70, .6, .6); noise(1.1, .8, 1200); noise(.8, .5, 300); }
    } catch (e) { /* без звука */ }
  }
  window.addEventListener('stonefx', e => stoneSound(e.detail.name, e.detail.big));
  function moveSound(m, ch) {
    if (S.equip && S.equip.pieces === 'stone' && !ch.inCheck()) return; // звук даст сам камень
    if (ch.inCheck()) sound('check'); else if (m.captured) sound('capture'); else sound('move');
    // манга-эффекты
    const mate = ch.inCheck() && ch.moves().length === 0;
    const fxs = (S.equip && S.equip.effect) || 'manga';
    const FXC = { fire: ['#ff4d00', '#ffb347', '#ffd166'], lightning: ['#5ee7ff', '#fff', '#a78bfa'], stars: ['#ffd166', '#fff6c2', '#ffe08a'] };
    const FXW = { fire: ['ПЫЛАЙ!', 'ОГОНЬ!', 'ВЖАРЬ!'], lightning: ['ВЖЖ!', 'ТРЕСК!', 'РАЗРЯД!'], stars: ['ЗВЕЗДА!', 'СИЯЙ!', 'ВАУ!'] };
    if (m.captured) particlesAt(m.to, FXC[fxs] || (m.captured === m.captured.toUpperCase() ? ['#fff', '#ffd166', '#c9b8ff'] : ['#2a1640', '#b26bff', '#ff7eb6']), mate ? 60 : (FXC[fxs] ? 40 : 22));
    if (m.captured && fxs === 'lightning') flashScreen('#bff3ff');
    if (mate) { mangaSplash('МАТ!'); shake(3); particlesAt(m.to, ['#ffd166', '#ff2d55', '#fff', '#5ee7ff'], 80); flashScreen('#fff'); }
    else if (ch.inCheck()) { burstAt(m.to, 'ШАХ!', 'check'); vignette(); shake(1); }
    else if (m.promo) { burstAt(m.to, 'ПРЕВРАЩЕНИЕ!', 'promo'); particlesAt(m.to, ['#ffd166', '#fff'], 40); flashScreen('#ffd166'); }
    else if (m.castle) burstAt(m.to, 'РОКИРОВКА!', 'castle');
    else if (m.captured) {
      const big = 'qr'.includes(m.captured.toLowerCase());
      burstAt(m.to, big ? rnd(['КРИТ!!', 'МЕГА-УДАР!', 'ХРЯСЬ!!']) : rnd(FXW[fxs] || ['БАМ!', 'БАЦ!', 'ВЖУХ!', 'ТЫЩ!', 'ХЛОП!']), 'hit fx-' + fxs);
      shake(big ? 2 : 1);
    }
  }
  function sqCenter(sq) {
    const bv = window.__bv;
    const r = bv && bv.sqRect(sq);
    if (!r) return null;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width };
  }
  function particlesAt(sq, colors, n) {
    const c = sqCenter(sq);
    if (!c) return;
    for (let i = 0; i < n; i++) {
      const p = document.createElement('div');
      p.className = 'spark';
      const ang = Math.random() * Math.PI * 2, dist = 40 + Math.random() * (n > 40 ? 260 : 130);
      p.style.left = c.x + 'px'; p.style.top = c.y + 'px';
      p.style.background = colors[i % colors.length];
      p.style.setProperty('--dx', Math.cos(ang) * dist + 'px');
      p.style.setProperty('--dy', Math.sin(ang) * dist + 'px');
      const sz = 4 + Math.random() * 8;
      p.style.width = p.style.height = sz + 'px';
      p.style.animationDuration = (0.5 + Math.random() * 0.6) + 's';
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 1200);
    }
  }
  function shake(level) {
    const a = $('#app');
    a.classList.remove('shake1', 'shake2', 'shake3'); void a.offsetWidth;
    a.classList.add('shake' + level);
    setTimeout(() => a.classList.remove('shake' + level), 600);
  }
  function vignette() {
    const v = document.createElement('div'); v.className = 'vignette';
    document.body.appendChild(v); setTimeout(() => v.remove(), 700);
  }
  function flashScreen(col) {
    const v = document.createElement('div'); v.className = 'flashscreen'; v.style.background = col;
    document.body.appendChild(v); setTimeout(() => v.remove(), 500);
  }
  function comboSplash(n) {
    const d = document.createElement('div');
    d.className = 'combo';
    d.innerHTML = `<b>КОМБО</b><span>x${n}</span>`;
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 1400);
  }
  function levelUpSplash(lvl) {
    const d = document.createElement('div');
    d.className = 'levelup';
    d.innerHTML = `<div class="rays"></div><div class="lu-card"><small>НОВЫЙ УРОВЕНЬ</small><b>${lvl}</b><span>${rankOf(lvl)}</span></div>`;
    document.body.appendChild(d);
    d.onclick = () => d.remove();
    setTimeout(() => d.remove(), 2600);
  }
  function vsScreen(oppId, done) {
    const c = CHARACTERS[oppId];
    const d = document.createElement('div');
    d.className = 'vs';
    d.style.setProperty('--c', c.color);
    d.innerHTML = `<div class="vs-bg"></div>
      <div class="vs-left">${playerAvatar(230) || `<div class="vs-me">${esc((S.name || '?').slice(0, 1).toUpperCase())}</div>`}<b>${esc(S.name)}</b><small>${rankOf(levelOf(S.xp))}</small><i class="vs-phrase">«${phraseText()}»</i></div>
      <div class="vs-mid">VS</div>
      <div class="vs-right">${Avatar.render(oppId, { size: 260 })}<b>${c.name}</b><small>${c.title}</small></div>
      <div class="vs-fight">В БОЙ!</div>`;
    document.body.appendChild(d);
    sound('check');
    speak(`${esc(S.name)} против ${c.name}! В бой!`, oppId);
    setTimeout(() => sound('level'), 900);
    let closed = false;
    const close = () => { if (closed) return; closed = true; d.classList.add('out'); setTimeout(() => { d.remove(); done(); }, 300); };
    d.onclick = close;
    setTimeout(close, 2600);
  }
  function burstAt(sq, text, kind) {
    const bv = window.__bv;
    const r = bv && bv.sqRect(sq);
    if (!r) return;
    const b = document.createElement('div');
    b.className = 'burst ' + kind;
    b.innerHTML = `<span>${text}</span>`;
    b.style.left = (r.left + r.width / 2) + 'px';
    b.style.top = (r.top + r.height / 2) + 'px';
    b.style.setProperty('--rot', (Math.random() * 24 - 12) + 'deg');
    document.body.appendChild(b);
    setTimeout(() => b.remove(), 900);
  }
  function mangaSplash(text) {
    const d = document.createElement('div');
    d.className = 'splash';
    d.innerHTML = `<div class="speed"></div><div class="splash-text">${text}</div>`;
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 1500);
  }


  /* ==================== Голоса (озвучка встроенными голосами системы) ==================== */
  const VOICES = {
    hikari: { g: 'f', pitch: 1.6, rate: 1.12 }, kira: { g: 'f', pitch: 1.4, rate: 1.18 },
    sora: { g: 'm', pitch: 1.25, rate: 0.98 }, ren: { g: 'm', pitch: 1.0, rate: 1.02 },
    jin: { g: 'm', pitch: 0.85, rate: 0.88 }, gensai: { g: 'm', pitch: 0.55, rate: 0.82 },
    kage: { g: 'm', pitch: 0.2, rate: 0.8 }, narrator: { g: 'f', pitch: 1.0, rate: 1.0 }
  };
  let ruVoices = { f: null, m: null, any: null };
  function loadVoices() {
    if (!window.speechSynthesis) return;
    const vs = speechSynthesis.getVoices().filter(v => /^ru/i.test(v.lang));
    if (!vs.length) return;
    const fem = /milena|katya|alena|irina|anna|svetlana|daria|female|жен/i, mal = /yuri|maxim|dmitr|pavel|male|муж/i;
    ruVoices.any = vs.find(v => v.localService) || vs[0];
    ruVoices.f = vs.find(v => fem.test(v.name)) || ruVoices.any;
    ruVoices.m = vs.find(v => mal.test(v.name)) || ruVoices.any;
  }

  function speak(html, who) {
    return; // озвучка синтезатором речи отключена
    // eslint-disable-next-line no-unreachable
    const text = String(html).replace(/<small>.*?<\/small>/g, '').replace(/<\/?b>/g, '').replace(/<[^>]+>/g, ' ')
      .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}★⭐✨⚡]/gu, '').replace(/\s+/g, ' ').trim();
    if (!text) return;
    speechSynthesis.cancel();
    const cfg = VOICES[who] || VOICES.narrator;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ru-RU';
    const v = ruVoices[cfg.g] || ruVoices.any;
    if (v) u.voice = v;
    u.pitch = cfg.pitch; u.rate = cfg.rate; u.volume = 1;
    speechSynthesis.speak(u);
  }
  function hush() { if (window.speechSynthesis) speechSynthesis.cancel(); }
  let stageMentor = 'narrator';
  // «Анимешные» голоса-блипы: у каждого персонажа своя высота и тембр
  const BLIP = {
    hikari: [880, 'sine'], kira: [760, 'triangle'], sora: [560, 'sine'], ren: [420, 'triangle'],
    jin: [300, 'sine'], gensai: [210, 'triangle'], kage: [110, 'sawtooth'], narrator: [480, 'sine']
  };
  let lastBlip = 0;
  function blip(who) {
    if (!S.settings.voice) return;
    const now = performance.now();
    if (now - lastBlip < 55) return;
    lastBlip = now;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const [f, type] = BLIP[who] || BLIP.narrator;
      const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime;
      o.type = type;
      o.frequency.setValueAtTime(f * (0.9 + Math.random() * 0.25), t);
      o.frequency.exponentialRampToValueAtTime(f * (0.8 + Math.random() * 0.3), t + 0.06);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(type === 'sawtooth' ? 0.05 : 0.09, t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
      o.connect(g).connect(actx.destination);
      o.start(t); o.stop(t + 0.08);
    } catch (e) { /* без звука */ }
  }
  function blipFor(html, who) {
    const n = Math.min(12, Math.ceil(String(html).replace(/<[^>]+>/g, '').length / 8));
    for (let i = 0; i < n; i++) setTimeout(() => blip(who), i * 70);
  }


  /* ==================== Эффекты ==================== */
  function toast(text, kind) {
    let box = $('#toasts');
    const t = document.createElement('div');
    t.className = 'toast ' + (kind || '');
    t.innerHTML = text;
    box.appendChild(t);
    setTimeout(() => t.classList.add('out'), 2600);
    setTimeout(() => t.remove(), 3200);
  }
  function confetti() {
    const colors = ['#ff7eb6', '#ffd166', '#5ee7ff', '#a78bfa', '#5fe0b0', '#fff'];
    for (let i = 0; i < 70; i++) {
      const c = document.createElement('div');
      c.className = 'confetti';
      c.style.left = Math.random() * 100 + 'vw';
      c.style.background = colors[i % colors.length];
      c.style.animationDuration = (1.8 + Math.random() * 1.6) + 's';
      c.style.animationDelay = Math.random() * 0.4 + 's';
      c.style.transform = `rotate(${Math.random() * 360}deg)`;
      document.body.appendChild(c);
      setTimeout(() => c.remove(), 4000);
    }
  }
  function petals() {
    const box = $('#petals');
    for (let i = 0; i < 18; i++) {
      const p = document.createElement('div');
      p.className = 'petal';
      p.style.left = Math.random() * 100 + 'vw';
      p.style.animationDuration = (9 + Math.random() * 10) + 's';
      p.style.animationDelay = (-Math.random() * 15) + 's';
      p.style.opacity = 0.35 + Math.random() * 0.5;
      p.style.setProperty('--s', 0.6 + Math.random() * 0.8);
      box.appendChild(p);
    }
  }

  /* ---------- Инфоблок: герои эпоса «Манас» ---------- */
  const MANAS_INFO = {
    w: [
      ['k', 'Манас', 'Король', 'Великий богатырь, который объединил кыргызские племена. Сильный, смелый и справедливый. Как король в шахматах, он — сердце войска: пока стоит Манас, стоит и народ.'],
      ['q', 'Каныкей', 'Ферзь', 'Мудрая и сильная жена Манаса. Сшила ему волшебный доспех и давала самые умные советы. Она — самая сильная фигура, ведь ум сильнее меча.'],
      ['b', 'Бакай', 'Слон', 'Старый мудрец и главный советник Манаса. Видит далеко вперёд — как слон, который бьёт через всю доску по диагонали.'],
      ['n', 'Ак-Кула', 'Конь', 'Верный белый конь Манаса, быстрый как ветер. Перепрыгивает любую преграду — совсем как шахматный конь.'],
      ['r', 'Боз үй', 'Ладья', 'Юрта — дом кочевника и его крепость. Её можно быстро собрать и перевезти, а внутри всегда тепло. Крепкая, как ладья, которая прячет короля после рокировки.'],
      ['p', 'Кырк чоро', 'Пешки', 'Сорок верных друзей-воинов Манаса. Каждый простой воин может стать героем — как пешка, которая дошла до конца доски и стала ферзём.']
    ],
    b: [
      ['k', 'Конурбай', 'Король', 'Главный соперник Манаса — сильный и хитрый богатырь вражеского войска. Их поединок — одна из самых известных битв эпоса.'],
      ['q', 'Сайкал', 'Ферзь', 'Отважная богатырша из вражеского стана. Не боялась выйти на поединок даже с самим Манасом.'],
      ['b', 'Кара бакшы', 'Слон', 'Колдун вражеского войска: насылает бурю и туман. Нападает издалека и исподтишка — как слон по длинной диагонали.'],
      ['n', 'Алгара', 'Конь', 'Боевой конь Конурбая — вороной и стремительный. Достойный соперник Ак-Кулы на скачках и в бою.'],
      ['r', 'Жолой', 'Ладья', 'Великан-богатырь, сильный как гора, и большой любитель поесть! Медленный, но очень крепкий — настоящая ладья.'],
      ['p', 'Калмак-жоокеры', 'Пешки', 'Воины вражеского войска. Их много, и каждый может пройти до конца доски.']
    ]
  };
  function showManasInfo() {
    const card = (col, [t, name, role, text]) => `<div class="mi-card ${col}"><div class="mi-art">${AnimePieces.svg(t, col, 'manas')}</div><div><b>${name}</b><i>${role}</i><p>${text}</p></div></div>`;
    modal(`<div class="manas-info">
      <h2>📜 Герои эпоса «Манас»</h2>
      <p class="mi-intro">«Манас» — кыргызский героический эпос, один из самых длинных в мире: в нём около полумиллиона строк! Веками его пересказывали наизусть сказители-<b>манасчы</b>. Это история о том, как богатырь Манас объединил кыргызов и защищал свой народ.</p>
      <div class="mi-cols">
        <div><h3>⚪ Дружина Манаса</h3>${MANAS_INFO.w.map(x => card('w', x)).join('')}</div>
        <div><h3>⚫ Противники</h3>${MANAS_INFO.b.map(x => card('b', x)).join('')}</div>
      </div>
      <p class="mi-foot">В шахматах, как и в эпосе, побеждает не только сила, но и ум. Уважай соперника и пожми ему руку после партии! 🤝</p>
    </div>`, [{ label: 'Понятно! ⚔' }]).classList.add('wide');
  }

  function modal(html, buttons) {
    const m = document.createElement('div');
    m.className = 'modal-bg';
    m.innerHTML = `<div class="modal">${html}<div class="modal-btns"></div></div>`;
    const row = m.querySelector('.modal-btns');
    (buttons || [{ label: 'OK' }]).forEach(b => {
      const btn = document.createElement('button');
      btn.className = 'btn ' + (b.cls || 'primary');
      btn.textContent = b.label;
      btn.onclick = () => { m.remove(); if (b.onClick) b.onClick(); };
      row.appendChild(btn);
    });
    document.body.appendChild(m);
    return m;
  }

  /* ==================== Диалоги (визуальная новелла) ==================== */
  function dialogue(lines, done) {
    let i = 0, typing = null;
    const ov = document.createElement('div');
    ov.className = 'vn';
    document.body.appendChild(ov);
    const show = () => {
      if (i >= lines.length) { ov.remove(); hush(); if (done) done(); return; }
      const [who, text0] = lines[i];
      const text = renameText(text0).replace(/\{name\}/g, S.name);
      const c = CHARACTERS[who];
      ov.innerHTML = `
        <div class="vn-portrait ${c ? 'in' : ''}">${c ? Avatar.render(who, { size: 300 }) : ''}</div>
        <div class="vn-box ${c ? '' : 'narr'}" style="${c ? '--c:' + c.color : ''}">
          ${c ? `<div class="vn-name">${c.name}<small>${c.title}</small></div>` : ''}
          <div class="vn-text"></div>
          <div class="vn-next">▼ нажми, чтобы продолжить</div>
          <button class="vn-skip">Пропустить »</button>
        </div>`;
      const tEl = ov.querySelector('.vn-text');
      speak(text, c ? who : 'narrator');
      let k = 0;
      clearInterval(typing);
      typing = setInterval(() => {
        k += 2; tEl.textContent = text.slice(0, k);
        if (text[k - 1] && text[k - 1] !== ' ') blip(c ? who : 'narrator');
        if (k >= text.length) { clearInterval(typing); typing = null; }
      }, 18);
      ov.querySelector('.vn-skip').onclick = (e) => { e.stopPropagation(); clearInterval(typing); i = lines.length; show(); };
      ov.onclick = () => {
        if (typing) { clearInterval(typing); typing = null; tEl.textContent = text; return; }
        i++; show();
      };
    };
    show();
  }

  /* ==================== Шапка ==================== */
  function updateHeader() {
    const lvl = levelOf(S.xp), cur = xpFor(lvl), next = xpFor(lvl + 1);
    const h = $('#hdr-player');
    if (!h) return;
    h.innerHTML = `
      <div class="coins">🪙 ${S.coins || 0}</div>
      <div class="lvl-badge">${lvl}</div>
      <div class="hdr-info"><b>${esc(S.name || 'Ученик')}</b><span>${rankOf(lvl)}</span>
        <div class="xpbar"><i style="width:${Math.round((S.xp - cur) / (next - cur) * 100)}%"></i></div>
        <small>${S.xp - cur} / ${next - cur} XP</small></div>`;
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

  function toggleMusic() {
    S.settings.music = S.settings.music !== true; save();
    if (window.Music) Music.setEnabled(S.settings.music);
    const b = $('#hdr-music'); if (b) b.textContent = S.settings.music ? '🎵' : '🔇';
    toast(S.settings.music ? '🎵 Музыка включена' : '🔇 Музыка выключена');
  }
  const real3dOk = () => !!(window.Board3D && Board3D.supported);
  function apply3d() {
    if (S.settings.real3d && !real3dOk()) S.settings.real3d = false;
    document.body.classList.toggle('mode3d', !!S.settings.mode3d && !S.settings.real3d);
    if (window.Board3D) Board3D.setOn(!!S.settings.real3d);
  }
  const label3d = () => S.settings.real3d ? '🏯 3D+' : '🔮 3D';
  // кнопка 3D по кругу: обычная доска → 3D-магия → настоящий 3D → обычная
  function toggle3d() {
    if (S.settings.real3d) { S.settings.real3d = false; S.settings.mode3d = false; }
    else if (S.settings.mode3d && real3dOk()) { S.settings.mode3d = false; S.settings.real3d = true; }
    else S.settings.mode3d = !S.settings.mode3d;
    save(); apply3d();
    const b = $('#hdr-3d'); if (b) { b.classList.toggle('on', !!(S.settings.mode3d || S.settings.real3d)); b.textContent = label3d(); }
    if (window.__bv && window.__bv.chess) window.__bv.render();
    if (S.settings.real3d) {
      const sp = document.createElement('div'); sp.className = 'magic-splash'; sp.innerHTML = '<i></i><b>🏯 Настоящий 3D!</b>';
      document.body.appendChild(sp); setTimeout(() => sp.remove(), 1200);
      sound('level');
    } else if (S.settings.mode3d) {
      const sp = document.createElement('div'); sp.className = 'magic-splash'; sp.innerHTML = '<i></i><b>🔮 3D-магия!</b>';
      document.body.appendChild(sp); setTimeout(() => sp.remove(), 1200);
      sound('level'); unlock('magic3d');
    } else toast('Обычная доска');
  }
  function shell(title, back, bodyHtml) {
    hush();
    app.innerHTML = `
      <header class="hdr">
        ${back ? '<button class="btn ghost back">← Назад</button>' : '<div class="logo">♞ <span>Шахматная Стена</span></div>'}
        <div class="hdr-title">${title || ''}</div>
        <button class="btn ghost small hdr-3d ${S.settings.mode3d || S.settings.real3d ? 'on' : ''}" id="hdr-3d" title="3D-режим с волшебством">${label3d()}</button>
        <button class="btn ghost small" id="hdr-music" title="Музыка">${S.settings.music === true ? '🎵' : '🔇'}</button>
        <button class="btn ghost small" id="hdr-voice" title="Голоса">${S.settings.voice ? '💬' : '🔕'}</button>
        <div id="hdr-player" class="hdr-player"></div>
      </header>
      <main class="main">${bodyHtml}</main>`;
    if (back) $('.back').onclick = back;
    $('#hdr-player').onclick = () => showProfile();
    $('#hdr-3d').onclick = () => toggle3d();
    $('#hdr-music').onclick = () => toggleMusic();
    $('#hdr-voice').onclick = () => {
      S.settings.voice = !S.settings.voice; save();
      $('#hdr-voice').textContent = S.settings.voice ? '💬' : '🔕';
      if (S.settings.voice) blipFor('Голоса включены!', stageMentor); else hush();
    };
    updateHeader();
    window.scrollTo(0, 0);
  }

  /* ==================== Главный экран ==================== */
  function showHome() {
    if (!S.name) return askName();
    const next = nextNode();
    shell('', null, `
      <section class="hero">
        <div class="hero-art">${Avatar.render('hikari', { size: 220 })}</div>
        <div class="hero-text">
          <h1>Шахматная Стена</h1>
          <p class="sub">Город, где каждая битва решается на шахматной доске.</p>
          <p>Привет, <b>${esc(S.name)}</b>! ${next ? 'Тебя ждёт: <b>' + esc(next.label) + '</b>' : 'Ты прошёл весь сюжет и стал героем класса S! Теперь — задачи и реванши.'}</p>
          <button class="btn primary big" id="go-story">${next ? '▶ Продолжить историю' : '★ Сюжет'}</button>
        </div>
      </section>
      ${dailyCard()}
      ${petCard()}
      <section class="modes">
        <button class="mode" id="m-story" style="--c:#ff7eb6"><span class="mi">📖</span><b>Сюжет</b><small>Уроки у наставников и битвы</small></button>
        <button class="mode" id="m-openings" style="--c:#5fe0b0"><span class="mi">📖</span><b>Дебюты</b><small>10 дебютов: учи и проверяй себя</small></button>
        <button class="mode" id="m-puzzles" style="--c:#ffd166"><span class="mi">🧩</span><b>Задачи</b><small>Мат в 1, в 2, тактика</small></button>
        <button class="mode" id="m-play" style="--c:#5ee7ff"><span class="mi">⚔️</span><b>Партия</b><small>Сыграй с персонажами</small></button>
        <button class="mode" id="m-profile" style="--c:#a78bfa"><span class="mi">🏅</span><b>Профиль</b><small>Уровень и достижения</small></button>
      </section>
      ${extraModesHtml()}`);
    bindDaily(); bindExtraModes();
    $('#pet-open').onclick = showPet;
    $('#go-story').onclick = () => { if (next) openNode(next.chapter, next.node); else showStory(); };
    $('#m-story').onclick = showStory;
    $('#m-puzzles').onclick = showPuzzleSets;
    $('#m-openings').onclick = showOpenings;
    $('#m-play').onclick = showPlaySetup;
    $('#m-profile').onclick = showProfile;
    const hero = app.querySelector('.hero-text');
    if (hero) { const tb = document.createElement('button'); tb.className = 'btn ghost small tour-btn'; tb.id = 'go-tour'; tb.textContent = '🧭 Экскурсия по игре'; tb.onclick = () => startTour(); hero.appendChild(tb); hero.insertAdjacentHTML('beforeend', langSwitch()); }
    if (!S.seenTour) setTimeout(() => { if ($('#go-tour')) startTour(); }, 900);
  }

  /* ---------- Язык интерфейса: RU / KG ---------- */
  function langSwitch() {
    const L = (window.I18N && I18N.lang) || 'ru';
    return `<div class="lang-sw" title="Язык / Тил"><button data-lang="ru" class="${L === 'ru' ? 'on' : ''}">🇷🇺 Русский</button><button data-lang="kg" class="${L === 'kg' ? 'on' : ''}">🇰🇬 Кыргызча</button></div>`;
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-lang]');
    if (!b || !window.I18N || b.dataset.lang === I18N.lang) return;
    saveGameProgress && saveGameProgress();
    I18N.set(b.dataset.lang);
  });

  /* ==================== Управление голосом ==================== */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const V_FILE = { 'а': 'a', 'a': 'a', 'б': 'b', 'бэ': 'b', 'b': 'b', 'би': 'b', 'ц': 'c', 'цэ': 'c', 'с': 'c', 'си': 'c', 'c': 'c', 'д': 'd', 'дэ': 'd', 'ди': 'd', 'd': 'd',
    'е': 'e', 'э': 'e', 'и': 'e', 'e': 'e', 'ф': 'f', 'эф': 'f', 'f': 'f', 'г': 'g', 'гэ': 'g', 'же': 'g', 'жэ': 'g', 'g': 'g', 'х': 'h', 'ха': 'h', 'аш': 'h', 'h': 'h' };
  const V_NUM = { 'один': '1', 'раз': '1', 'два': '2', 'три': '3', 'четыре': '4', 'пять': '5', 'шесть': '6', 'семь': '7', 'восемь': '8' };
  const V_PIECE = [[/^(кон|лошад)/, 'n'], [/^слон/, 'b'], [/^ладь|^туры?$/, 'r'], [/^(ферз|королев)/, 'q'], [/^корол[ья]/, 'k'], [/^пешк/, 'p']];
  const V_CMD = [
    [/подсказ|помоги|хинт/, ['#b-hint', '#g-hint', '#q-hint', '#mu-hint', '#eg-hint', '#fm-show'], 'Подсказка!'],
    [/заново|сначала|перезапус/, ['#b-reset', '#eg-reset'], 'Начинаем заново'],
    [/вернуть|верни|отмен|назад ход/, ['#g-undo', '#c-undo'], 'Возвращаю ход'],
    [/дальше|следующ|продолж/, ['#b-next', '#q-next', '#mu-next', '#op-next', '#t-next'], 'Дальше!'],
    [/пропуст/, ['#q-skip', '#mu-skip', '#bz-skip'], 'Пропускаю']
  ];
  function voiceParse(text, ch) {
    let t = ' ' + text.toLowerCase().replace(/ё/g, 'е').replace(/[-–—,.!?]/g, ' ') + ' ';
    // команды
    for (const [re, sels, msg] of V_CMD) if (re.test(t)) { const el = sels.map(x => $(x)).find(b => b && !b.classList.contains('hidden') && b.offsetParent !== null); if (el) return { cmd: el, msg }; }
    // рокировка
    if (/рокиров/.test(t)) {
      const long = /длинн|больш|ферзев/.test(t);
      const m = ch.moves().find(x => x.piece.toLowerCase() === 'k' && Math.abs((x.to & 7) - (x.from & 7)) === 2 && ((x.to & 7) < (x.from & 7)) === long);
      return m ? { move: m } : { err: 'Рокировка сейчас невозможна.' };
    }
    let piece = null, promo = null;
    const toks = t.trim().split(/\s+/);
    let flat = '';
    for (let i = 0; i < toks.length; i++) {
      const w = toks[i];
      const pc = V_PIECE.find(([re]) => re.test(w));
      if (pc) { if (/^(в|на)$/.test(toks[i - 1] || '') || /превращ/.test(t) && flat.match(/[a-h][1-8]/g)) promo = pc[1]; else if (!piece) piece = pc[1]; continue; }
      if (V_NUM[w]) { flat += V_NUM[w]; continue; }
      if (V_FILE[w] !== undefined) { flat += V_FILE[w]; continue; }
      const m = w.match(/^([a-hабцсдеэфгх])([1-8])$/);
      if (m) { flat += (V_FILE[m[1]] || m[1]) + m[2]; continue; }
      if (/^[1-8]$/.test(w)) { flat += w; continue; }
      const m2 = w.match(/^([a-hабцсдеэфгх])([1-8])([a-hабцсдеэфгх])([1-8])$/);
      if (m2) { flat += (V_FILE[m2[1]] || m2[1]) + m2[2] + (V_FILE[m2[3]] || m2[3]) + m2[4]; continue; }
      flat += ' ';
    }
    const sq = (flat.replace(/\s+/g, '').match(/[a-h][1-8]/g) || []).map(Chess.sqIndex);
    if (!sq.length) return null;
    const legal = ch.moves();
    let cands;
    if (sq.length >= 2) cands = legal.filter(m => m.from === sq[0] && m.to === sq[1]);
    else cands = legal.filter(m => m.to === sq[0] && (!piece || m.piece.toLowerCase() === piece));
    if (cands.length > 1 && cands.every(m => m.promo)) cands = cands.filter(m => m.promo === (promo || 'q'));
    if (cands.length > 1 && !piece) { const pw = cands.filter(m => m.piece.toLowerCase() === 'p'); if (pw.length === 1) cands = pw; }
    if (cands.length === 1) return { move: cands[0] };
    if (cands.length > 1) return { err: 'Туда могут пойти несколько фигур. Скажи, например: «конь ' + Chess.sqName(sq[0]) + '» или «откуда — куда».' };
    return { err: 'Такого хода нет: ' + sq.map(Chess.sqName).join(' – ') + '.' };
  }
  let recog = null;
  function voiceListen(btn) {
    if (recog) { try { recog.abort(); } catch (e) { } recog = null; btn.classList.remove('on'); return; }
    const r = new SR(); recog = r;
    r.lang = 'ru-RU'; r.interimResults = false; r.maxAlternatives = 5;
    btn.classList.add('on'); toast('🎤 Говори ход: «е2 е4», «конь эф три», «подсказка»');
    r.onresult = (e) => {
      const alts = [...e.results[0]].map(a => a.transcript);
      const bv = window.__bv, ch = bv && bv.chess;
      if (!ch || !document.body.contains(bv.el)) return;
      let res = null, heard = alts[0];
      for (const a of alts) { const x = voiceParse(a, ch); if (x && (x.move || x.cmd)) { res = x; heard = a; break; } if (x && !res) res = x; }
      if (!res) { toast('🎤 Не понял: «' + esc(alts[0] || '') + '»'); sound('bad'); return; }
      if (res.cmd) { toast('🎤 ' + res.msg); res.cmd.click(); return; }
      if (res.err) { toast('🎤 «' + esc(heard) + '» — ' + res.err); sound('bad'); return; }
      const m = res.move;
      if (bv.busy || !bv.canMove(m.from) || !bv.opts.interactive) { toast('🎤 Сейчас не твой ход'); return; }
      toast('🎤 ' + ruSan(ch.san(m)));
      bv.selected = null;
      if (m.promo && bv.onUserMove) bv.onUserMove(m.from, m.to, m.promo); else bv._tryMove(m.from, m.to);
    };
    r.onerror = (e) => { if (e.error === 'not-allowed') toast('🎤 Разреши доступ к микрофону в браузере'); else if (e.error === 'no-speech') toast('🎤 Ничего не услышал'); else if (e.error === 'network') toast('🎤 Для голоса нужен интернет'); };
    r.onend = () => { btn.classList.remove('on'); if (recog === r) recog = null; };
    try { r.start(); } catch (e) { btn.classList.remove('on'); recog = null; }
  }
  function addVoiceMic() {
    if (!SR) return;
    const col = app.querySelector('.board-col'); if (!col) return;
    const b = document.createElement('button');
    b.className = 'voice-mic'; b.title = 'Ход голосом'; b.innerHTML = '🎤';
    b.onclick = () => voiceListen(b);
    const help = document.createElement('button'); help.className = 'voice-help'; help.textContent = '?';
    help.onclick = () => modal(`<div class="op-big">🎤</div><h2>Управление голосом</h2><div class="voice-list">
      <p>Нажми 🎤 и скажи:</p>
      <p><b>«е2 е4»</b> — откуда и куда</p><p><b>«конь эф три»</b> или <b>«слон б5»</b> — фигура и поле</p>
      <p><b>«е4»</b> — если туда может пойти только одна фигура</p><p><b>«рокировка»</b>, <b>«длинная рокировка»</b></p>
      <p><b>«е8 в ферзя»</b> — превращение пешки</p>
      <p><b>«подсказка»</b>, <b>«заново»</b>, <b>«вернуть ход»</b>, <b>«дальше»</b>, <b>«пропустить»</b></p>
      <p class="muted">Нужен интернет и разрешение на микрофон. Лучше всего работает в Chrome.</p></div>`);
    col.appendChild(b); col.appendChild(help);
  }

  /* ==================== Экскурсия для новичков ==================== */
  const TOUR = [
    { sel: null, who: 'hikari', text: 'Привет, {name}! Я Хикари, разведчица Стены. Давай я быстро покажу, что тут есть. Это займёт минуту!' },
    { sel: '#go-story', who: 'hikari', text: '<b>Сюжет</b> — главное приключение. Наставники учат стратегии, а в конце каждой главы тебя ждёт битва. Эта кнопка продолжает историю с того места, где ты остановился.' },
    { sel: '.daily', who: 'gensai', text: '<b>Тренировка дня</b>: 3 задачи, 1 дебют и 1 партия. Выполняй каждый день — растёт серия 🔥 и дают монеты. Пропустишь день — серия сгорит!' },
    { sel: '#pet-open', who: 'hikari', text: 'А это <b>дракончик</b>! Он растёт, когда ты учишься: задачи, партии и уроки — его еда. Из яйца он вырастет в древнего дракона!' },
    { sel: '#m-openings', who: 'sora', text: '<b>Дебюты</b> — как правильно начинать партию. 10 дебютов: сначала учишь ходы с объяснениями, потом проверяешь себя.' },
    { sel: '#m-puzzles', who: 'jin', text: '<b>Задачи</b> — больше двух тысяч! Мат в 1, мат в 2, вилки, комбинации. Решаешь без ошибок — растёт серия и комбо.' },
    { sel: '#m-play', who: 'kira', text: '<b>Партия</b> — сыграй против меня и других героев. Есть уровни сложности, игра вдвоём на одном экране и <b>турнир</b> на кубок.' },
    { sel: '#x-boss', who: 'kage', text: '<b>Колоссы</b> — боссы с полоской здоровья. Каждая решённая задача — удар по Колоссу!' },
    { sel: '#x-blitz', who: 'kira', text: '<b>На время</b> — 3 минуты, реши как можно больше задач и попади в таблицу рекордов.' },
    { sel: '#x-famous', who: 'gensai', text: '<b>Гроссмейстеры</b> — знаменитые партии мастеров. Угадывай их ходы и учись думать как чемпион.' },
    { sel: '#x-museum', who: 'gensai', text: '<b>Музей ошибок</b> — сюда сами попадают твои ошибки из партий. Исправь каждую дважды — и больше её не повторишь.' },
    { sel: '#x-endgame', who: 'jin', text: '<b>Эндшпили</b> — как добить соперника в конце партии: мат ладьёй, оппозиция, правило квадрата.' },
    { sel: '#x-shop', who: 'hikari', text: '<b>Магазин</b>: за монеты покупай фигуры, доски, эффекты и собирай карточки героев. Попробуй бесплатные фигуры «Живой камень ⚔»!' },
    { sel: '#hdr-3d', who: 'sora', text: '<b>🔮 3D</b> — включает объёмную доску с волшебством: молнии, порталы, звездопад. Работает везде!' },
    { sel: '#hdr-player', who: 'hikari', text: 'Здесь твой <b>уровень, опыт и монеты</b>. Нажми — откроется профиль с достижениями и настройками.' },
    { sel: '#x-parents', who: 'sora', text: 'А это <b>для родителей</b>: отчёт, сколько ты занимался и какие темы получаются лучше всего.' },
    { sel: '#go-story', who: 'hikari', text: 'Вот и всё! Начни с сюжета — я буду рядом. Экскурсию можно повторить кнопкой «🧭 Экскурсия по игре». Вперёд, герой! ⚔' }
  ];
  function startTour(i) {
    i = i || 0;
    const old = document.querySelector('.gtour'); if (old) old.remove();
    if (i >= TOUR.length) { endTour(true); return; }
    const st = TOUR[i];
    const el = st.sel ? $(st.sel) : null;
    if (st.sel && !el) return startTour(i + 1);
    const T = document.createElement('div'); T.className = 'gtour';
    T.innerHTML = `<div class="tour-hole ${el ? '' : 'none'}"></div>
      <div class="tour-card" style="--c:${CHARACTERS[st.who].color}">
        <div class="tour-ava">${Avatar.render(st.who, { size: 72 })}</div>
        <div class="tour-body"><div class="tour-name">${CHARACTERS[st.who].name}</div><div class="tour-text">${(window.I18N ? I18N.t(st.text) : st.text).replace('{name}', esc(S.name || 'герой'))}</div>
        <div class="tour-foot"><span class="tour-dots">${TOUR.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'done' : ''}"></i>`).join('')}</span>
          <span class="tour-btns">${i ? '<button class="btn ghost small" id="t-prev">←</button>' : ''}<button class="btn ghost small" id="t-skip">Пропустить</button><button class="btn primary small" id="t-next">${i === TOUR.length - 1 ? 'Начать! ⚔' : 'Дальше →'}</button></span></div></div></div>`;
    document.body.appendChild(T);
    blipFor(st.text, st.who);
    const hole = T.querySelector('.tour-hole'), card = T.querySelector('.tour-card');
    const place = () => {
      if (!document.body.contains(T)) return;
      const vw = innerWidth, vh = innerHeight;
      if (!el) { card.style.left = Math.max(10, (vw - card.offsetWidth) / 2) + 'px'; card.style.top = Math.max(10, (vh - card.offsetHeight) / 2) + 'px'; return; }
      const r = el.getBoundingClientRect(), pad = 8;
      Object.assign(hole.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
      const below = r.bottom + 16 + card.offsetHeight < vh;
      const top = below ? r.bottom + 16 : Math.max(10, r.top - 16 - card.offsetHeight);
      const left = Math.min(Math.max(10, r.left + r.width / 2 - card.offsetWidth / 2), vw - card.offsetWidth - 10);
      card.style.top = top + 'px'; card.style.left = left + 'px';
    };
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.top < 70 || r.bottom > innerHeight - 220) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(place, 450); }
    }
    place(); setTimeout(place, 60);
    T._place = place;
    T.querySelector('#t-next').onclick = () => startTour(i + 1);
    T.querySelector('#t-skip').onclick = () => endTour(false);
    const pv = T.querySelector('#t-prev'); if (pv) pv.onclick = () => startTour(i - 1);
    hole.onclick = () => startTour(i + 1);
  }
  function endTour(done) {
    const t = document.querySelector('.gtour'); if (t) t.remove();
    const first = !S.seenTour;
    S.seenTour = 1; save();
    if (done && first) { addXP(20, 'экскурсия'); addCoins(30); confetti(); unlock('tour'); }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  addEventListener('resize', () => { const t = document.querySelector('.gtour'); if (t && t._place) t._place(); });
  addEventListener('scroll', () => { const t = document.querySelector('.gtour'); if (t && t._place) t._place(); }, { passive: true });

  function askName() {
    app.innerHTML = `<div class="name-screen">
      <div class="name-card">
        ${Avatar.render('hikari', { size: 180 })}
        <h1>Шахматная Стена</h1>
        ${langSwitch()}
        <p>Как тебя зовут, новобранец?</p>
        <input id="nm" maxlength="20" placeholder="Твоё имя" autofocus>
        <p class="muted">Ты уже знаешь, как ходят фигуры?</p>
        <div class="btnrow"><button class="btn ghost big" id="nm-new">Я новичок</button><button class="btn primary big" id="nm-go">Знаю правила — в бой! ⚡</button></div>
      </div></div>`;
    const go = (skip) => {
      const v = $('#nm').value.trim();
      if (!v) { $('#nm').classList.add('shake'); setTimeout(() => $('#nm').classList.remove('shake'), 400); return; }
      S.name = v; save();
      if (skip) skipBasics();
      showHome();
    };
    $('#nm-go').onclick = () => go(true);
    $('#nm-new').onclick = () => go(false);
    $('#nm').onkeydown = e => { if (e.key === 'Enter') go(true); };
  }

  /* ==================== Сюжет ==================== */
  function nodeLabel(n) {
    if (n.type === 'lesson') return LESSONS[n.id].title;
    if (n.type === 'opening') return 'Дебют: ' + OPENINGS.find(o => o.id === n.id).name;
    return n.title;
  }
  function nodeIcon(n) {
    if (n.type === 'lesson') return LESSONS[n.id].icon;
    if (n.type === 'puzzles') return '🧩';
    if (n.type === 'opening') return '📖';
    return '⚔';
  }
  function flatNodes() {
    const out = [];
    CHAPTERS.forEach(ch => ch.nodes.forEach(n => out.push({ chapter: ch, node: n, label: nodeLabel(n) })));
    return out;
  }
  function nodeDone(n) { return !!S.nodes[n.id]; }
  function nodeOpen(n) {
    const all = flatNodes();
    const i = all.findIndex(x => x.node === n);
    return i === 0 || nodeDone(all[i - 1].node) || nodeDone(n);
  }
  function nextNode() { return flatNodes().find(x => !nodeDone(x.node)); }

  function skipBasics() {
    // все уроки первой главы засчитываются, остаётся только бой с Хикари
    CHAPTERS[0].nodes.forEach(n => { if (n.type === 'lesson') { S.nodes[n.id] = S.nodes[n.id] || Date.now(); S.lessons[n.id] = 1; } });
    save();
  }
  function completeNode(chapter, node) {
    if (S.nodes[node.id]) return;
    S.nodes[node.id] = Date.now();
    save();
    if (chapter.nodes.every(nodeDone)) {
      unlock(chapter.id);
      addXP(100, 'глава пройдена');
    }
  }

  function showStory() {
    const html = CHAPTERS.map((ch, ci) => {
      const open = nodeOpen(ch.nodes[0]);
      const doneCount = ch.nodes.filter(nodeDone).length;
      const m = CHARACTERS[ch.mentor];
      return `<section class="chapter ${open ? '' : 'locked'}" style="--bg:${ch.bg};--c:${m.color}">
        <div class="ch-head">
          <div class="ch-ava">${Avatar.render(ch.mentor, { size: 96 })}</div>
          <div><h2>${ch.title}</h2><p>${m.name} · ${m.title}</p>
          <div class="ch-prog"><i style="width:${doneCount / ch.nodes.length * 100}%"></i></div></div>
          ${ci === 0 && !ch.nodes.slice(0, -1).every(nodeDone) ? '<button class="btn primary small" id="skip-basics">Я знаю правила ⏭</button>' : ''}
          ${open ? '<button class="btn ghost small replay" data-ci="' + ci + '">💬 История</button>' : '<span class="lock">🔒</span>'}
        </div>
        <div class="path">
          ${ch.nodes.map((n, ni) => {
            const st = nodeDone(n) ? 'done' : nodeOpen(n) ? 'open' : 'locked';
            return `<button class="node ${st} ${n.type}" data-ci="${ci}" data-ni="${ni}" ${st === 'locked' ? 'disabled' : ''}>
              <span class="ni">${st === 'locked' ? '🔒' : nodeIcon(n)}</span>
              <span class="nl">${nodeLabel(n)}</span>${st === 'done' ? '<span class="ok">✓</span>' : ''}</button>`;
          }).join('<span class="link"></span>')}
        </div>
      </section>`;
    }).join('');
    shell('Сюжет', showHome, `<div class="story">${html}</div>`);
    app.querySelectorAll('.node').forEach(b => b.onclick = () => {
      const ch = CHAPTERS[+b.dataset.ci];
      openNode(ch, ch.nodes[+b.dataset.ni]);
    });
    app.querySelectorAll('.replay').forEach(b => b.onclick = () => dialogue(CHAPTERS[+b.dataset.ci].intro));
    const sb = $('#skip-basics');
    if (sb) sb.onclick = () => { skipBasics(); toast('⏭ Основы пропущены — вперёд, к настоящим боям!'); showStory(); };
  }

  function openNode(chapter, node) {
    const go = () => {
      if (node.type === 'lesson') showLesson(node.id, () => { completeNode(chapter, node); showStory(); }, showStory);
      else if (node.type === 'puzzles') showPuzzleSet(node.set, { campaign: { chapter, node } });
      else if (node.type === 'opening') playOpening(node.id, S.openings[node.id] && S.openings[node.id].learned ? 'test' : 'learn', { campaign: { chapter, node } });
      else if (node.type === 'battle') dialogue(node.pre, () => startGame({ opponent: node.opponent, level: node.level, color: node.color, battle: { chapter, node } }));
    };
    if (!S.seenIntro[chapter.id]) {
      S.seenIntro[chapter.id] = 1; save();
      dialogue(chapter.intro, go);
    } else go();
  }

  /* ==================== Общая сцена с доской ==================== */
  function boardStage(opts) {
    stageMentor = opts.mentor;
    // opts: title, back, mentor, extraSide
    shell(opts.title, opts.back, `
      <div class="stage">
        <div class="board-col">
          <div id="bv"></div>
          <div class="under">${opts.under || ''}</div>
        </div>
        <aside class="side">
          <div class="mentor" style="--c:${CHARACTERS[opts.mentor].color}">
            <div class="m-ava">${Avatar.render(opts.mentor, { size: 110 })}</div>
            <div class="m-body"><div class="m-name">${CHARACTERS[opts.mentor].name}</div>
            <div class="bubble" id="bubble"></div></div>
          </div>
          ${opts.side || ''}
        </aside>
      </div>`);
    const bv = new BoardView($('#bv'));
    window.__bv = bv;
    addVoiceMic();
    return bv;
  }
  function say(html, mood) {
    const b = $('#bubble');
    if (!b) return;
    speak(html, stageMentor);
    blipFor(html, stageMentor);
    b.className = 'bubble ' + (mood || '');
    b.innerHTML = renameText(html);
    b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
  }
  const PRAISE = ['Отлично! ✨', 'Великолепно!', 'Именно так!', 'Ты прирождённый шахматист!', 'Блестяще!', 'Вот это да!'];
  const OOPS = ['Не совсем. Попробуй ещё!', 'Хм, есть ход получше.', 'Почти! Подумай ещё.', 'Не сдавайся!'];
  const rnd = a => a[Math.floor(Math.random() * a.length)];

  /* ==================== Испытание (задача/урок) ==================== */
  // Универсальный исполнитель: stars / task(accept|goal|line) / play / puzzle(goal mate N)
  function runChallenge(bv, cfg, cb) {
    const ch = new Chess(cfg.fen);
    const player = cfg.type === 'stars' ? 'w' : ch.turn;
    const orient = cfg.orientation || player;
    bv.setOrientation(orient);
    bv.stars = new Set((cfg.stars || []).map(Chess.sqIndex));
    bv.marks = (cfg.highlight || []).map(Chess.sqIndex);
    bv.arrows = []; bv.hint = null; bv.last = null; bv.dotsFor = null;
    let lineIdx = 0, playerMoves = 0, count = 0, mistakes = 0, finished = false;
    bv.busy = false;
    bv.canMove = sq => !finished && !bv.busy && Chess.colorOf(ch.board[sq]) === player && ch.turn === player;
    bv.setChess(ch);
    if (cfg.type === 'stars') ch.turn = 'w';

    const success = (extra) => {
      finished = true;
      sound('good');
      bv.hint = null; bv.render();
      cb.success(Object.assign({ mistakes, count }, extra || {}));
    };
    const wrong = (msg) => {
      mistakes++;
      sound('bad');
      bv.flash(bv.last ? bv.last[1] : 0, 'bad');
      bv.busy = true;
      setTimeout(() => {
        ch.undo();
        bv.last = null; bv.busy = false; bv.render();
        cb.wrong && cb.wrong(msg, mistakes);
      }, 650);
    };
    const opponentMove = (uci, then) => {
      bv.busy = true;
      setTimeout(() => {
        const m = ch.move(uci);
        bv.busy = false;
        if (m) { bv.last = [m.from, m.to]; bv.popSq = m.to; moveSound(m, ch); }
        bv.render();
        then && then(m);
      }, 520);
    };
    const aiMove = (level, then) => {
      bv.busy = true;
      setTimeout(() => {
        let mv;
        if (cfg.goal === 'mate' && cfg.type !== 'play') {
          // лучшая защита
          const res = ChessAI.analyse(ch.fen(), { depth: Math.max(2, (cfg.moves - playerMoves) * 2), timeMs: 1500 });
          mv = res[0] && res[0].move;
        } else mv = ChessAI.pickMove(ch.fen(), level || 3, ch.posCounts);
        const m = mv ? ch.move({ from: mv.from, to: mv.to, promo: mv.promo }) : null;
        bv.busy = false;
        if (m) { bv.last = [m.from, m.to]; bv.popSq = m.to; moveSound(m, ch); }
        bv.render();
        then && then(m);
      }, 450);
    };

    bv.onUserMove = (from, to, promo) => {
      if (finished) return;
      const m = ch.move({ from, to, promo });
      if (!m) return;
      bv.last = [m.from, m.to]; bv.popSq = m.to; bv.hint = null; bv.arrows = [];
      moveSound(m, ch);
      const uci = m.uci;
      count++;
      if (cfg.type === 'stars') {
        ch.turn = 'w'; ch.ep = -1;
        if (bv.stars.has(m.to)) { bv.stars.delete(m.to); sound('star'); }
        // если фигура одна — оставляем её выбранной, чтобы удобно ходить дальше
        const mine = ch.board.filter(p => p && Chess.colorOf(p) === 'w').length;
        if (mine === 1 && bv.stars.size) bv.selected = m.to;
        bv.render();
        if (cfg.onProgress) cfg.onProgress(count);
        if (!bv.stars.size) success({ perfect: count <= (cfg.par || 99) });
        return;
      }
      bv.render();
      const mate = ch.isCheckmate();
      if (mate) { S.stats.mates++; save(); unlock('first_mate'); }

      if (cfg.type === 'play') {
        playerMoves++;
        if (mate) return success();
        const st = ch.status();
        if (st) { finished = true; return cb.fail(st.reason === 'stalemate' ? 'Пат! Королю некуда ходить, но шаха нет — это ничья. Попробуй ещё раз!' : 'Ничья. Попробуй ещё раз!'); }
        if (cfg.maxMoves && playerMoves >= cfg.maxMoves) { finished = true; return cb.fail('Ходы закончились. Попробуй сжимать короля быстрее!'); }
        aiMove(cfg.aiLevel || 3, () => {
          const s2 = ch.status();
          if (s2) { finished = true; cb.fail('Ничья. Попробуй ещё раз!'); }
        });
        return;
      }
      if (cfg.line) {
        const exp = cfg.line[lineIdx];
        if (uci === exp || uci.slice(0, 4) === exp || mate) {
          lineIdx++;
          if (mate || lineIdx >= cfg.line.length) return success();
          cb.partial && cb.partial();
          opponentMove(cfg.line[lineIdx], () => { lineIdx++; });
        } else wrong();
        return;
      }
      if (cfg.accept) {
        if (cfg.accept.some(a => a === uci || a === uci.slice(0, 4))) return success();
        return wrong();
      }
      if (cfg.goal === 'check') return ch.inCheck() ? success() : wrong();
      if (cfg.goal === 'mate') {
        playerMoves++;
        if (mate) return success();
        const n = cfg.moves || 1;
        if (playerMoves >= n || ch.status()) {
          if (n === 1) return wrong();
          finished = true;
          mistakes++;
          sound('bad');
          return cb.fail('Мата не получилось. Соперник защитился! Попробуй другой первый ход.');
        }
        aiMove(0, () => { });
      }
    };

    return {
      chess: ch,
      hint() {
        if (finished) return;
        if (cfg.type === 'stars') {
          // ближайшая звезда, достижимая сразу
          const tgt = ch.moves().find(m => bv.stars.has(m.to));
          if (tgt) { bv.hint = [tgt.from, tgt.to]; } else { bv.hint = [...bv.stars]; }
          bv.render(); return;
        }
        let uci = null;
        if (cfg.line) uci = cfg.line[lineIdx];
        else if (cfg.accept) uci = cfg.accept[0];
        else {
          const res = ChessAI.analyse(ch.fen(), { depth: cfg.type === 'play' ? 3 : Math.max(1, (cfg.moves || 1) * 2 - 1), timeMs: 1500 });
          if (res[0]) uci = Chess.sqName(res[0].move.from) + Chess.sqName(res[0].move.to);
        }
        if (!uci) return;
        const f = Chess.sqIndex(uci.slice(0, 2)), t = Chess.sqIndex(uci.slice(2, 4));
        if (bv.hint && bv.hint[0] === f) bv.arrows = [[f, t, 'rgba(94,231,255,.85)']];
        bv.hint = [f];
        bv.render();
        return true;
      },
      get finished() { return finished; }
    };
  }

  /* ==================== Уроки ==================== */
  function showLesson(id, onComplete, back) {
    const L = LESSONS[id];
    let idx = 0;
    const bv = boardStage({
      title: `${L.icon} ${L.title}`, back, mentor: L.mentor,
      under: `<div class="btnrow"><button class="btn ghost" id="b-hint">💡 Подсказка</button><button class="btn ghost" id="b-reset">↺ Заново</button></div>`,
      side: `<div class="panel"><div class="steps" id="steps"></div><div id="task"></div><button class="btn primary big hidden" id="b-next">Дальше →</button></div>`
    });
    let ctl = null;
    const stepsEl = $('#steps');
    const renderSteps = () => {
      stepsEl.innerHTML = L.steps.map((s, i) => `<i class="${i < idx ? 'done' : i === idx ? 'cur' : ''}"></i>`).join('');
    };
    const next = $('#b-next');
    const startStep = () => {
      renderSteps();
      const st = L.steps[idx];
      next.classList.add('hidden');
      $('#b-hint').classList.toggle('hidden', st.type === 'info');
      $('#b-reset').classList.toggle('hidden', st.type === 'info');
      $('#task').innerHTML = '';
      say(st.text);
      const key = id + ':' + idx;
      if (st.type === 'info') {
        const ch = new Chess(st.fen || '8/8/8/8/8/8/8/8 w - - 0 1');
        bv.opts.interactive = false;
        bv.setOrientation(st.orientation || 'w');
        bv.stars = new Set(); bv.hint = null; bv.last = null;
        bv.marks = (st.highlight || []).map(Chess.sqIndex);
        bv.arrows = st.arrows || [];
        bv.dotsFor = st.dots || null;
        bv.setChess(ch);
        next.classList.remove('hidden');
        next.textContent = idx === L.steps.length - 1 ? 'Завершить урок ✓' : 'Понятно! Дальше →';
        if (!S.steps[key]) { S.steps[key] = 1; save(); }
        return;
      }
      bv.opts.interactive = true;
      const cfg = Object.assign({}, st);
      if (st.type === 'stars') {
        $('#task').innerHTML = `<div class="taskinfo">Ходов: <b id="cnt">0</b> · Цель: ${st.par} ★</div>`;
        cfg.onProgress = n => { $('#cnt').textContent = n; };
      } else if (st.type === 'play') {
        $('#task').innerHTML = `<div class="taskinfo">Ты играешь ${new Chess(st.fen).turn === 'w' ? 'белыми' : 'чёрными'} · до ${st.maxMoves} ходов</div>`;
      } else {
        $('#task').innerHTML = `<div class="taskinfo">Ход ${new Chess(st.fen).turn === 'w' ? 'белых' : 'чёрных'}</div>`;
      }
      ctl = runChallenge(bv, cfg, {
        success: (r) => {
          let msg = rnd(PRAISE);
          if (st.type === 'stars' && r.perfect) { msg += ' Идеально — минимум ходов! ⭐'; unlock('stars_perfect'); }
          if (st.type === 'stars' && !r.perfect) msg += ` (Можно за ${st.par} ${st.par < 5 ? 'хода' : 'ходов'} — попробуй, если хочешь!)`;
          say(msg, 'good');
          if (!S.steps[key]) { S.steps[key] = 1; save(); addXP(10); }
          next.classList.remove('hidden');
          next.textContent = idx === L.steps.length - 1 ? 'Завершить урок ✓' : 'Дальше →';
        },
        wrong: () => say(rnd(OOPS) + (st.hint ? '<br><small>💡 ' + st.hint + '</small>' : ''), 'bad'),
        fail: (msg) => { sound('bad'); say(msg + '<br><small>Нажми «Заново».</small>', 'bad'); },
        partial: () => say('Так! Продолжай...', 'good')
      });
    };
    next.onclick = () => {
      if (idx < L.steps.length - 1) { idx++; startStep(); return; }
      // урок пройден
      const first = !S.lessons[id];
      S.lessons[id] = 1; save();
      unlock('first_lesson');
      emit('lesson', id);
      confetti(); sound('win');
      if (first) addXP(50, 'урок пройден');
      modal(`<div class="done-art">${Avatar.render(L.mentor, { size: 140 })}</div><h2>Урок «${L.title}» пройден!</h2><p>${first ? '+50 XP' : 'Повторение — мать учения!'}</p>`,
        [{ label: 'Продолжить', onClick: onComplete }]);
    };
    $('#b-hint').onclick = () => { if (ctl) ctl.hint(); };
    $('#b-reset').onclick = () => startStep();
    startStep();
  }

  /* ==================== Задачи ==================== */
  // тренажёрные наборы из сгенерированных задач
  (function addGenSets() {
    const G = window.GenPuzzles;
    if (!G || !G.sets) return;
    G.sets.forEach(st => {
      PUZZLE_SETS[st.id] = { title: st.title, icon: st.icon, desc: st.desc, gen: true,
        puzzles: st.puzzles.map((p, i) => Object.assign({ name: `${st.title} №${i + 1}` }, p)) };
    });
  })();
  function showPuzzleSets() {
    const card = ([id, set]) => {
      const solved = set.puzzles.filter((p, i) => S.puzzles[id + ':' + i]).length;
      return `<button class="pset" data-id="${id}"><span class="mi">${set.icon}</span><b>${set.title}</b><small>${set.desc}</small>
        <div class="ch-prog"><i style="width:${solved / set.puzzles.length * 100}%"></i></div><span class="cnt">${solved} / ${set.puzzles.length}</span></button>`;
    };
    const all = Object.entries(PUZZLE_SETS);
    const total = all.reduce((a, [, st]) => a + st.puzzles.length, 0);
    shell('Задачи', showHome, `<p class="muted cz-help">Всего задач: <b>${total}</b>. Прогресс сохраняется — продолжай с того места, где остановился.</p>
      <h2>🎓 Задачи наставников</h2><div class="psets">${all.filter(([, st]) => !st.gen).map(card).join('')}</div>
      <h2>🏋 Тренажёр по темам</h2><div class="psets">${all.filter(([, st]) => st.gen).map(card).join('')}</div>
      <div class="streak">🔥 Серия без ошибок: <b>${S.stats.streak}</b> · Рекорд: <b>${S.stats.bestStreak}</b></div>`);
    app.querySelectorAll('.pset').forEach(b => b.onclick = () => showPuzzleSet(b.dataset.id, {}));
  }

  function showPuzzleSet(setId, opts) {
    const set = PUZZLE_SETS[setId];
    let idx = set.puzzles.findIndex((p, i) => !S.puzzles[setId + ':' + i]);
    if (idx < 0) idx = 0;
    playPuzzle(setId, idx, opts);
  }

  function playPuzzle(setId, idx, opts) {
    const set = PUZZLE_SETS[setId];
    const P = set.puzzles[idx];
    const mentor = /mate1/.test(setId) ? 'jin' : /fork/.test(setId) ? 'ren' : /hang|win/.test(setId) ? 'kira' : setId === 'mate1' ? 'jin' : setId === 'tactics' ? 'ren' : setId === 'mate2' ? 'gensai' : 'sora';
    const back = opts.campaign ? showStory : showPuzzleSets;
    const bv = boardStage({
      title: `${set.icon} ${set.title} · ${idx + 1}/${set.puzzles.length}`, back, mentor,
      under: `<div class="btnrow"><button class="btn ghost" id="b-hint">💡 Подсказка</button><button class="btn ghost" id="b-reset">↺ Заново</button></div>`,
      side: `<div class="panel">
        <div class="pz-list">${set.puzzles.map((p, i) => (set.puzzles.length > 24 && Math.abs(i - idx) > 8) ? '' : `<button class="pz ${S.puzzles[setId + ':' + i] ? 'solved' : ''} ${i === idx ? 'cur' : ''}" data-i="${i}">${i + 1}</button>`).join('')}</div>
        <h3>${P.name}</h3><div class="taskinfo" id="pz-info"></div>
        ${opts.campaign ? `<div class="taskinfo">Испытание: реши ${opts.campaign.node.need} задач(и) — решено <b id="need">${countSolved(setId)}</b></div>` : ''}
        <button class="btn primary big hidden" id="b-next">Следующая задача →</button></div>`
    });
    const turn = new Chess(P.fen).turn;
    const goalText = P.goal === 'mate' ? `Мат в ${P.moves} ${P.moves === 1 ? 'ход' : 'хода'}` : 'Найди лучший ход и выиграй материал';
    $('#pz-info').innerHTML = `${turn === 'w' ? '⚪ Ход белых' : '⚫ Ход чёрных'} · ${goalText}`;
    say(P.goal === 'mate' ? (P.moves === 1 ? 'Найди мат одним ходом. Смотри на все шахи!' : 'Мат в два хода. Первый ход может быть тихим — без шаха!') : 'Ищи двойные удары, связки и незащищённые фигуры!');
    let usedHint = false, hadMistake = false;
    const key = setId + ':' + idx;
    let tracked = false; const trackOnce = ok => { if (!tracked) { tracked = true; trackPuzzle(setId, ok); } };
    const ctl = runChallenge(bv, Object.assign({ type: 'puzzle' }, P), {
      success: () => {
        trackOnce(!hadMistake && !usedHint);
        const first = !S.puzzles[key];
        S.puzzles[key] = 1;
        if (!hadMistake && !usedHint) {
          S.stats.streak++;
          S.stats.bestStreak = Math.max(S.stats.bestStreak, S.stats.streak);
          if (S.stats.streak >= 5) unlock('streak5');
          if (S.stats.streak >= 2) setTimeout(() => comboSplash(S.stats.streak), 500);
        }
        save();
        emit('puzzle', key);
        const total = Object.keys(S.puzzles).length;
        if (total >= 5) unlock('puzzles5');
        if (total >= 15) unlock('puzzles15');
        say(rnd(PRAISE) + (S.stats.streak > 1 ? ` Серия: ${S.stats.streak} 🔥` : ''), 'good');
        addXP(first ? (usedHint ? 10 : 20) : 5, first ? 'задача решена' : '');
        confetti();
        if (opts.campaign && countSolved(setId) >= opts.campaign.node.need && !nodeDone(opts.campaign.node)) {
          completeNode(opts.campaign.chapter, opts.campaign.node);
          setTimeout(() => modal(`<h2>Испытание пройдено!</h2><p>${opts.campaign.node.title}</p>`, [
            { label: 'К сюжету', onClick: showStory }, { label: 'Ещё задачи', cls: 'ghost' }]), 700);
        }
        const n = $('#need'); if (n) n.textContent = countSolved(setId);
        app.querySelector(`.pz[data-i="${idx}"]`).classList.add('solved');
        const nb = $('#b-next');
        if (idx < set.puzzles.length - 1) { nb.classList.remove('hidden'); nb.onclick = () => playPuzzle(setId, idx + 1, opts); }
        else { nb.classList.remove('hidden'); nb.textContent = 'Все задачи раздела ✓'; nb.onclick = back; }
      },
      wrong: () => { trackOnce(false); hadMistake = true; S.stats.streak = 0; save(); say(rnd(OOPS), 'bad'); },
      fail: (msg) => { trackOnce(false); hadMistake = true; S.stats.streak = 0; save(); say(msg + '<br><small>Нажми «Заново».</small>', 'bad'); },
      partial: () => say('Верно! А теперь добивай...', 'good')
    });
    $('#b-hint').onclick = () => { usedHint = true; ctl.hint(); say('Подсказка: посмотри на подсвеченную фигуру. Нажми ещё раз — покажу ход.'); };
    $('#b-reset').onclick = () => playPuzzle(setId, idx, opts);
    app.querySelectorAll('.pz').forEach(b => b.onclick = () => playPuzzle(setId, +b.dataset.i, opts));
  }
  function countSolved(setId) { return PUZZLE_SETS[setId].puzzles.filter((p, i) => S.puzzles[setId + ':' + i]).length; }

  /* ==================== Партия против ИИ ==================== */
  function showPlaySetup() {
    let color = 'w';
    shell('Партия', showHome, `
      <div class="setup">
        <h2>Выбери соперника</h2>
        <div class="opps">${OPPONENTS.map(o => {
          const c = CHARACTERS[o.id];
          return `<button class="opp" data-id="${o.id}" style="--c:${c.color}">${Avatar.render(o.id, { size: 120 })}<b>${c.name}</b><span class="tag">${o.label} · ≈${LEVEL_ELO[o.level]}</span><small>${o.desc}</small></button>`;
        }).join('')}</div>
        <div class="btnrow extra-modes"><button class="btn primary big" id="p-hot">👥 Играть вдвоём</button><button class="btn primary big" id="p-tour">🏆 Турнир</button></div>
        <div class="rating-line">📈 Твой рейтинг: <b>${Math.round(S.rating.game)}</b> · ${ratingTitle(S.rating.game)}</div>
        <div class="btnrow"><button class="btn ghost big ${S.settings.c960 ? 'sel960' : ''}" id="p-960">🎲 Шахматы 960: ${S.settings.c960 ? 'вкл' : 'выкл'}</button></div>
        <h2>Твой цвет</h2>
        <div class="colors">
          <button class="btn col sel" data-c="w">⚪ Белые</button><button class="btn col" data-c="b">⚫ Чёрные</button><button class="btn col" data-c="r">🎲 Случайно</button>
        </div>
      </div>`);
    const f960 = () => S.settings.c960 ? gen960() : undefined;
    $('#p-hot').onclick = () => startGameNow({ opponent: 'hikari', level: 0, color: 'w', hotseat: true, fen: f960() });
    $('#p-960').onclick = () => {
      S.settings.c960 = !S.settings.c960; save();
      if (S.settings.c960 && !S.seen960) { S.seen960 = 1; save(); modal('<div class="op-big">🎲</div><h2>Шахматы 960</h2><p>Фигуры на последней линии стоят в случайном порядке (всего 960 вариантов). Слоны всегда на разных цветах, король между ладьями. Заученные дебюты не помогут — думай сам с первого хода!</p><p class="muted">В этом режиме рокировки нет.</p>', [{ label: 'Понятно!', onClick: showPlaySetup }]); return; }
      showPlaySetup();
    };
    $('#p-tour').onclick = showTournament;
    app.querySelectorAll('.col').forEach(b => b.onclick = () => {
      app.querySelectorAll('.col').forEach(x => x.classList.remove('sel'));
      b.classList.add('sel'); color = b.dataset.c;
    });
    app.querySelectorAll('.opp').forEach(b => b.onclick = () => {
      const o = OPPONENTS.find(x => x.id === b.dataset.id);
      startGame({ opponent: o.id, level: o.level, color: color === 'r' ? (Math.random() < 0.5 ? 'w' : 'b') : color, fen: f960() });
    });
  }

  const RU = { K: 'Кр', Q: 'Ф', R: 'Л', B: 'С', N: 'К' };
  const ruSan = san => san.replace(/^[KQRBN]/, x => RU[x]).replace(/=([QRBN])/, (a, x) => '=' + RU[x]);

  const LINES = {
    start: { gensai: 'Хо-хо. Начнём.', hikari: 'Удачи! Давай повеселимся! 🌸', jin: 'Давай по-быстрому.', kira: 'Готовься проиграть!', sora: 'Покажи свой план.', kage: 'Колоссы, вперёд!' },
    check: { gensai: 'Хм, шах...', hikari: 'Ой! Шах мне!', jin: 'О. Шах. Неплохо.', kira: 'Ч-что?! Шах?', sora: 'Интересный шах.', kage: 'Жалкий шах!' },
    givecheck: { gensai: 'Шах, юный герой.', hikari: 'Шах! Хи-хи!', jin: 'Шах.', kira: 'Шах! Ха!', sora: 'Шах.', kage: 'ШАХ! Дрожи!' },
    capture: { gensai: 'Хороший размен.', hikari: 'Ай, мою фигурку съели!', jin: 'Хм. Ладно.', kira: 'Эй! Это была моя фигура!', sora: 'Учту.', kage: 'Эта потеря ничего не значит!' },
    win: { gensai: 'Хо-хо-хо! Прекрасная партия.', hikari: 'Ты победил! Ура-ура!', jin: '...О. Ты правда сильный.', kira: 'Нет... Не может быть!', sora: 'Блестящая партия.', kage: 'Невозможно...' },
    lose: { gensai: 'Мат. Поражение — тоже учитель.', hikari: 'Я выиграла! Но ты играл здорово!', jin: 'Один ход. Как обычно.', kira: 'Ха! Я лучшая!', sora: 'Разбери партию и найди ошибку.', kage: 'Ха-ха-ха! Стена пала!' },
    draw: { gensai: 'Ничья. Мир — тоже результат.', hikari: 'Ничья! Мы оба молодцы!', jin: 'Ничья? Ну, бывает.', kira: 'Ничья?! Реванш!', sora: 'Ничья. Достойно.', kage: 'Ничья... В следующий раз — нет.' }
  };

  function startGame(o) {
    vsScreen(o.opponent, () => startGameNow(o));
  }
  function startGameNow(o) {
    const opp = CHARACTERS[o.opponent];
    const hs = !!o.hotseat;
    let player = hs ? 'w' : o.color;
    const ch = new Chess(o.fen);
    const records = [];
    const back = o.battle ? showStory : o.tournament ? showTournament : showPlaySetup;
    const bv = boardStage({
      title: (hs ? '👥 Игра вдвоём' : `⚔ ${opp.name}`) + (o.fen ? ' · 🎲 960' : ''), back, mentor: o.opponent,
      under: `<div class="btnrow">
        <button class="btn ghost" id="g-hint">💡 Подсказка</button>
        <button class="btn ghost" id="g-undo">↶ Вернуть ход</button>
        <button class="btn ghost" id="g-resign">🏳 Сдаться</button></div>`,
      side: `<div class="panel">
        <div class="taskinfo" id="g-info">${hs ? 'Ходят ⚪ белые' : `Ты играешь ${player === 'w' ? '⚪ белыми' : '⚫ чёрными'} · уровень ${o.level}`}</div>
        <div class="captured" id="cap"></div>
        <div class="moves" id="moves"></div>
        <div id="coach" class="coach"></div></div>`
    });
    bv.setOrientation(hs ? 'w' : player);
    bv.canMove = sq => !over && !bv.busy && ch.turn === player && Chess.colorOf(ch.board[sq]) === player;
    if (S.settings.danger !== false) bv.dangerFor = hs ? 'turn' : player;
    addPetBuddy();
    bv.setChess(ch);
    say(hs ? 'Игра вдвоём! Я буду подсказывать обоим. Ходят белые!' : LINES.start[o.opponent]);
    let over = false, analysis = null, hintsUsed = 0, castled = false, promoted = false;

    const renderMoves = () => {
      const h = ch.history.map(x => x.pub).filter(Boolean);
      let s = '';
      for (let i = 0; i < h.length; i += 2) {
        s += `<span class="mn">${Math.floor(i / 2) + 1}.</span><span>${ruSan(h[i].san)}</span><span>${h[i + 1] ? ruSan(h[i + 1].san) : ''}</span>`;
      }
      const el = $('#moves'); el.innerHTML = s; el.scrollTop = el.scrollHeight;
      // взятые фигуры
      const count = {};
      for (const p of ch.board) if (p) count[p] = (count[p] || 0) + 1;
      const full = { p: 8, n: 2, b: 2, r: 2, q: 1 };
      let w = '', b = '', mat = 0;
      for (const t of ['q', 'r', 'b', 'n', 'p']) {
        const lostW = Math.max(0, full[t] - (count[t.toUpperCase()] || 0)), lostB = Math.max(0, full[t] - (count[t] || 0));
        w += BoardView.GLYPH[t].repeat(lostB); b += BoardView.GLYPH[t].repeat(lostW);
        mat += (lostB - lostW) * { p: 1, n: 3, b: 3, r: 5, q: 9 }[t];
      }
      $('#cap').innerHTML = `<div><span class="pb-mini">${w}</span>${mat > 0 ? ' +' + mat : ''}</div><div><span class="pw-mini">${b}</span>${mat < 0 ? ' +' + (-mat) : ''}</div>`;
    };

    const finish = (res) => {
      over = true;
      bv.render();
      if (hs) {
        const who = res.result === 'w' ? 'Победили ⚪ белые!' : res.result === 'b' ? 'Победили ⚫ чёрные!' : 'Ничья!';
        if (res.result !== 'draw') { sound('win'); confetti(); }
        say(who, 'good');
        setTimeout(() => modal(`<h2>${who}</h2>`, [{ label: 'Ещё партию', onClick: () => startGameNow(o) }, { label: 'Меню', cls: 'ghost', onClick: showPlaySetup }]), 900);
        return;
      }
      const r = res.result === 'draw' ? 'draw' : res.result === player ? 'win' : 'lose';
      S.stats.games++;
      if (r === 'win') { S.stats.wins++; unlock('first_win'); if (o.level >= 4) unlock('beat_master'); giveCard(o.opponent); }
      emit('game', { r, level: o.level });
      if (r === 'lose') S.stats.losses++;
      if (r === 'draw') S.stats.draws++;
      save();
      say(LINES[r][o.opponent], r === 'win' ? 'good' : r === 'lose' ? 'bad' : '');
      const reason = { mate: 'Мат!', stalemate: 'Пат.', material: 'Недостаточно материала.', fifty: 'Правило 50 ходов.', repetition: 'Троекратное повторение.', resign: 'Сдача.' }[res.reason] || '';
      const xp = r === 'win' ? 40 * o.level + (o.battle ? 100 : 0) : r === 'draw' ? 15 * o.level : 5;
      if (r === 'win') { sound('win'); confetti(); petReact('win'); } else if (r === 'lose') { sound('lose'); petReact('sad'); } else petReact('ok');
      setTimeout(() => {
        addXP(xp, r === 'win' ? 'победа' : r === 'draw' ? 'ничья' : 'опыт');
        const title = r === 'win' ? '🏆 Победа!' : r === 'lose' ? 'Поражение' : 'Ничья';
        const reviewBtn = { label: '🔍 Разбор партии', cls: 'ghost', onClick: () => showReview(records, o) };
        if (o.tournament) {
          modal(`<div class="done-art">${Avatar.render(o.opponent, { size: 130 })}</div><h2>${title}</h2><p>${reason}</p>`,
            [{ label: 'К турнирной сетке', onClick: () => o.tournament(r) }, ...(r === 'draw' ? [{ label: 'Переиграть', cls: 'ghost', onClick: () => startGameNow(o) }] : [])]);
          return;
        }
        const after = () => {
          if (o.battle) {
            const lines = r === 'win' ? o.battle.node.win : o.battle.node.lose;
            if (r === 'win') completeNode(o.battle.chapter, o.battle.node);
            dialogue(lines, showStory);
          }
        };
        modal(`<div class="done-art">${Avatar.render(o.opponent, { size: 130 })}</div><h2>${title}</h2><p>${reason}</p><p class="muted">${LINES[r][o.opponent]}</p>`,
          o.battle ? [{ label: 'Дальше', onClick: after }, ...(r !== 'win' ? [{ label: 'Реванш', cls: 'ghost', onClick: () => startGameNow(o) }] : []), reviewBtn]
            : [{ label: 'Реванш', onClick: () => startGameNow(o) }, reviewBtn, { label: 'Меню', cls: 'ghost', onClick: showPlaySetup }]);
      }, 900);
    };

    const coach = (html) => { $('#coach').innerHTML = html; };

    const analyseForPlayer = () => {
      analysis = null;
      if (over || ch.turn !== player) return;
      setTimeout(() => {
        if (ch.turn !== player || over) return;
        const res = ChessAI.analyse(ch.fen(), { depth: 2, timeMs: 700, posCounts: ch.posCounts });
        analysis = { fen: ch.fen(), map: new Map(res.map(r => [Chess.sqName(r.move.from) + Chess.sqName(r.move.to) + (r.move.promo || ''), r.score])), best: res[0] };
      }, 30);
    };

    const aiTurn = () => {
      if (over) return;
      bv.busy = true;
      setTimeout(() => {
        const mv = ChessAI.pickMove(ch.fen(), o.level, ch.posCounts);
        if (!mv) { bv.busy = false; return; }
        const m = ch.move({ from: mv.from, to: mv.to, promo: mv.promo });
        bv.busy = false;
        bv.last = [m.from, m.to]; bv.popSq = m.to; bv.hint = null; bv.arrows = [];
        moveSound(m, ch);
        renderMoves(); bv.render();
        if (ch.inCheck()) { say(LINES.givecheck[o.opponent]); petReact('scared', 'Шах! Спасай короля!'); }
        else if (m.captured) petReact('scared', 'Ой! Нашу фигуру съели!');
        else if (Math.random() < .15) petReact('ok');
        const st = ch.status();
        if (st) return finish(st);
        analyseForPlayer();
      }, 350);
    };

    bv.onUserMove = (from, to, promo) => {
      if (over) return;
      const pre = analysis && analysis.fen === ch.fen() ? analysis : null;
      const fenBefore = ch.fen();
      const m = ch.move({ from, to, promo });
      if (!m) return;
      if (!hs) records.push({ fen: fenBefore, uci: m.uci, san: m.san, ply: ch.history.length });
      bv.last = [m.from, m.to]; bv.popSq = m.to; bv.hint = null; bv.arrows = [];
      moveSound(m, ch);
      renderMoves(); bv.render();
      if (m.castle && !castled) { castled = true; unlock('castle'); coach('🏯 Рокировка! Король в безопасности — так держать.'); }
      if (m.promo && !promoted) { promoted = true; unlock('promote'); }
      if (ch.isCheckmate()) { S.stats.mates++; save(); unlock('first_mate'); }
      // тренер: оцениваем ход
      if (pre && pre.best) {
        const sc = pre.map.get(m.uci);
        const loss = pre.best.score - (sc === undefined ? pre.best.score : sc);
        if (loss >= 250 && pre.best.score > -5000) {
          if (!hs) museumAdd(fenBefore, m.uci, m.san, pre, o.opponent);
          petReact('scared');
          coach(`<b>⚠ Осторожно!</b> Кажется, этот ход что-то теряет. <button class="btn small" id="c-undo">↶ Вернуть</button>`);
          const u = $('#c-undo'); if (u) u.onclick = () => { $('#g-undo').click(); };
        } else if (pre.best.score > 50000 && sc !== undefined && sc > 50000) {
          coach('🔥 Ты нашёл матовую атаку!'); petReact('happy', 'Мат близко! Добивай! 🔥');
        } else if (m.captured && loss < 50) {
          coach(rnd(['Хороший размен!', 'Фигура забрана! 💪', 'Отличный удар!'])); petReact('happy');
        } else if (!m.castle) coach('');
      }
      if (!hs) {
        if (m.captured) say(LINES.capture[o.opponent]);
        else if (ch.inCheck()) say(LINES.check[o.opponent]);
      }
      const st = ch.status();
      if (st) return finish(st);
      if (hs) {
        player = ch.turn;
        $('#g-info').innerHTML = player === 'w' ? 'Ходят ⚪ белые' : 'Ходят ⚫ чёрные';
        say(player === 'w' ? 'Ход белых!' : 'Ход чёрных!');
        analyseForPlayer();
        return;
      }
      aiTurn();
    };

    $('#g-hint').onclick = () => {
      if (over || ch.turn !== player || bv.busy) return;
      hintsUsed++;
      const res = ChessAI.analyse(ch.fen(), { depth: 3, timeMs: 1200, posCounts: ch.posCounts });
      if (!res[0]) return;
      const mv = res[0].move;
      bv.hint = [mv.from]; bv.arrows = [[mv.from, mv.to, 'rgba(94,231,255,.85)']];
      bv.render();
      coach(`💡 Попробуй: <b>${ruSan(ch.san(mv))}</b>`);
    };
    $('#g-undo').onclick = () => {
      if (over || bv.busy) return;
      // возвращаем ход игрока (и ответ ИИ)
      if (hs) { if (!ch.history.length) return; ch.undo(); player = ch.turn; $('#g-info').innerHTML = player === 'w' ? 'Ходят ⚪ белые' : 'Ходят ⚫ чёрные'; }
      else if (ch.turn === player && ch.history.length >= 2) { ch.undo(); ch.undo(); }
      else if (ch.turn !== player && ch.history.length >= 1) ch.undo();
      else return;
      const h = ch.history[ch.history.length - 1];
      bv.last = h ? [h.m.from, h.m.to] : null; bv.hint = null; bv.arrows = [];
      renderMoves(); bv.render(); coach('Ход возвращён. Подумай ещё раз!');
      analyseForPlayer();
    };
    $('#g-resign').onclick = () => {
      if (over) return;
      modal('<h2>Сдаться?</h2><p>Партия будет засчитана как поражение.</p>', [
        { label: 'Да, сдаюсь', cls: 'ghost', onClick: () => finish({ result: ch.turn === 'w' ? 'b' : 'w', reason: 'resign' }) },
        { label: 'Играть дальше' }]);
    };

    // продолжение партии после перезагрузки страницы
    if (o.resume && o.resume.length) {
      for (const u of o.resume) {
        const fb = ch.fen(), m = ch.move(u);
        if (!m) break;
        if (!hs && Chess.colorOf(m.piece) === player) records.push({ fen: fb, uci: m.uci, san: m.san, ply: ch.history.length });
      }
      delete o.resume;
      const h = ch.history[ch.history.length - 1];
      if (h) bv.last = [h.m.from, h.m.to];
      if (hs) { player = ch.turn; $('#g-info').innerHTML = player === 'w' ? 'Ходят ⚪ белые' : 'Ходят ⚫ чёрные'; }
      bv.render();
      say('Продолжаем партию с того же места! ⚔');
      if (ch.status()) { over = true; renderMoves(); return; }
    }
    window.__curGame = { ch, o, isOver: () => over };
    renderMoves();
    if (ch.turn !== player) aiTurn(); else analyseForPlayer();
  }


  /* ==================== Дебюты ==================== */
  function openingStars(id) { const r = S.openings[id]; return r ? (r.best || 0) : 0; }
  function showOpenings() {
    const card = o => {
      const st = openingStars(o.id), r = S.openings[o.id] || {};
      return `<button class="opening" data-id="${o.id}">
        <span class="mi">${o.icon}</span><b>${o.name}</b>
        <small>${o.idea}</small>
        <div class="op-foot"><span class="lvl">${'●'.repeat(o.level)}${'○'.repeat(3 - o.level)}</span>
        <span class="stars3">${[1, 2, 3].map(i => `<i class="${i <= st ? 'on' : ''}">★</i>`).join('')}</span>
        <span class="tag">${r.learned ? (st ? 'Освоен' : 'Изучен') : 'Новый'}</span></div></button>`;
    };
    const W = OPENINGS.filter(o => o.side === 'w'), B = OPENINGS.filter(o => o.side === 'b');
    shell('Дебюты', showHome, `
      <div class="op-intro">${Avatar.render('sora', { size: 90 })}<p><b>Сора:</b> Дебют — это первые 10–15 ходов. Сначала нажми «Учить»: я покажу каждый ход и объясню, зачем он. Потом «Проверка» — сыграй по памяти и получи до трёх звёзд!</p></div>
      <h2>⚪ Играем белыми</h2><div class="openings">${W.map(card).join('')}</div>
      <h2>⚫ Играем чёрными</h2><div class="openings">${B.map(card).join('')}</div>`);
    app.querySelectorAll('.opening').forEach(b => b.onclick = () => {
      const o = OPENINGS.find(x => x.id === b.dataset.id);
      const r = S.openings[o.id] || {};
      modal(`<div class="op-big">${o.icon}</div><h2>${o.name}</h2><p>${o.idea}</p><p class="muted">Ты играешь ${o.side === 'w' ? 'белыми' : 'чёрными'} · ${Math.ceil(o.moves.length / 2)} ходов</p>`, [
        { label: '📖 Учить', cls: r.learned ? 'ghost' : 'primary', onClick: () => playOpening(o.id, 'learn', {}) },
        { label: '🎯 Проверка', cls: r.learned ? 'primary' : 'ghost', onClick: () => playOpening(o.id, 'test', {}) },
        { label: 'Закрыть', cls: 'ghost' }]);
    });
  }

  function playOpening(id, mode, opts) {
    const o = OPENINGS.find(x => x.id === id);
    const back = opts.campaign ? showStory : showOpenings;
    const learn = mode === 'learn';
    const bv = boardStage({
      title: `${o.icon} ${o.name} · ${learn ? 'учим' : 'проверка'}`, back, mentor: 'sora',
      under: `<div class="btnrow"><button class="btn ghost" id="o-hint">💡 Подсказка</button><button class="btn ghost" id="o-reset">↺ Сначала</button></div>`,
      side: `<div class="panel">
        <div class="taskinfo">${learn ? 'Повторяй ходы за стрелкой и читай объяснения.' : 'Сыграй дебют по памяти! Ошибки снижают звёзды.'}</div>
        <div class="op-progress"><i id="o-bar"></i></div>
        <div class="taskinfo" id="o-stat"></div>
        <div class="moves" id="o-moves"></div>
        <button class="btn primary big hidden" id="o-next"></button></div>`
    });
    const ch = new Chess();
    const player = o.side;
    bv.setOrientation(player);
    bv.setChess(ch);
    let idx = 0, mistakes = 0, hints = 0, done = false, tries = 0;
    bv.canMove = sq => !done && !bv.busy && ch.turn === player && Chess.colorOf(ch.board[sq]) === player;
    const showMoves = () => {
      const h = ch.history.map(x => x.pub).filter(Boolean);
      let t = '';
      for (let i = 0; i < h.length; i += 2) t += `<span class="mn">${i / 2 + 1}.</span><span>${ruSan(h[i].san)}</span><span>${h[i + 1] ? ruSan(h[i + 1].san) : ''}</span>`;
      const el = $('#o-moves'); el.innerHTML = t; el.scrollTop = el.scrollHeight;
      $('#o-bar').style.width = (idx / o.moves.length * 100) + '%';
      $('#o-stat').innerHTML = learn ? `Ход ${Math.min(idx + 1, o.moves.length)} из ${o.moves.length}` : `Ошибок: <b>${mistakes}</b> · Подсказок: <b>${hints}</b>`;
    };
    const arrowFor = (uci) => [Chess.sqIndex(uci.slice(0, 2)), Chess.sqIndex(uci.slice(2, 4)), 'rgba(94,231,255,.85)'];
    const finish = () => {
      done = true;
      bv.arrows = []; bv.render();
      emit('opening', { id, mode });
      const r = S.openings[id] = S.openings[id] || {};
      sound('win'); confetti();
      if (learn) {
        const first = !r.learned; r.learned = true; save();
        if (first) addXP(15, 'дебют изучен');
        say(`Отлично! Это была <b>${o.name}</b>.<br><small>${o.plan}</small><br>Теперь сыграй её по памяти в «Проверке»!`, 'good');
        const nb = $('#o-next'); nb.classList.remove('hidden'); nb.textContent = '🎯 Проверка по памяти →';
        nb.onclick = () => playOpening(id, 'test', opts);
      } else {
        const stars = mistakes === 0 && hints === 0 ? 3 : mistakes + hints <= 2 ? 2 : 1;
        const firstStars = (r.best || 0);
        r.learned = true; r.best = Math.max(firstStars, stars); save();
        if (stars > firstStars) addXP((stars - firstStars) * 15, 'дебют освоен');
        if (stars === 3) unlock('opening_perfect');
        const mastered = OPENINGS.filter(x => openingStars(x.id) > 0).length;
        if (mastered >= 3) unlock('opening3');
        if (mastered >= OPENINGS.length) unlock('opening_all');
        if (opts.campaign) completeNode(opts.campaign.chapter, opts.campaign.node);
        say(`${'⭐'.repeat(stars)} ${stars === 3 ? 'Безупречно! Ты знаешь этот дебют наизусть!' : 'Неплохо! Повтори ещё раз ради трёх звёзд.'}<br><small>${o.plan}</small>`, 'good');
        mangaSplash('★'.repeat(stars));
        const nb = $('#o-next'); nb.classList.remove('hidden');
        nb.textContent = opts.campaign ? 'К сюжету →' : 'Ко всем дебютам →';
        nb.onclick = back;
      }
    };
    const step = () => {
      showMoves();
      if (idx >= o.moves.length) return finish();
      const [uci, comment] = o.moves[idx];
      if (ch.turn !== player) {
        bv.busy = true;
        setTimeout(() => {
          const m = ch.move(uci);
          bv.busy = false;
          bv.last = [m.from, m.to]; bv.popSq = m.to; bv.arrows = [];
          moveSound(m, ch); bv.render();
          say(`<b>${ruSan(m.san)}</b> — ${comment}`);
          idx++; tries = 0;
          step();
        }, learn ? 900 : 550);
      } else {
        bv.arrows = learn ? [arrowFor(uci)] : [];
        bv.render();
        if (learn && idx === 0) say(`<b>${o.name}</b>. ${o.idea}<br><small>Сделай ход по стрелке.</small>`);
      }
    };
    bv.onUserMove = (from, to, promo) => {
      if (done) return;
      const [uci, comment] = o.moves[idx];
      const m = ch.move({ from, to, promo });
      if (!m) return;
      bv.arrows = [];
      if (m.uci.slice(0, 4) === uci.slice(0, 4)) {
        bv.last = [m.from, m.to]; bv.popSq = m.to;
        moveSound(m, ch); bv.render();
        say(`✅ <b>${ruSan(m.san)}</b> — ${comment}`, 'good');
        idx++; tries = 0;
        step();
      } else {
        bv.last = [m.from, m.to]; bv.render();
        sound('bad'); bv.flash(m.to, 'bad');
        mistakes++; tries++;
        bv.busy = true;
        setTimeout(() => {
          ch.undo(); bv.busy = false; bv.last = null;
          if (tries >= 2 || learn) bv.arrows = [arrowFor(uci)];
          bv.render(); showMoves();
        }, 600);
        say(tries >= 2 || learn ? 'В этом дебюте играют иначе. Смотри на стрелку!' : 'Хм, в этом дебюте другой ход. Вспомни идею: ' + o.idea, 'bad');
      }
    };
    $('#o-hint').onclick = () => { if (done || ch.turn !== player) return; hints++; bv.arrows = [arrowFor(o.moves[idx][0])]; bv.render(); showMoves(); say('Подсказка: ' + o.moves[idx][1]); };
    $('#o-reset').onclick = () => playOpening(id, mode, opts);
    step();
  }


  /* ==================== Свои портреты и имена ==================== */
  const CKEY = 'skyboard-custom-v1';
  let CUSTOM;
  try { CUSTOM = JSON.parse(localStorage.getItem(CKEY) || '{}'); } catch (e) { CUSTOM = {}; }
  CUSTOM.chars = CUSTOM.chars || {};
  Object.keys(CHARACTERS).forEach(id => { CHARACTERS[id].origName = CHARACTERS[id].name; });
  function applyCustom() {
    Object.entries(CHARACTERS).forEach(([id, c]) => {
      const o = CUSTOM.chars[id] || {};
      c.name = o.name || c.origName;
      c.customImg = o.img || null;
    });
  }
  applyCustom();
  const saveCustom = () => {
    try { localStorage.setItem(CKEY, JSON.stringify(CUSTOM)); return true; }
    catch (e) { toast('Не хватает места для картинки — попробуй файл поменьше'); return false; }
  };
  // подставляем новые имена в реплики
  function renameText(t) {
    let out = String(t);
    Object.values(CHARACTERS).forEach(c => { if (c.name !== c.origName) out = out.split(c.origName).join(c.name); });
    return out;
  }
  function resizeImage(file, cb) {
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const N = 320, cv = document.createElement('canvas');
        cv.width = cv.height = N;
        const k = Math.max(N / img.width, N / img.height);
        const w = img.width * k, h = img.height * k;
        cv.getContext('2d').drawImage(img, (N - w) / 2, (N - h) / 2, w, h);
        cb(cv.toDataURL('image/jpeg', 0.85));
      };
      img.src = r.result;
    };
    r.readAsDataURL(file);
  }
  function playerAvatar(size) {
    const p = CUSTOM.player || {};
    return p.img ? `<img class="custom-ava" src="${p.img}" width="${size}" height="${size}" alt="">` : null;
  }
  function showCustomize() {
    const card = (id, c) => `<div class="cz" data-id="${id}">
        <div class="cz-ava">${Avatar.render(id, { size: 130 })}</div>
        <input class="cz-name" value="${esc(c.name)}" maxlength="24" placeholder="${esc(c.origName)}">
        <small>${c.title}</small>
        <label class="btn ghost small">🖼 Картинка<input type="file" accept="image/*" class="cz-file" hidden></label>
        <button class="btn ghost small cz-reset">↺ Как было</button>
      </div>`;
    const pa = playerAvatar(130);
    shell('Мои персонажи', showProfile, `
      <p class="muted cz-help">Здесь можно заменить портрет и имя любого персонажа своей картинкой, например рисунком. Всё хранится только в этом браузере.</p>
      <div class="czs">
        <div class="cz" data-id="player"><div class="cz-ava">${pa || `<div class="vs-me cz-me">${esc((S.name || '?').slice(0, 1).toUpperCase())}</div>`}</div>
          <b>${esc(S.name)}</b><small>Это ты — портрет для экрана «VS»</small>
          <label class="btn ghost small">🖼 Картинка<input type="file" accept="image/*" class="cz-file" hidden></label>
          <button class="btn ghost small cz-reset">↺ Как было</button></div>
        ${Object.entries(CHARACTERS).map(([id, c]) => card(id, c)).join('')}
      </div>`);
    app.querySelectorAll('.cz').forEach(el => {
      const id = el.dataset.id;
      const slot = id === 'player' ? (CUSTOM.player = CUSTOM.player || {}) : (CUSTOM.chars[id] = CUSTOM.chars[id] || {});
      const nameIn = el.querySelector('.cz-name');
      if (nameIn) nameIn.onchange = () => { slot.name = nameIn.value.trim() || undefined; saveCustom(); applyCustom(); toast('Имя сохранено'); };
      el.querySelector('.cz-file').onchange = (e) => {
        const f = e.target.files[0];
        if (!f) return;
        resizeImage(f, (url) => { const prev = slot.img; slot.img = url; if (!saveCustom()) slot.img = prev; applyCustom(); showCustomize(); });
      };
      el.querySelector('.cz-reset').onclick = () => { delete slot.img; delete slot.name; saveCustom(); applyCustom(); showCustomize(); };
    });
  }

  /* ==================== Профиль ==================== */
  function showProfile() {
    const lvl = levelOf(S.xp);
    const st = S.stats;
    const lessonsDone = Object.keys(S.lessons).length, lessonsAll = Object.keys(LESSONS).length;
    const pzAll = Object.values(PUZZLE_SETS).reduce((a, s) => a + s.puzzles.length, 0);
    const opDone = OPENINGS.filter(o => openingStars(o.id) > 0).length;
    shell('Профиль', showHome, `
      <div class="profile">
        <div class="pcard">
          <div class="big-lvl">${lvl}</div>
          <div><h2>${esc(S.name)}</h2><p class="rank">${rankOf(lvl)}</p><p class="muted">Всего опыта: ${S.xp} XP</p></div>
        </div>
        <div class="rating-cards">
          <div class="rcard"><span>📈 Рейтинг в партиях</span><b>${Math.round(S.rating.game)}</b><small>${ratingTitle(S.rating.game)} · лучший ${Math.round(S.rating.best || S.rating.game)}</small>${sparkline(S.rating.gHist, 240, 50, '#5fe0b0')}</div>
          <div class="rcard"><span>🧩 Рейтинг задач</span><b>${Math.round(S.rating.puzzle)}</b><small>${ratingTitle(S.rating.puzzle)}</small>${sparkline(S.rating.pHist, 240, 50, '#ffd36e')}</div>
        </div>
        <div class="stats">
          <div><b>${lessonsDone}/${lessonsAll}</b><span>уроков</span></div>
          <div><b>${Object.keys(S.puzzles).length}/${pzAll}</b><span>задач</span></div>
          <div><b>${opDone}/${OPENINGS.length}</b><span>дебютов</span></div>
          <div><b>${st.wins}</b><span>побед</span></div>
          <div><b>${st.draws}</b><span>ничьих</span></div>
          <div><b>${st.losses}</b><span>поражений</span></div>
          <div><b>${st.mates}</b><span>матов</span></div>
          <div><b>${st.bestStreak}</b><span>рекорд серии</span></div>
        </div>
        <h2>Достижения <small>${Object.keys(S.achievements).length}/${ACHIEVEMENTS.length}</small></h2>
        <div class="achs">${ACHIEVEMENTS.map(a => `<div class="ach ${S.achievements[a.id] ? 'got' : ''}"><span>${a.icon}</span><b>${a.title}</b><small>${a.desc}</small></div>`).join('')}</div>
        <h2>Ранги</h2>
        <div class="ranks">${RANKS.map((r, i) => `<span class="${i + 1 <= lvl ? 'got' : ''}">${i + 1}. ${r}</span>`).join('')}</div>
        <h2>Настройки</h2>
        <div class="btnrow">
          ${langSwitch()}
          <button class="btn ghost" id="s-voice">${S.settings.voice ? '💬 Аниме-голоса: вкл' : '🔕 Аниме-голоса: выкл'}</button>
          <button class="btn ghost" id="s-music">${S.settings.music === true ? '🎵 Музыка: вкл' : '🔇 Музыка: выкл'}</button>
          <label class="vol-label">🔉 Громкость музыки <input type="range" id="s-vol" min="0" max="100" value="${Math.round((S.settings.musicVol ?? .3) * 100)}"></label>
          <button class="btn ghost" id="s-weather">${S.settings.weather === false ? '🌤 Погода: выкл' : '🌨 Погода на доске: вкл'}</button>
          <button class="btn ghost" id="s-danger">${S.settings.danger === false ? '⚠ Подсветка опасности: выкл' : '⚠ Подсветка опасности: вкл'}</button>
          <button class="btn ghost" id="s-3d">${S.settings.real3d ? '🏯 3D-режим: настоящий' : S.settings.mode3d ? '🔮 3D-режим: вкл' : '🔮 3D-режим: выкл'}</button>
          <button class="btn ghost" id="s-sound">${S.settings.sound ? '🔊 Звук включён' : '🔇 Звук выключен'}</button>
          <button class="btn primary" id="s-custom">🖼 Мои персонажи</button>
          <button class="btn ghost" id="s-parents">👨‍👩‍👦 Отчёт для родителей</button>
          <button class="btn ghost" id="s-name">✏️ Сменить имя</button>
          <button class="btn ghost danger" id="s-reset">🗑 Сбросить прогресс</button>
        </div>
      </div>`);
    $('#s-voice').onclick = () => { S.settings.voice = !S.settings.voice; save(); showProfile(); if (S.settings.voice) blipFor('Голоса включены! Вперёд!', 'hikari'); };
    $('#s-3d').onclick = () => { toggle3d(); showProfile(); };
    $('#s-weather').onclick = () => { S.settings.weather = S.settings.weather === false; save(); applyWeather(); showProfile(); };
    $('#s-danger').onclick = () => { S.settings.danger = S.settings.danger === false; save(); showProfile(); };
    $('#s-music').onclick = () => { toggleMusic(); showProfile(); };
    $('#s-vol').oninput = (e) => { S.settings.musicVol = e.target.value / 100; save(); if (window.Music) Music.setVolume(S.settings.musicVol); };
    $('#s-sound').onclick = () => { S.settings.sound = !S.settings.sound; save(); showProfile(); };
    $('#s-custom').onclick = showCustomize; $('#s-parents').onclick = showParents;
    $('#s-name').onclick = () => { const n = prompt('Новое имя:', S.name); if (n && n.trim()) { S.name = n.trim().slice(0, 20); save(); showProfile(); } };
    $('#s-reset').onclick = () => modal('<h2>Сбросить весь прогресс?</h2><p>Опыт, уроки, задачи и достижения будут удалены.</p>', [
      { label: 'Сбросить', cls: 'ghost danger', onClick: () => { S = defaults(); save(); location.reload(); } }, { label: 'Отмена' }]);
  }


  const FAMOUS = [
    { id: 'opera', icon: '🎭', title: 'Партия в опере', players: 'Морфи — герцог Брауншвейгский и граф Изуар', year: 1858, side: 'w',
      desc: 'Пол Морфи играл прямо в оперном театре. Быстрое развитие против медленного — и красивый финал!',
      moves: ["e2e4", "e7e5", "g1f3", "d7d6", "d2d4", "c8g4", "d4e5", "g4f3", "d1f3", "d6e5", "f1c4", "g8f6", "f3b3", "d8e7", "b1c3", "c7c6", "c1g5", "b7b5", "c3b5", "c6b5", "c4b5", "b8d7", "e1c1", "a8d8", "d1d7", "d8d7", "h1d1", "e7e6", "b5d7", "f6d7", "b3b8", "d7b8", "d1d8"], notes: { 18: 'Жертва коня! Морфи вскрывает линии к королю.', 22: 'Длинная рокировка — ладья сразу на открытой линии d.', 24: 'Ладья бьёт связанного коня!', 30: 'ЖЕРТВА ФЕРЗЯ!! Сейчас будет мат...', 32: 'Мат ладьёй! Одна из самых знаменитых партий в истории.' } },
    { id: 'reti', icon: '⚡', title: 'Мат в центре доски', players: 'Рети — Тартаковер', year: 1910, side: 'w',
      desc: 'Всего 11 ходов! Король чёрных застрял в центре — и Рети наказал его жертвой ферзя.',
      moves: ["e2e4", "c7c6", "d2d4", "d7d5", "b1c3", "d5e4", "c3e4", "g8f6", "d1d3", "e7e5", "d4e5", "d8a5", "c1d2", "a5e5", "e1c1", "f6e4", "d3d8", "e8d8", "d2g5", "d8c7", "g5d8"], notes: { 14: 'Длинная рокировка! Белые угрожают по линии d.', 16: 'ЖЕРТВА ФЕРЗЯ!! Король вынужден взять.', 18: 'Двойной шах! Король бежит...', 20: 'Мат! Слон и ладья поймали короля.' } },
    { id: 'immortal', icon: '♾', title: 'Бессмертная партия', players: 'Андерсен — Кизерицкий', year: 1851, side: 'w',
      desc: 'Андерсен отдал обе ладьи, слона и ферзя — и поставил мат лёгкими фигурами!',
      moves: ["e2e4", "e7e5", "f2f4", "e5f4", "f1c4", "d8h4", "e1f1", "b7b5", "c4b5", "g8f6", "g1f3", "h4h6", "d2d3", "f6h5", "f3h4", "h6g5", "h4f5", "c7c6", "g2g4", "h5f6", "h1g1", "c6b5", "h2h4", "g5g6", "h4h5", "g6g5", "d1f3", "f6g8", "c1f4", "g5f6", "b1c3", "f8c5", "c3d5", "f6b2", "f4d6", "c5g1", "e4e5", "b2a1", "f1e2", "b8a6", "f5g7", "e8d8", "f3f6", "g8f6", "d6e7"], notes: { 34: 'Андерсен отдаёт ладью g1 — ради атаки!', 36: 'И вторую ладью тоже!', 42: 'ЖЕРТВА ФЕРЗЯ! Отвлечение коня.', 44: 'Мат тремя лёгкими фигурами! Бессмертная!' } },
    { id: 'evergreen', icon: '🌲', title: 'Вечнозелёная партия', players: 'Андерсен — Дюфрен', year: 1852, side: 'w',
      desc: 'Гамбит Эванса, открытые линии и одна из красивейших комбинаций в истории.',
      moves: ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5", "b2b4", "c5b4", "c2c3", "b4a5", "d2d4", "e5d4", "e1g1", "d4d3", "d1b3", "d8f6", "e4e5", "f6g6", "f1e1", "g8e7", "c1a3", "b7b5", "b3b5", "a8b8", "b5a4", "a5b6", "b1d2", "c8b7", "d2e4", "g6f5", "c4d3", "f5h5", "e4f6", "g7f6", "e5f6", "h8g8", "a1d1", "h5f3", "e1e7", "c6e7", "a4d7", "e8d7", "d3f5", "d7e8", "f5d7", "e8f8", "a3e7"], notes: { 6: 'Гамбит Эванса — пешка за быстрое развитие.', 36: 'Тихий ход, который готовит разгром!', 38: 'Жертва ладьи с шахом!', 40: 'ЖЕРТВА ФЕРЗЯ!! Король вынужден взять.', 46: 'Мат! Вечнозелёная классика шахмат.' } }
  ];

  /* =====================================================================
     ДОПОЛНИТЕЛЬНЫЕ РЕЖИМЫ: тренировка дня, на время, Колоссы, магазин,
     карточки, разбор партии, партии гроссмейстеров, турнир
     ===================================================================== */
  const GEN = window.GenPuzzles || { mate1: [], mate2: [], win: [] };
  S.daily = S.daily || {};
  S.cards = S.cards || {};
  S.owned = S.owned || { pieces: { classic: 1 }, board: { lavender: 1 }, effect: { manga: 1 }, phrase: { p0: 1 } };
  S.equip = S.equip || { pieces: 'classic', board: 'lavender', effect: 'manga', phrase: 'p0' };
  S.records = S.records || { blitz: [] };
  S.bosses = S.bosses || {};
  S.famous = S.famous || {};

  const today = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const dayNum = (str) => { const [y, m, d] = str.split('-').map(Number); return Math.round(new Date(y, m - 1, d).getTime() / 864e5); };
  function seeded(seed) { let x = seed % 2147483647; if (x <= 0) x += 2147483646; return () => (x = x * 16807 % 2147483647) / 2147483647; }
  function shuffle(a, rndf) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor((rndf || Math.random)() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  function pool(kinds) { let a = []; kinds.forEach(k => { a = a.concat((GEN[k] || []).map(p => Object.assign({ kind: k }, p))); }); return a; }
  const kindText = p => p.goal === 'mate' ? (p.moves === 2 ? 'Мат в 2 хода' : 'Мат в 1 ход') : 'Выиграй фигуру';

  /* ---------- 1. Тренировка дня ---------- */
  function dailyState() {
    const t = today();
    if (S.daily.date !== t) {
      S.daily = { date: t, puzzles: 0, opening: false, game: false, done: false, streak: S.daily.streak || 0, lastDone: S.daily.lastDone || null };
      // серия сгорает, если вчера не тренировались
      if (S.daily.lastDone && dayNum(t) - dayNum(S.daily.lastDone) > 1) S.daily.streak = 0;
      save();
    }
    return S.daily;
  }
  function dailyCheck() {
    const d = dailyState();
    if (!d.done && d.puzzles >= 3 && d.opening && d.game) {
      d.done = true; d.streak = (d.streak || 0) + 1; d.lastDone = d.date; save();
      setTimeout(() => {
        mangaSplash('🔥' + d.streak);
        addCoins(30 + d.streak * 5);
        addXP(50, 'тренировка дня');
        modal(`<div class="op-big">🔥</div><h2>Тренировка дня выполнена!</h2><p>Серия: <b>${d.streak}</b> ${d.streak === 1 ? 'день' : d.streak < 5 ? 'дня' : 'дней'} подряд</p><p class="muted">+${30 + d.streak * 5} 🪙 · +50 XP. Приходи завтра, чтобы серия росла!</p>`);
        if (d.streak >= 3) unlock('streak_days3');
        if (d.streak >= 7) unlock('streak_days7');
      }, 1500);
    }
  }
  hooks.push((t) => {
    const d = dailyState();
    if (t === 'puzzle' || t === 'boss_hit' || t === 'blitz_hit') { d.puzzles = Math.min(3, d.puzzles + 1); }
    if (t === 'opening') d.opening = true;
    if (t === 'game' || t === 'tournament_game') d.game = true;
    save(); dailyCheck();
  });
  function dailyCard() {
    const d = dailyState();
    const item = (ok, txt) => `<li class="${ok ? 'ok' : ''}">${ok ? '✅' : '⬜'} ${txt}</li>`;
    return `<section class="daily ${d.done ? 'done' : ''}">
      <div class="daily-fire"><span>🔥</span><b>${d.streak || 0}</b><small>дней подряд</small></div>
      <div class="daily-body"><h3>Тренировка героя на сегодня</h3>
        <ul>${item(d.puzzles >= 3, `Реши 3 задачи (${d.puzzles}/3)`)}${item(d.opening, 'Повтори любой дебют')}${item(d.game, 'Сыграй партию')}</ul>
        ${d.done ? '<p class="muted">Готово! Приходи завтра 💪</p>' : '<p class="muted">Выполни всё и получи монеты. Пропустишь день — серия сгорит!</p>'}</div>
      <div class="daily-btns"><button class="btn primary" id="d-puz">🧩 Задачи дня</button><button class="btn ghost" id="d-op">📖 Дебют</button><button class="btn ghost" id="d-game">⚔ Партия</button></div>
    </section>`;
  }
  function bindDaily() {
    const a = $('#d-puz'); if (!a) return;
    a.onclick = () => { const r = seeded(dayNum(today()) * 7 + 3); const list = shuffle(pool(['mate1', 'win']), r).slice(0, 3); runPuzzleQueue(list, { title: '🔥 Задачи дня', mentor: 'hikari', back: showHome }); };
    $('#d-op').onclick = showOpenings;
    $('#d-game').onclick = showPlaySetup;
  }
  // очередь задач (для задач дня)
  function runPuzzleQueue(list, opt, i) {
    i = i || 0;
    if (i >= list.length) { modal('<h2>Все задачи решены! 🎉</h2>', [{ label: 'На главную', onClick: opt.back }]); return; }
    const P = list[i];
    const bv = boardStage({ title: `${opt.title} · ${i + 1}/${list.length}`, back: opt.back, mentor: opt.mentor,
      under: '<div class="btnrow"><button class="btn ghost" id="q-hint">💡 Подсказка</button><button class="btn ghost" id="q-skip">⏭ Пропустить</button></div>',
      side: `<div class="panel"><h3>${kindText(P)}</h3><div class="taskinfo">${new Chess(P.fen).turn === 'w' ? '⚪ Ход белых' : '⚫ Ход чёрных'}</div><button class="btn primary big hidden" id="q-next">Дальше →</button></div>` });
    say(P.goal === 'mate' ? 'Найди мат!' : 'Где-то здесь можно выиграть фигуру. Найди лучший ход!');
    let qbad = false;
    const ctl = runChallenge(bv, Object.assign({ type: 'puzzle' }, P), {
      success: () => { if (!qbad) trackPuzzle(P.kind, true); say(rnd(PRAISE), 'good'); confetti(); addXP(10, 'задача дня'); emit('puzzle', 'daily'); const n = $('#q-next'); n.classList.remove('hidden'); n.onclick = () => runPuzzleQueue(list, opt, i + 1); },
      wrong: () => { if (!qbad) { qbad = true; trackPuzzle(P.kind, false); } say(rnd(OOPS), 'bad'); },
      fail: (m) => { if (!qbad) { qbad = true; trackPuzzle(P.kind, false); } say(m, 'bad'); const n = $('#q-next'); n.classList.remove('hidden'); n.textContent = 'Следующая →'; n.onclick = () => runPuzzleQueue(list, opt, i + 1); },
      partial: () => say('Так! Продолжай...', 'good')
    });
    $('#q-hint').onclick = () => ctl.hint();
    $('#q-skip').onclick = () => runPuzzleQueue(list, opt, i + 1);
  }

  /* ---------- 2. Решай на время ---------- */
  function showBlitzMenu() {
    const rec = S.records.blitz || [];
    shell('⏱ Решай на время', showHome, `<div class="blitz-menu">
      <div class="op-big">⏱</div><h2>3 минуты. Сколько задач успеешь?</h2>
      <p class="muted">Мат в 1 и выигрыш фигуры. Ошибка — минус 10 секунд и следующая задача.</p>
      <button class="btn primary big" id="b-go">СТАРТ!</button>
      <h3>🏆 Таблица рекордов</h3>
      <ol class="leader">${rec.length ? rec.map(r => `<li><b>${esc(r.name)}</b><span>${r.score}</span><small>${r.date}</small></li>`).join('') : '<li class="muted">Пока пусто — стань первым!</li>'}</ol>
    </div>`);
    $('#b-go').onclick = startBlitz;
  }
  function startBlitz() {
    const list = shuffle(pool(['mate1', 'win']));
    let i = 0, score = 0, end = Date.now() + 180000, timer = null, finished = false;
    const bv = boardStage({ title: '⏱ На время', back: () => { clearInterval(timer); showBlitzMenu(); }, mentor: 'kira',
      under: '<div class="btnrow"><button class="btn ghost" id="bz-skip">⏭ Пропустить (−10 с)</button></div>',
      side: `<div class="panel blitz-panel"><div class="bz-time" id="bz-time">3:00</div><div class="op-progress"><i id="bz-bar" style="width:100%"></i></div>
        <div class="bz-score">Решено: <b id="bz-score">0</b></div><div class="taskinfo" id="bz-kind"></div></div>` });
    say('Посмотрим, насколько ты быстрый! Время пошло!');
    const tick = () => {
      const left = Math.max(0, end - Date.now());
      const s2 = Math.ceil(left / 1000);
      const t = $('#bz-time'); if (!t) { clearInterval(timer); return; }
      t.textContent = Math.floor(s2 / 60) + ':' + String(s2 % 60).padStart(2, '0');
      t.classList.toggle('hurry', s2 <= 20);
      $('#bz-bar').style.width = (left / 1800) + '%';
      if (left <= 0) over();
    };
    const over = () => {
      if (finished) return; finished = true; clearInterval(timer);
      bv.opts.interactive = false;
      const rec = S.records.blitz = S.records.blitz || [];
      rec.push({ name: S.name, score, date: today() });
      rec.sort((a, b) => b.score - a.score); S.records.blitz = rec.slice(0, 5); save();
      const top = S.records.blitz[0].score === score && score > 0;
      mangaSplash('ВРЕМЯ!');
      addXP(score * 5, 'на время'); if (score >= 10) unlock('blitz10');
      setTimeout(() => modal(`<div class="op-big">⏱</div><h2>Решено задач: ${score}</h2><p>${top ? '🏆 Новый рекорд!' : 'Рекорд: ' + S.records.blitz[0].score}</p>`,
        [{ label: 'Ещё раз', onClick: startBlitz }, { label: 'Рекорды', cls: 'ghost', onClick: showBlitzMenu }]), 900);
    };
    const next = () => {
      if (finished) return;
      const P = list[i++ % list.length];
      $('#bz-kind').innerHTML = `${kindText(P)} · ${new Chess(P.fen).turn === 'w' ? '⚪ белые' : '⚫ чёрные'}`;
      runChallenge(bv, Object.assign({ type: 'puzzle' }, P), {
        success: () => { trackPuzzle(P.kind, true); score++; $('#bz-score').textContent = score; emit('blitz_hit'); if (score % 5 === 0) comboSplash(score); setTimeout(next, 350); },
        wrong: () => { trackPuzzle(P.kind, false); end -= 10000; say('−10 секунд!', 'bad'); setTimeout(next, 300); },
        fail: () => { trackPuzzle(P.kind, false); end -= 10000; setTimeout(next, 300); },
        partial: () => { }
      });
    };
    $('#bz-skip').onclick = () => { end -= 10000; next(); };
    timer = setInterval(tick, 250);
    next();
  }

  /* ---------- 3. Охота на Колоссов ---------- */
  const COLOSSI = [
    { id: 'c1', name: 'Каменный Колосс', hp: 5, color: '#8a8f9e', glow: '#5ee7ff', kinds: ['mate1'], reward: 60, desc: 'Медленный, но толстокожий. Бей матами в один ход!' },
    { id: 'c2', name: 'Пылающий Колосс', hp: 7, color: '#c24a2a', glow: '#ffd166', kinds: ['mate1', 'win'], reward: 90, desc: 'Горячий и злой. Ищи маты и выигрыш фигур.' },
    { id: 'c3', name: 'Ледяной Колосс', hp: 9, color: '#4a7bc2', glow: '#bff3ff', kinds: ['win'], reward: 120, desc: 'Холодный расчёт. Только точные удары — выигрыш материала.' },
    { id: 'c4', name: 'Грозовой Колосс', hp: 10, color: '#5a3fa0', glow: '#e4d0ff', kinds: ['mate1', 'win', 'mate2'], reward: 160, desc: 'Бьёт молнией. Нужны даже маты в два хода!' },
    { id: 'c5', name: 'Колосс Тени', hp: 12, color: '#1e1030', glow: '#ff2d55', kinds: ['mate2', 'win', 'mate1'], reward: 250, desc: 'Правая рука Кагэ. Самый опасный из всех.' }
  ];
  function colossusSVG(c, size) {
    return `<svg class="colossus" viewBox="0 0 200 200" width="${size}" height="${size}">
      <defs><radialGradient id="cg${c.id}"><stop offset="0" stop-color="${c.glow}"/><stop offset="1" stop-color="${c.glow}" stop-opacity="0"/></radialGradient></defs>
      <circle cx="100" cy="110" r="96" fill="url(#cg${c.id})" opacity=".35"/>
      <path d="M40,195 L30,120 L48,70 L76,48 L80,24 L100,14 L120,24 L124,48 L152,70 L170,120 L160,195 Z" fill="${c.color}" stroke="#0006" stroke-width="3"/>
      <path d="M30,120 L12,150 L24,190 L44,186 L48,140 Z M170,120 L188,150 L176,190 L156,186 L152,140 Z" fill="${c.color}" stroke="#0006" stroke-width="3"/>
      <path d="M58,90 L80,84 M120,84 L142,90 M64,150 L90,130 L84,170 M136,150 L112,128 L118,172" stroke="#0005" stroke-width="3" fill="none"/>
      <path d="M72,58 L92,64 L90,72 L70,68 Z M128,58 L108,64 L110,72 L130,68 Z" fill="${c.glow}" style="filter:drop-shadow(0 0 6px ${c.glow})"/>
      <path d="M86,96 L100,88 L114,96 L106,104 L94,104 Z" fill="#0007"/>
      <polygon points="100,112 112,126 100,142 88,126" fill="${c.glow}" style="filter:drop-shadow(0 0 10px ${c.glow})"><animate attributeName="opacity" values="1;.5;1" dur="1.6s" repeatCount="indefinite"/></polygon>
    </svg>`;
  }
  function showBosses() {
    shell('🗿 Охота на Колоссов', showHome, `<p class="muted cz-help">Каждая решённая задача — удар по Колоссу. Ошибка — Колосс бьёт в ответ (у тебя 3 ❤). Быстрое решение без подсказки — КРИТ x2!</p>
      <div class="bosses">${COLOSSI.map((c, i) => {
        const open = i === 0 || S.bosses[COLOSSI[i - 1].id];
        return `<button class="boss ${S.bosses[c.id] ? 'beaten' : ''} ${open ? '' : 'locked'}" data-i="${i}" ${open ? '' : 'disabled'} style="--g:${c.glow}">
          ${colossusSVG(c, 150)}<b>${c.name}</b><small>${c.desc}</small><span class="tag">❤ ${c.hp} · 🪙 ${c.reward}</span>${S.bosses[c.id] ? '<span class="ok">✓ Побеждён</span>' : open ? '' : '<span class="lock">🔒</span>'}</button>`;
      }).join('')}</div>`);
    app.querySelectorAll('.boss').forEach(b => b.onclick = () => bossFight(COLOSSI[+b.dataset.i]));
  }
  function bossFight(c) {
    const list = shuffle(pool(c.kinds));
    let hp = c.hp, hearts = 3, i = 0, t0 = 0, usedHint = false, done = false;
    const bv = boardStage({ title: '🗿 ' + c.name, back: showBosses, mentor: 'ren',
      under: '<div class="btnrow"><button class="btn ghost" id="bf-hint">💡 Подсказка</button></div>',
      side: `<div class="panel bossbox" style="--g:${c.glow}">
        <div class="boss-art" id="bf-art">${colossusSVG(c, 170)}</div>
        <div class="hpbar"><i id="bf-hp" style="width:100%"></i><span id="bf-hpt">${hp} / ${c.hp}</span></div>
        <div class="hearts" id="bf-hearts">❤❤❤</div>
        <div class="taskinfo" id="bf-kind"></div></div>` });
    say(`${c.name}! Бей точно — каждая задача это удар!`);
    const upd = () => {
      $('#bf-hp').style.width = (hp / c.hp * 100) + '%'; $('#bf-hpt').textContent = `${Math.max(0, hp)} / ${c.hp}`;
      $('#bf-hearts').textContent = '❤'.repeat(hearts) + '🖤'.repeat(3 - hearts);
    };
    const hitFx = (dmg, crit) => {
      const art = $('#bf-art'); art.classList.remove('hit'); void art.offsetWidth; art.classList.add('hit');
      const r = art.getBoundingClientRect();
      const b = document.createElement('div'); b.className = 'burst hit'; b.innerHTML = `<span>${crit ? 'КРИТ! −' + dmg : '−' + dmg}</span>`;
      b.style.left = (r.left + r.width / 2) + 'px'; b.style.top = (r.top + r.height / 2) + 'px'; b.style.setProperty('--rot', '-8deg');
      document.body.appendChild(b); setTimeout(() => b.remove(), 900);
      shake(crit ? 3 : 2); sound('capture');
    };
    const hurt = () => {
      hearts--; upd(); vignette(); shake(2); sound('bad');
      say('Колосс бьёт в ответ! Осторожнее!', 'bad');
      if (hearts <= 0) {
        done = true;
        setTimeout(() => modal(`${colossusSVG(c, 140)}<h2>Колосс устоял...</h2><p>Отдохни и попробуй снова!</p>`, [{ label: 'Ещё раз', onClick: () => bossFight(c) }, { label: 'Назад', cls: 'ghost', onClick: showBosses }]), 700);
        return true;
      }
      return false;
    };
    const next = () => {
      if (done) return;
      const P = list[i++ % list.length];
      t0 = Date.now(); usedHint = false;
      $('#bf-kind').innerHTML = `${kindText(P)} · ${new Chess(P.fen).turn === 'w' ? '⚪ белые' : '⚫ чёрные'}`;
      bossCtl = runChallenge(bv, Object.assign({ type: 'puzzle' }, P), {
        success: () => {
          const crit = !usedHint && Date.now() - t0 < 20000;
          const dmg = crit ? 2 : 1; hp -= dmg; upd(); hitFx(dmg, crit); emit('boss_hit');
          if (hp <= 0) {
            done = true;
            const first = !S.bosses[c.id]; S.bosses[c.id] = 1; save();
            giveCard(c.id);
            if (COLOSSI.every(x => S.bosses[x.id])) unlock('colossi_all');
            unlock('colossus1');
            setTimeout(() => {
              mangaSplash('ПОБЕДА!'); confetti();
              $('#bf-art').classList.add('dead');
              if (first) { addCoins(c.reward); addXP(80, 'Колосс повержен'); }
              setTimeout(() => modal(`${colossusSVG(c, 140)}<h2>${c.name} повержен!</h2><p>${first ? `+${c.reward} 🪙 · +80 XP · новая карточка!` : 'Отличная тренировка!'}</p>`,
                [{ label: 'К Колоссам', onClick: showBosses }]), 1200);
            }, 500);
            return;
          }
          say(crit ? 'КРИТИЧЕСКИЙ УДАР! ⚡' : rnd(PRAISE), 'good');
          setTimeout(next, 700);
        },
        wrong: () => { if (!hurt()) setTimeout(next, 700); },
        fail: () => { if (!hurt()) setTimeout(next, 700); },
        partial: () => say('Так! Добивай!', 'good')
      });
    };
    let bossCtl = null;
    $('#bf-hint').onclick = () => { usedHint = true; if (bossCtl) bossCtl.hint(); };
    next();
  }

  /* ---------- 4–5. Магазин, скины, карточки ---------- */
  const SHOP = {
    pieces: { title: 'Фигуры', items: [
      { id: 'classic', name: 'Классика', price: 0 }, { id: 'stone', name: 'Живой камень ⚔', price: 0 }, { id: 'anime', name: 'Аниме-отряд ✨', price: 0 }, { id: 'manas', name: 'Манас 🏔', price: 0 }, { id: 'neon', name: 'Неон', price: 120 }, { id: 'fire', name: 'Огненные', price: 180 },
      { id: 'ice', name: 'Ледяные', price: 180 }, { id: 'gold', name: 'Золотые', price: 300 }, { id: 'shadow', name: 'Теневые', price: 400 }] },
    board: { title: 'Доски', items: [
      { id: 'lavender', name: 'Лаванда', price: 0 }, { id: 'sakura', name: 'Сакура', price: 100 }, { id: 'ocean', name: 'Океан', price: 100 },
      { id: 'forest', name: 'Лес', price: 100 }, { id: 'lava', name: 'Лава', price: 200 }, { id: 'night', name: 'Ночной город', price: 250 }] },
    effect: { title: 'Эффекты взятия', items: [
      { id: 'manga', name: 'Манга «БАМ!»', price: 0 }, { id: 'fire', name: 'Огонь', price: 150 }, { id: 'lightning', name: 'Молния', price: 150 }, { id: 'stars', name: 'Звездопад', price: 220 }] },
    phrase: { title: 'Фразы героя', items: [
      { id: 'p0', name: '«Вперёд, в бой!»', price: 0 }, { id: 'p1', name: '«Один ход — и ты готов.»', price: 80 }, { id: 'p2', name: '«Мой ход — твоя проблема!»', price: 80 },
      { id: 'p3', name: '«Пешки тоже становятся ферзями.»', price: 120 }, { id: 'p4', name: '«Я вижу мат за три хода.»', price: 150 }, { id: 'p5', name: '«Стена выстоит!»', price: 150 }] }
  };
  const phraseText = () => { const it = SHOP.phrase.items.find(x => x.id === S.equip.phrase); return it ? it.name.replace(/[«»]/g, '') : ''; };
  function applySkins() {
    const b = document.body;
    b.className = b.className.split(' ').filter(c => !/^(pieces|board|effect)-/.test(c)).join(' ');
    b.classList.add('pieces-' + S.equip.pieces, 'board-' + S.equip.board, 'effect-' + S.equip.effect);
  }
  applySkins();
  const CARD_RARITY = { hikari: 'Обычная', kira: 'Редкая', ren: 'Редкая', sora: 'Эпическая', jin: 'Эпическая', gensai: 'Эпическая', kage: 'Легендарная', c1: 'Обычная', c2: 'Редкая', c3: 'Редкая', c4: 'Эпическая', c5: 'Легендарная' };
  function giveCard(id) {
    if (!CARD_RARITY[id] || S.cards[id]) return;
    S.cards[id] = Date.now(); save();
    setTimeout(() => { sound('ach'); toast(`🃏 Новая карточка: ${CHARACTERS[id] ? CHARACTERS[id].name : COLOSSI.find(c => c.id === id).name}!`, 'ach'); }, 1800);
    if (Object.keys(S.cards).length >= 6) unlock('cards6');
  }
  function showShop(tab) {
    tab = tab || 'pieces';
    const tabs = Object.entries(SHOP).map(([k, v]) => `<button class="tab ${k === tab ? 'on' : ''}" data-t="${k}">${v.title}</button>`).join('') + `<button class="tab ${tab === 'cards' ? 'on' : ''}" data-t="cards">🃏 Карточки</button>`;
    let body;
    if (tab === 'cards') {
      const all = Object.keys(CARD_RARITY);
      body = `<p class="muted cz-help">Карточки выпадают за победы над персонажами (в сюжете, партиях и турнире) и за поверженных Колоссов. Собрано: ${all.filter(i => S.cards[i]).length}/${all.length}</p>
      <div class="cards">${all.map(id => {
        const got = S.cards[id], ch2 = CHARACTERS[id], col = COLOSSI.find(c => c.id === id);
        const rar = CARD_RARITY[id];
        return `<div class="hcard ${got ? 'got' : ''} r-${rar}"><div class="hc-art">${got ? (ch2 ? Avatar.render(id, { size: 140 }) : colossusSVG(col, 140)) : '<span>?</span>'}</div>
          <b>${got ? (ch2 ? ch2.name : col.name) : '???'}</b><small>${got ? (ch2 ? ch2.title : 'Колосс') : 'Ещё не найдена'}</small><i>${rar}</i></div>`;
      }).join('')}</div>`;
    } else {
      body = `<div class="shop">${SHOP[tab].items.map(it => {
        const owned = S.owned[tab] && S.owned[tab][it.id], on = S.equip[tab] === it.id;
        return `<div class="sitem ${on ? 'on' : ''}">${shopPreview(tab, it.id)}<b>${it.name}</b>
          ${on ? '<span class="tag">Надето ✓</span>' : owned ? `<button class="btn ghost small" data-eq="${it.id}">Надеть</button>` : `<button class="btn primary small" data-buy="${it.id}" data-p="${it.price}">🪙 ${it.price}</button>`}</div>`;
      }).join('')}</div>`;
      if (tab === 'pieces') body += `<button class="manas-banner" id="manas-info"><span class="mb-art">${AnimePieces.svg('k', 'w', 'manas')}${AnimePieces.svg('k', 'b', 'manas')}</span><span><b>📜 Герои эпоса «Манас»</b><small>Кто такие фигуры набора «Манас 🏔» — нажми и узнай!</small></span></button>`;
    }
    shell('🛒 Магазин', showHome, `<div class="shop-top"><div class="coins big">🪙 ${S.coins || 0}</div><small class="muted">Монеты дают за уроки, задачи, победы, Колоссов и тренировку дня.</small></div>
      <div class="tabs">${tabs}</div>${body}`);
    app.querySelectorAll('.tab').forEach(b => b.onclick = () => showShop(b.dataset.t));
    app.querySelectorAll('[data-eq]').forEach(b => b.onclick = () => { S.equip[tab] = b.dataset.eq; save(); applySkins(); showShop(tab); if (b.dataset.eq === 'manas' && !S.seenManas) { S.seenManas = 1; save(); showManasInfo(); } });
    const mi = $('#manas-info'); if (mi) mi.onclick = showManasInfo;
    app.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => {
      const price = +b.dataset.p;
      if ((S.coins || 0) < price) { toast('Не хватает монет 🪙 — реши ещё задач!'); shake(1); return; }
      S.coins -= price; S.owned[tab] = S.owned[tab] || {}; S.owned[tab][b.dataset.buy] = 1; S.equip[tab] = b.dataset.buy; save();
      applySkins(); sound('ach'); confetti(); unlock('shopper'); showShop(tab);
      if (b.dataset.buy === 'manas' && !S.seenManas) { S.seenManas = 1; save(); setTimeout(showManasInfo, 500); }
    });
  }
  function shopPreview(tab, id) {
    if (tab === 'pieces') return `<div class="prev pieces-${id}"><span class="piece pw">${BoardView.pieceInner('n', 'w', id)}</span><span class="piece pb">${BoardView.pieceInner('q', 'b', id)}</span></div>`;
    if (tab === 'board') return `<div class="prev pb4 board-${id}"><i class="sq light"></i><i class="sq dark"></i><i class="sq dark"></i><i class="sq light"></i></div>`;
    if (tab === 'effect') return `<div class="prev fx-${id}">${{ manga: '💥', fire: '🔥', lightning: '⚡', stars: '🌟' }[id]}</div>`;
    return '<div class="prev">💬</div>';
  }

  /* ---------- 6. Разбор партии ---------- */
  function showReview(records, o) {
    const back = o.battle ? showStory : o.tournament ? showTournament : showPlaySetup;
    const bv = boardStage({ title: '🔍 Разбор партии', back, mentor: 'sora',
      under: '<div class="btnrow" id="rv-nav"></div>',
      side: '<div class="panel"><div class="taskinfo" id="rv-info">Анализирую твои ходы...</div><div class="op-progress"><i id="rv-bar"></i></div><div id="rv-list"></div></div>' });
    bv.opts.interactive = false;
    bv.setOrientation(o.color);
    bv.setChess(new Chess());
    say('Сейчас разберём партию и найдём три главных момента.');
    const results = [];
    let k = 0;
    const step = () => {
      if (!$('#rv-bar')) return;
      if (k >= records.length) return show();
      const r = records[k++];
      const res = ChessAI.analyse(r.fen, { depth: 2, timeMs: 250 });
      if (res.length) {
        const best = res[0], mine = res.find(x => Chess.sqName(x.move.from) + Chess.sqName(x.move.to) + (x.move.promo || '') === r.uci);
        const loss = mine ? best.score - mine.score : 0;
        const c = new Chess(r.fen);
        results.push(Object.assign({}, r, { loss, best: best.move, bestSan: c.san(best.move), num: Math.ceil(r.ply / 2) }));
      }
      $('#rv-bar').style.width = (k / records.length * 100) + '%';
      setTimeout(step, 10);
    };
    const show = () => {
      const bad = results.filter(r => r.loss >= 120 && r.best).sort((a, b) => b.loss - a.loss).slice(0, 3).sort((a, b) => a.ply - b.ply);
      const good = results.filter(r => r.loss <= 10).length;
      $('#rv-info').innerHTML = `Ходов: <b>${results.length}</b> · точных: <b>${good}</b> (${results.length ? Math.round(good / results.length * 100) : 0}%)`;
      if (!bad.length) { say('Ни одной серьёзной ошибки! Ты играл как настоящий герой! 👏', 'good'); confetti(); return; }
      const lvl = l => l >= 600 ? '😱 Зевок' : l >= 250 ? '❌ Ошибка' : '⚠ Неточность';
      $('#rv-list').innerHTML = bad.map((r, i) => `<button class="rv-item" data-i="${i}"><b>${lvl(r.loss)} · ход ${r.num}</b><span>Ты: <s>${ruSan(r.san)}</s> → лучше: <b>${ruSan(r.bestSan)}</b></span><small>${r.loss > 5000 ? 'здесь решался мат!' : 'потеря ≈ ' + (r.loss / 100).toFixed(1) + ' пешки'}</small></button>`).join('');
      const view = (i) => {
        const r = bad[i];
        const c = new Chess(r.fen);
        bv.setChess(c);
        const pf = Chess.sqIndex(r.uci.slice(0, 2)), pt = Chess.sqIndex(r.uci.slice(2, 4));
        bv.arrows = [[pf, pt, 'rgba(255,60,90,.85)'], [r.best.from, r.best.to, 'rgba(95,224,176,.9)']];
        bv.marks = []; bv.last = null; bv.render();
        app.querySelectorAll('.rv-item').forEach(b => b.classList.toggle('on', +b.dataset.i === i));
        say(`Ход ${r.num}. Красная стрелка — твой ход ${ruSan(r.san)}, зелёная — лучший: <b>${ruSan(r.bestSan)}</b>. ${r.loss >= 600 ? 'Здесь потерялась целая фигура или больше!' : r.loss >= 250 ? 'Этот ход отдавал материал или позицию.' : 'Можно было сыграть точнее.'}`);
      };
      app.querySelectorAll('.rv-item').forEach(b => b.onclick = () => view(+b.dataset.i));
      view(0);
    };
    setTimeout(step, 300);
  }

  /* ---------- 7. Угадай ход гроссмейстера ---------- */
  function showFamous() {
    shell('🎓 Угадай ход гроссмейстера', showHome, `<p class="muted cz-help">Играй за победителя знаменитой партии и угадывай его ходы! За каждый угаданный ход — очки.</p>
      <div class="openings">${FAMOUS.map(g => `<button class="opening fam" data-id="${g.id}"><span class="mi">${g.icon}</span><b>${g.title}</b><small>${g.players}, ${g.year}</small><small>${g.desc}</small>
        <div class="op-foot"><span class="tag">${S.famous[g.id] ? 'Лучший: ' + S.famous[g.id] + '%' : 'Новая'}</span></div></button>`).join('')}</div>`);
    app.querySelectorAll('.fam').forEach(b => b.onclick = () => playFamous(FAMOUS.find(g => g.id === b.dataset.id)));
  }
  function playFamous(g) {
    const bv = boardStage({ title: '🎓 ' + g.title, back: showFamous, mentor: 'gensai',
      under: '<div class="btnrow"><button class="btn ghost" id="fm-show">👁 Показать ход</button></div>',
      side: `<div class="panel"><div class="taskinfo">${g.players}, ${g.year}. Ты играешь ${g.side === 'w' ? 'белыми' : 'чёрными'}.</div>
        <div class="op-progress"><i id="fm-bar"></i></div><div class="bz-score">Угадано: <b id="fm-sc">0</b> из <b id="fm-tot">0</b></div><div class="moves" id="fm-moves"></div></div>` });
    const ch = new Chess();
    bv.setOrientation(g.side); bv.setChess(ch);
    let idx = 0, guessed = 0, total = 0, tries = 0, done = false;
    bv.canMove = sq => !done && !bv.busy && ch.turn === g.side && Chess.colorOf(ch.board[sq]) === g.side;
    say(`${g.desc} Хо-хо... Попробуй думать как мастер. Сделай первый ход!`);
    const showMoves = () => {
      const h = ch.history.map(x => x.pub).filter(Boolean);
      let t = ''; for (let i = 0; i < h.length; i += 2) t += `<span class="mn">${i / 2 + 1}.</span><span>${ruSan(h[i].san)}</span><span>${h[i + 1] ? ruSan(h[i + 1].san) : ''}</span>`;
      const el = $('#fm-moves'); el.innerHTML = t; el.scrollTop = el.scrollHeight;
      $('#fm-bar').style.width = (idx / g.moves.length * 100) + '%';
      $('#fm-sc').textContent = guessed; $('#fm-tot').textContent = total;
    };
    const play = (uci, cb) => { const m = ch.move(uci); bv.last = [m.from, m.to]; bv.popSq = m.to; bv.arrows = []; moveSound(m, ch); bv.render(); idx++; showMoves(); if (g.notes[idx - 1]) say(g.notes[idx - 1], 'good'); cb && cb(); };
    const finish = () => {
      done = true;
      const pct = total ? Math.round(guessed / total * 100) : 0;
      S.famous[g.id] = Math.max(S.famous[g.id] || 0, pct); save();
      addXP(Math.round(pct / 2), 'партия мастера'); confetti();
      if (pct >= 50) unlock('famous50');
      setTimeout(() => modal(`<div class="op-big">${g.icon}</div><h2>${g.title}</h2><p>Ты угадал <b>${guessed}</b> из <b>${total}</b> ходов (${pct}%)</p><p class="muted">${pct >= 70 ? 'Ты думаешь как гроссмейстер!' : pct >= 40 ? 'Хороший результат!' : 'Мастера думают необычно — попробуй ещё!'}</p>`,
        [{ label: 'Другие партии', onClick: showFamous }, { label: 'Ещё раз', cls: 'ghost', onClick: () => playFamous(g) }]), 1600);
    };
    const step = () => {
      if (idx >= g.moves.length) return finish();
      if (ch.turn !== g.side) { bv.busy = true; setTimeout(() => { bv.busy = false; play(g.moves[idx], step); }, 700); }
      else { tries = 0; }
    };
    bv.onUserMove = (from, to, promo) => {
      if (done) return;
      const exp = g.moves[idx];
      const test = ch.clone(); const m = test.move({ from, to, promo });
      if (!m) return;
      if (m.uci.slice(0, 4) === exp.slice(0, 4)) {
        if (tries === 0) { guessed++; total++; burstAt(m.to, 'УГАДАЛ!', 'castle'); } else total++;
        play(exp, step);
      } else {
        tries++; sound('bad'); bv.flash(Chess.sqIndex(m.uci.slice(2, 4)), 'bad');
        if (tries >= 2) { total++; say(`Мастер сыграл иначе: <b>${ruSan(ch.san(ch.moves().find(x => Chess.sqName(x.from) + Chess.sqName(x.to) === exp.slice(0, 4))))}</b>`); play(exp, step); }
        else say('Хм, мастер сыграл по-другому. Ещё одна попытка!', 'bad');
      }
    };
    $('#fm-show').onclick = () => { if (done || ch.turn !== g.side) return; tries = 2; total++; play(g.moves[idx], step); };
    step(); showMoves();
  }

  /* ---------- 9. Турнир ---------- */
  const TOUR_LEVEL = { hikari: 1, kira: 2, ren: 2, sora: 3, jin: 3, gensai: 3, kage: 4 };
  function newTournament() {
    const others = shuffle(['hikari', 'kira', 'ren', 'sora', 'jin', 'gensai']).concat(['kage']);
    // игрок в первой паре против слабейшего из случайных
    const seeds = ['me', others[0], others[1], others[2], others[3], others[4], others[5], 'kage'];
    S.tournament = { r: [seeds], round: 0, out: false, won: false };
    save();
  }
  function simulate(a, b) {
    const la = TOUR_LEVEL[a], lb = TOUR_LEVEL[b];
    const pa = la === lb ? 0.5 : la > lb ? 0.72 : 0.28;
    return Math.random() < pa ? a : b;
  }
  function showTournament() {
    if (!S.tournament) newTournament();
    const T = S.tournament;
    const name = id => id === 'me' ? esc(S.name) : CHARACTERS[id].name;
    const pic = id => id === 'me' ? (playerAvatar(40) || `<span class="me-dot">${esc(S.name.slice(0, 1))}</span>`) : Avatar.render(id, { size: 40 });
    const cols = [0, 1, 2, 3].map(ri => {
      const row = T.r[ri];
      if (!row) return `<div class="tcol"><h4>${['Четвертьфинал', 'Полуфинал', 'Финал', 'Чемпион'][ri]}</h4></div>`;
      let html = `<div class="tcol"><h4>${['Четвертьфинал', 'Полуфинал', 'Финал', '🏆 Чемпион'][ri]}</h4>`;
      for (let i = 0; i < row.length; i += (ri === 3 ? 1 : 2)) {
        const pair = ri === 3 ? [row[i]] : [row[i], row[i + 1]];
        const nextRow = T.r[ri + 1];
        html += `<div class="tmatch">${pair.map(p => `<div class="tp ${p === 'me' ? 'me' : ''} ${nextRow ? (nextRow.includes(p) ? 'win' : 'lost') : ''}">${pic(p)}<span>${name(p)}</span></div>`).join('')}</div>`;
      }
      return html + '</div>';
    }).join('');
    const myNext = !T.out && !T.won ? T.r[T.round] : null;
    let opp = null;
    if (myNext) { const i = myNext.indexOf('me'); opp = myNext[i % 2 === 0 ? i + 1 : i - 1]; }
    shell('🏆 Турнир Стены', showPlaySetup, `<div class="tour">${cols}</div>
      <div class="tour-bar">${T.won ? '<h2>🏆 Ты чемпион турнира!</h2>' : T.out ? '<h2>Ты выбыл из турнира</h2>' : `<h3>Следующий соперник: ${CHARACTERS[opp].name} (уровень ${Math.min(TOUR_LEVEL[opp], 3 + (T.round === 2 ? 1 : 0))})</h3>`}
        <div class="btnrow">${myNext ? '<button class="btn primary big" id="t-play">⚔ В бой!</button>' : ''}<button class="btn ghost" id="t-new">🔄 Новый турнир</button></div></div>`);
    const nb = $('#t-new'); nb.onclick = () => { newTournament(); showTournament(); };
    const pb = $('#t-play');
    if (pb) pb.onclick = () => {
      const lvl = Math.min(TOUR_LEVEL[opp], T.round === 2 ? 4 : 3);
      startGame({ opponent: opp, level: lvl, color: Math.random() < 0.5 ? 'w' : 'b', tournament: (res) => {
        emit('tournament_game');
        const row = T.r[T.round], nextRow = [];
        for (let i = 0; i < row.length; i += 2) {
          const a = row[i], b = row[i + 1];
          if (a === 'me' || b === 'me') nextRow.push(res === 'win' ? 'me' : (a === 'me' ? b : a));
          else nextRow.push(simulate(a, b));
        }
        T.r[T.round + 1] = nextRow; T.round++;
        if (res !== 'win') T.out = true;
        if (nextRow.length === 1 && nextRow[0] === 'me') {
          T.won = true; unlock('cup'); addCoins(200); addXP(200, 'турнир');
          setTimeout(() => { mangaSplash('🏆'); confetti(); }, 300);
        }
        // если игрок выбыл — досимулировать турнир
        while (T.out && T.r[T.round].length > 1) {
          const rr = T.r[T.round], nr = []; for (let i = 0; i < rr.length; i += 2) nr.push(simulate(rr[i], rr[i + 1])); T.r[++T.round] = nr;
        }
        save(); showTournament();
      } });
    };
  }

  /* ---------- Рейтинг ---------- */
  const LEVEL_ELO = { 0: 600, 1: 600, 2: 900, 3: 1200, 4: 1500 };
  const PUZ_ELO = k => /mate1/.test(k) ? 800 : /mate2/.test(k) ? 1250 : /combo/.test(k) ? 1300 : /fork|tactics/.test(k) ? 1050 : /traps/.test(k) ? 1100 : /promo/.test(k) ? 1000 : 950;
  S.rating = S.rating || { game: 600, puzzle: 800, gHist: [], pHist: [], games: 0, best: 600 };
  function ratingTitle(r) {
    return r < 700 ? '🥚 Новичок' : r < 900 ? '🐣 Ученик' : r < 1100 ? '⚔ Любитель' : r < 1300 ? '🥉 3-й разряд' : r < 1500 ? '🥈 2-й разряд' : r < 1700 ? '🥇 1-й разряд' : r < 1900 ? '🎖 Кандидат в мастера' : '👑 Мастер';
  }
  const elo = (r, opp, score, K) => r + K * (score - 1 / (1 + Math.pow(10, (opp - r) / 400)));
  function pushHist(arr, v) { arr.push([today(), Math.round(v)]); if (arr.length > 60) arr.splice(0, arr.length - 60); }
  hooks.push((t, d) => {
    const R = S.rating;
    if (t === 'game' && d) {
      const before = R.game, K = R.games < 15 ? 40 : 24;
      R.game = Math.max(100, elo(R.game, LEVEL_ELO[d.level] || 900, d.r === 'win' ? 1 : d.r === 'draw' ? .5 : 0, K));
      R.games++; R.best = Math.max(R.best || 0, R.game); pushHist(R.gHist, R.game); save();
      const diff = Math.round(R.game - before);
      const tb = ratingTitle(before), ta = ratingTitle(R.game);
      setTimeout(() => {
        toast(`📈 Рейтинг: ${Math.round(R.game)} (${diff >= 0 ? '+' : ''}${diff})`, diff >= 0 ? 'xp' : '');
        if (ta !== tb && R.game > before) { toast('🎖 Новое звание: ' + ta, 'ach'); mangaSplash('🎖'); }
      }, 1400);
      if (R.game >= 1000) unlock('rating1000');
    }
  });
  function ratePuzzle(kind, ok) {
    const R = S.rating, before = R.puzzle;
    R.puzzle = Math.max(100, elo(R.puzzle, PUZ_ELO(kind || ''), ok ? 1 : 0, 16));
    pushHist(R.pHist, R.puzzle); save();
    return Math.round(R.puzzle - before);
  }
  function sparkline(hist, w, h, col) {
    const v = hist.map(x => x[1]);
    if (v.length < 2) return '<div class="muted spark-empty">Сыграй несколько партий — тут появится график</div>';
    const mn = Math.min(...v) - 10, mx = Math.max(...v) + 10;
    const pts = v.map((y, i) => `${(i / (v.length - 1) * w).toFixed(1)},${(h - (y - mn) / (mx - mn) * h).toFixed(1)}`).join(' ');
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
  }
  function gen960() {
    const r = Array(8).fill(null), free = () => r.map((x, i) => x ? -1 : i).filter(i => i >= 0), pick = a => a[Math.floor(Math.random() * a.length)];
    r[pick([0, 2, 4, 6])] = 'b'; r[pick([1, 3, 5, 7])] = 'b';
    r[pick(free())] = 'q'; r[pick(free())] = 'n'; r[pick(free())] = 'n';
    const f = free(); r[f[0]] = 'r'; r[f[1]] = 'k'; r[f[2]] = 'r';
    const row = r.join('');
    return `${row}/pppppppp/8/8/8/8/PPPPPPPP/${row.toUpperCase()} w - - 0 1`;
  }

  /* ---------- Дракончик у доски ---------- */
  const BUDDY = {
    happy: ['Ура! Отличный ход! 🔥', 'Р-р-р! Так их!', 'Ты лучший!', 'Вот это удар!'],
    scared: ['Ой-ой! Осторожно! 😱', 'Там опасно!', 'Проверь фигуры!', 'Я боюсь...'],
    win: ['ПОБЕДА! Я горжусь тобой! 🎉', 'Мы сделали это!'],
    sad: ['Ничего, в следующий раз победим! 💪', 'Я всё равно в тебя верю!'],
    ok: ['Думай, думай...', 'Я болею за тебя!', 'Смотри на все шахи и взятия!', 'Хм-м... интересно!']
  };
  function addPetBuddy() {
    if (!S.pet || S.settings.buddy === false) return;
    const col = app.querySelector('.board-col'); if (!col) return;
    const d = document.createElement('div'); d.className = 'pet-buddy'; d.id = 'pet-buddy';
    d.innerHTML = `<div class="pb-say" id="pb-say"></div><div class="pb-ava">${Dragon.render(S.pet, { size: 90, mood: petMood() === 'sad' ? 'ok' : 'happy' })}</div>`;
    d.onclick = () => petReact('happy', rnd(['Я тут! 🐉', 'Вперёд, ' + esc(S.name) + '!', 'Мы команда!']));
    col.appendChild(d);
    setTimeout(() => petReact('ok', esc(S.pet.name) + ' болеет за тебя! 🐉'), 900);
  }
  let buddyT = null;
  function petReact(kind, text) {
    const d = $('#pet-buddy'); if (!d || !S.pet) return;
    d.classList.remove('happy', 'scared', 'win', 'sad', 'ok'); void d.offsetWidth; d.classList.add(kind);
    const av = d.querySelector('.pb-ava');
    if (av && (kind === 'sad' || kind === 'happy' || kind === 'win')) av.innerHTML = Dragon.render(S.pet, { size: 90, mood: kind === 'sad' ? 'sad' : 'happy' });
    const b = $('#pb-say'); b.textContent = text || rnd(BUDDY[kind] || BUDDY.ok); b.classList.add('show');
    clearTimeout(buddyT); buddyT = setTimeout(() => { b.classList.remove('show'); if (av && kind === 'sad') av.innerHTML = Dragon.render(S.pet, { size: 90, mood: 'ok' }); }, 2600);
  }

  /* ---------- Погода ---------- */
  function seasonWeather() { const m = new Date().getMonth() + 1; return m === 12 || m <= 2 ? 'snow' : m <= 5 ? 'sakura' : m <= 8 ? 'fireflies' : 'leaves'; }
  function applyWeather(kind) {
    const k = S.settings.weather === false ? 'none' : (kind || seasonWeather());
    if (window.BoardView) BoardView.weather = k;
    document.body.className = document.body.className.split(' ').filter(c => !/^weather-/.test(c)).join(' ');
    document.body.classList.add('weather-' + k);
  }

  /* ---------- Питомец-дракончик ---------- */
  const PET_FOOD = { puzzle: 1, lesson: 3, opening: 2, endgame: 3, museum: 2, blitz_hit: 1, boss_hit: 1, tournament_game: 1 };
  function petMood() {
    const P = S.pet; if (!P) return 'ok';
    if (P.lastFed === today()) return 'happy';
    if (P.lastFed && dayNum(today()) - dayNum(P.lastFed) >= 2) return 'sad';
    return 'ok';
  }
  const PET_LINES = {
    happy: ['Ням! Ещё задачку? 🔥', 'Я расту! Смотри, какие крылья!', 'С тобой я стану древним драконом!', 'Р-р-р! Это был рык радости!'],
    ok: ['Я проголодался... Реши задачу — это моя еда!', 'Покорми меня искрами знаний!', 'Сыграем партию? Победа — самое вкусное!'],
    sad: ['Я скучал... Ты давно не приходил 🥺', 'Мне грустно без задач...', 'Реши хоть одну задачку, пожалуйста!']
  };
  function feedPet(n, why) {
    const P = S.pet; if (!P || !n) return;
    const before = Dragon.stageOf(P.food);
    P.food += n; P.lastFed = today(); P.total = (P.total || 0) + n; save();
    const after = Dragon.stageOf(P.food);
    if (after > before) setTimeout(() => petEvolve(after), 1600);
  }
  hooks.push((t, d) => {
    if (!S.pet) return;
    if (t === 'game' && d) feedPet(d.r === 'win' ? 4 : d.r === 'draw' ? 2 : 1, 'партия');
    else if (PET_FOOD[t]) feedPet(PET_FOOD[t], t);
  });
  function petEvolve(st) {
    const P = S.pet, name = esc(P.name);
    sound('level'); confetti(); mangaSplash('✨');
    if (st === 1) unlock('pet_hatch');
    if (st === 4) unlock('pet_max');
    modal(`<div class="pet-evolve">${Dragon.render(P, { size: 220, mood: 'happy' })}</div><h2>${st === 1 ? '🥚 → 🐉 ' + name + ' вылупился!' : '✨ ' + name + ' эволюционировал!'}</h2>
      <p>Теперь это <b>${Dragon.STAGES[st].name}</b>!</p>${st < 4 ? `<p class="muted">До следующей формы: ${Dragon.STAGES[st + 1].need - P.food} искр</p>` : '<p class="muted">Это высшая форма. Легенда Стены!</p>'}`,
      [{ label: 'Ура! 🎉' }, { label: 'К дракончику', cls: 'ghost', onClick: showPet }]);
  }
  function petCard() {
    const P = S.pet;
    if (!P) return `<section class="pet-card new" id="pet-open"><div class="pet-mini egg">🥚</div><div><h3>Таинственное яйцо!</h3><p class="muted">Забери его — из него вылупится твой дракончик. Он растёт, когда ты учишься.</p></div><button class="btn primary">Забрать 🐉</button></section>`;
    const st = Dragon.stageOf(P.food), nx = Dragon.STAGES[st + 1], mood = petMood();
    const pct = nx ? Math.round((P.food - Dragon.STAGES[st].need) / (nx.need - Dragon.STAGES[st].need) * 100) : 100;
    return `<section class="pet-card ${mood}" id="pet-open"><div class="pet-mini">${Dragon.render(P, { size: 96, mood })}</div>
      <div class="pet-info"><h3>${esc(P.name)} <small>${Dragon.STAGES[st].name}</small></h3><div class="pet-say">${rnd(PET_LINES[mood])}</div>
      <div class="op-progress"><i style="width:${pct}%"></i></div><small class="muted">${nx ? `Искры: ${P.food} / ${nx.need} до формы «${nx.name}»` : 'Высшая форма достигнута!'}</small></div></section>`;
  }
  function adoptPet() {
    let elem = 'fire', petName = 'Искра';
    modal(`<div class="op-big">🥚</div><h2>Выбери яйцо</h2><div class="egg-pick">${Object.entries(Dragon.ELEMS).map(([k, e]) => `<button class="egg-opt ${k === 'fire' ? 'sel' : ''}" data-e="${k}">${Dragon.render({ elem: k, food: 0 }, { size: 80 })}<small>${e.name}</small></button>`).join('')}</div>
      <p><input id="pet-name" class="pet-name-inp" maxlength="16" placeholder="Имя дракончика" value="Искра"></p>`,
      [{ label: 'Забрать яйцо! 🐉', onClick: () => {
        const nm = (petName || 'Искра').trim().slice(0, 16) || 'Искра';
        S.pet = { name: nm, elem, food: 0, lastFed: null, born: today(), total: 0 }; save(); sound('ach'); showPet();
      } }]);
    const inp = $('#pet-name'); if (inp) inp.oninput = () => { petName = inp.value; };
    document.querySelectorAll('.egg-opt').forEach(b => b.onclick = () => { document.querySelectorAll('.egg-opt').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); elem = b.dataset.e; });
  }
  function showPet() {
    if (!S.pet) return adoptPet();
    const P = S.pet, st = Dragon.stageOf(P.food), nx = Dragon.STAGES[st + 1], mood = petMood();
    const pct = nx ? Math.round((P.food - Dragon.STAGES[st].need) / (nx.need - Dragon.STAGES[st].need) * 100) : 100;
    const days = dayNum(today()) - dayNum(P.born) + 1;
    shell('🐉 ' + esc(P.name), showHome, `<div class="pet-page">
      <div class="pet-stage ${Dragon.ELEMS[P.elem] ? P.elem : 'fire'}"><div class="pet-big" id="pet-big">${Dragon.render(P, { size: 300, mood })}</div><div class="pet-bubble" id="pet-bubble">${st === 0 ? 'Яйцо тихонько качается... Ему нужны искры знаний!' : rnd(PET_LINES[mood])}</div></div>
      <div class="pet-side">
        <h2>${esc(P.name)} <small>${Dragon.ELEMS[P.elem].name} · ${Dragon.STAGES[st].name}</small></h2>
        <div class="op-progress big"><i style="width:${pct}%"></i></div>
        <p>${nx ? `✨ Искры: <b>${P.food}</b> / ${nx.need} до формы «${nx.name}»` : '👑 Высшая форма! Твой дракон — легенда.'}</p>
        <div class="pet-forms">${Dragon.STAGES.map((x, i) => `<span class="${i <= st ? 'got' : ''}">${i <= st ? '✓' : '🔒'} ${x.name}</span>`).join('')}</div>
        <h3>Чем кормить дракончика</h3>
        <div class="pet-food">
          <button data-go="puz">🧩 Задача <b>+1</b></button><button data-go="game">⚔ Партия <b>+1…4</b></button><button data-go="story">📖 Урок <b>+3</b></button>
          <button data-go="op">📖 Дебют <b>+2</b></button><button data-go="eg">♔ Эндшпиль <b>+3</b></button><button data-go="mus">🏛 Исправить ошибку <b>+2</b></button>
        </div>
        <p class="muted">С тобой уже ${days} ${days === 1 ? 'день' : days < 5 ? 'дня' : 'дней'} · всего искр: ${P.total || 0}. Если долго не заниматься, дракончик загрустит.</p>
        <div class="btnrow"><button class="btn ghost small" id="pet-rename">✏️ Переименовать</button></div>
      </div></div>`);
    const go = { puz: showPuzzleSets, game: showPlaySetup, story: showStory, op: showOpenings, eg: showEndgames, mus: showMuseum };
    app.querySelectorAll('.pet-food button').forEach(b => b.onclick = () => go[b.dataset.go]());
    $('#pet-rename').onclick = () => { const n = prompt('Новое имя дракончика:', P.name); if (n && n.trim()) { P.name = n.trim().slice(0, 16); save(); showPet(); } };
    $('#pet-big').onclick = (e) => {
      const el = $('#pet-big'); el.classList.remove('poke'); void el.offsetWidth; el.classList.add('poke');
      const r = el.getBoundingClientRect();
      for (let i = 0; i < 5; i++) { const h = document.createElement('i'); h.className = 'pet-heart'; h.textContent = st === 0 ? '✨' : rnd(['💖', '✨', '🔥', '💜']); h.style.left = (e.clientX - 10 + (Math.random() - .5) * 60) + 'px'; h.style.top = (e.clientY - 10) + 'px'; document.body.appendChild(h); setTimeout(() => h.remove(), 1200); }
      sound(st === 0 ? 'star' : 'good');
      $('#pet-bubble').textContent = st === 0 ? 'Тук-тук... кто-то шевелится внутри!' : rnd(PET_LINES[petMood() === 'sad' ? 'sad' : 'happy']);
    };
  }

  /* ---------- 10. Журнал занятий (для отчёта родителям) ---------- */
  S.log = S.log || {};
  S.themes = S.themes || {};
  S.museum = S.museum || [];
  S.museumFixed = S.museumFixed || 0;
  S.endgames = S.endgames || {};
  const THEME_OF = k => /mate1/.test(k) ? 'Мат в 1 ход' : /mate2/.test(k) ? 'Мат в 2 хода' : /fork|tactics/.test(k) ? 'Вилки и тактика'
    : /hang|win/.test(k) ? 'Незащищённые фигуры' : /combo/.test(k) ? 'Комбинации' : /promo/.test(k) ? 'Проведение пешки' : /traps/.test(k) ? 'Дебютные ловушки' : 'Другие задачи';
  function dayLog(d) {
    const t = d || today();
    const L = S.log[t] = S.log[t] || { min: 0, puz: 0, puzOk: 0, games: 0, wins: 0, draws: 0, losses: 0, lessons: 0, openings: 0, endgames: 0, museum: 0, blunders: 0, moves: 0 };
    return L;
  }
  function trackPuzzle(kind, ok) {
    const L = dayLog(); L.puz++; if (ok) L.puzOk++;
    const pd = ratePuzzle(kind, ok);
    if (pd) setTimeout(() => toast(`🧩 Рейтинг задач: ${Math.round(S.rating.puzzle)} (${pd > 0 ? '+' : ''}${pd})`, pd > 0 ? 'xp' : ''), 700);
    const th = THEME_OF(kind || '');
    const r = S.themes[th] = S.themes[th] || [0, 0];
    r[1]++; if (ok) r[0]++;
    save();
  }
  hooks.push((t, d) => {
    const L = dayLog();
    if (t === 'lesson') L.lessons++;
    if (t === 'opening') L.openings++;
    if (t === 'game' && d) { L.games++; if (d.r === 'win') L.wins++; else if (d.r === 'draw') L.draws++; else L.losses++; }
    if (t === 'tournament_game') { /* результат уже учтён через 'game' */ }
    if (t === 'endgame') L.endgames++;
    if (t === 'museum') L.museum++;
    save();
  });
  // активные минуты: страница открыта и было действие за последние 2 минуты
  let lastAct = Date.now();
  ['pointerdown', 'keydown'].forEach(ev => document.addEventListener(ev, () => { lastAct = Date.now(); }, { passive: true }));
  setInterval(() => {
    if (document.visibilityState === 'visible' && Date.now() - lastAct < 120000) { dayLog().min++; save(); }
  }, 60000);

  /* ---------- 11. Музей ошибок ---------- */
  function museumAdd(fen, played, playedSan, pre, opp) {
    if (!pre || !pre.best || S.museum.some(x => x.fen === fen)) return;
    if (pre.best.score < -500) return; // позиция уже безнадёжна — не учебный момент
    const bestUci = Chess.sqName(pre.best.move.from) + Chess.sqName(pre.best.move.to) + (pre.best.move.promo || '');
    const accept = [...pre.map.entries()].filter(([u, s]) => s >= pre.best.score - 40 && s - (pre.map.get(played) ?? -1e9) >= 150).map(([u]) => u);
    if (!accept.length || accept.includes(played)) return;
    const c = new Chess(fen);
    S.museum.push({ fen, played, playedSan, best: bestUci, bestSan: c.san(pre.best.move), accept,
      loss: pre.best.score - (pre.map.get(played) ?? pre.best.score), opp, date: today(), solved: 0, fixed: false });
    const open = S.museum.filter(x => !x.fixed);
    if (open.length > 60) S.museum.splice(S.museum.indexOf(open[0]), 1);
    if (S.museum.length > 120) S.museum.splice(0, S.museum.length - 120);
    dayLog().blunders++;
    save();
  }
  const lossLabel = l => l > 5000 ? '💀 Пропущенный мат' : l >= 600 ? '😱 Зевок' : l >= 250 ? '❌ Ошибка' : '⚠ Неточность';
  function showMuseum() {
    const open = S.museum.filter(x => !x.fixed), fixed = S.museum.filter(x => x.fixed);
    const card = (x, i) => `<div class="mus-item ${x.fixed ? 'fixed' : ''}">
        <div class="mus-ava">${Avatar.render(x.opp || 'sora', { size: 44 })}</div>
        <div><b>${x.fixed ? '✅ Исправлено' : lossLabel(x.loss)}</b><small>${x.date.split('-').reverse().join('.')} · против ${CHARACTERS[x.opp] ? CHARACTERS[x.opp].name : 'соперника'}</small>
        <small>Сыграно: <s>${ruSan(x.playedSan)}</s>${x.fixed ? ' → лучше: <b>' + ruSan(x.bestSan) + '</b>' : ''}</small>
        ${x.fixed ? '' : `<div class="mus-dots">${'●'.repeat(x.solved)}${'○'.repeat(2 - x.solved)}</div>`}</div>
        ${x.fixed ? '' : `<button class="btn small primary" data-i="${S.museum.indexOf(x)}">Решить</button>`}</div>`;
    shell('🏛 Музей ошибок', showHome, `<div class="museum">
      <p class="muted cz-help">Сюда сами попадают ошибки из твоих партий. Реши каждую позицию <b>2 раза</b> правильно — и ошибка исправлена навсегда! Так тренируются настоящие гроссмейстеры.</p>
      <div class="stats mus-stats"><div><b>${open.length}</b><span>ждут исправления</span></div><div><b>${S.museumFixed}</b><span>исправлено</span></div></div>
      ${open.length ? '<div class="btnrow"><button class="btn primary big" id="mu-all">⚔ Исправить все по очереди</button></div>' : `<div class="empty-note">${S.museum.length ? '🎉 Все ошибки исправлены! Сыграй ещё партию.' : 'Пока пусто. Сыграй партию — и если сделаешь ошибку, она появится здесь.'}</div>`}
      <div class="mus-list">${open.slice().reverse().map(card).join('')}${fixed.slice(-10).reverse().map(card).join('')}</div>
      <div class="btnrow"><button class="btn ghost" id="mu-play">⚔ Сыграть партию</button></div></div>`);
    app.querySelectorAll('.mus-item [data-i]').forEach(b => b.onclick = () => playMuseum([+b.dataset.i], 0));
    const all = $('#mu-all'); if (all) all.onclick = () => playMuseum(shuffle(open.map(x => S.museum.indexOf(x))), 0);
    $('#mu-play').onclick = showPlaySetup;
  }
  function playMuseum(list, i) {
    if (i >= list.length) { modal('<div class="op-big">🏛</div><h2>Готово!</h2><p>Каждая исправленная ошибка — это очки рейтинга в будущих партиях.</p>', [{ label: 'В музей', onClick: showMuseum }]); return; }
    const x = S.museum[list[i]];
    if (!x) return playMuseum(list, i + 1);
    const bv = boardStage({ title: `🏛 Музей ошибок · ${i + 1}/${list.length}`, back: showMuseum, mentor: 'gensai',
      under: '<div class="btnrow"><button class="btn ghost" id="mu-hint">💡 Подсказка</button><button class="btn ghost" id="mu-skip">⏭ Дальше</button></div>',
      side: `<div class="panel"><h3>${lossLabel(x.loss)}</h3><div class="taskinfo">${new Chess(x.fen).turn === 'w' ? '⚪ Ход белых' : '⚫ Ход чёрных'} · партия против ${CHARACTERS[x.opp] ? CHARACTERS[x.opp].name : 'соперника'}</div>
        <div class="taskinfo">В партии ты сыграл <s>${ruSan(x.playedSan)}</s>. Найди ход лучше!</div><button class="btn primary big hidden" id="mu-next">Дальше →</button></div>` });
    say(x.loss > 5000 ? 'Здесь у тебя был мат! Найди его.' : 'Эта позиция из твоей партии. Хо-хо... в тот раз ты поспешил. Найди сильный ход!');
    let clean = true;
    const ctl = runChallenge(bv, { type: 'puzzle', fen: x.fen, accept: x.accept }, {
      success: () => {
        emit('museum');
        if (clean) x.solved++;
        let msg = clean ? rnd(PRAISE) : 'Нашёл! Но засчитаю, только если решишь с первой попытки.';
        if (x.solved >= 2 && !x.fixed) {
          x.fixed = true; S.museumFixed++; addXP(30, 'ошибка исправлена'); addCoins(10);
          setTimeout(() => mangaSplash('✅'), 300); confetti();
          msg = 'Ошибка исправлена навсегда! 💪';
          if (S.museumFixed >= 10) unlock('museum10');
        } else if (clean) addXP(10, 'музей ошибок');
        save();
        say(msg + ` Лучший ход: <b>${ruSan(x.bestSan)}</b>.`, 'good');
        const n = $('#mu-next'); n.classList.remove('hidden'); n.onclick = () => playMuseum(list, i + 1);
      },
      wrong: () => { clean = false; say(rnd(OOPS), 'bad'); },
      fail: (m) => { clean = false; say(m, 'bad'); }
    });
    $('#mu-hint').onclick = () => { clean = false; ctl.hint(); };
    $('#mu-skip').onclick = () => playMuseum(list, i + 1);
  }

  /* ---------- 12. Тренажёр эндшпилей ---------- */
  const ENDGAMES = [
    { id: 'kq', icon: '♛', title: 'Ферзь против короля', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', goal: 'mate', max: 15, par: 10, mentor: 'jin',
      intro: 'Ферзь ходом коня от короля сжимает коробку. Потом подведи своего короля — и мат. Только осторожно: не поставь пат!' },
    { id: 'rr', icon: '♜♜', title: 'Лестница двумя ладьями', fen: '8/8/8/3k4/8/8/8/R3K2R w - - 0 1', goal: 'mate', max: 12, par: 8, mentor: 'jin',
      intro: 'Ладьи шагают по очереди, как по лестнице: одна держит линию, другая даёт шах. Король соперника отступает к краю.' },
    { id: 'kr', icon: '♜', title: 'Ладья против короля', fen: '8/8/8/4k3/8/8/8/4K2R w - - 0 1', goal: 'mate', max: 40, par: 25, mentor: 'gensai',
      intro: 'Самое важное окончание! Ладья отрезает короля, твой король идёт помогать. Ставь королей друг напротив друга — и шах ладьёй.' },
    { id: 'square', icon: '⬜', title: 'Правило квадрата', fen: '8/8/8/8/8/8/k4P2/6K1 w - - 0 1', goal: 'promote', par: 6, mentor: 'hikari',
      intro: 'Нарисуй квадрат от пешки до последней горизонтали. Если король соперника не может в него войти — пешка проходит сама! Подумай, на сколько полей пойти первым ходом.' },
    { id: 'opp', icon: '♙', title: 'Оппозиция: проведи пешку', fen: '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1', goal: 'promote', par: 6, mentor: 'gensai',
      intro: 'Король впереди пешки — главный секрет. Борись за оппозицию: короли друг напротив друга через одно поле, и ходить должен соперник.' },
    { id: 'opp2', icon: '♔', title: 'Король ведёт пешку', fen: '8/8/8/3k4/8/3K4/3P4/8 w - - 0 1', goal: 'promote', par: 10, mentor: 'gensai',
      intro: 'Не спеши двигать пешку! Сначала король выходит вперёд и занимает ключевые поля. Пешка — потом.' },
    { id: 'hold', icon: '🛡', title: 'Защита: удержи ничью', fen: '4k3/8/8/8/8/8/4P3/4K3 b - - 0 1', goal: 'hold', max: 25, mentor: 'sora',
      intro: 'Ты играешь чёрными. Держи короля прямо перед пешкой и не отпускай. Если продержишься 25 ходов или съешь пешку — ничья твоя!' },
    { id: 'rook7', icon: '🏰', title: 'Ладья на 7-й горизонтали', fen: '6k1/R4pp1/7p/8/8/8/5PPP/6K1 w - - 0 1', goal: 'win', max: 30, par: 18, mentor: 'ren',
      intro: 'Ладья на седьмой горизонтали — как дракон в тылу! Собирай пешки, а потом проведи свою в ферзи или поставь мат.' }
  ];
  function showEndgames() {
    shell('♔ Тренажёр эндшпилей', showHome, `<p class="muted cz-help">Эндшпиль — это конец партии, когда фигур мало. Тут выигрывают те, кто знает приёмы. Сыграй против ИИ и заработай звёзды!</p>
      <div class="openings">${ENDGAMES.map(e => `<button class="opening eg" data-id="${e.id}"><span class="mi">${e.icon}</span><b>${e.title}</b>
        <small>${{ mate: 'Поставь мат за ' + e.max + ' ходов', promote: 'Проведи пешку в ферзи', hold: 'Удержи ничью ' + e.max + ' ходов', win: 'Выиграй за ' + e.max + ' ходов' }[e.goal]}</small>
        <div class="op-foot"><span class="tag">${'★'.repeat(S.endgames[e.id] || 0)}${'☆'.repeat(3 - (S.endgames[e.id] || 0))}</span></div></button>`).join('')}</div>`);
    app.querySelectorAll('.eg').forEach(b => b.onclick = () => playEndgame(ENDGAMES.find(e => e.id === b.dataset.id)));
  }
  function playEndgame(E) {
    const ch = new Chess(E.fen);
    const player = ch.turn, opp = player === 'w' ? 'b' : 'w';
    const bv = boardStage({ title: E.icon + ' ' + E.title, back: showEndgames, mentor: E.mentor,
      under: '<div class="btnrow"><button class="btn ghost" id="eg-hint">💡 Подсказка</button><button class="btn ghost" id="eg-reset">↺ Заново</button></div>',
      side: `<div class="panel"><h3>${E.title}</h3><div class="taskinfo" id="eg-info"></div><div class="op-progress"><i id="eg-bar"></i></div></div>` });
    bv.setOrientation(player); bv.setChess(ch);
    let moves = 0, hints = 0, over = false;
    bv.canMove = sq => !over && !bv.busy && ch.turn === player && Chess.colorOf(ch.board[sq]) === player;
    const info = () => {
      const lim = E.max ? ` · ход ${moves}/${E.max}` : ` · ходов: ${moves}`;
      $('#eg-info').innerHTML = (player === 'w' ? '⚪ Ты играешь белыми' : '⚫ Ты играешь чёрными') + lim;
      $('#eg-bar').style.width = (E.max ? Math.min(100, moves / E.max * 100) : 0) + '%';
    };
    const material = c => c.board.filter(p => p && Chess.colorOf(p) === player && p.toLowerCase() !== 'k').length;
    const win = () => {
      over = true; sound('win'); confetti(); setTimeout(() => mangaSplash('🏆'), 200);
      const stars = hints ? 1 : (E.par && moves > E.par ? 2 : 3);
      const first = !S.endgames[E.id];
      S.endgames[E.id] = Math.max(S.endgames[E.id] || 0, stars); save();
      emit('endgame', E.id);
      if (Object.keys(S.endgames).length >= ENDGAMES.length) unlock('endgame_all');
      addXP(first ? 40 : 10, 'эндшпиль');
      setTimeout(() => modal(`<div class="op-big">${E.icon}</div><h2>${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</h2><p>${E.goal === 'hold' ? 'Ничья удержана! Настоящий защитник Стены.' : 'Задание выполнено за ' + moves + ' ход(ов)!'}</p>${stars < 3 ? `<p class="muted">${hints ? 'Без подсказок будет 3 звезды.' : 'Быстрее чем за ' + (E.par + 1) + ' ходов — 3 звезды.'}</p>` : ''}`,
        [{ label: 'Другие эндшпили', onClick: showEndgames }, { label: 'Ещё раз', cls: 'ghost', onClick: () => playEndgame(E) }]), 1000);
    };
    const lose = (msg) => {
      over = true; sound('lose'); say(msg + ' Нажми «Заново».', 'bad');
    };
    const afterPlayer = (m) => {
      moves++; info();
      const st = ch.status();
      if (E.goal === 'mate' || E.goal === 'win') {
        if (st && st.reason === 'mate') return win();
        if (st) return lose(st.reason === 'stalemate' ? 'Пат! Королю некуда ходить, но шаха нет — это ничья.' : 'Ничья — а нужна победа.');
        if (E.goal === 'win' && m.promo) {
          const caught = ch.moves().some(x => x.to === m.to);
          if (!caught) { say('Новый ферзь! Победа обеспечена.', 'good'); return win(); }
        }
      }
      if (E.goal === 'promote') {
        if (m.promo) {
          const caught = ch.moves().some(x => x.to === m.to);
          if (caught) return lose('Новую фигуру сразу съедят! Король должен её защищать.');
          say('Пешка стала ферзём! 👑', 'good'); return win();
        }
        if (st) return lose(st.reason === 'stalemate' ? 'Пат — ничья. Оставляй королю соперника свободное поле!' : 'Пешка потеряна — ничья.');
      }
      if (E.goal === 'hold') {
        if (st) { say('Ничья! Ты удержал позицию!', 'good'); return win(); }
        if (moves >= E.max) { say('Продержался! Соперник не прошёл.', 'good'); return win(); }
      }
      if (E.max && moves >= E.max && E.goal !== 'hold') return lose('Ходы закончились. Попробуй действовать быстрее!');
      bv.busy = true;
      setTimeout(() => {
        const mv = ChessAI.pickMove(ch.fen(), 4, ch.posCounts);
        if (!mv) { bv.busy = false; return; }
        const r = ch.move({ from: mv.from, to: mv.to, promo: mv.promo });
        bv.busy = false; bv.last = [r.from, r.to]; bv.popSq = r.to; moveSound(r, ch); bv.render();
        const s2 = ch.status();
        if (E.goal === 'hold') {
          if (r.promo) return lose('Пешка соперника прошла в ферзи. Держи короля прямо перед ней!');
          if (s2) { say('Ничья! Ты удержал позицию!', 'good'); return win(); }
        } else {
          if (s2) return lose(s2.reason === 'mate' ? 'Ой, мат тебе!' : 'Ничья — а нужна победа.');
          if (material(ch) === 0) return lose('Все фигуры потеряны — выиграть уже нельзя.');
        }
      }, 450);
    };
    bv.onUserMove = (from, to, promo) => {
      if (over) return;
      const m = ch.move({ from, to, promo });
      if (!m) return;
      bv.last = [m.from, m.to]; bv.popSq = m.to; bv.hint = null; bv.arrows = []; moveSound(m, ch); bv.render();
      afterPlayer(m);
    };
    $('#eg-hint').onclick = () => {
      if (over || bv.busy || ch.turn !== player) return;
      hints++;
      const res = ChessAI.analyse(ch.fen(), { depth: E.goal === 'mate' ? 4 : 5, timeMs: 1500, posCounts: ch.posCounts });
      if (!res[0]) return;
      bv.hint = [res[0].move.from]; bv.arrows = [[res[0].move.from, res[0].move.to, 'rgba(94,231,255,.85)']]; bv.render();
    };
    $('#eg-reset').onclick = () => playEndgame(E);
    say(E.intro);
    info();
  }

  /* ---------- 13. Отчёт для родителей ---------- */
  function dateKey(off) { const d = new Date(); d.setDate(d.getDate() - off); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function sumDays(from, to) {
    const t = { min: 0, puz: 0, puzOk: 0, games: 0, wins: 0, draws: 0, losses: 0, lessons: 0, openings: 0, endgames: 0, museum: 0, blunders: 0, active: 0 };
    for (let i = from; i < to; i++) { const L = S.log[dateKey(i)]; if (!L) continue; for (const k in t) if (k !== 'active') t[k] += L[k] || 0; if (L.min || L.puz || L.games) t.active++; }
    return t;
  }
  function reportData() {
    const w = sumDays(0, 7), pw = sumDays(7, 14);
    const days = [];
    for (let i = 6; i >= 0; i--) { const k = dateKey(i), L = S.log[k] || {}; const d = new Date(); d.setDate(d.getDate() - i); days.push({ label: ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'][d.getDay()], min: L.min || 0, act: (L.puz || 0) + (L.games || 0) + (L.lessons || 0) }); }
    const themes = Object.entries(S.themes).filter(([, r]) => r[1] >= 3).map(([t, r]) => ({ t, ok: r[0], n: r[1], p: Math.round(r[0] / r[1] * 100) })).sort((a, b) => b.p - a.p);
    const strong = themes.filter(x => x.p >= 70), weak = themes.filter(x => x.p < 50).reverse();
    const bpg = g => g.games ? g.blunders / g.games : null;
    const tips = [];
    if (w.active < 3) tips.push('Занятий мало: лучше 15–20 минут каждый день, чем час раз в неделю. «Тренировка дня» на главном экране как раз на 15 минут.');
    if (weak.length) tips.push(`Слабее всего тема «${weak[0].t}» (${weak[0].p}% решений без ошибок). Полезно порешать её в разделе «Задачи → Тренажёр по темам».`);
    if (S.museum.filter(x => !x.fixed).length >= 3) tips.push('В «Музее ошибок» накопились ошибки из партий — их стоит разобрать: это самая полезная тренировка.');
    if (bpg(w) !== null && bpg(pw) !== null) tips.push(bpg(w) < bpg(pw) ? 'Грубых ошибок за партию стало меньше, чем неделю назад — отличный прогресс!' : bpg(w) > bpg(pw) ? 'Грубых ошибок за партию стало больше. Напомните правило: перед каждым ходом проверить, не висит ли фигура.' : '');
    if (Object.keys(S.endgames).length < 3) tips.push('Эндшпили пока почти не пройдены — попробуйте «Ферзь против короля» и «Ладья против короля».');
    if (!w.openings) tips.push('На этой неделе не повторялись дебюты. Достаточно одного дебюта в день в режиме «Проверь себя».');
    if (w.games >= 3 && w.wins / w.games > 0.75) tips.push('Он часто выигрывает — можно повысить уровень соперника в «Партии».');
    return { w, pw, days, strong, weak, themes, tips: tips.filter(Boolean) };
  }
  function reportText(R) {
    const lvl = levelOf(S.xp);
    return `Шахматная Стена — отчёт за неделю (${esc(S.name)})\n` +
      `Рейтинг в партиях ${Math.round(S.rating.game)}, рейтинг задач ${Math.round(S.rating.puzzle)}. Уровень ${lvl} (${rankOf(lvl)}). Дней с занятиями: ${R.w.active}/7, время: ${R.w.min} мин.\n` +
      `Задачи: ${R.w.puz} (без ошибок ${R.w.puz ? Math.round(R.w.puzOk / R.w.puz * 100) : 0}%). Партии: ${R.w.games} (победы ${R.w.wins}, ничьи ${R.w.draws}, поражения ${R.w.losses}).\n` +
      `Уроки: ${R.w.lessons}, дебюты: ${R.w.openings}, эндшпили: ${R.w.endgames}, исправлено ошибок: ${S.museumFixed}.\n` +
      (R.strong.length ? `Сильные темы: ${R.strong.slice(0, 3).map(x => x.t + ' ' + x.p + '%').join(', ')}.\n` : '') +
      (R.weak.length ? `Над чем поработать: ${R.weak.slice(0, 3).map(x => x.t + ' ' + x.p + '%').join(', ')}.\n` : '') +
      (R.tips.length ? `Советы: ${R.tips.join(' ')}` : '');
  }
  function showParents() {
    const R = reportData();
    const maxMin = Math.max(10, ...R.days.map(d => d.min));
    const delta = (a, b) => b ? (a >= b ? `<em class="up">▲ ${a - b}</em>` : `<em class="down">▼ ${b - a}</em>`) : '';
    const lvl = levelOf(S.xp);
    const chDone = CHAPTERS.filter(c => c.nodes.every(nodeDone)).length;
    shell('👨‍👩‍👦 Отчёт для родителей', showHome, `<div class="report">
      <p class="muted cz-help">Здесь видно, как идут занятия за последние 7 дней. Данные хранятся только на этом устройстве.</p>
      <div class="rp-card"><h3>📅 Время занятий по дням (минуты)</h3>
        <div class="rp-bars">${R.days.map(d => `<div class="rp-day"><span class="rp-val">${d.min || ''}</span><i style="height:${Math.round(d.min / maxMin * 100)}%"></i><small>${d.label}</small></div>`).join('')}</div>
        <p class="muted">Всего за неделю: <b>${R.w.min} мин</b> ${delta(R.w.min, R.pw.min)} · дней с занятиями: <b>${R.w.active}/7</b></p></div>
      <div class="stats rp-stats">
        <div><b>${Math.round(S.rating.game)}</b><span>рейтинг в партиях</span></div>
        <div><b>${Math.round(S.rating.puzzle)}</b><span>рейтинг задач</span></div>
        <div><b>${lvl}</b><span>уровень · ${rankOf(lvl)}</span></div>
        <div><b>${R.w.puz}</b><span>задач ${delta(R.w.puz, R.pw.puz)}</span></div>
        <div><b>${R.w.puz ? Math.round(R.w.puzOk / R.w.puz * 100) : 0}%</b><span>без ошибок</span></div>
        <div><b>${R.w.wins}/${R.w.games}</b><span>побед в партиях</span></div>
        <div><b>${R.w.lessons}</b><span>уроков</span></div>
        <div><b>${R.w.openings}</b><span>дебютов</span></div>
        <div><b>${R.w.endgames}</b><span>эндшпилей</span></div>
        <div><b>${R.w.games ? (R.w.blunders / R.w.games).toFixed(1) : '—'}</b><span>грубых ошибок за партию</span></div>
      </div>
      <div class="rp-cols">
        <div class="rp-card"><h3>💪 Получается хорошо</h3>${R.strong.length ? R.strong.slice(0, 4).map(x => `<div class="rp-theme"><span>${x.t}</span><div class="rp-meter"><i style="width:${x.p}%"></i></div><b>${x.p}%</b></div>`).join('') : '<p class="muted">Пока мало данных — нужно решить хотя бы 3 задачи одной темы.</p>'}</div>
        <div class="rp-card"><h3>🎯 Над чем поработать</h3>${R.weak.length ? R.weak.slice(0, 4).map(x => `<div class="rp-theme weak"><span>${x.t}</span><div class="rp-meter"><i style="width:${x.p}%"></i></div><b>${x.p}%</b></div>`).join('') : '<p class="muted">Слабых тем не видно 👍</p>'}</div>
      </div>
      <div class="rp-card"><h3>📈 Общий прогресс</h3><p>Сюжет: <b>${chDone}/${CHAPTERS.length}</b> глав · дебютов изучено: <b>${OPENINGS.filter(o => openingStars(o.id) > 0).length}/${OPENINGS.length}</b> · эндшпилей: <b>${Object.keys(S.endgames).length}/${ENDGAMES.length}</b> · исправлено ошибок: <b>${S.museumFixed}</b> · серия дней: <b>${(S.daily && S.daily.streak) || 0}</b></p></div>
      <div class="rp-card rp-tips"><h3>💡 Советы</h3>${R.tips.length ? '<ul>' + R.tips.map(t => `<li>${t}</li>`).join('') + '</ul>' : '<p>Всё идёт отлично — продолжайте в том же темпе!</p>'}</div>
      ${restSettingsHtml()}
      <div class="btnrow"><button class="btn primary big" id="rp-share">📤 Отправить отчёт</button></div></div>`);
    bindRestSettings();
    $('#rp-share').onclick = async () => {
      const text = reportText(R);
      try {
        if (navigator.share) { await navigator.share({ title: 'Шахматная Стена — отчёт', text }); return; }
        await navigator.clipboard.writeText(text); toast('Отчёт скопирован — вставь в мессенджер');
      } catch (e) { if (e && e.name === 'AbortError') return; modal(`<h2>Отчёт</h2><textarea class="rp-text" readonly>${esc(text)}</textarea>`); }
    };
  }

  /* ---------- Главный экран: новые режимы ---------- */
  function extraModesHtml() {
    return `<section class="modes modes2">
      <button class="mode" id="x-boss" style="--c:#ff6b5e"><span class="mi">🗿</span><b>Колоссы</b><small>Боссы с полоской здоровья</small></button>
      <button class="mode" id="x-blitz" style="--c:#ffb347"><span class="mi">⏱</span><b>На время</b><small>3 минуты и таблица рекордов</small></button>
      <button class="mode" id="x-famous" style="--c:#9fd8ff"><span class="mi">🎓</span><b>Гроссмейстеры</b><small>Угадай ход мастера</small></button>
      <button class="mode" id="x-tour" style="--c:#ffd166"><span class="mi">🏆</span><b>Турнир</b><small>Сетка из 8 героев и кубок</small></button>
      <button class="mode" id="x-shop" style="--c:#5fe0b0"><span class="mi">🛒</span><b>Магазин</b><small>Скины, эффекты, карточки</small></button>
      <button class="mode" id="x-museum" style="--c:#ff7eb6"><span class="mi">🏛</span><b>Музей ошибок</b><small>${S.museum.filter(x => !x.fixed).length ? 'Ждут исправления: ' + S.museum.filter(x => !x.fixed).length : 'Ошибки из твоих партий'}</small></button>
      <button class="mode" id="x-endgame" style="--c:#a78bfa"><span class="mi">♔</span><b>Эндшпили</b><small>Мат ладьёй, оппозиция, квадрат</small></button>
      <button class="mode" id="x-parents" style="--c:#9fd8ff"><span class="mi">👨‍👩‍👦</span><b>Для родителей</b><small>Отчёт о занятиях за неделю</small></button>
    </section>`;
  }
  function bindExtraModes() {
    $('#x-boss').onclick = showBosses; $('#x-blitz').onclick = showBlitzMenu; $('#x-famous').onclick = showFamous;
    $('#x-tour').onclick = showTournament; $('#x-shop').onclick = () => showShop();
    $('#x-museum').onclick = showMuseum; $('#x-endgame').onclick = showEndgames; $('#x-parents').onclick = showParents;
  }

  // падающие звёзды в 3D-режиме
  setInterval(() => {
    if (!document.body.classList.contains('mode3d') || document.visibilityState !== 'visible' || Math.random() < .35) return;
    const st = document.createElement('i'); st.className = 'shooting-star';
    st.style.left = (40 + Math.random() * 60) + 'vw'; st.style.top = (Math.random() * 35) + 'vh';
    document.body.appendChild(st); setTimeout(() => st.remove(), 1500);
  }, 3500);
  /* ==================== Запоминаем экран (чтобы перезагрузка ничего не сбрасывала) ==================== */
  const ROUTE_KEY = 'skyboard-route-v1';
  const setRoute = r => { try { localStorage.setItem(ROUTE_KEY, JSON.stringify(r)); } catch (e) { /* ignore */ } };
  const getRoute = () => { try { return JSON.parse(localStorage.getItem(ROUTE_KEY) || 'null'); } catch (e) { return null; } };
  const TRACK_OF = { home: 'calm', story: 'calm', puzzles: 'calm', openings: 'calm', play: 'calm', profile: 'calm', museum: 'focus', endgames: 'calm', parents: 'calm',
    famous: 'calm', blitz: 'battle', bosses: 'boss', tournament: 'boss', custom: 'calm', pet: 'calm', shop: 'calm', puzzle: 'focus', opening: 'focus', endgame: 'focus',
    famousgame: 'focus', game: 'battle', bossfight: 'boss', blitzrun: 'battle', puzzleset: 'focus' };
  const trackFor = (name, args) => name === 'node' ? (args[1] && args[1].type === 'battle' ? 'battle' : 'focus') : TRACK_OF[name];
  const screenWrap = (name, fn, mk) => function () {
    const r = mk ? mk.apply(null, arguments) : { s: name };
    if (r) setRoute(r);
    if (window.Music) { const t = trackFor(name, arguments); if (t) Music.play(t); }
    applyWeather(name === 'bossfight' ? 'rain' : null);
    return fn.apply(this, arguments);
  };
  showHome = screenWrap('home', showHome); showStory = screenWrap('story', showStory); showPuzzleSets = screenWrap('puzzles', showPuzzleSets);
  showOpenings = screenWrap('openings', showOpenings); showPlaySetup = screenWrap('play', showPlaySetup); showProfile = screenWrap('profile', showProfile);
  showMuseum = screenWrap('museum', showMuseum); showEndgames = screenWrap('endgames', showEndgames); showParents = screenWrap('parents', showParents);
  showFamous = screenWrap('famous', showFamous); showBlitzMenu = screenWrap('blitz', showBlitzMenu); showBosses = screenWrap('bosses', showBosses);
  showTournament = screenWrap('tournament', showTournament); showCustomize = screenWrap('custom', showCustomize); showPet = screenWrap('pet', showPet);
  showShop = screenWrap('shop', showShop, tab => ({ s: 'shop', tab: typeof tab === 'string' ? tab : null }));
  openNode = screenWrap('node', openNode, (c, n) => ({ s: 'node', c: c.id, n: n.id }));
  playPuzzle = screenWrap('puzzle', playPuzzle, (set, idx, opts) => opts && opts.campaign ? null : { s: 'puzzle', set, idx });
  playOpening = screenWrap('opening', playOpening, (id, mode, opts) => opts && opts.campaign ? null : { s: 'opening', id, mode });
  playEndgame = screenWrap('endgame', playEndgame, E => ({ s: 'endgame', id: E.id }));
  playFamous = screenWrap('famousgame', playFamous, g => ({ s: 'famousgame', id: g.id }));
  bossFight = screenWrap('bossfight', bossFight, () => null);
  startBlitz = screenWrap('blitzrun', startBlitz, () => null);
  showPuzzleSet = screenWrap('puzzleset', showPuzzleSet, () => null);
  startGameNow = screenWrap('game', startGameNow, o => o.tournament ? { s: 'tournament' } : { s: 'game', moves: o.resume || [],
    o: { opponent: o.opponent, level: o.level, color: o.color, hotseat: !!o.hotseat, fen: o.fen || null, battle: o.battle ? { c: o.battle.chapter.id, n: o.battle.node.id } : null } });
  function saveGameProgress() {
    const g = window.__curGame, r = getRoute();
    if (!g || !r || r.s !== 'game' || !window.__bv || window.__bv.chess !== g.ch) return;
    if (g.isOver()) { setRoute({ s: 'play' }); return; }
    r.moves = g.ch.history.map(h => h.pub && h.pub.uci).filter(Boolean); setRoute(r);
  }
  setInterval(saveGameProgress, 2000);
  addEventListener('pagehide', saveGameProgress);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveGameProgress(); });
  function restoreRoute() {
    const r = getRoute();
    if (!r || !S.name) return false;
    try {
      const chap = id => CHAPTERS.find(c => c.id === id);
      switch (r.s) {
        case 'story': showStory(); return true;
        case 'puzzles': showPuzzleSets(); return true;
        case 'openings': showOpenings(); return true;
        case 'play': showPlaySetup(); return true;
        case 'profile': showProfile(); return true;
        case 'museum': showMuseum(); return true;
        case 'endgames': showEndgames(); return true;
        case 'parents': showParents(); return true;
        case 'famous': showFamous(); return true;
        case 'blitz': showBlitzMenu(); return true;
        case 'bosses': showBosses(); return true;
        case 'tournament': showTournament(); return true;
        case 'custom': showCustomize(); return true;
        case 'pet': if (!S.pet) return false; showPet(); return true;
        case 'shop': showShop(r.tab || undefined); return true;
        case 'node': { const c = chap(r.c), n = c && c.nodes.find(x => x.id === r.n); if (!n) return false; openNode(c, n); return true; }
        case 'puzzle': if (!PUZZLE_SETS[r.set] || !PUZZLE_SETS[r.set].puzzles[r.idx]) return false; playPuzzle(r.set, r.idx, {}); return true;
        case 'opening': if (!OPENINGS.find(x => x.id === r.id)) return false; playOpening(r.id, r.mode, {}); return true;
        case 'endgame': { const E = ENDGAMES.find(x => x.id === r.id); if (!E) return false; playEndgame(E); return true; }
        case 'famousgame': { const g = FAMOUS.find(x => x.id === r.id); if (!g) return false; playFamous(g); return true; }
        case 'game': {
          const o = Object.assign({}, r.o);
          if (o.battle) { const c = chap(o.battle.c), n = c && c.nodes.find(x => x.id === o.battle.n); if (!n) return false; o.battle = { chapter: c, node: n }; } else delete o.battle;
          if (!o.hotseat) delete o.hotseat;
          if (!o.fen) delete o.fen;
          o.resume = r.moves || [];
          startGameNow(o); return true;
        }
      }
    } catch (e) { console.error(e); }
    return false;
  }

  // старт
  applyWeather();
  if (window.Music) { Music.setVolume(S.settings.musicVol ?? .3); Music.setEnabled(S.settings.music === true); }
  apply3d();
  petals();
  if (!restoreRoute()) showHome();

  /* ==================== Ночной режим и напоминание об отдыхе ==================== */
  if (S.settings.night === undefined) S.settings.night = 'auto';
  if (S.settings.rest === undefined) S.settings.rest = 40;
  function isNight() {
    const m = S.settings.night;
    if (m === 'on') return true;
    if (m === 'off') return false;
    const h = new Date().getHours();
    return h >= 21 || h < 7;
  }
  function applyNight() {
    let t = document.getElementById('night-tint');
    if (!t) { t = document.createElement('div'); t.id = 'night-tint'; document.body.appendChild(t); }
    document.body.classList.toggle('night', isNight());
  }
  applyNight(); setInterval(applyNight, 60000);

  let restActive = 0, lastInput = Date.now(), restSnoozed = false, restOpen = false;
  ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => addEventListener(ev, () => { lastInput = Date.now(); }, { passive: true }));
  setInterval(() => {
    const lim = +S.settings.rest || 0;
    if (!lim || restOpen) return;
    const idle = Date.now() - lastInput;
    if (document.hidden || idle > 10 * 60000) { if (idle > 10 * 60000) restActive = 0; return; } // долгий перерыв — счёт сначала
    if (idle > 2 * 60000) return; // не трогает — не считаем
    restActive += 15;
    if (restActive >= lim * 60) askRest();
  }, 15000);
  function askRest() {
    restOpen = true;
    const mins = Math.round(restActive / 60);
    const btns = [{ label: '🧘 Отдохнуть 5 минут', onClick: restBreak }];
    if (!restSnoozed) btns.push({ label: '⏳ Ещё 5 минут', cls: 'ghost', onClick: () => { restSnoozed = true; restOpen = false; restActive = Math.max(0, (+S.settings.rest || 40) * 60 - 300); } });
    modal(`<div class="rest-ico">⏰</div><h2>Пора немного отдохнуть!</h2><p>Ты занимаешься уже <b>${mins} минут</b> — отлично поработал! Глазам и голове нужен короткий перерыв, тогда задачи будут решаться лучше.</p>`, btns);
  }
  function restBreak() {
    const tips = ['👀 Посмотри в окно вдаль — 20 секунд', '🙆 Потянись вверх, как батыр перед битвой', '💧 Выпей воды', '🔄 Покрути плечами вперёд и назад', '😌 Закрой глаза и медленно подыши', '🚶 Пройдись по комнате'];
    const ov = document.createElement('div'); ov.className = 'rest-ov';
    ov.innerHTML = `<div class="rest-box"><div class="rest-ico">🌿</div><h2>Перерыв</h2><div class="rest-time">5:00</div><p class="rest-tip"></p><button class="btn primary big rest-go" disabled>Можно играть!</button><button class="rest-skip">пропустить</button></div>`;
    document.body.appendChild(ov);
    let left = 300, ti = 0;
    const tipEl = ov.querySelector('.rest-tip'), tm = ov.querySelector('.rest-time'), go = ov.querySelector('.rest-go');
    const done = () => { clearInterval(iv); ov.remove(); restOpen = false; restActive = 0; restSnoozed = false; };
    const tick = () => {
      tm.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
      if (left % 30 === 0) tipEl.textContent = tips[ti++ % tips.length];
      if (left <= 0) { clearInterval(iv); go.disabled = false; tm.textContent = '✨'; tipEl.textContent = 'Отдохнул? Возвращайся к доске!'; }
      left--;
    };
    const iv = setInterval(tick, 1000); tick();
    go.onclick = done; ov.querySelector('.rest-skip').onclick = done;
  }
  function restSettingsHtml() {
    const o = (v, cur, label) => `<option value="${v}"${String(cur) === String(v) ? ' selected' : ''}>${label}</option>`;
    return `<div class="rp-card"><h3>🌙 Ночной режим и отдых</h3>
      <label class="rest-row"><span>Ночной режим (тёплые, приглушённые цвета)</span><select id="set-night">${o('auto', S.settings.night, 'Авто: с 21:00 до 7:00')}${o('on', S.settings.night, 'Всегда включён')}${o('off', S.settings.night, 'Выключен')}</select></label>
      <label class="rest-row"><span>Напоминать об отдыхе через</span><select id="set-rest">${[0, 20, 30, 40, 60].map(v => o(v, S.settings.rest, v ? v + ' минут' : 'Не напоминать')).join('')}</select></label>
      <p class="muted">Считается только время, когда ребёнок действительно играет. Перерыв длится 5 минут, в нём подсказки: посмотреть вдаль, потянуться, выпить воды.</p></div>`;
  }
  function bindRestSettings() {
    const n = $('#set-night'), r = $('#set-rest');
    if (n) n.onchange = () => { S.settings.night = n.value; save(); applyNight(); };
    if (r) r.onchange = () => { S.settings.rest = +r.value; save(); };
  }

  window.__skyboard = { askRest, restBreak, applyNight, petReact, applyWeather, showPet, gen960, feedPet, getRoute, voiceParse, startTour, state: () => S, showLesson, playPuzzle, startGame, showStory, playOpening, showOpenings, showMuseum, playMuseum, showEndgames, playEndgame, ENDGAMES, showParents, museumAdd, showPuzzleSets, showPlaySetup, showProfile, showFamous, showBlitzMenu, showBosses, showTournament, showShop, showCustomize, showHome };
})();
