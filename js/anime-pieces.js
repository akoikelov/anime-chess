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

  function svg(type, color) {
    const c = TEAM[color === 'b' ? 'b' : 'w'];
    return `<svg class="anime-svg" viewBox="0 -3 100 103" aria-hidden="true">${PARTS[type](c, color === 'b' ? 'b' : 'w')}</svg>`;
  }
  global.AnimePieces = { svg };
})(window);
