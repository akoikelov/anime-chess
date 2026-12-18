/* Настоящий 3D-режим (WebGL, three.js): мраморная доска, фигурки-статуэтки, свет, тени и эффекты.
   Логика игры остаётся в BoardView — здесь только отрисовка и нажатия. */
(function (global) {
  const T = global.THREE;
  const Board3D = global.Board3D = { on: false, supported: !!T, setOn() { }, sync() { }, rect() { return null; } };
  if (!T) return;

  /* ---------- общие материалы ---------- */
  // «Манас»: белые — Манас и его дружина (белый войлок, красный, синий, золото); чёрные — враги из эпоса
  const PAL = {
    w: { main: 0xf3ecdf, red: 0xc8323c, blue: 0x2f6fb8, gold: 0xd9a94a, hair: 0x2a1a12, horse: 0xf7f4ee, mane: 0xe9e2d6, eye: 0x3a2416, glow: 0xffc76b, metal: 0xdedad2, baseCol: 0xe6dccb },
    b: { main: 0x15111c, red: 0x7a1424, blue: 0x2a1f4a, gold: 0xb98a3a, hair: 0x0e0a0c, horse: 0x1a1418, mane: 0x070506, eye: 0xff3a2a, glow: 0xff6a3a, metal: 0x2a2632, baseCol: 0x141018 }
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
    g.add(mesh(G('base', () => lathe([[0, 0], [.38, 0], [.4, .04], [.38, .09], [.33, .11], [.3, .14], [0, .14]], 36)), M(P.baseCol)));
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
    // пешка: чоро в ак-калпаке с копьём / калмак-жоокер в железном шлеме
    p(P, t) {
      const g = new T.Group(); base(g, P);
      g.add(mesh(G('chap', () => lathe([[0, .12], [.26, .12], [.25, .2], [.19, .38], [.15, .5], [0, .52]])), M(P.main)));
      const belt = mesh(G('pbelt', () => new T.TorusGeometry(.18, .022, 8, 24)), M(P.red), 0, .36, 0); belt.rotation.x = Math.PI / 2; g.add(belt);
      g.add(mesh(G('buck', () => new T.BoxGeometry(.06, .05, .02)), GOLD(P.gold), 0, .36, .185));
      head(g, P, .66, .17, P.hair, { eyes: t === 'w' ? { color: P.eye } : { angry: true, color: P.eye, glow: true } });
      if (t === 'w') {
        // ак-калпак: белый, с чёрным отворотом
        const k = mesh(G('kalp', () => lathe([[0, 0], [.175, 0], [.15, .1], [.1, .19], [.04, .24], [0, .25]], 20)), M(0xfbf8f2, { roughness: .8 }), 0, .76, -.01); g.add(k);
        const brim = mesh(G('kbrim', () => new T.TorusGeometry(.172, .026, 8, 28)), M(0x1f1a1a, { roughness: .6 }), 0, .77, -.01); brim.rotation.x = Math.PI / 2; g.add(brim);
        g.add(mesh(G('ktas', () => new T.SphereGeometry(.025, 8, 6)), M(P.red), 0, 1.01, -.01));
      } else {
        const hel = mesh(G('phel', () => new T.ConeGeometry(.2, .3, 16)), M(P.metal, { metalness: .6, roughness: .35 }), 0, .86, 0); g.add(hel);
        const rim = mesh(G('prim', () => new T.TorusGeometry(.19, .025, 8, 24)), GOLD(P.gold), 0, .73, 0); rim.rotation.x = Math.PI / 2; g.add(rim);
        g.add(mesh(G('ptuft', () => new T.ConeGeometry(.04, .14, 8)), M(P.red), 0, 1.06, 0));
      }
      // копьё
      g.add(mesh(G('spear', () => new T.CylinderGeometry(.014, .014, 1.0, 6)), M(0x6b4a2b), .24, .6, .06));
      g.add(mesh(G('spt', () => new T.ConeGeometry(.035, .14, 8)), M(P.metal, { metalness: .8, roughness: .25 }), .24, 1.17, .06));
      g.add(mesh(G('spf', () => new T.SphereGeometry(.03, 8, 6)), M(P.red), .24, 1.08, .06));
      return g;
    },
    // конь: Ак-Кула (белый конь под красным чепраком) / Алгара (вороной)
    n(P, t) {
      const g = new T.Group(); base(g, P);
      const coat = M(P.horse, { roughness: .45 });
      const body = mesh(G('hbody', () => new T.CapsuleGeometry(.17, .2, 8, 16)), coat, 0, .33, -.02); body.rotation.x = Math.PI / 2; g.add(body);
      const cloth = mesh(G('hcloth', () => new T.CylinderGeometry(.19, .19, .2, 20, 1, true, -Math.PI / 2, Math.PI)), M(P.red, { side: T.DoubleSide }), 0, .38, -.02); cloth.rotation.z = Math.PI / 2; cloth.rotation.y = Math.PI / 2; g.add(cloth);
      const neck = mesh(G('hneck', () => new T.CylinderGeometry(.1, .15, .42, 16)), coat, 0, .62, .12); neck.rotation.x = .45; g.add(neck);
      const H = new T.Group(); H.position.set(0, .86, .2); H.rotation.x = .9; g.add(H);
      const hd = mesh(G('hhead', () => new T.CapsuleGeometry(.095, .2, 8, 16)), coat); H.add(hd);
      const muz = mesh(G('hmuz', () => new T.SphereGeometry(.1, 16, 12)), M(t === 'w' ? 0xe8ddd2 : 0x2a2028), 0, -.15, .01); muz.scale.set(.95, .8, 1); H.add(muz);
      for (const s of [-1, 1]) {
        const ear = mesh(G('hear', () => new T.ConeGeometry(.04, .12, 8)), coat, s * .06, .17, -.03); ear.rotation.z = -s * .2; H.add(ear);
        const ey = mesh(G('sph', () => new T.SphereGeometry(1, 28, 20)), M(t === 'w' ? 0x2a1a12 : P.eye, { emissive: t === 'w' ? 0 : P.eye, emissiveIntensity: .9 }), s * .09, .04, .05);
        ey.scale.set(.02, .032, .03); H.add(ey);
        const hl = mesh(G('sph', () => new T.SphereGeometry(1, 28, 20)), M(0xffffff, { emissive: 0xffffff, emissiveIntensity: .6 }), s * .097, .055, .06); hl.scale.setScalar(.009); H.add(hl);
      }
      const brid = mesh(G('hbrid', () => new T.TorusGeometry(.1, .014, 6, 20)), GOLD(P.gold), 0, -.08, 0); brid.rotation.x = Math.PI / 2; H.add(brid);
      for (let i = 0; i < 7; i++) {
        const c = mesh(G('hmane', () => new T.ConeGeometry(.05, .18, 8)), M(P.mane), 0, .98 - i * .075, .1 - i * .045);
        c.rotation.x = -1.6 + i * .05; g.add(c);
      }
      const tail = mesh(G('htail', () => new T.ConeGeometry(.07, .34, 10)), M(P.mane), 0, .3, -.3); tail.rotation.x = -2.5; g.add(tail);
      if (t === 'w') for (let i = 0; i < 3; i++) g.add(mesh(G('orn', () => new T.SphereGeometry(.022, 8, 6)), GOLD(P.gold), (i - 1) * .08, .5, .17));
      const hg = new T.Group(); hg.scale.setScalar(1.22); hg.position.y = -.03; g.children.slice(2).forEach(c => hg.add(c)); g.add(hg);
      return g;
    },
    // слон: мудрый Бакай (белая борода, тебетей, посох) / кара бакшы (шаман с рогатой шапкой)
    b(P, t) {
      const g = new T.Group(); base(g, P);
      g.add(mesh(G('brobe', () => lathe([[0, .12], [.3, .12], [.27, .3], [.2, .6], [.15, .76], [0, .78]])), M(P.main)));
      const sash = mesh(G('bsash', () => new T.TorusGeometry(.215, .025, 8, 28)), M(P.red), 0, .5, 0); sash.rotation.x = Math.PI / 2; g.add(sash);
      const hem = mesh(G('hem', () => new T.TorusGeometry(.29, .02, 8, 32)), GOLD(P.gold), 0, .16, 0); hem.rotation.x = Math.PI / 2; g.add(hem);
      for (let i = 0; i < 4; i++) { const o = mesh(G('bo', () => new T.TorusGeometry(.035, .01, 6, 12)), GOLD(P.gold), 0, .25 + i * .1, .24 - i * .028); o.rotation.x = -.2; g.add(o); }
      head(g, P, .92, .17, P.hair, { eyes: t === 'w' ? { closed: true } : { angry: true, color: P.eye, glow: true } });
      if (t === 'w') {
        const beard = mesh(G('beard', () => new T.ConeGeometry(.12, .3, 16)), M(0xf4f1ec, { roughness: .9 }), 0, .72, .1); beard.rotation.x = Math.PI + .25; g.add(beard);
        for (const s of [-1, 1]) { const m = mesh(G('must', () => new T.CapsuleGeometry(.018, .08, 4, 8)), M(0xf4f1ec, { roughness: .9 }), s * .055, .84, .16); m.rotation.z = s * 1.2; g.add(m); }
        // тебетей с меховой опушкой
        g.add(mesh(G('teb', () => new T.CylinderGeometry(.1, .16, .2, 4)), M(P.red, { roughness: .6 }), 0, 1.13, 0));
        const furb = mesh(G('tfur', () => new T.TorusGeometry(.16, .055, 10, 24)), M(0xd8c3a5, { roughness: 1 }), 0, 1.04, 0); furb.rotation.x = Math.PI / 2; g.add(furb);
        g.add(mesh(G('tbtop', () => new T.SphereGeometry(.03, 8, 6)), GOLD(P.gold), 0, 1.24, 0));
      } else {
        const hat = mesh(G('shat', () => new T.CylinderGeometry(.16, .17, .12, 20)), M(0x2a1820), 0, 1.06, 0); g.add(hat);
        for (const s of [-1, 1]) { const h = mesh(G('shorn', () => new T.TorusGeometry(.12, .025, 6, 14, Math.PI * .7)), M(0xd8c8a8), s * .14, 1.17, 0); h.rotation.z = s > 0 ? -.3 : Math.PI + .3; h.rotation.y = 0; g.add(h); }
        for (let i = 0; i < 5; i++) { const f = mesh(G('sfeat', () => new T.ConeGeometry(.025, .18, 6)), M(i % 2 ? P.red : 0x111111), (i - 2) * .05, 1.2, -.08); f.rotation.z = (i - 2) * .2; g.add(f); }
        const mask = mesh(G('smask', () => new T.BoxGeometry(.2, .03, .02)), M(P.red), 0, .99, .165); g.add(mask);
      }
      g.add(mesh(G('staff', () => new T.CylinderGeometry(.018, .022, 1.2, 8)), M(0x7a5532), .3, .7, .05));
      const orbC = t === 'w' ? 0x7fd0ff : P.eye;
      g.add(mesh(G('orb', () => new T.SphereGeometry(.06, 14, 12)), M(orbC, { emissive: orbC, emissiveIntensity: 1.1, roughness: .1 }), .3, 1.34, .05));
      const ring = mesh(G('bring', () => new T.TorusGeometry(.075, .014, 6, 18)), GOLD(P.gold), .3, 1.34, .05); g.add(ring);
      const hand = mesh(G('sph', () => new T.SphereGeometry(1, 28, 20)), M(SKIN), .27, .7, .12); hand.scale.setScalar(.05); g.add(hand);
      return g;
    },
    // ладья: боз үй (белая юрта с узором и түндүком) / тёмная крепость
    r(P, t) {
      const g = new T.Group(); base(g, P);
      if (t === 'w') {
        g.add(mesh(G('yw', () => new T.CylinderGeometry(.33, .34, .36, 28)), M(0xf7f2e8, { roughness: .9 }), 0, .32, 0));
        for (const y of [.2, .46]) { const b = mesh(G('yband', () => new T.TorusGeometry(.338, .022, 6, 36)), M(P.red), 0, y, 0); b.rotation.x = Math.PI / 2; g.add(b); }
        for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const o = mesh(G('yorn', () => new T.TorusGeometry(.035, .012, 6, 10, Math.PI * 1.3)), M(P.blue), Math.sin(a) * .342, .33, Math.cos(a) * .342); o.rotation.y = a; g.add(o); }
        const dome = mesh(G('ydome', () => new T.SphereGeometry(.35, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2)), M(0xf2ebde, { roughness: .9 }), 0, .5, 0); dome.scale.y = .72; g.add(dome);
        for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const r = mesh(G('yrib', () => new T.BoxGeometry(.012, .012, .3)), M(P.red), Math.sin(a) * .2, .66, Math.cos(a) * .2); r.rotation.y = a; r.rotation.x = .55; g.add(r); }
        const tun = mesh(G('ytun', () => new T.TorusGeometry(.08, .022, 8, 20)), GOLD(P.gold), 0, .75, 0); tun.rotation.x = Math.PI / 2; g.add(tun);
        for (let i = 0; i < 2; i++) { const c = mesh(G('ycross', () => new T.BoxGeometry(.16, .012, .012)), GOLD(P.gold), 0, .755, 0); c.rotation.y = i * Math.PI / 2; g.add(c); }
        g.add(mesh(G('ydoor', () => new T.BoxGeometry(.16, .24, .03)), M(P.red, { roughness: .5 }), 0, .26, .33));
        g.add(mesh(G('ydorn', () => new T.BoxGeometry(.1, .016, .01)), GOLD(P.gold), 0, .32, .348));
        const glow = new T.Sprite(glowMat(P.glow, .55)); glow.position.set(0, .8, 0); glow.scale.setScalar(.6); g.add(glow); g.userData.glow = glow;
      } else {
        g.add(mesh(G('ft', () => new T.CylinderGeometry(.27, .33, .62, 8)), M(P.main, { roughness: .7 }), 0, .44, 0));
        for (let i = 0; i < 3; i++) { const b = mesh(G('fb', () => new T.TorusGeometry(.3 - i * .02, .012, 4, 8)), M(0x15101a), 0, .22 + i * .18, 0); b.rotation.x = Math.PI / 2; g.add(b); }
        g.add(mesh(G('ftop', () => new T.CylinderGeometry(.33, .3, .08, 8)), M(P.main), 0, .78, 0));
        for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.add(mesh(G('fmer', () => new T.BoxGeometry(.1, .12, .08)), M(P.main), Math.sin(a) * .29, .87, Math.cos(a) * .29)); }
        const win = mesh(G('fwin', () => new T.BoxGeometry(.08, .14, .02)), M(P.glow, { emissive: P.glow, emissiveIntensity: 1.3 }), 0, .55, .3); win.castShadow = false; g.add(win);
        g.add(mesh(G('fpole', () => new T.CylinderGeometry(.012, .012, .5, 6)), M(0x3a2a1a), 0, 1.07, 0));
        const flag = mesh(G('fflag', () => new T.BoxGeometry(.2, .12, .01)), M(P.red, { side: T.DoubleSide }), .1, 1.24, 0); g.add(flag);
        const glow = new T.Sprite(glowMat(P.glow, .55)); glow.position.set(0, .55, .32); glow.scale.setScalar(.5); g.add(glow); g.userData.glow = glow;
      }
      return g;
    },
    // ферзь: Каныкей (белое платье, шокуло с перьями, косы) / Сайкал (воительница в шлеме)
    q(P, t) {
      const g = new T.Group(); base(g, P);
      g.add(mesh(G('dress', () => lathe([[0, .12], [.34, .12], [.33, .2], [.25, .4], [.13, .62], [.12, .72], [.15, .8], [0, .82]])), M(P.main)));
      const tr = mesh(G('dtrim', () => new T.TorusGeometry(.335, .022, 8, 36)), GOLD(P.gold), 0, .17, 0); tr.rotation.x = Math.PI / 2; g.add(tr);
      const vest = mesh(G('vest', () => lathe([[0, .55], [.17, .55], [.15, .65], [.13, .78], [0, .8]], 20)), M(P.red), 0, 0, .004); g.add(vest);
      for (let i = 0; i < 3; i++) g.add(mesh(G('vb', () => new T.SphereGeometry(.018, 8, 6)), GOLD(P.gold), 0, .6 + i * .06, .16 - i * .012));
      head(g, P, 1.0, .19, P.hair, { eyes: t === 'w' ? { color: P.eye } : { angry: true, color: P.eye, glow: true } });
      for (const s of [-1, 1]) {
        const br = mesh(G('braid', () => new T.CapsuleGeometry(.04, .42, 4, 10)), M(P.hair), s * .15, .74, -.02); br.rotation.z = s * .12; g.add(br);
        g.add(mesh(G('bcoin', () => new T.CylinderGeometry(.03, .03, .01, 12)), GOLD(P.gold), s * .18, .5, .0));
      }
      if (t === 'w') {
        // шөкүлө: высокий головной убор с перьями филина
        g.add(mesh(G('shok', () => lathe([[0, 0], [.17, 0], [.15, .08], [.09, .2], [.04, .27], [0, .29]], 24)), M(0xffffff, { roughness: .5 }), 0, 1.12, -.02));
        const band = mesh(G('shband', () => new T.TorusGeometry(.165, .025, 8, 24)), M(P.red), 0, 1.13, -.02); band.rotation.x = Math.PI / 2; g.add(band);
        for (let i = 0; i < 7; i++) { const a = (i / 6 - .5) * 2.2; g.add(mesh(G('shc', () => new T.SphereGeometry(.018, 8, 6)), GOLD(P.gold), Math.sin(a) * .17, 1.09, Math.cos(a) * .17 - .02)); }
        for (const s of [-1, 0, 1]) { const f = mesh(G('owlf', () => new T.ConeGeometry(.03, .26, 8)), M(0x3a2a20), s * .035, 1.48, -.02); f.rotation.z = s * .25; g.add(f); }
      } else {
        const hel = mesh(G('qhel', () => new T.SphereGeometry(.21, 24, 14, 0, Math.PI * 2, 0, Math.PI * .5)), M(P.metal, { metalness: .6, roughness: .35 }), 0, 1.05, 0); g.add(hel);
        g.add(mesh(G('qspk', () => new T.ConeGeometry(.04, .22, 10)), GOLD(P.gold), 0, 1.35, 0));
        const pl = mesh(G('qplume', () => new T.CapsuleGeometry(.04, .3, 4, 8)), M(P.red), 0, 1.38, -.15); pl.rotation.x = -1.1; g.add(pl);
        g.add(mesh(G('qspear', () => new T.CylinderGeometry(.014, .014, 1.2, 6)), M(0x3a2a1a), .3, .72, .05));
        g.add(mesh(G('spt', () => new T.ConeGeometry(.035, .14, 8)), M(P.metal, { metalness: .8, roughness: .25 }), .3, 1.39, .05));
      }
      return g;
    },
    // король: Манас (белый ак-олпок, красный плащ, шлем с плюмажем, меч) / Конурбай (тёмные латы, рогатый шлем)
    k(P, t) {
      const g = new T.Group(); base(g, P);
      g.add(mesh(G('karm', () => lathe([[0, .12], [.33, .12], [.31, .24], [.23, .56], [.17, .78], [0, .8]], 28)), M(P.main, t === 'b' ? { metalness: .45, roughness: .45 } : { roughness: .7 })));
      const cape = mesh(G('kcape', () => new T.LatheGeometry([[.37, .13], [.35, .3], [.26, .6], [.2, .8]].map(q => new T.Vector2(q[0], q[1])), 20, Math.PI * .55, Math.PI * .9)), M(P.red, { side: T.DoubleSide, roughness: .6 })); g.add(cape);
      for (let i = 0; i < 3; i++) { const r = mesh(G('kscale' + i, () => new T.TorusGeometry(.27 - i * .03, .012, 6, 20, Math.PI * .7)), GOLD(P.gold), 0, .3 + i * .12, 0); r.rotation.x = Math.PI / 2; r.rotation.z = Math.PI * .15; g.add(r); }
      const belt = mesh(G('kbelt', () => new T.TorusGeometry(.27, .028, 8, 28)), GOLD(P.gold), 0, .44, 0); belt.rotation.x = Math.PI / 2; g.add(belt);
      // меч на поясе
      const sw = mesh(G('ksw', () => new T.CylinderGeometry(.02, .02, .5, 6)), M(P.metal, { metalness: .8, roughness: .25 }), -.27, .38, .08); sw.rotation.z = -.35; g.add(sw);
      const hilt = mesh(G('khilt', () => new T.BoxGeometry(.12, .02, .03)), GOLD(P.gold), -.18, .6, .08); hilt.rotation.z = -.35; g.add(hilt);
      head(g, P, 1.02, .19, P.hair, { eyes: t === 'w' ? { color: P.eye } : { angry: true, color: P.eye, glow: true } });
      // усы и бородка
      for (const s of [-1, 1]) { const m = mesh(G('kmust', () => new T.CapsuleGeometry(.02, .1, 4, 8)), M(P.hair), s * .06, .93, .175); m.rotation.z = s * (t === 'w' ? 1.2 : .6); g.add(m); }
      { const gt = mesh(G('kgoat', () => new T.ConeGeometry(.035, .1, 8)), M(P.hair), 0, .83, .16); gt.rotation.x = Math.PI; g.add(gt); }
      // шлем
      const hel = mesh(G('khel', () => lathe([[0, 0], [.22, 0], [.21, .08], [.16, .18], [.07, .28], [.02, .36], [0, .37]], 24)), t === 'w' ? GOLD(P.gold) : M(P.metal, { metalness: .6, roughness: .35 }), 0, 1.08, 0); g.add(hel);
      const hr = mesh(G('khr', () => new T.TorusGeometry(.215, .025, 8, 28)), t === 'w' ? M(P.red) : GOLD(P.gold), 0, 1.09, 0); hr.rotation.x = Math.PI / 2; g.add(hr);
      g.add(mesh(G('kgem', () => new T.SphereGeometry(.035, 10, 8)), M(t === 'w' ? 0x3fa0ff : 0xff3030, { emissive: t === 'w' ? 0x3fa0ff : 0xff3030, emissiveIntensity: .8, roughness: .1 }), 0, 1.17, .19));
      if (t === 'w') {
        const pl = mesh(G('kplume', () => new T.CapsuleGeometry(.035, .28, 4, 8)), M(0xffffff, { roughness: .9 }), 0, 1.58, -.06); pl.rotation.x = -.5; g.add(pl);
        g.add(mesh(G('ktip', () => new T.SphereGeometry(.03, 8, 6)), GOLD(P.gold), 0, 1.45, 0));
      } else {
        for (const s of [-1, 1]) { const h = mesh(G('khorn', () => new T.ConeGeometry(.045, .3, 10)), M(0xd8c8a8), s * .23, 1.25, 0); h.rotation.z = -s * .9; g.add(h); }
        g.add(mesh(G('kspk', () => new T.ConeGeometry(.03, .2, 8)), GOLD(P.gold), 0, 1.52, 0));
      }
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
  // кочкор мүйүз — «бараньи рога», главный кыргызский орнамент
  function ramHorn(g, x, y, sz, col) {
    g.save(); g.translate(x, y); g.strokeStyle = col; g.lineWidth = Math.max(1.5, sz * .13); g.lineCap = 'round';
    for (const s of [-1, 1]) {
      g.beginPath(); g.moveTo(0, sz * .5); g.lineTo(0, 0);
      g.bezierCurveTo(0, -sz * .5, s * sz * .9, -sz * .55, s * sz * .85, -sz * .05);
      g.bezierCurveTo(s * sz * .8, sz * .25, s * sz * .45, sz * .25, s * sz * .45, 0);
      g.stroke();
    }
    g.restore();
  }
  function tunduk(g, x, y, r, col) {
    g.save(); g.strokeStyle = col; g.lineWidth = r * .14;
    g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke();
    for (const k of [-1, 0, 1]) { g.beginPath(); g.moveTo(x + k * r * .45, y - r * .9); g.lineTo(x + k * r * .45, y + r * .9); g.stroke(); g.beginPath(); g.moveTo(x - r * .9, y + k * r * .45); g.lineTo(x + r * .9, y + k * r * .45); g.stroke(); }
    g.restore();
  }
  function frameSideTex() {
    return canvasTex(1024, 64, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#a3222c'); gr.addColorStop(1, '#6e141c');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#e2b45a'; g.lineWidth = 2; g.strokeRect(4, 4, w - 8, h - 8);
      for (let x = 50; x < w - 30; x += 64) if (Math.abs(x - w / 2) > 50) ramHorn(g, x, h / 2 + 2, 20, '#f0c66a');
      tunduk(g, w / 2, h / 2, 20, '#f6d27a');
    });
  }
  function frameTopTex() {
    return canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#3a2016'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(120,70,40,${.15 + Math.random() * .2})`; g.lineWidth = 1 + Math.random() * 2; const y = Math.random() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + 8, w * .6, y - 8, w, y + 4); g.stroke(); }
      g.strokeStyle = '#d9a94a'; g.lineWidth = 4; g.strokeRect(14, 14, w - 28, h - 28);
      g.lineWidth = 2; g.strokeRect(24, 24, w - 48, h - 48);
    });
  }
  function skyTex() {
    return canvasTex(1024, 768, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#0b1230'); gr.addColorStop(.5, '#1d2b5a'); gr.addColorStop(1, '#0d1226');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 180; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .8})`; g.beginPath(); g.arc(Math.random() * w, Math.random() * h * .45, Math.random() * 1.5, 0, 7); g.fill(); }
      const mx = w * .74, my = h * .17;
      const halo = g.createRadialGradient(mx, my, 30, mx, my, 200); halo.addColorStop(0, 'rgba(255,240,210,.4)'); halo.addColorStop(1, 'rgba(255,240,210,0)');
      g.fillStyle = halo; g.fillRect(0, 0, w, h);
      const mg = g.createRadialGradient(mx - 16, my - 16, 8, mx, my, 70); mg.addColorStop(0, '#fffaf0'); mg.addColorStop(1, '#f1dcb8');
      g.fillStyle = mg; g.beginPath(); g.arc(mx, my, 66, 0, 7); g.fill();
      // горы Ала-Тоо со снежными вершинами
      const ridge = (base, amp, col, snow, seed) => {
        let s = seed; const rnd = () => (s = (s * 9301 + 49297) % 233280) / 233280;
        const pts = []; for (let x = -40; x <= w + 40; x += 70 + rnd() * 60) pts.push([x, base - amp * (.35 + rnd() * .65)]);
        g.fillStyle = col; g.beginPath(); g.moveTo(-40, h); pts.forEach(p => g.lineTo(p[0], p[1])); g.lineTo(w + 40, h); g.fill();
        if (snow) { g.fillStyle = snow; pts.forEach((p, i) => { const q = pts[i + 1]; if (!q || i === 0) return; const o = pts[i - 1]; if (p[1] > o[1] || p[1] > q[1]) return; const d = 26; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[0] + (q[0] - p[0]) * d / (q[0] - p[0] + 1) , p[1] + d * .8); g.lineTo(p[0] + 6, p[1] + d * .55); g.lineTo(p[0] - 8, p[1] + d * .75); g.lineTo(p[0] - (p[0] - o[0]) * d / (p[0] - o[0] + 1), p[1] + d * .8); g.closePath(); g.fill(); }); }
      };
      ridge(h * .36, 170, '#2a3a6e', 'rgba(235,242,255,.9)', 7);
      ridge(h * .41, 110, '#1b2650', 'rgba(220,230,255,.6)', 3);
      ridge(h * .46, 60, '#121a3a', null, 11);
    });
  }
  function petalTex() {
    return canvasTex(32, 32, (g) => { const r = g.createRadialGradient(16, 16, 0, 16, 16, 14); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.4, 'rgba(255,240,200,.7)'); r.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); });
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
    scene.fog = new T.Fog(0x121a38, 24, 44);
    camera = new T.PerspectiveCamera(36, 1, .1, 100);
    scene.add(new T.HemisphereLight(0xfff1e0, 0x1a1f40, .5));
    const sun = new T.DirectionalLight(0xfff0e0, 1.15); sun.position.set(4, 11, 7); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 30 }); sun.shadow.bias = -.0015; sun.shadow.normalBias = .02;
    scene.add(sun);
    const rim = new T.PointLight(0x7a9cff, .8, 22); rim.position.set(-3, 4, -7); scene.add(rim);
    const warm = new T.PointLight(0xffb070, .5, 16); warm.position.set(6, 3, 2); scene.add(warm);
    world = new T.Group(); scene.add(world);
    // стол
    const table = mesh(new T.CircleGeometry(10.5, 64), M(0x0c0f1c, { roughness: .95 }), 0, -.56, 0); table.rotation.x = -Math.PI / 2; table.castShadow = false; world.add(table);
    // доска
    boardGroup = new T.Group(); world.add(boardGroup);
    const side = frameSideTex(), top = frameTopTex(), dark = M(0x2a1610, { roughness: .6 });
    const sideM = new T.MeshStandardMaterial({ map: side, roughness: .5 });
    const frame = mesh(new T.BoxGeometry(9.5, .5, 9.5), [sideM, sideM, new T.MeshStandardMaterial({ map: top, roughness: .45 }), dark, sideM, sideM], 0, -.3, 0);
    boardGroup.add(frame);
    const L = [marble('#cfa774', '#a67c4c', 1), marble('#d3ab78', '#a98050', 2)], D = [marble('#4a73b8', '#9fc0f0', 3), marble('#4d76bc', '#a8c6f2', 4)];
    const sqGeo = new T.BoxGeometry(1, .1, 1);
    for (let sq = 0; sq < 64; sq++) {
      const light = ((sq >> 3) + (sq & 7)) % 2 === 0;
      const m = new T.Mesh(sqGeo, new T.MeshStandardMaterial({ map: (light ? L : D)[sq % 2], roughness: .38, metalness: .02 }));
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

  /* ---------- регулятор камеры ---------- */
  const CAM_DEF = { up: .8, yaw: .25, zoom: 1 };
  const CAM = Object.assign({}, CAM_DEF);
  try { Object.assign(CAM, JSON.parse(localStorage.getItem('skyboard-cam3d') || '{}')); } catch (e) { }
  let camUI = null;
  function camPanel() {
    if (camUI) return camUI;
    const d = document.createElement('div'); d.className = 'cam3d';
    d.innerHTML = '<button class="cam3d-btn" title="Камера">🎥</button><div class="cam3d-box">'
      + '<label><span>Высота</span><input type="range" data-k="up" min="0.4" max="0.99" step="0.01"></label>'
      + '<label><span>Поворот</span><input type="range" data-k="yaw" min="-1.57" max="1.57" step="0.01"></label>'
      + '<label><span>Масштаб</span><input type="range" data-k="zoom" min="0.75" max="1.45" step="0.01"></label>'
      + '<button class="cam3d-reset">Сбросить</button></div>';
    const fill = () => d.querySelectorAll('input').forEach(i => { i.value = CAM[i.dataset.k]; });
    const save = () => { try { localStorage.setItem('skyboard-cam3d', JSON.stringify(CAM)); } catch (e) { } };
    ['pointerdown', 'click', 'touchstart'].forEach(ev => d.addEventListener(ev, e => e.stopPropagation()));
    d.querySelector('.cam3d-btn').onclick = () => { d.classList.toggle('open'); fill(); };
    d.querySelectorAll('input').forEach(i => i.oninput = () => { CAM[i.dataset.k] = +i.value; save(); });
    d.querySelector('.cam3d-reset').onclick = () => { Object.assign(CAM, CAM_DEF); fill(); save(); };
    fill(); camUI = d; return d;
  }

  function resize() {
    if (!bvRef) return;
    const c = R.domElement, w = c.clientWidth || 300, h = c.clientHeight || 300;
    if (c.width !== Math.round(w * R.getPixelRatio()) || c.height !== Math.round(h * R.getPixelRatio())) R.setSize(w, h, false);
    camera.aspect = w / h;
    // камера: высота, поворот и приближение — с регулятора 🎥
    const dist = Math.max(15, 15 / camera.aspect) / CAM.zoom, up = CAM.up, hr = Math.sqrt(1 - up * up) * dist;
    camera.position.set(Math.sin(CAM.yaw) * hr, dist * up, Math.cos(CAM.yaw) * hr + .6);
    camera.lookAt(0, 0, .3);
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
      bvRef = bv; bv.el.appendChild(R.domElement); bv.el.appendChild(camPanel()); pieces.forEach(g => piecesGroup.remove(g)); pieces = new Map(); intro = 1;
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
  // вихрь для портала
  let SWIRL = null;
  function swirlTex() {
    return SWIRL || (SWIRL = canvasTex(128, 128, (g) => {
      const c = 64;
      const rg = g.createRadialGradient(c, c, 0, c, c, 62); rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(.35, 'rgba(255,255,255,.55)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
      g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineCap = 'round';
      for (let arm = 0; arm < 4; arm++) {
        g.lineWidth = 4; g.beginPath();
        for (let t = 0; t < 1; t += .02) { const a = arm * Math.PI / 2 + t * 5.5, r = 6 + t * 54; const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r; t ? g.lineTo(x, y) : g.moveTo(x, y); }
        g.stroke();
      }
    }));
  }
  function portal(x, z, color, ms) {
    const grp = new T.Group(); grp.position.set(x, .035, z); fxGroup.add(grp);
    const disk = new T.Mesh(G('pdisk', () => new T.CircleGeometry(.5, 40)), new T.MeshBasicMaterial({ map: swirlTex(), color, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, opacity: 0 }));
    disk.rotation.x = -Math.PI / 2; grp.add(disk);
    const ring = new T.Mesh(G('pring', () => new T.TorusGeometry(.5, .035, 8, 48)), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false }));
    ring.rotation.x = Math.PI / 2; grp.add(ring);
    const glow = new T.Sprite(glowMat(color, .8)); glow.scale.set(1.4, 1.4, 1); glow.position.y = .2; grp.add(glow);
    const beam = new T.Mesh(G('pbeam', () => new T.CylinderGeometry(.38, .5, 1.8, 28, 1, true)), new T.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide })); beam.position.y = .9; grp.add(beam);
    tween(ms, k => {
      const open = Math.min(1, k * 5, (1 - k) * 5);
      grp.scale.set(.25 + open * 1.05, 1, .25 + open * 1.05);
      disk.material.opacity = open; ring.material.opacity = open; glow.material.opacity = open * .8; beam.material.opacity = open * .28; beam.rotation.y = k * 6;
      if (Math.random() < .35) burst(x + (Math.random() - .5) * .8, .1, z + (Math.random() - .5) * .8, color, 2, .6, .7, .15);
      disk.rotation.z = -k * 14;
    }, () => { fxGroup.remove(grp); disk.material.dispose(); ring.material.dispose(); beam.material.dispose(); });
    burst(x, .15, z, color, 18, 1.2, .8, .18);
  }
  function landFx(g, from, to, promo, B, col) {
    g.userData.moving = false; g.position.set(B.x, 0, B.z); g.rotation.set(0, 0, 0); g.userData.sq = to;
    wave(B.x, B.z, col, 1.6); shake = Math.max(shake, .08);
    squash(g);
    if (promo) promoFx(g, B);
    const code = g.userData.code.toLowerCase();
    if (code === 'k' && Math.abs((to & 7) - (from & 7)) === 2) castleFx(B);
  }
  function moveFx(g, from, to, promo, bv) {
    const A = sqPos(from), B = sqPos(to);
    const code = g.userData.code.toLowerCase();
    const col = teamColor(g);
    g.userData.moving = true;
    let lastTrail = 0;
    if (code === 'n') {
      // конь: высокий прыжок с двумя оборотами и спиральным следом
      tween(780, k => {
        const e = ease(k);
        g.position.set(A.x + (B.x - A.x) * e, Math.sin(Math.PI * k) * 1.5, A.z + (B.z - A.z) * e);
        g.rotation.y = e * Math.PI * 4;
        g.rotation.z = Math.sin(Math.PI * k) * .35;
        if (k - lastTrail > .05) {
          lastTrail = k; const a = k * 20;
          burst(g.position.x + Math.cos(a) * .35, g.position.y + .4, g.position.z + Math.sin(a) * .35, col, 3, .4, .7, .18);
        }
      }, () => { burst(B.x, .3, B.z, col, 22, 2.2, .8); landFx(g, from, to, promo, B, col); });
      return;
    }
    if (code === 'q' || code === 'r') {
      // ферзь и ладья: уходят в портал и выходят из другого
      const pc = code === 'q' ? (col === 0xffd27a ? 0xff7ad9 : 0xb06bff) : (col === 0xffd27a ? 0x5ee7ff : 0x7a5cff);
      const D = 1000, b = g.userData.s || 1;
      portal(A.x, A.z, pc, D * .62); setTimeout(() => portal(B.x, B.z, pc, D * .62), D * .38);
      tween(D, k => {
        if (k < .45) {
          const t = k / .45, e = t * t;
          g.position.set(A.x, -e * 1.7, A.z); g.rotation.y = t * Math.PI * 3;
          g.scale.set(b * (1 - e * .25), b * (1 + e * .15), b * (1 - e * .25));
        } else if (k < .55) {
          g.position.set(B.x, -1.8, B.z);
        } else {
          const t = (k - .55) / .45, e = 1 - Math.pow(1 - t, 3);
          g.position.set(B.x, -1.7 + e * 1.7 + Math.sin(Math.PI * t) * .35, B.z); g.rotation.y = (1 - e) * -Math.PI * 3;
          g.scale.set(b * (1 - (1 - e) * .25), b * (1 + (1 - e) * .15), b * (1 - (1 - e) * .25));
          if (t - lastTrail > .15) { lastTrail = t; burst(B.x, .2, B.z, pc, 6, 1, .6, .16); }
        }
      }, () => { g.scale.setScalar(b); landFx(g, from, to, promo, B, col); });
      return;
    }
    const h = .45 + Math.hypot(B.x - A.x, B.z - A.z) * .06;
    tween(420, k => {
      const e = ease(k);
      g.position.set(A.x + (B.x - A.x) * e, Math.sin(Math.PI * k) * h, A.z + (B.z - A.z) * e);
      g.rotation.y = Math.sin(Math.PI * k) * .2;
      if (k - lastTrail > .12) { lastTrail = k; burst(g.position.x, g.position.y + .3, g.position.z, col, 5, .5, .6, .16); }
    }, () => landFx(g, from, to, promo, B, col));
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
  function frame() {
    const now = performance.now();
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
    if (intro > 0) { intro = Math.max(0, intro - dt * .9); const k = ease(intro); camera.position.y += k * 6; camera.position.z += k * 3; camera.lookAt(0, 0, .3); }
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
    if (!Board3D.on && camUI && camUI.parentNode) camUI.parentNode.removeChild(camUI);
    if (!Board3D.on) { bvRef = null; }
    if (Board3D.on && global.__bv && global.__bv.chess) global.__bv.render();
  };
  Board3D.sync = sync;
  Board3D._debug = () => ({ cam: camera && camera.position.toArray(), intro, aspect: camera && camera.aspect });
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
