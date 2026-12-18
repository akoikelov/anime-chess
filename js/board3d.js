/* Настоящий 3D-режим (WebGL, three.js): мраморная доска, фигурки-статуэтки, свет, тени и эффекты.
   Логика игры остаётся в BoardView — здесь только отрисовка и нажатия. */
(function (global) {
  const T = global.THREE;
  const Board3D = global.Board3D = { on: false, supported: !!T, setOn() { }, sync() { }, rect() { return null; } };
  if (!T) return;

  /* ---------- общие материалы ---------- */
  const PAL = {
    w: { main: 0xece2dc, accent: 0xf4a7c0, gold: 0xd9a94a, hair: 0xf1e6d2, qhair: 0xf6b6cf, fur: 0xfbf7f2, mane: 0xe6c6ee, eye: 0x5b3b8c, glow: 0xffc76b, mask: 0xffffff },
    b: { main: 0x1d1330, accent: 0x8e6bd6, gold: 0xd4a640, hair: 0x1e1830, qhair: 0xb9a3e8, fur: 0x2c2238, mane: 0x8e6bd6, eye: 0xb07bff, glow: 0xb48cff, mask: 0xf3eef8 }
  };
  const SKIN = 0xf8dfcf;
  const mats = {};
  function M(color, o) {
    o = o || {};
    const k = color + JSON.stringify(o);
    if (!mats[k]) mats[k] = new T.MeshStandardMaterial(Object.assign({ color, roughness: .42, metalness: 0 }, o));
    return mats[k];
  }
  const GOLD = c => M(c, { metalness: .85, roughness: .28 });
  const geos = {};
  const G = (k, f) => geos[k] || (geos[k] = f());

  function mesh(geo, mat, x, y, z) {
    const m = new T.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0);
    m.castShadow = true; m.receiveShadow = true; return m;
  }
  const lathe = (pts, seg) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), seg || 28);

  /* ---------- части фигурок ---------- */
  function base(g, P) {
    g.add(mesh(G('base', () => lathe([[0, 0], [.38, 0], [.4, .04], [.38, .09], [.33, .11], [.3, .14], [0, .14]], 36)), M(P.main === 0xece2dc ? 0xe2d6cf : 0x221733)));
    const ring = mesh(G('ring', () => new T.TorusGeometry(.385, .025, 8, 40)), GOLD(P.gold), 0, .06, 0); ring.rotation.x = Math.PI / 2; g.add(ring);
  }
  function eyes(g, P, y, z, r, opt) {
    opt = opt || {};
    const eg = G('eye', () => new T.SphereGeometry(1, 16, 12));
    for (const s of [-1, 1]) {
      if (opt.closed) {
        const a = mesh(G('arc', () => new T.TorusGeometry(.045, .012, 6, 14, Math.PI)), M(0x3a2440), s * r * .42, y + .01, z);
        g.add(a); continue;
      }
      const e = mesh(eg, M(opt.color || P.eye, { roughness: .2, emissive: opt.glow ? (opt.color || P.eye) : 0, emissiveIntensity: opt.glow ? .8 : 0 }), s * r * .4, y, z);
      e.scale.set(r * .16, r * .24, r * .1);
      if (opt.angry) e.rotation.z = s * .5;
      g.add(e);
      const h = mesh(eg, M(0xffffff, { emissive: 0xffffff, emissiveIntensity: .6 }), s * r * .4 - r * .05, y + r * .08, z + r * .08);
      h.scale.setScalar(r * .055); g.add(h);
    }
    for (const s of [-1, 1]) {
      const b = mesh(eg, M(0xff9fb8, { transparent: true, opacity: .55 }), s * r * .66, y - r * .3, z - r * .12);
      b.scale.set(r * .14, r * .07, r * .05); g.add(b);
    }
  }
  function head(g, P, y, r, hairCol, opt) {
    opt = opt || {};
    const h = mesh(G('sph', () => new T.SphereGeometry(1, 28, 20)), M(opt.skin || SKIN, { roughness: .55 }), 0, y, 0);
    h.scale.setScalar(r); g.add(h);
    if (hairCol !== null) {
      const cap = mesh(G('cap', () => new T.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * .55)), M(hairCol, { roughness: .5 }), 0, y + r * .06, -r * .04);
      cap.scale.set(r * 1.08, r * 1.05, r * 1.08); cap.rotation.x = -.35; g.add(cap);
    }
    eyes(g, P, y - r * .1, r * .9, r, opt.eyes);
    return h;
  }
  function crown(g, P, y, r, gems) {
    const c = new T.Group(); c.position.y = y;
    c.add(mesh(G('crownband' + r, () => new T.CylinderGeometry(r, r * 1.05, r * .55, 24, 1, true)), GOLD(P.gold)));
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      const sp = mesh(G('crownsp' + r, () => new T.ConeGeometry(r * .22, r * .6, 8)), GOLD(P.gold), Math.sin(a) * r, r * .5, Math.cos(a) * r);
      c.add(sp);
      if (gems) c.add(mesh(G('gem', () => new T.SphereGeometry(.028, 10, 8)), M(gems, { emissive: gems, emissiveIntensity: .7, roughness: .1 }), Math.sin(a) * r * 1.04, 0, Math.cos(a) * r * 1.04));
    }
    g.add(c); return c;
  }

  /* ---------- фигурки ---------- */
  const BUILD = {
    // пешка — котик (у тёмных — в белой маске)
    p(P, t) {
      const g = new T.Group(); base(g, P);
      g.add(mesh(G('pbody', () => lathe([[0, .12], [.27, .12], [.26, .22], [.2, .38], [.14, .5], [0, .52]])), M(P.main)));
      const bow = mesh(G('bow', () => new T.TorusGeometry(.12, .03, 8, 20)), M(P.accent), 0, .5, 0); bow.rotation.x = Math.PI / 2; g.add(bow);
      g.add(mesh(G('bell', () => new T.SphereGeometry(.045, 12, 10)), GOLD(P.gold), 0, .46, .12));
      const hd = head(g, P, .68, .19, null, { skin: t === 'w' ? P.fur : P.mask, eyes: t === 'w' ? { closed: true } : { angry: true, color: 0x6a3fd0, glow: true } });
      hd.scale.x *= 1.15;
      for (const s of [-1, 1]) {
        const e = mesh(G('ear', () => new T.ConeGeometry(.075, .16, 12)), M(t === 'w' ? P.fur : P.mask), s * .12, .85, 0); e.rotation.z = -s * .35; g.add(e);
        const ei = mesh(G('eari', () => new T.ConeGeometry(.045, .1, 10)), M(t === 'w' ? 0xffb3c8 : 0x8e6bd6), s * .118, .845, .03); ei.rotation.z = -s * .35; g.add(ei);
      }
      g.add(mesh(G('nose', () => new T.SphereGeometry(.02, 8, 6)), M(0xff8fb0), 0, .64, .185));
      if (t === 'b') for (const s of [-1, 1]) { const m = mesh(G('mk', () => new T.BoxGeometry(.012, .07, .01)), M(0x8e6bd6), s * .1, .73, .17); m.rotation.z = s * .6; g.add(m); }
      return g;
    },
    // конь — волк
    n(P, t) {
      const g = new T.Group(); base(g, P);
      const body = mesh(G('nbody', () => new T.SphereGeometry(1, 24, 18)), M(P.fur), 0, .42, -.04); body.scale.set(.27, .34, .25); g.add(body);
      const chest = mesh(G('sph', () => new T.SphereGeometry(1, 28, 20)), M(t === 'w' ? 0xffffff : 0x52425f), 0, .5, .1); chest.scale.set(.18, .22, .14); g.add(chest);
      const H = new T.Group(); H.position.set(0, .86, .04); H.rotation.y = .5; g.add(H);
      const hs = mesh(G('sph', () => new T.SphereGeometry(1, 28, 20)), M(P.fur), 0, 0, 0); hs.scale.set(.19, .18, .2); H.add(hs);
      const sn = mesh(G('snout', () => new T.ConeGeometry(.1, .28, 16)), M(P.fur), 0, -.04, .2); sn.rotation.x = Math.PI / 2; H.add(sn);
      H.add(mesh(G('nn', () => new T.SphereGeometry(.03, 10, 8)), M(0x2a1a2a), 0, -.03, .34));
      for (const s of [-1, 1]) {
        const e = mesh(G('wear', () => new T.ConeGeometry(.06, .2, 10)), M(P.fur), s * .1, .17, -.02); e.rotation.z = -s * .25; H.add(e);
        const ey = mesh(G('sph', () => new T.SphereGeometry(1, 28, 20)), M(t === 'w' ? 0xd99a2b : 0xb07bff, { emissive: t === 'w' ? 0x000000 : 0xb07bff, emissiveIntensity: .9 }), s * .09, .04, .14);
        ey.scale.set(.03, .035, .02); H.add(ey);
      }
      for (let i = 0; i < 6; i++) {
        const c = mesh(G('mane', () => new T.ConeGeometry(.06, .2, 8)), M(P.mane), 0, .98 - i * .1, -.14 - i * .015);
        c.rotation.x = -1.2 - i * .1; g.add(c);
      }
      const collar = mesh(G('collar', () => new T.TorusGeometry(.16, .025, 8, 24)), GOLD(P.gold), 0, .7, .02); collar.rotation.x = Math.PI / 2 - .3; g.add(collar);
      const tail = mesh(G('tail', () => new T.TorusGeometry(.2, .06, 8, 18, Math.PI * .9)), M(P.mane), .2, .3, -.18); tail.rotation.set(0, Math.PI / 2, .4); g.add(tail);
      return g;
    },
    // слон — маг в капюшоне с посохом-полумесяцем
    b(P, t) {
      const g = new T.Group(); base(g, P);
      g.add(mesh(G('robe', () => lathe([[0, .12], [.3, .12], [.27, .3], [.2, .6], [.15, .78], [0, .8]])), M(P.main)));
      const hem = mesh(G('hem', () => new T.TorusGeometry(.29, .02, 8, 32)), GOLD(P.gold), 0, .16, 0); hem.rotation.x = Math.PI / 2; g.add(hem);
      const stripe = mesh(G('strp', () => new T.BoxGeometry(.05, .55, .02)), GOLD(P.gold), 0, .45, .2); stripe.rotation.x = -.18; g.add(stripe);
      const hood = mesh(G('hood', () => new T.SphereGeometry(.24, 24, 18, 0, Math.PI * 2, 0, Math.PI * .62)), M(P.main), 0, .96, -.03); g.add(hood);
      const tip = mesh(G('tip', () => new T.ConeGeometry(.17, .3, 20)), M(P.main), 0, 1.17, -.12); tip.rotation.x = -.5; g.add(tip);
      head(g, P, .93, .16, t === 'w' ? 0xf1e6d2 : 0x6b4fa0, { eyes: t === 'b' ? { angry: true, color: 0xb07bff, glow: true } : {} });
      g.add(mesh(G('staff', () => new T.CylinderGeometry(.018, .018, 1.25, 8)), GOLD(P.gold), .3, .72, .05));
      const moon = mesh(G('moon', () => new T.TorusGeometry(.1, .024, 8, 24, Math.PI * 1.35)), GOLD(P.gold), .3, 1.42, .05); moon.rotation.z = Math.PI * .85; g.add(moon);
      g.add(mesh(G('orb', () => new T.SphereGeometry(.05, 14, 12)), M(t === 'w' ? 0xff9ad0 : 0xb07bff, { emissive: t === 'w' ? 0xff9ad0 : 0xb07bff, emissiveIntensity: 1.1, roughness: .1 }), .3, 1.38, .05));
      const hand = mesh(G('sph', () => new T.SphereGeometry(1, 28, 20)), M(SKIN), .26, .72, .12); hand.scale.setScalar(.05); g.add(hand);
      return g;
    },
    // ладья — башня-фонарь
    r(P, t) {
      const g = new T.Group(); base(g, P);
      g.add(mesh(G('tow', () => new T.CylinderGeometry(.26, .32, .5, 6)), M(P.main), 0, .38, 0));
      g.add(mesh(G('towb', () => new T.CylinderGeometry(.3, .3, .05, 6)), GOLD(P.gold), 0, .64, 0));
      const win = mesh(G('win', () => new T.CylinderGeometry(.2, .2, .3, 6)), M(P.glow, { emissive: P.glow, emissiveIntensity: 1.3 }), 0, .82, 0); win.castShadow = false; g.add(win);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2 + Math.PI / 6;
        g.add(mesh(G('pil', () => new T.BoxGeometry(.05, .32, .05)), M(P.main), Math.sin(a) * .23, .82, Math.cos(a) * .23));
      }
      const roof = mesh(G('roof', () => new T.ConeGeometry(.42, .26, 6, 1, true)), M(t === 'w' ? 0xf7f0ea : 0x2b1f3c, { side: T.DoubleSide }), 0, 1.1, 0); g.add(roof);
      g.add(mesh(G('roofr', () => new T.CylinderGeometry(.42, .42, .03, 6)), GOLD(P.gold), 0, .975, 0));
      g.add(mesh(G('roof2', () => new T.ConeGeometry(.2, .2, 6)), M(t === 'w' ? 0xf7f0ea : 0x2b1f3c), 0, 1.3, 0));
      g.add(mesh(G('spire', () => new T.ConeGeometry(.03, .2, 8)), GOLD(P.gold), 0, 1.48, 0));
      g.add(mesh(G('spb', () => new T.SphereGeometry(.04, 10, 8)), GOLD(P.gold), 0, 1.4, 0));
      if (t === 'w') {
        for (let i = 0; i < 7; i++) {
          const a = i * 1.1, y = .25 + (i % 3) * .14;
          g.add(mesh(G('fl', () => new T.SphereGeometry(.035, 8, 6)), M(i % 2 ? 0xffb7cf : 0xffd3e2, { emissive: 0xff9ec0, emissiveIntensity: .15 }), Math.sin(a) * .31, y, Math.cos(a) * .31));
        }
      } else {
        const ban = mesh(G('ban', () => new T.BoxGeometry(.16, .3, .015)), M(0x6a3fb0), 0, .36, .3); g.add(ban);
        const cm = mesh(G('bmoon', () => new T.TorusGeometry(.04, .012, 6, 16, Math.PI * 1.3)), GOLD(P.gold), 0, .38, .31); cm.rotation.z = 2.6; g.add(cm);
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(mesh(G('spk', () => new T.ConeGeometry(.025, .12, 6)), GOLD(P.gold), Math.sin(a) * .4, 1.02, Math.cos(a) * .4)); }
      }
      const glow = new T.Sprite(glowMat(P.glow, .75)); glow.position.set(0, .82, 0); glow.scale.setScalar(1.1); g.add(glow);
      g.userData.glow = glow;
      return g;
    },
    // ферзь — принцесса
    q(P, t) {
      const g = new T.Group(); base(g, P);
      g.add(mesh(G('dress', () => lathe([[0, .12], [.34, .12], [.33, .2], [.25, .4], [.13, .62], [.12, .72], [.15, .8], [0, .82]])), M(P.main)));
      const tr = mesh(G('dtrim', () => new T.TorusGeometry(.335, .022, 8, 36)), GOLD(P.gold), 0, .17, 0); tr.rotation.x = Math.PI / 2; g.add(tr);
      const w = mesh(G('waist', () => new T.TorusGeometry(.13, .02, 8, 24)), GOLD(P.gold), 0, .63, 0); w.rotation.x = Math.PI / 2; g.add(w);
      const back = mesh(G('qhair', () => new T.CapsuleGeometry(.17, .55, 6, 14)), M(P.qhair, { roughness: .5 }), 0, .74, -.1); back.scale.set(1.15, 1, .7); g.add(back);
      head(g, P, 1.0, .19, P.qhair, { eyes: t === 'b' ? { angry: true, color: 0x8e3fd0 } : { color: 0x8a4fb0 } });
      crown(g, P, 1.17, .09, t === 'w' ? 0xff7eb6 : 0x7df9ff);
      for (const s of [-1, 1]) g.add(mesh(G('fl', () => new T.SphereGeometry(.035, 8, 6)), M(t === 'w' ? 0xffb7cf : 0xd7c6ff), s * .17, 1.08, .06));
      return g;
    },
    // король — принц в мантии с меховым воротником
    k(P, t) {
      const g = new T.Group(); base(g, P);
      g.add(mesh(G('cape', () => lathe([[0, .12], [.36, .12], [.33, .3], [.24, .6], [.17, .8], [0, .82]])), M(P.main)));
      const fur = mesh(G('fur', () => new T.TorusGeometry(.17, .07, 12, 28)), M(t === 'w' ? 0xffffff : 0xdcd3e8, { roughness: .9 }), 0, .8, 0); fur.rotation.x = Math.PI / 2; g.add(fur);
      const sun = mesh(G('sun', () => new T.CylinderGeometry(.07, .07, .02, 12)), GOLD(P.gold), 0, .55, .26); sun.rotation.x = Math.PI / 2 - .25; g.add(sun);
      for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const ray = mesh(G('ray', () => new T.BoxGeometry(.02, .07, .012)), GOLD(P.gold), Math.sin(a) * .1, .55 + Math.cos(a) * .1, .265); ray.rotation.z = -a; g.add(ray); }
      const tr = mesh(G('ktrim', () => new T.TorusGeometry(.355, .022, 8, 36)), GOLD(P.gold), 0, .17, 0); tr.rotation.x = Math.PI / 2; g.add(tr);
      head(g, P, 1.02, .19, P.hair, { eyes: t === 'b' ? { angry: true, color: 0x6a3fd0 } : { color: 0x3b6fd0 } });
      for (let i = 0; i < 7; i++) {
        const a = (i / 7 - .5) * 2.4;
        const sp = mesh(G('spike', () => new T.ConeGeometry(.05, .16, 8)), M(P.hair, { roughness: .5 }), Math.sin(a) * .15, 1.11 + Math.cos(a) * .02, .08 + Math.cos(a) * .05);
        sp.rotation.set(1.1, 0, -a * .6); g.add(sp);
      }
      crown(g, P, 1.24, .11, t === 'w' ? 0x5ee7ff : 0xff4d7a);
      return g;
    }
  };

  /* ---------- текстуры, нарисованные кодом ---------- */
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
  }
  function marble(base, vein, seed) {
    return canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      let s = seed * 9301 + 49297; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
      for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * .05})`; g.fillRect(rnd() * w, rnd() * h, 3, 3); }
      g.strokeStyle = vein; g.lineCap = 'round';
      for (let k = 0; k < 5; k++) {
        g.lineWidth = .6 + rnd() * 1.8; g.globalAlpha = .25 + rnd() * .35;
        g.beginPath(); let x = rnd() * w, y = 0; g.moveTo(x, y);
        while (y < h) { x += (rnd() - .5) * 40; y += 10 + rnd() * 20; g.lineTo(x, y); }
        g.stroke();
      }
      g.globalAlpha = 1;
    });
  }
  function glowTex() {
    return canvasTex(64, 64, (g) => {
      const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.5)'); r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    });
  }
  let GLOW = null;
  const glowMats = {};
  function glowMat(color, op) {
    const k = color + '_' + op;
    if (!glowMats[k]) glowMats[k] = new T.SpriteMaterial({ map: GLOW || (GLOW = glowTex()), color, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false });
    return glowMats[k];
  }
  function sakuraBranch(g, x, y, len, ang, scale) {
    g.save(); g.translate(x, y); g.rotate(ang); g.scale(scale, scale);
    g.strokeStyle = '#3a2430'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(len * .3, -20, len * .6, 20, len, -10); g.stroke();
    g.lineWidth = 3;
    for (let i = 1; i < 6; i++) { const bx = len * i / 6; g.beginPath(); g.moveTo(bx, 0); g.lineTo(bx + 30, (i % 2 ? -1 : 1) * 30); g.stroke(); }
    for (let i = 0; i < 16; i++) {
      const fx = len * Math.random(), fy = (Math.random() - .5) * 60;
      for (let p = 0; p < 5; p++) {
        const a = p / 5 * Math.PI * 2;
        g.fillStyle = ['#ffc1d6', '#ffd7e5', '#ff9fc0'][p % 3];
        g.beginPath(); g.ellipse(fx + Math.cos(a) * 7, fy + Math.sin(a) * 7, 7, 4.5, a, 0, 7); g.fill();
      }
      g.fillStyle = '#ffe28a'; g.beginPath(); g.arc(fx, fy, 2.5, 0, 7); g.fill();
    }
    g.restore();
  }
  function frameSideTex() {
    return canvasTex(1024, 64, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a2347'); gr.addColorStop(1, '#1e1226');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#d9a94a'; g.lineWidth = 2; g.strokeRect(4, 4, w - 8, h - 8);
      g.save(); g.scale(1, .45); sakuraBranch(g, 40, 70, 330, 0, .9); sakuraBranch(g, w - 40, 70, 330, Math.PI, .9); g.restore();
      g.strokeStyle = '#e8bb5a'; g.lineWidth = 3;
      g.beginPath(); g.arc(w / 2, h / 2, 18, .9, 5.4); g.stroke();
      g.beginPath(); g.arc(w / 2 + 8, h / 2 - 3, 15, 1.4, 4.9); g.stroke();
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * 22, h / 2 + Math.sin(a) * 22); g.lineTo(w / 2 + Math.cos(a) * 28, h / 2 + Math.sin(a) * 28); g.stroke(); }
    });
  }
  function frameTopTex() {
    return canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#2a1834'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(160,110,200,${Math.random() * .08})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      g.strokeStyle = '#d9a94a'; g.lineWidth = 4; g.strokeRect(14, 14, w - 28, h - 28);
      g.lineWidth = 2; g.strokeRect(24, 24, w - 48, h - 48);
    });
  }
  function skyTex() {
    return canvasTex(1024, 768, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#1b1030'); gr.addColorStop(.55, '#3b2150'); gr.addColorStop(1, '#170d22');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .7})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h * .6, Math.random() * 1.4, 0, 7); g.fill(); }
      const mx = w * .72, my = h * .24;
      const halo = g.createRadialGradient(mx, my, 40, mx, my, 220); halo.addColorStop(0, 'rgba(255,230,200,.45)'); halo.addColorStop(1, 'rgba(255,230,200,0)');
      g.fillStyle = halo; g.fillRect(0, 0, w, h);
      const mg = g.createRadialGradient(mx - 20, my - 20, 10, mx, my, 95); mg.addColorStop(0, '#fff6e6'); mg.addColorStop(1, '#f0d2b0');
      g.fillStyle = mg; g.beginPath(); g.arc(mx, my, 92, 0, 7); g.fill();
      g.fillStyle = 'rgba(200,160,140,.25)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(mx + (Math.random() - .5) * 110, my + (Math.random() - .5) * 110, 8 + Math.random() * 14, 0, 7); g.fill(); }
      sakuraBranch(g, -10, 90, 420, .25, 1.3);
      sakuraBranch(g, w + 10, 40, 300, Math.PI - .3, 1);
      g.fillStyle = 'rgba(255,200,120,.9)'; g.beginPath(); g.arc(w * .93, h * .5, 14, 0, 7); g.fill();
      const lg = g.createRadialGradient(w * .93, h * .5, 5, w * .93, h * .5, 70); lg.addColorStop(0, 'rgba(255,190,110,.5)'); lg.addColorStop(1, 'rgba(255,190,110,0)');
      g.fillStyle = lg; g.fillRect(0, 0, w, h);
    });
  }
  function petalTex() {
    return canvasTex(32, 32, (g) => { g.fillStyle = '#ffc6da'; g.beginPath(); g.ellipse(16, 16, 12, 7, .6, 0, 7); g.fill(); g.fillStyle = '#ff9fc0'; g.beginPath(); g.ellipse(13, 14, 4, 2, .6, 0, 7); g.fill(); });
  }
  function starShape() {
    const s = new T.Shape();
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, r = i % 2 ? .1 : .24; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    return s;
  }

  /* ---------- сцена ---------- */
  let R = null, scene, camera, world, boardGroup, piecesGroup, hlGroup, fxGroup, raycaster, groundPlane, petals, petalData;
  let bvRef = null, pieces = new Map(), orient = 'w', tweens = [], parts = [], shake = 0, lastT = 0, intro = 0, running = false;
  const sqPos = (sq) => { const f = sq & 7, r = sq >> 3; return orient === 'w' ? { x: f - 3.5, z: r - 3.5 } : { x: 3.5 - f, z: 3.5 - r }; };

  function init() {
    R = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(global.devicePixelRatio || 1, 2));
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = .92;
    R.domElement.className = 'b3d';
    scene = new T.Scene();
    scene.background = skyTex();
    scene.fog = new T.Fog(0x1e1230, 24, 44);
    camera = new T.PerspectiveCamera(36, 1, .1, 100);
    scene.add(new T.HemisphereLight(0xffe9f5, 0x2a1640, .45));
    const sun = new T.DirectionalLight(0xfff0e0, 1.15); sun.position.set(4, 11, 7); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 }); sun.shadow.bias = -.0015; sun.shadow.normalBias = .02;
    scene.add(sun);
    const rim = new T.PointLight(0xa36bff, .9, 22); rim.position.set(-3, 4, -7); scene.add(rim);
    const warm = new T.PointLight(0xffb070, .5, 16); warm.position.set(6, 3, 2); scene.add(warm);
    world = new T.Group(); scene.add(world);
    // стол
    const table = mesh(new T.CircleGeometry(10.5, 64), M(0x0e0814, { roughness: .95 }), 0, -.56, 0); table.rotation.x = -Math.PI / 2; table.castShadow = false; world.add(table);
    // доска
    boardGroup = new T.Group(); world.add(boardGroup);
    const side = frameSideTex(), top = frameTopTex(), dark = M(0x241530, { roughness: .6 });
    const sideM = new T.MeshStandardMaterial({ map: side, roughness: .5 });
    const frame = mesh(new T.BoxGeometry(9.5, .5, 9.5), [sideM, sideM, new T.MeshStandardMaterial({ map: top, roughness: .45 }), dark, sideM, sideM], 0, -.3, 0);
    boardGroup.add(frame);
    const L = [marble('#f1e7ec', '#b9a2b4', 1), marble('#efe3ea', '#c7aebf', 2)], D = [marble('#4b3358', '#9c82b2', 3), marble('#523a60', '#b49ccb', 4)];
    const sqGeo = new T.BoxGeometry(1, .1, 1);
    for (let sq = 0; sq < 64; sq++) {
      const light = ((sq >> 3) + (sq & 7)) % 2 === 0;
      const m = new T.Mesh(sqGeo, new T.MeshStandardMaterial({ map: (light ? L : D)[sq % 2], roughness: .18, metalness: .05 }));
      m.receiveShadow = true; m.userData.sq = sq; m.position.y = -.05;
      boardGroup.add(m); m.name = 'sq' + sq;
    }
    const inlay = mesh(new T.BoxGeometry(8.16, .06, 8.16), GOLD(0xd9a94a), 0, -.07, 0); inlay.castShadow = false; boardGroup.add(inlay);
    piecesGroup = new T.Group(); world.add(piecesGroup);
    hlGroup = new T.Group(); world.add(hlGroup);
    fxGroup = new T.Group(); world.add(fxGroup);
    raycaster = new T.Raycaster();
    groundPlane = new T.Plane(new T.Vector3(0, 1, 0), 0);
    // лепестки сакуры
    const N = 70, pos = new Float32Array(N * 3); petalData = [];
    for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - .5) * 16; pos[i * 3 + 1] = Math.random() * 8; pos[i * 3 + 2] = (Math.random() - .5) * 14; petalData.push({ v: .25 + Math.random() * .35, ph: Math.random() * 6 }); }
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(pos, 3));
    petals = new T.Points(pg, new T.PointsMaterial({ map: petalTex(), size: .22, transparent: true, depthWrite: false, opacity: .95 }));
    scene.add(petals);
    R.domElement.addEventListener('pointerdown', onTap);
  }

  function layoutSquares() {
    boardGroup.children.forEach(m => { if (m.userData.sq !== undefined) { const p = sqPos(m.userData.sq); m.position.x = p.x; m.position.z = p.z; } });
  }

  function resize() {
    if (!bvRef) return;
    const c = R.domElement, w = c.clientWidth || 300, h = c.clientHeight || 300;
    if (c.width !== Math.round(w * R.getPixelRatio()) || c.height !== Math.round(h * R.getPixelRatio())) R.setSize(w, h, false);
    camera.aspect = w / h;
    // камера: доска целиком влезает по ширине
    const dist = Math.max(12.6, (camera.aspect < 1.1 ? 16 : 16.8) / camera.aspect);
    const up = camera.aspect < 1.1 ? .72 : .6; camera.position.set(0, dist * up, dist * Math.sqrt(1 - up * up) + .4);
    camera.lookAt(0, .35, .55);
    camera.updateProjectionMatrix();
  }

  /* ---------- синхронизация с BoardView ---------- */
  const codeAt = (ch, sq) => ch.board[sq] || null;
  function makePiece(code) {
    const t = code === code.toUpperCase() ? 'w' : 'b';
    const g = BUILD[code.toLowerCase()](PAL[t], t);
    g.userData.code = code;
    g.scale.setScalar(1.18); g.userData.s = 1.18;
    g.traverse(o => { if (o.isMesh) o.userData.pieceRoot = g; });
    return g;
  }
  function place(g, sq) { const p = sqPos(sq); g.position.set(p.x, 0, p.z); g.userData.sq = sq; }

  function sync(bv) {
    if (!Board3D.on || !bv || !bv.chess || !bv.el.isConnected) return;
    if (!R) init();
    const reorient = orient !== (bv.opts.orientation || 'w');
    if (bvRef !== bv || R.domElement.parentNode !== bv.el) {
      bvRef = bv; bv.el.appendChild(R.domElement); pieces.forEach(g => piecesGroup.remove(g)); pieces = new Map(); intro = 1;
    }
    if (reorient) { orient = bv.opts.orientation || 'w'; layoutSquares(); pieces.forEach((g, sq) => place(g, sq)); }
    else if (!boardGroup.userData.laid) { layoutSquares(); boardGroup.userData.laid = 1; }
    const ch = bv.chess;
    // разница между тем, что на доске, и новой позицией
    const removed = [], added = [];
    for (let sq = 0; sq < 64; sq++) {
      const cur = pieces.get(sq), want = codeAt(ch, sq);
      if (cur && cur.userData.code !== want) removed.push(sq);
      if (want && (!cur || cur.userData.code !== want)) added.push(sq);
    }
    const anim = !bv.noAnim && removed.length + added.length <= 6 && pieces.size > 0;
    const pool = new Map(); removed.forEach(sq => { pool.set(sq, pieces.get(sq)); pieces.delete(sq); });
    const moves = [];
    for (const to of added) {
      const want = codeAt(ch, to);
      let from = null;
      if (bv.last && bv.last[1] === to && pool.has(bv.last[0]) && (pool.get(bv.last[0]).userData.code === want || pool.get(bv.last[0]).userData.code.toLowerCase() === 'p')) from = bv.last[0];
      if (from === null) for (const [s, g] of pool) if (g.userData.code === want && s !== to) { from = s; break; }
      if (from !== null && anim) {
        const g = pool.get(from); pool.delete(from);
        if (g.userData.code !== want) { // превращение пешки
          piecesGroup.remove(g); const ng = makePiece(want); place(ng, from); piecesGroup.add(ng); pieces.set(to, ng); moves.push([ng, from, to, true]);
        } else { pieces.set(to, g); moves.push([g, from, to, false]); }
      } else {
        const g = makePiece(want); place(g, to); piecesGroup.add(g); pieces.set(to, g);
        if (anim) spawnFx(g);
      }
    }
    for (const [sq, g] of pool) { if (anim) captureFx(g); else piecesGroup.remove(g); }
    for (const [g, from, to, promo] of moves) moveFx(g, from, to, promo, bv);
    highlights(bv);
    if (anim && ch.inCheck()) {
      const ks = ch.kingSq(ch.turn); const mate = !ch.moves().length;
      setTimeout(() => checkFx(ks, mate), 420);
    }
    bv.noAnim = false;
    start();
  }

  /* ---------- подсветки ---------- */
  const hlMats = {};
  const HM = (c, op) => hlMats[c + '_' + op] || (hlMats[c + '_' + op] = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: op, depthWrite: false, blending: T.AdditiveBlending }));
  function hlPlane(sq, color, op, y) {
    const m = new T.Mesh(G('hlp', () => new T.PlaneGeometry(.96, .96)), HM(color, op)); m.rotation.x = -Math.PI / 2;
    const p = sqPos(sq); m.position.set(p.x, y || .006, p.z); hlGroup.add(m); return m;
  }
  function hlRing(sq, color, op, r1, r2, y) {
    const m = new T.Mesh(G('ring' + r1 + r2, () => new T.RingGeometry(r1, r2, 40)), HM(color, op)); m.rotation.x = -Math.PI / 2;
    const p = sqPos(sq); m.position.set(p.x, y || .012, p.z); hlGroup.add(m); return m;
  }
  function highlights(bv) {
    while (hlGroup.children.length) hlGroup.remove(hlGroup.children[0]);
    const ch = bv.chess;
    pieces.forEach(g => { g.userData.sel = false; g.userData.danger = false; });
    if (bv.last) bv.last.forEach(sq => hlPlane(sq, 0xff7eb6, .28));
    if (bv.hint) bv.hint.forEach(sq => { const m = hlPlane(sq, 0x5ee7ff, .45, .008); m.userData.pulse = 1; });
    (bv.marks || []).forEach(sq => hlRing(sq, 0xff7eb6, .9, .36, .44));
    if (bv.selected !== null && bv.selected !== undefined) {
      const r = hlRing(bv.selected, 0x7df9ff, .95, .4, .47); r.userData.spin = 1;
      const pil = new T.Mesh(G('pillar', () => new T.CylinderGeometry(.42, .42, 1.6, 24, 1, true)), new T.MeshBasicMaterial({ color: 0x7df9ff, transparent: true, opacity: .1, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
      const p = sqPos(bv.selected); pil.position.set(p.x, .8, p.z); hlGroup.add(pil);
      const g = pieces.get(bv.selected); if (g) g.userData.sel = true;
      for (const m of ch.moves({ square: bv.selected })) {
        if (ch.board[m.to]) hlRing(m.to, 0xff5d8f, .8, .38, .46);
        else { const d = new T.Mesh(G('dot', () => new T.CircleGeometry(.12, 24)), HM(0x7df9ff, .75)); d.rotation.x = -Math.PI / 2; const q = sqPos(m.to); d.position.set(q.x, .012, q.z); d.userData.pulse = 1; hlGroup.add(d); }
      }
    }
    if (bv.dotsFor) {
      const s = Chess.sqIndex(bv.dotsFor), c2 = ch.clone(); c2.turn = Chess.colorOf(c2.board[s] || 'P');
      for (const m of c2.moves({ square: s })) hlRing(m.to, 0x7df9ff, .6, .1, .16);
    }
    if (ch.inCheck()) { const r = hlRing(ch.kingSq(ch.turn), 0xff2d55, .95, .3, .48); r.userData.pulse = 2; }
    if (bv._danger) bv._danger(ch).forEach(sq => { const r = hlRing(sq, 0xff2d55, .55, .4, .46); r.userData.pulse = 2; });
    if (bv.stars) bv.stars.forEach(sq => {
      const st = new T.Mesh(G('star', () => new T.ExtrudeGeometry(starShape(), { depth: .05, bevelEnabled: true, bevelSize: .015, bevelThickness: .015, bevelSegments: 1 })), M(0xffd54a, { emissive: 0xffb020, emissiveIntensity: .7, metalness: .6, roughness: .3 }));
      const p = sqPos(sq); st.position.set(p.x, .45, p.z); st.userData.star = 1; st.castShadow = true; hlGroup.add(st);
      const gl = new T.Sprite(glowMat(0xffd54a, .55)); gl.position.set(p.x, .45, p.z); gl.scale.setScalar(.9); hlGroup.add(gl);
    });
    (bv.arrows || []).forEach(a => arrow(a));
  }
  function arrow(a) {
    const from = typeof a[0] === 'string' ? Chess.sqIndex(a[0]) : a[0];
    const to = typeof a[1] === 'string' ? Chess.sqIndex(a[1]) : a[1];
    if (isNaN(from) || isNaN(to)) return;
    const A = sqPos(from), B = sqPos(to);
    const dx = B.x - A.x, dz = B.z - A.z, len = Math.hypot(dx, dz);
    const s = new T.Shape(); const w = .09, hw = .24, hl = .38, L = len - .1;
    s.moveTo(0, -w); s.lineTo(L - hl, -w); s.lineTo(L - hl, -hw); s.lineTo(L, 0); s.lineTo(L - hl, hw); s.lineTo(L - hl, w); s.lineTo(0, w); s.lineTo(0, -w);
    let col = 0xff5aa0;
    if (a[2]) { try { col = new T.Color().setStyle(String(a[2]).replace(/rgba\(([^,]+),([^,]+),([^,]+),[^)]*\)/, 'rgb($1,$2,$3)')).getHex(); } catch (e) { } }
    const m = new T.Mesh(new T.ShapeGeometry(s), HM(col, .7));
    m.rotation.x = -Math.PI / 2; m.rotation.z = Math.atan2(-dz, dx);
    m.position.set(A.x, .03, A.z); hlGroup.add(m);
  }

  /* ---------- эффекты ---------- */
  function tween(ms, step, done) { tweens.push({ t0: performance.now(), ms, step, done }); start(); }
  const ease = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  function burst(x, y, z, color, n, speed, life, size) {
    const N = n || 30, pos = new Float32Array(N * 3), vel = [];
    for (let i = 0; i < N; i++) {
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z;
      const a = Math.random() * Math.PI * 2, e = Math.random() * Math.PI * .5, s = (speed || 3) * (.4 + Math.random() * .6);
      vel.push([Math.cos(a) * Math.cos(e) * s, Math.sin(e) * s + 1, Math.sin(a) * Math.cos(e) * s]);
    }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3));
    const m = new T.PointsMaterial({ map: GLOW || (GLOW = glowTex()), color, size: size || .22, transparent: true, depthWrite: false, blending: T.AdditiveBlending });
    const P = new T.Points(g, m); fxGroup.add(P);
    parts.push({ P, vel, t: 0, life: life || 1.1 });
    start();
  }
  function wave(x, z, color, r) {
    const m = new T.Mesh(G('wave', () => new T.RingGeometry(.3, .38, 48)), new T.MeshBasicMaterial({ color, transparent: true, opacity: .9, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, .03, z); fxGroup.add(m);
    tween(650, k => { m.scale.setScalar(1 + k * (r || 2.4)); m.material.opacity = .9 * (1 - k); }, () => fxGroup.remove(m));
  }
  function word(text, x, y, z, big) {
    if (!bvRef) return;
    const v = new T.Vector3(x, y, z); world.localToWorld(v); v.project(camera);
    const rc = R.domElement.getBoundingClientRect();
    const sx = rc.left + (v.x + 1) / 2 * rc.width, sy = rc.top + (1 - v.y) / 2 * rc.height;
    if (bvRef._fx) bvRef._fx(`<b class="spell-word${big ? ' big' : ''}" style="left:${sx}px;top:${sy}px">${text}</b>`, big ? 2400 : 1300);
  }
  function teamColor(g) { return g.userData.code === g.userData.code.toUpperCase() ? 0xffd27a : 0xb48cff; }
  function moveFx(g, from, to, promo, bv) {
    const A = sqPos(from), B = sqPos(to);
    const knight = g.userData.code.toLowerCase() === 'n';
    const h = knight ? 1.2 : .45 + Math.hypot(B.x - A.x, B.z - A.z) * .06;
    const col = teamColor(g);
    g.userData.moving = true;
    let lastTrail = 0;
    tween(knight ? 520 : 420, k => {
      const e = ease(k);
      g.position.set(A.x + (B.x - A.x) * e, Math.sin(Math.PI * k) * h, A.z + (B.z - A.z) * e);
      g.rotation.y = Math.sin(Math.PI * k) * (knight ? .6 : .2);
      if (k - lastTrail > .12) { lastTrail = k; burst(g.position.x, g.position.y + .3, g.position.z, col, 5, .5, .6, .16); }
    }, () => {
      g.userData.moving = false; g.position.set(B.x, 0, B.z); g.rotation.y = 0; g.userData.sq = to;
      wave(B.x, B.z, col, 1.6); shake = Math.max(shake, .08);
      squash(g);
      if (promo) promoFx(g, B);
      const code = g.userData.code.toLowerCase();
      if (code === 'k' && Math.abs((to & 7) - (from & 7)) === 2) castleFx(B);
    });
  }
  function squash(g) { const b = g.userData.s || 1; tween(260, k => { const s = Math.sin(Math.PI * k) * .14; g.scale.set(b * (1 + s), b * (1 - s), b * (1 + s)); }, () => g.scale.setScalar(b)); }
  function spawnFx(g) {
    const p = g.position; g.scale.setScalar(.01);
    burst(p.x, .4, p.z, teamColor(g), 26, 2, .9);
    tween(420, k => g.scale.setScalar(Math.max(.01, ease(k)) * (g.userData.s || 1)));
  }
  function captureFx(g) {
    const p = g.position.clone(), col = teamColor(g);
    burst(p.x, .5, p.z, col, 46, 3.6, 1.2, .26);
    burst(p.x, .5, p.z, 0xffffff, 18, 2.2, .7, .18);
    word(['БАМ!', 'ВЖУХ!', 'ХЛОП!', 'КРИТ!'][Math.floor(Math.random() * 4)], p.x, 1.2, p.z);
    shake = Math.max(shake, .22);
    const spinDir = Math.random() < .5 ? -1 : 1;
    tween(750, k => {
      g.position.set(p.x + spinDir * k * 1.2, Math.sin(Math.PI * Math.min(1, k * 1.2)) * 1.6 + k * .4, p.z - k * .6);
      g.rotation.set(k * 4, k * 6 * spinDir, k * 2); g.scale.setScalar(Math.max(.01, 1 - k) * (g.userData.s || 1));
    }, () => piecesGroup.remove(g));
  }
  function promoFx(g, B) {
    const pil = new T.Mesh(G('promoPil', () => new T.CylinderGeometry(.35, .5, 6, 24, 1, true)), new T.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: .55, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
    pil.position.set(B.x, 3, B.z); fxGroup.add(pil);
    tween(1200, k => { pil.material.opacity = .55 * (1 - k); pil.scale.set(1 + k, 1, 1 + k); }, () => fxGroup.remove(pil));
    burst(B.x, .8, B.z, 0xffe08a, 50, 3, 1.4);
    word('ПРЕВРАЩЕНИЕ!', B.x, 1.8, B.z);
  }
  function castleFx(B) {
    for (let i = 0; i < 3; i++) setTimeout(() => wave(B.x, B.z, 0x7df9ff, 3), i * 160);
    burst(B.x, .6, B.z, 0x7df9ff, 36, 2.4, 1.1);
    word('РОКИРОВКА!', B.x, 1.6, B.z);
  }
  function checkFx(ks, mate) {
    const K = sqPos(ks), g = pieces.get(ks);
    // молния с неба
    const pts = []; let x = K.x + (Math.random() - .5) * 2, z = K.z - 1;
    for (let y = 9; y > 1.2; y -= .7) { pts.push(new T.Vector3(x, y, z)); x += (K.x - x) * .25 + (Math.random() - .5) * .6; z += (K.z - z) * .25 + (Math.random() - .5) * .4; }
    pts.push(new T.Vector3(K.x, 1.3, K.z));
    const bolt = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: mate ? 0xffd54a : 0xff4d6d, transparent: true, opacity: 1, blending: T.AdditiveBlending }));
    fxGroup.add(bolt);
    const flash = new T.PointLight(mate ? 0xffd54a : 0xff2d55, 4, 8); flash.position.set(K.x, 2, K.z); fxGroup.add(flash);
    tween(500, k => { bolt.material.opacity = 1 - k; flash.intensity = 4 * (1 - k); }, () => { fxGroup.remove(bolt); fxGroup.remove(flash); });
    burst(K.x, 1.2, K.z, mate ? 0xffd54a : 0xff2d55, mate ? 90 : 40, mate ? 4.5 : 2.6, mate ? 1.8 : 1, .26);
    shake = Math.max(shake, mate ? .5 : .25);
    word(mate ? 'МАТ!' : 'ШАХ!', K.x, 2, K.z, mate);
    if (mate && g) {
      setTimeout(() => tween(900, k => { g.rotation.z = ease(k) * 1.45; g.position.y = Math.sin(Math.PI * k) * .3; }), 500);
      for (let i = 0; i < 4; i++) setTimeout(() => wave(K.x, K.z, 0xffd54a, 4), 300 + i * 200);
    }
  }

  /* ---------- нажатия ---------- */
  function onTap(e) {
    e.stopPropagation();
    if (!bvRef) return;
    const rc = R.domElement.getBoundingClientRect();
    const ndc = new T.Vector2((e.clientX - rc.left) / rc.width * 2 - 1, -(e.clientY - rc.top) / rc.height * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    let sq = null;
    const hit = raycaster.intersectObjects(piecesGroup.children, true)[0];
    if (hit) { let o = hit.object; while (o && !o.userData.code) o = o.parent; if (o) sq = o.userData.sq; }
    if (sq === null) {
      const p = new T.Vector3(); if (raycaster.ray.intersectPlane(groundPlane, p)) {
        const fx = Math.floor(p.x + 4), fz = Math.floor(p.z + 4);
        if (fx >= 0 && fx < 8 && fz >= 0 && fz < 8) sq = orient === 'w' ? fz * 8 + fx : (7 - fz) * 8 + (7 - fx);
        wave(p.x, p.z, 0x7df9ff, .6);
      }
    }
    if (sq !== null && bvRef.tapSquare) bvRef.tapSquare(sq);
  }

  /* ---------- цикл отрисовки ---------- */
  function start() { if (!running) { running = true; lastT = performance.now(); requestAnimationFrame(frame); } }
  function frame(now) {
    if (!Board3D.on || !bvRef || !R.domElement.isConnected) { running = false; return; }
    const dt = Math.min(.05, (now - lastT) / 1000); lastT = now;
    resize();
    // твины
    for (let i = tweens.length - 1; i >= 0; i--) {
      const tw = tweens[i], k = Math.min(1, (now - tw.t0) / tw.ms);
      tw.step(k); if (k >= 1) { tweens.splice(i, 1); tw.done && tw.done(); }
    }
    // частицы
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i]; p.t += dt; const a = p.P.geometry.attributes.position;
      for (let j = 0; j < p.vel.length; j++) { const v = p.vel[j]; v[1] -= 4.5 * dt; a.array[j * 3] += v[0] * dt; a.array[j * 3 + 1] += v[1] * dt; a.array[j * 3 + 2] += v[2] * dt; }
      a.needsUpdate = true; p.P.material.opacity = Math.max(0, 1 - p.t / p.life);
      if (p.t >= p.life) { fxGroup.remove(p.P); p.P.geometry.dispose(); p.P.material.dispose(); parts.splice(i, 1); }
    }
    const t = now / 1000;
    // выбранная фигура парит, опасные дрожат, фонари мерцают
    pieces.forEach(g => {
      if (g.userData.moving) return;
      if (g.userData.sel) { g.position.y = .18 + Math.sin(t * 4) * .06; g.rotation.y = Math.sin(t * 2) * .25; }
      else if (g.position.y !== 0 && !g.userData.dead) { g.position.y *= .8; if (Math.abs(g.position.y) < .002) g.position.y = 0; g.rotation.y *= .8; }
      if (g.userData.glow) g.userData.glow.material.opacity = .6 + Math.sin(t * 6 + g.position.x) * .12;
    });
    hlGroup.children.forEach(m => {
      if (m.userData.spin) m.rotation.z = t * 1.5;
      if (m.userData.pulse) m.material.opacity = (m.userData.pulse === 2 ? .45 : .35) + Math.sin(t * 5) * .25;
      if (m.userData.star) { m.rotation.y = t * 2; m.position.y = .45 + Math.sin(t * 3 + m.position.x) * .08; }
    });
    // лепестки
    const pa = petals.geometry.attributes.position;
    for (let i = 0; i < petalData.length; i++) {
      const d = petalData[i];
      pa.array[i * 3 + 1] -= d.v * dt; pa.array[i * 3] += Math.sin(t + d.ph) * .3 * dt + .12 * dt; pa.array[i * 3 + 2] += Math.cos(t * .7 + d.ph) * .2 * dt;
      if (pa.array[i * 3 + 1] < -.4) { pa.array[i * 3 + 1] = 7 + Math.random() * 2; pa.array[i * 3] = (Math.random() - .5) * 16; }
    }
    pa.needsUpdate = true;
    // камера: плавный заезд и лёгкое покачивание
    const base = camera.position.clone();
    if (intro > 0) { intro = Math.max(0, intro - dt * .9); const k = ease(intro); camera.position.y += k * 6; camera.position.z += k * 3; camera.lookAt(0, .35, .55); }
    camera.position.x += Math.sin(t * .3) * .12;
    if (shake > 0) { camera.position.x += (Math.random() - .5) * shake; camera.position.y += (Math.random() - .5) * shake; shake = Math.max(0, shake - dt * 1.2); }
    R.render(scene, camera);
    camera.position.copy(base);
    requestAnimationFrame(frame);
  }

  /* ---------- внешнее API ---------- */
  Board3D.setOn = function (on) {
    Board3D.on = !!on;
    document.body.classList.toggle('real3d', Board3D.on);
    if (!Board3D.on && R && R.domElement.parentNode) R.domElement.parentNode.removeChild(R.domElement);
    if (!Board3D.on) { bvRef = null; }
    if (Board3D.on && global.__bv && global.__bv.chess) global.__bv.render();
  };
  Board3D.sync = sync;
  Board3D._debug = () => ({ cam: camera && camera.position.toArray(), bg: !!scene.background });
  Board3D._bv = () => bvRef;
  Board3D._settle = () => { intro = 0; };
  Board3D._shot = (x, y, z, lx, ly, lz) => { camera.position.set(x, y, z); camera.lookAt(lx, ly, lz); R.render(scene, camera); return R.domElement.toDataURL(); };
  Board3D.flash = function (bv, sq, kind) {
    if (!Board3D.on || bv !== bvRef || !R) return false;
    const p = sqPos(sq), good = kind === 'good';
    const m = hlPlane(sq, good ? 0x5cff9d : 0xff2d55, .7, .02);
    tween(600, k => { m.material = HM(good ? 0x5cff9d : 0xff2d55, .7 * (1 - k)); }, () => hlGroup.remove(m));
    burst(p.x, .3, p.z, good ? 0x5cff9d : 0xff2d55, good ? 30 : 16, 2, .8);
    if (!good) shake = Math.max(shake, .2);
    return true;
  };
  // экранный прямоугольник клетки (для надписей и частиц из app.js)
  Board3D.rect = function (bv, sq) {
    if (!Board3D.on || !R || bv !== bvRef) return null;
    const p = sqPos(sq), v = new T.Vector3(p.x, .4, p.z); v.project(camera);
    const rc = R.domElement.getBoundingClientRect(), w = rc.width / 10;
    const x = rc.left + (v.x + 1) / 2 * rc.width, y = rc.top + (1 - v.y) / 2 * rc.height;
    return { left: x - w / 2, top: y - w / 2, width: w, height: w };
  };
})(window);
