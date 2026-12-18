/* Аниме-отряд: оригинальные чиби-фигурки в SVG (свой дизайн, не персонажи из аниме) */
(function (global) {
  const TEAM = {
    w: { skin: '#ffe6d5', hair: '#ffd36e', hair2: '#f0a93a', cloth: '#f7f4ff', cloth2: '#d9d2ff', trim: '#ffc93c', cape: '#4f7dff', eye: '#2f86ff', eye2: '#9fd8ff', line: '#3b2463', base: '#ffffff', metal: '#e9ecf5', gem: '#ff5fa2' },
    b: { skin: '#f6d2c0', hair: '#3c2a6e', hair2: '#6b4fc4', cloth: '#3a2358', cloth2: '#2a1640', trim: '#ff4d7a', cape: '#c2185b', eye: '#ff2d55', eye2: '#ffb0c4', line: '#12091f', base: '#2a1640', metal: '#6c6784', gem: '#7df9ff' }
  };
  const st = c => `stroke="${c.line}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"`;

  function face(c, team, o) {
    o = o || {};
    const brows = team === 'w'
      ? `<path d="M36 40 Q41 37 45 39.5 M55 39.5 Q59 37 64 40" fill="none" ${st(c)}/>`
      : `<path d="M36 38 L45 41.5 M55 41.5 L64 38" fill="none" ${st(c)}/>`;
    const mouth = team === 'w'
      ? '<path d="M46 57 Q50 61 54 57" fill="#ff7e9a" stroke="' + c.line + '" stroke-width="1.8" stroke-linejoin="round"/>'
      : '<path d="M46 58 Q51 59.5 55 56.5" fill="none" stroke="' + c.line + '" stroke-width="2" stroke-linecap="round"/>';
    const eye = x => `<ellipse cx="${x}" cy="48.5" rx="4.6" ry="6.2" fill="${c.eye}" stroke="${c.line}" stroke-width="1.8"/>` +
      `<ellipse cx="${x}" cy="50.5" rx="2.6" ry="3.4" fill="${c.line}" opacity=".55"/>` +
      `<circle cx="${x - 1.6}" cy="46" r="1.9" fill="#fff"/><circle cx="${x + 1.8}" cy="52" r="1" fill="${c.eye2}"/>`;
    return `<circle cx="50" cy="45" r="21" fill="${c.skin}" ${st(c)}/>` +
      `<ellipse cx="36" cy="55" rx="4" ry="2.4" fill="#ff8fb0" opacity=".55"/><ellipse cx="64" cy="55" rx="4" ry="2.4" fill="#ff8fb0" opacity=".55"/>` +
      eye(41) + eye(59) + (o.noBrows ? '' : brows) + mouth;
  }
  const bangs = c => `<path d="M29 46 Q27 22 50 21 Q73 22 71 46 Q68 36 63 37 Q60 30 55 35 Q51 27 46 35 Q41 30 38 37 Q33 36 29 46 Z" fill="${c.hair}" ${st(c)}/>` +
    `<path d="M40 27 Q46 24 52 25" fill="none" stroke="${c.hair2}" stroke-width="2" stroke-linecap="round"/>`;
  const body = (c, cloth) => `<path d="M31 95 Q32 72 40 65 L60 65 Q68 72 69 95 Z" fill="${cloth || c.cloth}" ${st(c)}/>` +
    `<path d="M41 66 L50 76 L59 66" fill="none" stroke="${c.trim}" stroke-width="3" stroke-linejoin="round"/>` +
    `<path d="M33 86 Q50 90 67 86" fill="none" stroke="${c.trim}" stroke-width="3"/>` +
    `<circle cx="36" cy="79" r="4" fill="${c.skin}" ${st(c)}/><circle cx="64" cy="79" r="4" fill="${c.skin}" ${st(c)}/>`;
  const base = c => `<ellipse cx="50" cy="95" rx="30" ry="4.5" fill="${c.base}" ${st(c)}/>`;

  const PARTS = {
    p: (c, t) => `<g transform="translate(8 14) scale(.84)">` + base(c) + body(c) + face(c, t) + bangs(c) +
      `<path d="M29.5 33 Q50 27 70.5 33 L70 38 Q50 32 30 38 Z" fill="${c.trim}" ${st(c)}/>` +
      `<path d="M70 35 Q80 33 86 26 M70 36 Q81 39 88 35" fill="none" stroke="${c.trim}" stroke-width="3.2" stroke-linecap="round"/>` +
      `<circle cx="50" cy="33.5" r="2.4" fill="${c.line}"/></g>`,

    n: (c, t) => base(c) + body(c) +
      `<path d="M24 52 Q20 16 50 14 Q80 16 76 52 Q72 60 66 62 L34 62 Q28 60 24 52 Z" fill="${c.cloth}" ${st(c)}/>` +
      face(c, t) + `<path d="M30 42 Q31 26 50 25 Q69 26 70 42 Q63 33 50 34 Q37 33 30 42 Z" fill="${c.hair}" ${st(c)}/>` +
      `<path d="M38 22 Q34 8 44 2 Q56 -4 68 4 L80 13 Q83 18 78 21 L68 19 Q63 21 62 28 Q50 20 38 22 Z" fill="${c.metal}" ${st(c)}/>` +
      `<path d="M41 18 Q38 8 46 4 M44 20 Q42 12 49 8" fill="none" stroke="${c.trim}" stroke-width="3.4" stroke-linecap="round"/>` +
      `<circle cx="66" cy="10" r="2" fill="${c.line}"/><circle cx="78.5" cy="16.5" r="1.2" fill="${c.line}"/>` +
      `<path d="M58 4 L61 -2 L64 5" fill="${c.metal}" ${st(c)}/>`,

    b: (c, t) => `<path d="M80 95 L84 46" ${st(c)} stroke-width="3.4"/><circle cx="84.5" cy="43" r="6" fill="${c.gem}" ${st(c)}/>` +
      `<circle cx="83" cy="41.5" r="1.8" fill="#fff"/>` + base(c) + body(c) + face(c, t) + bangs(c) +
      `<path d="M31 31 Q36 6 50 1 Q64 6 69 31 Z" fill="${c.cloth}" ${st(c)}/>` +
      `<path d="M55 7 L61 20" ${st(c)} stroke-width="3"/>` +
      `<path d="M31 31 Q50 25 69 31 L69 35 Q50 29 31 35 Z" fill="${c.trim}" ${st(c)}/>` +
      `<path d="M50 11 L50 23 M45 16 L55 16" stroke="${c.trim}" stroke-width="2.8" stroke-linecap="round"/>`,

    r: (c, t) => base(c) + body(c, c.cloth2) + face(c, t) +
      `<path d="M27 40 L27 8 L35 8 L35 14 L45 14 L45 8 L55 8 L55 14 L65 14 L65 8 L73 8 L73 40 Q70 33 64 33 L36 33 Q30 33 27 40 Z" fill="${c.metal}" ${st(c)}/>` +
      `<path d="M27 22 L73 22 M40 22 L40 33 M60 22 L60 33 M50 14 L50 22" fill="none" stroke="${c.line}" stroke-width="1.6" opacity=".6"/>` +
      `<path d="M18 66 L40 66 L40 82 Q40 92 29 97 Q18 92 18 82 Z" fill="${c.trim}" ${st(c)}/>` +
      `<path d="M29 71 L29 89 M22 78 L36 78" stroke="${c.line}" stroke-width="2.6" stroke-linecap="round"/>`,

    q: (c, t) => `<path d="M25 44 Q18 76 26 92 L74 92 Q82 76 75 44 Q75 18 50 18 Q25 18 25 44 Z" fill="${c.hair}" ${st(c)}/>` +
      `<path d="M30 60 Q27 76 31 88 M70 60 Q73 76 69 88" fill="none" stroke="${c.hair2}" stroke-width="2"/>` +
      base(c) + body(c) + face(c, t) + bangs(c) +
      `<path d="M32 25 L35 11 L43 20 L50 5 L57 20 L65 11 L68 25 Q50 19 32 25 Z" fill="${c.trim}" ${st(c)}/>` +
      `<circle cx="50" cy="17" r="3" fill="${c.gem}" stroke="${c.line}" stroke-width="1.5"/>` +
      `<path d="M82 20 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z M16 30 l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5 Z" fill="${c.trim}"/>`,

    k: (c, t) => `<path d="M22 95 Q24 66 36 61 L64 61 Q76 66 78 95 Z" fill="${c.cape}" ${st(c)}/>` +
      base(c) + body(c) + face(c, t) + bangs(c) +
      `<path d="M31 28 L28 9 L39 17 L50 6 L61 17 L72 9 L69 28 Q50 22 31 28 Z" fill="${c.trim}" ${st(c)}/>` +
      `<path d="M50 6 L50 -1 M46.5 2 L53.5 2" stroke="${c.trim}" stroke-width="3" stroke-linecap="round"/>` +
      `<circle cx="39" cy="22" r="2" fill="${c.gem}"/><circle cx="50" cy="20" r="2.6" fill="${c.gem}"/><circle cx="61" cy="22" r="2" fill="${c.gem}"/>`
  };

  /* ---------- Набор «Манас»: по мотивам эпоса (свой рисунок) ---------- */
  const MTEAM = {
    w: { skin: '#f3d2b5', hair: '#2b1d14', hair2: '#5a3a22', cloth: '#f7f1e3', cloth2: '#e9dfc8', felt: '#fbf7ee', trim: '#d62839', gold: '#f2b632', cape: '#c1121f', eye: '#7a4a24', eye2: '#e8c39a', line: '#3b2418', base: '#ffffff', metal: '#dfe3ea', horse: '#f1f1f4', mane: '#c9ccd6', gem: '#2ec4b6' },
    b: { skin: '#eac3a5', hair: '#120c08', hair2: '#3a2a1e', cloth: '#2b2440', cloth2: '#1d1830', felt: '#3a3354', trim: '#2ec4b6', gold: '#f2b632', cape: '#1d3557', eye: '#ff9f1c', eye2: '#ffe0a8', line: '#0e0a18', base: '#2b2440', metal: '#7d7a92', horse: '#3a3047', mane: '#1a1424', gem: '#ff4d6d' }
  };
  // «кочкор мүйүз» — завиток-рог, главный кыргызский орнамент
  const horn = (x, y, s, col) => `<path d="M${x} ${y} q${-4 * s} ${-1 * s} ${-4 * s} ${-4 * s} q0 ${-3 * s} ${3 * s} ${-3 * s} q${2 * s} 0 ${2 * s} ${2 * s} M${x} ${y} q${4 * s} ${-1 * s} ${4 * s} ${-4 * s} q0 ${-3 * s} ${-3 * s} ${-3 * s} q${-2 * s} 0 ${-2 * s} ${2 * s}" fill="none" stroke="${col}" stroke-width="1.8" stroke-linecap="round"/>`;
  const kalpak = c => `<path d="M31 34 Q30 10 50 5 Q70 10 69 34 Z" fill="${c.felt}" ${st(c)}/>` +
    `<path d="M42 13 Q50 20 58 13 M39 21 Q50 29 61 21" fill="none" stroke="${c.trim}" stroke-width="1.6"/>` +
    `<path d="M29 37 L30 29 Q50 25 70 29 L71 37 Q50 32 29 37 Z" fill="#17121c" ${st(c)}/>` +
    `<path d="M47 27.5 L50 35 L53 27.5 Z" fill="${c.felt}"/>` +
    `<path d="M50 5 L50 0" stroke="${c.line}" stroke-width="2"/><circle cx="50" cy="-0.5" r="2.4" fill="${c.trim}" ${st(c)} stroke-width="1.4"/>`;
  const MPARTS = {
    // Чоро — один из сорока воинов Манаса
    p: (c, t) => `<g transform="translate(8 14) scale(.84)">` +
      `<path d="M80 96 L80 22" stroke="${c.line}" stroke-width="3.2" stroke-linecap="round"/><path d="M80 8 L85 22 L75 22 Z" fill="${c.metal}" ${st(c)}/>` +
      `<path d="M76 26 Q80 32 84 26" fill="none" stroke="${c.trim}" stroke-width="3"/>` +
      base(c) + body(c) + face(c, t) + bangs(c) + kalpak(c) + `</g>`,

    // Ак-Кула — конь Манаса
    n: (c, t) => base(c) +
      `<path d="M72 95 Q76 64 64 42 Q60 24 47 18 L46 5 L39 16 Q25 20 18 34 Q13 46 21 53 Q28 57 36 53 Q40 72 30 95 Z" fill="${c.horse}" ${st(c)}/>` +
      `<path d="M47 18 L56 14 L57 23 L66 22 L65 32 L74 34 L70 44 L78 48 L72 56 L79 62 L72 68 L77 76 L70 80 Q74 60 64 42 Q60 26 47 18 Z" fill="${c.mane}" ${st(c)}/>` +
      `<ellipse cx="38" cy="33" rx="4.4" ry="5.6" fill="${c.eye}" stroke="${c.line}" stroke-width="1.8"/><circle cx="36.6" cy="31" r="1.8" fill="#fff"/>` +
      (t === 'w' ? `<path d="M32 26 Q37 23.5 42 25.5" fill="none" ${st(c)}/>` : `<path d="M32 25 L42 28" fill="none" ${st(c)}/>`) +
      `<ellipse cx="21.5" cy="45" rx="1.6" ry="2.4" fill="${c.line}"/><path d="M24 51 Q28 53 31 51" fill="none" stroke="${c.line}" stroke-width="1.8" stroke-linecap="round"/>` +
      `<path d="M25 46 L46 44 L52 56" fill="none" stroke="${c.trim}" stroke-width="3" stroke-linejoin="round"/>` +
      `<circle cx="46" cy="44" r="2.4" fill="${c.gold}" ${st(c)} stroke-width="1.2"/>` +
      `<path d="M34 80 L68 80 L70 92 L32 92 Z" fill="${c.trim}" ${st(c)}/>` + horn(43, 90, 1.3, c.gold) + horn(59, 90, 1.3, c.gold),

    // Бакай — мудрый советник
    b: (c, t) => `<path d="M82 95 L84 40" stroke="${c.hair2}" stroke-width="3.6" stroke-linecap="round"/>` +
      `<path d="M84 40 q-6 -2 -5 -8 q1 -5 6 -4 q4 1 3 5" fill="none" stroke="${c.hair2}" stroke-width="3.6" stroke-linecap="round"/>` +
      base(c) + body(c, c.cloth2) + face(c, t, { noBrows: true }) +
      `<path d="M34 41 Q40 36 46 40 M54 40 Q60 36 66 41" fill="none" stroke="#f4f4f4" stroke-width="3.4" stroke-linecap="round"/>` +
      `<path d="M33 52 Q34 80 50 88 Q66 80 67 52 Q60 61 50 59 Q40 61 33 52 Z" fill="#f4f4f4" ${st(c)}/>` +
      `<path d="M42 56 Q50 53 58 56" fill="none" stroke="#f4f4f4" stroke-width="4" stroke-linecap="round"/>` +
      `<path d="M44 66 L44 76 M50 66 L50 80 M56 66 L56 76" stroke="#d6d6d6" stroke-width="1.4"/>` + kalpak(c),

    // Боз үй — юрта-крепость
    r: (c, t) => base(c) +
      `<path d="M17 94 L17 58 Q17 52 23 51 L77 51 Q83 52 83 58 L83 94 Z" fill="${c.felt}" ${st(c)}/>` +
      `<path d="M19 53 Q50 10 81 53 Z" fill="${c.felt}" ${st(c)}/>` +
      `<path d="M34 34 L28 52 M42 27 L39 52 M58 27 L61 52 M66 34 L72 52" stroke="${c.trim}" stroke-width="1.6" opacity=".7"/>` +
      `<circle cx="50" cy="22" r="7" fill="${c.gold}" ${st(c)}/><path d="M44 22 L56 22 M50 16 L50 28 M46 18 L54 26 M54 18 L46 26" stroke="${c.line}" stroke-width="1.4"/>` +
      `<path d="M17 56 L83 56 L83 63 L17 63 Z" fill="${c.trim}" ${st(c)} stroke-width="1.8"/>` +
      horn(28, 62, 1.1, c.gold) + horn(50, 62, 1.1, c.gold) + horn(72, 62, 1.1, c.gold) +
      `<path d="M43 94 L43 80 Q50 75 57 80 L57 94 Z" fill="${c.trim}" ${st(c)}/>` + horn(50, 90, 1, c.gold) +
      `<ellipse cx="38" cy="72" rx="3.6" ry="4.6" fill="${c.eye}" stroke="${c.line}" stroke-width="1.6"/><circle cx="37" cy="70.5" r="1.4" fill="#fff"/>` +
      `<ellipse cx="62" cy="72" rx="3.6" ry="4.6" fill="${c.eye}" stroke="${c.line}" stroke-width="1.6"/><circle cx="61" cy="70.5" r="1.4" fill="#fff"/>` +
      `<ellipse cx="30" cy="78" rx="3.4" ry="2" fill="#ff8fb0" opacity=".5"/><ellipse cx="70" cy="78" rx="3.4" ry="2" fill="#ff8fb0" opacity=".5"/>` +
      (t === 'w' ? '' : `<path d="M33 65 L42 67.5 M67 65 L58 67.5" stroke="${c.line}" stroke-width="2" stroke-linecap="round"/>`),

    // Каныкей — мудрая жена Манаса, в высоком шөкүлө
    q: (c, t) => `<path d="M27 50 Q22 72 26 90 M73 50 Q78 72 74 90 M31 56 Q28 74 31 88 M69 56 Q72 74 69 88" fill="none" stroke="${c.hair}" stroke-width="4.2" stroke-linecap="round"/>` +
      `<circle cx="26" cy="91" r="2.4" fill="${c.gold}"/><circle cx="74" cy="91" r="2.4" fill="${c.gold}"/>` +
      base(c) + body(c) + face(c, t) + bangs(c) +
      `<path d="M33 30 L42 2 Q50 -2 58 2 L67 30 Q50 25 33 30 Z" fill="${c.trim}" ${st(c)}/>` +
      `<path d="M33 30 Q50 25 67 30 L68 35 Q50 30 32 35 Z" fill="${c.gold}" ${st(c)} stroke-width="1.8"/>` +
      horn(50, 20, 1.2, c.gold) + `<path d="M45 10 L55 10" stroke="${c.gold}" stroke-width="2"/>` +
      `<path d="M50 1 Q44 -10 50 -14 Q56 -10 50 1 Z M50 1 Q58 -8 63 -6 Q60 0 50 1 Z M50 1 Q42 -8 37 -6 Q40 0 50 1 Z" fill="#fff" ${st(c)} stroke-width="1.4"/>`,

    // Манас — богатырь
    k: (c, t) => `<path d="M21 95 Q23 66 36 61 L64 61 Q77 66 79 95 Z" fill="${c.cape}" ${st(c)}/>` +
      base(c) + body(c) + `<path d="M40 66 L60 66 L58 84 Q50 88 42 84 Z" fill="${c.metal}" ${st(c)} stroke-width="1.8"/>` + horn(50, 80, 1.1, c.gold) +
      face(c, t) + bangs(c) +
      `<path d="M29 38 Q28 14 50 4 Q72 14 71 38 Q60 30 50 31 Q40 30 29 38 Z" fill="${c.metal}" ${st(c)}/>` +
      `<path d="M30 34 Q50 26 70 34" fill="none" stroke="${c.gold}" stroke-width="4"/>` +
      `<path d="M50 31 L50 42" stroke="${c.metal}" stroke-width="3.4"/><path d="M50 31 L50 42" stroke="${c.line}" stroke-width="1"/>` +
      horn(50, 22, 1.3, c.gold) +
      `<path d="M50 4 L50 -2" stroke="${c.gold}" stroke-width="3"/><path d="M50 -2 Q42 -4 40 6 Q46 2 50 -2 Q54 -10 62 -6 Q56 -2 50 -2 Z" fill="${c.trim}" ${st(c)} stroke-width="1.4"/>`
  };

  /* ---------- Чёрные в «Манасе»: противники из эпоса ---------- */
  const ETEAM = { skin: '#e8c0a2', hair: '#120c08', hair2: '#3a2a1e', cloth: '#241d2e', cloth2: '#1a1422', felt: '#2f2740', trim: '#e63946', gold: '#c9a227', cape: '#6a040f', eye: '#ff2d55', eye2: '#ffb3c1', line: '#0b0710', base: '#241d2e', metal: '#4a4458', horse: '#2a2234', mane: '#0e0a14', gem: '#b5179e' };
  const horned = c => `<path d="M31 26 Q16 20 18 2 Q25 14 37 19 Z M69 26 Q84 20 82 2 Q75 14 63 19 Z" fill="${c.gold}" ${st(c)}/>` +
    `<path d="M29 39 Q28 15 50 5 Q72 15 71 39 Q60 31 50 32 Q40 31 29 39 Z" fill="${c.metal}" ${st(c)}/>` +
    `<path d="M30 34 Q50 26 70 34" fill="none" stroke="${c.trim}" stroke-width="3.6"/>` +
    `<path d="M50 5 L50 -6" stroke="${c.line}" stroke-width="2.6"/><path d="M50 -6 Q44 0 46 8 Q50 2 54 8 Q56 0 50 -6 Z" fill="${c.trim}" ${st(c)} stroke-width="1.4"/>`;
  const EPARTS = {
    // калмак-жоокер: острый шлем, копьё с красным флажком
    p: (c, t) => `<g transform="translate(8 14) scale(.84)">` +
      `<path d="M80 96 L80 14" stroke="${c.line}" stroke-width="3.2" stroke-linecap="round"/><path d="M80 2 L85 14 L75 14 Z" fill="${c.metal}" ${st(c)}/>` +
      `<path d="M80 16 L92 20 L80 25 Z" fill="${c.trim}" ${st(c)} stroke-width="1.6"/>` +
      base(c) + body(c) + face(c, t) +
      `<path d="M29 40 Q30 14 50 2 Q70 14 71 40 Q60 32 50 33 Q40 32 29 40 Z" fill="${c.metal}" ${st(c)}/>` +
      `<path d="M29 40 Q50 31 71 40 L72 46 Q50 37 28 46 Z" fill="${c.felt}" ${st(c)} stroke-width="1.8"/>` +
      `<path d="M50 2 L50 -6" stroke="${c.line}" stroke-width="2.4"/><circle cx="50" cy="-7" r="2.6" fill="${c.trim}"/></g>`,

    // Алгара — конь Конурбая, в боевой маске
    n: (c, t) => MPARTS.n(c, 'b') +
      `<path d="M28 22 L44 17 L49 29 L38 38 L27 32 Z" fill="${c.metal}" ${st(c)} stroke-width="1.8"/>` +
      `<path d="M34 22 L30 8 L40 19 Z" fill="${c.gold}" ${st(c)} stroke-width="1.6"/>` +
      `<ellipse cx="38" cy="33" rx="4.4" ry="5.6" fill="${c.eye}" stroke="${c.line}" stroke-width="1.8"/><circle cx="36.6" cy="31" r="1.8" fill="#fff"/>` +
      `<path d="M31 26 L43 30" stroke="${c.line}" stroke-width="2.4" stroke-linecap="round"/>`,

    // кара бакшы — колдун вражеской армии
    b: (c, t) => `<path d="M83 95 L84 40" stroke="${c.hair2}" stroke-width="3.6" stroke-linecap="round"/>` +
      `<circle cx="84" cy="36" r="7" fill="${c.gem}" opacity=".35"/><circle cx="84" cy="36" r="4.6" fill="${c.gem}" ${st(c)}/><circle cx="82.6" cy="34.4" r="1.5" fill="#fff"/>` +
      base(c) + body(c, c.cloth2) + face(c, t) +
      `<path d="M44 57 Q38 60 36 70 M56 57 Q62 60 64 70" fill="none" stroke="${c.hair}" stroke-width="2.4" stroke-linecap="round"/>` +
      `<path d="M31 33 Q32 6 56 -6 Q50 8 69 33 Z" fill="${c.felt}" ${st(c)}/>` +
      `<path d="M31 33 Q50 27 69 33 L69 38 Q50 32 31 38 Z" fill="${c.trim}" ${st(c)} stroke-width="1.8"/>` +
      `<circle cx="50" cy="20" r="3.4" fill="${c.gem}" ${st(c)} stroke-width="1.4"/>`,

    // Жолой — великан
    r: (c, t) => `<path d="M84 95 L77 44" stroke="${c.hair2}" stroke-width="5" stroke-linecap="round"/><ellipse cx="76" cy="40" rx="8" ry="11" fill="${c.hair2}" ${st(c)}/>` +
      `<path d="M71 35 l-4 -2 M82 33 l4 -3 M73 47 l-4 2 M83 46 l4 2" stroke="${c.line}" stroke-width="2.4" stroke-linecap="round"/>` +
      base(c) + `<ellipse cx="48" cy="74" rx="31" ry="23" fill="${c.cloth}" ${st(c)}/>` +
      `<path d="M19 76 Q48 84 77 76" fill="none" stroke="${c.trim}" stroke-width="4"/>` + `<circle cx="48" cy="80" r="4" fill="${c.gold}" ${st(c)} stroke-width="1.6"/>` +
      `<circle cx="20" cy="70" r="6" fill="${c.skin}" ${st(c)}/><circle cx="76" cy="66" r="6" fill="${c.skin}" ${st(c)}/>` +
      `<g transform="translate(48 40) scale(.86) translate(-50 -45)">` + face(c, t) +
      `<path d="M33 54 Q36 74 50 76 Q64 74 67 54 Q58 62 50 60 Q42 62 33 54 Z" fill="${c.hair}" ${st(c)}/>` +
      `<path d="M28 34 Q30 14 50 12 Q70 14 72 34 Z" fill="${c.felt}" ${st(c)}/>` +
      `<path d="M25 38 Q24 28 32 30 Q40 25 50 28 Q60 25 68 30 Q76 28 75 38 Q50 32 25 38 Z" fill="#5b4636" ${st(c)}/></g>`,

    // Сайкал — богатырша
    q: (c, t) => `<path d="M27 50 Q22 72 26 90 M73 50 Q78 72 74 90" fill="none" stroke="${c.hair}" stroke-width="4.4" stroke-linecap="round"/>` +
      `<circle cx="26" cy="91" r="2.4" fill="${c.trim}"/><circle cx="74" cy="91" r="2.4" fill="${c.trim}"/>` +
      `<path d="M14 95 L22 30" stroke="${c.line}" stroke-width="3" stroke-linecap="round"/><path d="M22 18 L26 31 L18 30 Z" fill="${c.metal}" ${st(c)}/>` +
      base(c) + body(c) + `<path d="M40 66 L60 66 L58 82 Q50 86 42 82 Z" fill="${c.metal}" ${st(c)} stroke-width="1.8"/>` +
      face(c, t) + bangs(c) +
      `<path d="M58 16 Q66 -2 88 -8 M42 16 Q34 -2 12 -8" fill="none" stroke="${c.line}" stroke-width="5" stroke-linecap="round"/><path d="M58 16 Q66 -2 88 -8 M42 16 Q34 -2 12 -8" fill="none" stroke="${c.trim}" stroke-width="2.6" stroke-linecap="round"/>` +
      `<path d="M32 33 Q33 10 50 6 Q67 10 68 33 Q50 26 32 33 Z" fill="${c.metal}" ${st(c)}/>` +
      `<path d="M33 30 Q50 24 67 30" fill="none" stroke="${c.gold}" stroke-width="3"/><circle cx="50" cy="16" r="3" fill="${c.gem}" ${st(c)} stroke-width="1.4"/>`,

    // Конурбай — главный враг Манаса
    k: (c, t) => `<path d="M20 95 Q22 64 36 60 L64 60 Q78 64 80 95 Z" fill="${c.cape}" ${st(c)}/>` +
      base(c) + body(c) + `<path d="M38 66 L62 66 L60 86 Q50 90 40 86 Z" fill="${c.metal}" ${st(c)} stroke-width="1.8"/>` +
      `<path d="M44 72 L56 72 M44 78 L56 78" stroke="${c.gold}" stroke-width="2"/>` +
      face(c, t) + horned(c)
  };

  function svg(type, color, set) {
    const col = color === 'b' ? 'b' : 'w';
    const manas = set === 'manas';
    const c = manas ? (col === 'b' ? ETEAM : MTEAM.w) : TEAM[col];
    const parts = manas ? (col === 'b' ? EPARTS : MPARTS) : PARTS;
    return `<svg class="anime-svg" viewBox="${manas ? '0 -14 100 114' : '0 -3 100 103'}" aria-hidden="true">${parts[type](c, col)}</svg>`;
  }
  global.AnimePieces = { svg };
})(window);
