/* Питомец-дракончик: рисунок SVG для 5 стадий (яйцо → древний дракон) и 4 стихий */
(function (global) {
  'use strict';
  const ELEMS = {
    fire: { name: 'Огненный', main: '#ff7a45', dark: '#c4401c', belly: '#ffd9a0', accent: '#ffd36e', eye: '#7a1e00', glow: '#ff8a3d' },
    ice: { name: 'Ледяной', main: '#7fd3ff', dark: '#3b8fd1', belly: '#e6f8ff', accent: '#ffffff', eye: '#0d3a66', glow: '#9fe8ff' },
    storm: { name: 'Грозовой', main: '#a98bff', dark: '#6a4bd1', belly: '#efe6ff', accent: '#ffe066', eye: '#2a1066', glow: '#c9a8ff' },
    forest: { name: 'Лесной', main: '#6fd68b', dark: '#2f9a55', belly: '#e9ffd9', accent: '#ffb3d1', eye: '#0f3d22', glow: '#8cf0a8' }
  };
  const STAGES = [
    { name: 'Яйцо', need: 0 }, { name: 'Малыш', need: 15 }, { name: 'Юный дракон', need: 50 },
    { name: 'Боевой дракон', need: 120 }, { name: 'Древний дракон', need: 250 }
  ];
  function stageOf(food) { let s = 0; STAGES.forEach((st, i) => { if (food >= st.need) s = i; }); return s; }

  function egg(c, progress) {
    const cracks = progress > .3 ? `<path d="M78 92 l10 8 l-6 8 l12 6" stroke="#5a3d2a" stroke-width="3" fill="none" stroke-linecap="round"/>` : '';
    const cracks2 = progress > .65 ? `<path d="M118 120 l-8 8 l8 6 l-10 10" stroke="#5a3d2a" stroke-width="3" fill="none" stroke-linecap="round"/>` : '';
    return `<g class="dr-egg">
      <ellipse cx="100" cy="182" rx="46" ry="8" fill="#0004"/>
      <path d="M100 38 C140 38 152 110 148 136 C144 168 124 182 100 182 C76 182 56 168 52 136 C48 110 60 38 100 38Z" fill="${c.belly}" stroke="${c.dark}" stroke-width="4"/>
      <circle cx="82" cy="78" r="9" fill="${c.main}"/><circle cx="122" cy="100" r="13" fill="${c.main}"/><circle cx="78" cy="138" r="11" fill="${c.main}"/><circle cx="118" cy="152" r="7" fill="${c.main}"/>
      <ellipse cx="84" cy="64" rx="8" ry="14" fill="#fff8" transform="rotate(-20 84 64)"/>
      ${cracks}${cracks2}
    </g>`;
  }

  function dragon(c, stage, mood) {
    const k = [0, .72, .84, .92, .95][stage];
    const wing = [0, 26, 38, 50, 58][stage];
    const horn = [0, 6, 12, 18, 22][stage];
    const sad = mood === 'sad', happy = mood === 'happy';
    const eyes = sad
      ? `<path d="M80 92 q8 6 16 0" stroke="${c.eye}" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M106 92 q8 6 16 0" stroke="${c.eye}" stroke-width="4" fill="none" stroke-linecap="round"/>`
      : `<ellipse cx="88" cy="90" rx="9" ry="12" fill="${c.eye}"/><ellipse cx="114" cy="90" rx="9" ry="12" fill="${c.eye}"/>
         <circle cx="91" cy="85" r="4" fill="#fff"/><circle cx="117" cy="85" r="4" fill="#fff"/><circle cx="85" cy="95" r="2" fill="#fff"/><circle cx="111" cy="95" r="2" fill="#fff"/>`;
    const mouth = sad ? `<path d="M94 112 q7 -6 14 0" stroke="${c.eye}" stroke-width="3" fill="none" stroke-linecap="round"/>`
      : happy ? `<path d="M92 108 q9 12 18 0 z" fill="#c2304f"/><path d="M96 108 l2 4 l2 -4" fill="#fff"/>`
        : `<path d="M94 109 q7 6 14 0" stroke="${c.eye}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    const spikes = stage >= 3 ? `<g fill="${c.accent}" stroke="${c.dark}" stroke-width="2">
      <path d="M140 118 l12 -6 l-4 12 z"/><path d="M146 134 l13 -3 l-7 11 z"/><path d="M148 150 l12 1 l-9 9 z"/></g>` : '';
    const crown = stage >= 4 ? `<g transform="translate(100 46)"><path d="M-18 6 L-14 -12 L-6 0 L0 -16 L6 0 L14 -12 L18 6 Z" fill="#ffd36e" stroke="#b8860b" stroke-width="2"/>
      <circle cx="0" cy="-2" r="3" fill="#ff4d7a"/></g>` : '';
    const aura = stage >= 4 ? `<circle cx="100" cy="115" r="92" fill="url(#drAura)"/>` : '';
    const flame = happy && stage >= 2 ? `<g class="dr-breath"><path d="M112 108 q30 -6 48 6 q-16 2 -14 10 q-14 -8 -34 -10z" fill="${c.glow}" opacity=".85"/></g>` : '';
    return `<g transform="translate(100 120) scale(${k}) translate(-100 -120)">
      ${aura}
      <ellipse cx="100" cy="186" rx="${44 + stage * 4}" ry="8" fill="#0004"/>
      <!-- крылья -->
      <g class="dr-wing l"><path d="M70 122 C${60 - wing} ${100 - wing} ${50 - wing * .6} ${70 - wing * .4} ${64 - wing * .2} ${84 - wing * .6} C66 100 70 108 76 114Z" fill="${c.main}" stroke="${c.dark}" stroke-width="3"/>
        <path d="M70 120 L${58 - wing * .6} ${92 - wing * .5}" stroke="${c.dark}" stroke-width="2"/></g>
      <g class="dr-wing r"><path d="M130 122 C${140 + wing} ${100 - wing} ${150 + wing * .6} ${70 - wing * .4} ${136 + wing * .2} ${84 - wing * .6} C134 100 130 108 124 114Z" fill="${c.main}" stroke="${c.dark}" stroke-width="3"/>
        <path d="M130 120 L${142 + wing * .6} ${92 - wing * .5}" stroke="${c.dark}" stroke-width="2"/></g>
      <!-- хвост -->
      <path class="dr-tail" d="M132 164 C160 172 172 150 168 136" stroke="${c.main}" stroke-width="14" fill="none" stroke-linecap="round"/>
      <path d="M168 136 l-10 -10 l16 -2 z" fill="${c.accent}" stroke="${c.dark}" stroke-width="2"/>
      ${spikes}
      <!-- тело -->
      <ellipse cx="100" cy="148" rx="40" ry="36" fill="${c.main}" stroke="${c.dark}" stroke-width="3"/>
      <ellipse cx="100" cy="154" rx="24" ry="26" fill="${c.belly}"/>
      <path d="M84 146 h32 M82 158 h36 M86 170 h28" stroke="${c.dark}" stroke-opacity=".25" stroke-width="2"/>
      <!-- лапки -->
      <ellipse cx="78" cy="180" rx="12" ry="8" fill="${c.main}" stroke="${c.dark}" stroke-width="3"/><ellipse cx="122" cy="180" rx="12" ry="8" fill="${c.main}" stroke="${c.dark}" stroke-width="3"/>
      <ellipse cx="74" cy="140" rx="8" ry="11" fill="${c.main}" stroke="${c.dark}" stroke-width="3" transform="rotate(25 74 140)"/>
      <ellipse cx="126" cy="140" rx="8" ry="11" fill="${c.main}" stroke="${c.dark}" stroke-width="3" transform="rotate(-25 126 140)"/>
      <!-- голова -->
      <g class="dr-head">
        <path d="M76 70 l-6 ${-horn} l14 ${horn * .5 + 4}z" fill="${c.accent}" stroke="${c.dark}" stroke-width="2"/>
        <path d="M124 70 l6 ${-horn} l-14 ${horn * .5 + 4}z" fill="${c.accent}" stroke="${c.dark}" stroke-width="2"/>
        <ellipse cx="100" cy="96" rx="40" ry="34" fill="${c.main}" stroke="${c.dark}" stroke-width="3"/>
        <ellipse cx="101" cy="108" rx="20" ry="12" fill="${c.belly}"/>
        <circle cx="95" cy="104" r="1.8" fill="${c.dark}"/><circle cx="107" cy="104" r="1.8" fill="${c.dark}"/>
        ${eyes}${mouth}
        <ellipse cx="74" cy="106" rx="7" ry="4" fill="#ff7eb6" opacity="${happy ? .6 : .35}"/><ellipse cx="128" cy="106" rx="7" ry="4" fill="#ff7eb6" opacity="${happy ? .6 : .35}"/>
        ${crown}
      </g>
      ${flame}
    </g>`;
  }

  function render(pet, opts) {
    opts = opts || {};
    const size = opts.size || 200;
    const c = ELEMS[pet.elem] || ELEMS.fire;
    const st = stageOf(pet.food || 0);
    const nx = STAGES[st + 1];
    const progress = nx ? ((pet.food || 0) - STAGES[st].need) / (nx.need - STAGES[st].need) : 1;
    const body = st === 0 ? egg(c, progress) : dragon(c, st, opts.mood || 'ok');
    return `<svg class="dragon st${st} ${opts.mood || ''}" width="${size}" height="${size}" viewBox="0 -12 200 212">
      <defs><radialGradient id="drAura"><stop offset="0" stop-color="${c.glow}" stop-opacity=".55"/><stop offset="1" stop-color="${c.glow}" stop-opacity="0"/></radialGradient></defs>
      ${body}</svg>`;
  }
  global.Dragon = { render, stageOf, STAGES, ELEMS };
})(window);
