/* Оригинальные аниме-портреты персонажей, нарисованные SVG */
(function (global) {
  'use strict';
  let uid = 0;

  function eye(cx, cy, id, look, closed, flip) {
    if (closed) {
      return `<path d="M${cx - 12},${cy} Q${cx},${cy + 8} ${cx + 12},${cy}" stroke="#2a1d33" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;
    }
    const s = flip ? -1 : 1;
    return `
      <ellipse cx="${cx}" cy="${cy}" rx="12" ry="15" fill="#fff"/>
      <ellipse cx="${cx}" cy="${cy + 1}" rx="10" ry="13.5" fill="url(#iris${id})"/>
      <ellipse cx="${cx}" cy="${cy + 2}" rx="5" ry="7" fill="#1a0f22"/>
      <circle cx="${cx - 4 * s}" cy="${cy - 5}" r="3.6" fill="#fff"/>
      <circle cx="${cx + 4 * s}" cy="${cy + 6}" r="1.8" fill="#fff" opacity=".9"/>
      <path d="M${cx - 15},${cy - 10} Q${cx},${cy - 21} ${cx + 15},${cy - 11}" stroke="#2a1d33" stroke-width="4.5" fill="none" stroke-linecap="round"/>
      <path d="M${cx - 13 * s},${cy - 10} l${-6 * s},-3" stroke="#2a1d33" stroke-width="3" stroke-linecap="round"/>`;
  }

  function render(lookOrId, opts) {
    const C = global.GameData && global.GameData.CHARACTERS;
    if (typeof lookOrId === 'string' && C[lookOrId] && C[lookOrId].customImg) {
      const sz = (opts && opts.size) || 120;
      return `<img class="avatar custom-ava" src="${C[lookOrId].customImg}" width="${sz}" height="${sz}" alt="">`;
    }
    const look = typeof lookOrId === 'string' ? C[lookOrId].look : lookOrId;
    const id = 'av' + (++uid);
    const skin = '#ffe3d3', skinS = '#f6c6b0';
    const st = look.style;
    const elder = st === 'elder';
    let back = '', front = '', extra = '', aura = '';

    if (st === 'kage') {
      aura = `<circle cx="100" cy="105" r="95" fill="url(#aura${id})"/>`;
    }
    // задние волосы
    if (st === 'twintails') {
      back = `<ellipse cx="38" cy="135" rx="24" ry="58" fill="${look.hair2}" transform="rotate(12 38 135)"/>
              <ellipse cx="162" cy="135" rx="24" ry="58" fill="${look.hair2}" transform="rotate(-12 162 135)"/>
              <ellipse cx="100" cy="95" rx="62" ry="62" fill="${look.hair2}"/>`;
      extra += `<path d="M30,62 l-14,-10 l4,18 z M30,62 l-4,-18 l-12,10 z" fill="${look.outfit2}"/><circle cx="30" cy="62" r="5" fill="#fff"/>
                <path d="M170,62 l14,-10 l-4,18 z M170,62 l4,-18 l12,10 z" fill="${look.outfit2}"/><circle cx="170" cy="62" r="5" fill="#fff"/>`;
    } else if (st === 'spiky') {
      back = `<path d="M40,120 L28,70 L52,78 L50,38 L76,58 L90,20 L104,52 L128,22 L132,58 L162,40 L152,78 L174,72 L160,120 Z" fill="${look.hair2}"/>`;
    } else if (st === 'ponytail') {
      back = `<path d="M150,70 C200,60 200,150 168,190 C178,140 170,110 150,100 Z" fill="${look.hair2}"/>
              <ellipse cx="100" cy="92" rx="58" ry="56" fill="${look.hair2}"/>`;
      extra += `<rect x="146" y="66" width="12" height="16" rx="4" fill="${look.outfit2}" transform="rotate(20 152 74)"/>`;
    } else if (st === 'short') {
      back = `<ellipse cx="100" cy="92" rx="58" ry="58" fill="${look.hair2}"/>`;
    } else if (st === 'elder') {
      back = `<ellipse cx="100" cy="100" rx="56" ry="50" fill="${look.hair2}"/>`;
    } else if (st === 'kage') {
      back = `<path d="M30,190 L36,110 L20,90 L48,84 L42,50 L74,58 L82,22 L104,50 L124,18 L130,56 L160,46 L154,84 L182,92 L164,112 L170,190 Z" fill="${look.hair2}"/>`;
    }

    // чёлка
    if (elder) {
      front = `<path d="M52,92 Q54,58 100,54 Q146,58 148,92 Q140,76 126,74 Q100,68 74,74 Q60,76 52,92 Z" fill="${look.hair}"/>
               <path d="M48,96 Q40,120 54,130 L60,100 Z M152,96 Q160,120 146,130 L140,100 Z" fill="${look.hair}"/>`;
    } else if (st === 'spiky' || st === 'kage') {
      front = `<path d="M46,112 L48,74 Q100,22 152,74 L154,112 L144,84 L138,96 L126,76 L116,94 L104,72 L94,94 L84,76 L74,96 L64,82 L58,104 Z" fill="${look.hair}"/>`;
    } else {
      front = `<path d="M46,118 L48,76 Q100,26 152,76 L154,118 L146,90 L140,98 L130,80 L118,96 L108,78 L98,96 L88,78 L78,96 L68,82 L60,100 L54,90 Z" fill="${look.hair}"/>
               <path d="M48,90 Q40,130 52,150 L60,104 Z M152,90 Q160,130 148,150 L140,104 Z" fill="${look.hair}"/>`;
    }
    // блик на волосах
    front += `<path d="M70,62 Q100,48 128,60" stroke="#fff" stroke-opacity=".35" stroke-width="5" fill="none" stroke-linecap="round"/>`;

    // аксессуары
    let acc = '';
    if (look.acc === 'star') acc = `<path d="M128,62 l4,9 10,1 -8,6 3,10 -9,-6 -9,6 3,-10 -8,-6 10,-1z" fill="#ffd166" stroke="#fff" stroke-width="1.5"/>`;
    if (look.acc === 'headband') acc = `<path d="M47,82 Q100,62 153,82 L153,92 Q100,72 47,92 Z" fill="${look.outfit2}"/><path d="M153,86 l22,6 -6,10 z M153,88 l18,18 -10,4z" fill="${look.outfit2}"/><circle cx="100" cy="76" r="6" fill="#fff"/>`;
    if (look.acc === 'clip') acc = `<path d="M60,78 l14,-8 M62,86 l14,-8" stroke="#ffd166" stroke-width="4" stroke-linecap="round"/>`;
    if (look.acc === 'glasses') acc = `<g fill="none" stroke="#2a1d33" stroke-width="2.5"><rect x="64" y="100" width="30" height="24" rx="7"/><rect x="106" y="100" width="30" height="24" rx="7"/><path d="M94,110 h12"/></g><path d="M68,104 l8,-2" stroke="#fff" stroke-width="2"/>`;
    if (look.acc === 'crown') acc = `<path d="M62,54 L70,24 L86,44 L100,16 L114,44 L130,24 L138,54 Z" fill="#ffcf4a" stroke="#8a5a00" stroke-width="2"/><circle cx="100" cy="40" r="5" fill="#ff2d55"/><circle cx="76" cy="44" r="3" fill="#b26bff"/><circle cx="124" cy="44" r="3" fill="#b26bff"/>`;
    if (look.acc === 'beard') acc = `<path d="M70,140 Q100,200 130,140 Q118,156 100,156 Q82,156 70,140 Z" fill="${look.hair}"/><path d="M84,142 Q100,134 116,142" stroke="${look.hair2}" stroke-width="5" fill="none" stroke-linecap="round"/>`;

    const brows = elder
      ? `<path d="M64,94 Q80,84 94,94 M106,94 Q120,84 136,94" stroke="${look.hair}" stroke-width="7" fill="none" stroke-linecap="round"/>`
      : `<path d="M68,88 Q80,83 92,87 M108,87 Q120,83 132,88" stroke="${look.hair2}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    const mouth = look.sleepy ? `<path d="M93,146 h13" stroke="#a0405a" stroke-width="2.5" stroke-linecap="round"/>` : st === 'kage'
      ? `<path d="M90,146 Q100,150 112,143" stroke="#5a1a2a" stroke-width="2.5" fill="none" stroke-linecap="round"/>`
      : `<path d="M92,144 Q100,151 108,144" stroke="#a0405a" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
    const blush = st === 'kage' || elder || look.sleepy ? '' : `<ellipse cx="72" cy="132" rx="9" ry="4.5" fill="#ff8fab" opacity=".45"/><ellipse cx="128" cy="132" rx="9" ry="4.5" fill="#ff8fab" opacity=".45"/>`;

    const glow = st === 'kage' ? `filter="url(#glow${id})"` : '';
    const size = (opts && opts.size) || 120;
    return `<svg class="avatar" viewBox="0 0 200 200" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="iris${id}" cx="50%" cy="35%" r="70%"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".35" stop-color="${look.eyes}"/><stop offset="1" stop-color="#1a0f22"/></radialGradient>
        <radialGradient id="aura${id}"><stop offset=".4" stop-color="#b26bff" stop-opacity=".55"/><stop offset="1" stop-color="#b26bff" stop-opacity="0"/></radialGradient>
        <filter id="glow${id}"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      </defs>
      ${aura}
      ${look.acc === 'hood' ? `<path d="M30,200 Q24,60 100,44 Q176,60 170,200 Z" fill="${look.outfit}"/><path d="M40,200 Q36,74 100,58 Q164,74 160,200" fill="none" stroke="#ffffff18" stroke-width="4"/>` : ''}
      ${back}
      <path d="M58,200 Q60,168 100,164 Q140,168 142,200 Z" fill="${look.outfit}"/>
      <path d="M84,168 L100,190 L116,168" fill="none" stroke="${look.outfit2}" stroke-width="5"/>
      <rect x="90" y="148" width="20" height="22" fill="${skinS}"/>
      <path d="M54,96 Q54,150 100,166 Q146,150 146,96 Q146,52 100,52 Q54,52 54,96 Z" fill="${skin}"/>
      <ellipse cx="52" cy="112" rx="6" ry="10" fill="${skinS}"/><ellipse cx="148" cy="112" rx="6" ry="10" fill="${skinS}"/>
      ${blush}
      <g ${glow}>${eye(79, 113, id, look, elder)}${eye(121, 113, id, look, elder, true)}</g>
      ${look.sleepy ? `<path d="M63,96 h32 v13 Q79,104 63,109 Z M105,96 h32 v13 Q121,104 105,109 Z" fill="${skin}"/>
        <path d="M64,109 Q79,103 94,108 M106,108 Q121,103 136,109" stroke="#2a1d33" stroke-width="3.5" fill="none" stroke-linecap="round"/>` : ''}
      ${brows}
      <path d="M100,124 l-2,8 h4" stroke="${skinS}" stroke-width="2" fill="none"/>
      ${mouth}
      ${front}
      ${extra}
      ${acc}
    </svg>`;
  }

  global.Avatar = { render };
})(typeof window !== 'undefined' ? window : globalThis);
