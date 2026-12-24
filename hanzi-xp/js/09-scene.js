/*
 * Hanzi XP - 09-scene.js
 * The world behind the game: an ink-painting valley on a lantern night, always on screen.
 *
 * It is a fixed layer under the whole app (#world, made here), drawn from the player's own day,
 * so it is a picture of progress and not decoration:
 *   - the sky follows the real clock: dawn, day, dusk, night
 *   - ten lanterns hang across it, one for each activity; a lantern is lit when that activity
 *     is done today
 *   - the valley fills in as the lifetime rank rises: a pavilion, a bridge, a pagoda, a boat,
 *     cranes, a plum tree in flower, and at the top rank a lit pagoda
 * The dark theme paints it as a deep indigo night with warm light; the light theme paints the
 * same valley as an ink wash on rice paper.
 *
 *   World.paint({just})     redraw from today's record (the home screen calls it)
 *   World.mode(name)        'home' (vivid) | 'round' (the valley sits low, behind the cards, with
 *                           the near bank in front) | 'result' (the same, unveiled) | 'calm'
 *                           Going between the table and anywhere else is a short camera move:
 *                           the valley sinks or rises and a bank of mist passes.
 *   World.warm(n)           the glow a run of right answers builds up; World.flicker() on a miss
 *   seasonOf(date)          'winter' | 'spring' | 'summer' | 'autumn', from the real date: the air
 *                           carries light snow, petals, fireflies or falling leaves to match
 *   sparks(el, opts)        a burst of gold from an element
 *   risingLanterns()        lanterns floating up behind a result card
 *   fireworks()             for a Dare that was won (over the whole screen)
 *   countUp(el, from, to)   a number that counts up
 *
 * Everything here is cosmetic. Nothing reads it back, and it all stands still when the phone
 * asks for reduced motion or the page is hidden.
 */
'use strict';

const SCENE_W = 400,
  SCENE_H = 820;
// sky: top, middle, horizon. karst: the far peaks. ridge: far, middle, near. water: top, bottom.
const SCENE_PAL = {
  dark: {
    night: { sky: ['#060920', '#101848', '#2b3172'], karst: '#3a4486', ridge: ['#26326c', '#182252', '#0d1538'], water: ['#16205a', '#0a0e2c'], ink: '#050818', mist: 0.1, orb: '#f6f1dc' },
    dusk: { sky: ['#181540', '#6d3565', '#e58b55'], karst: '#935479', ridge: ['#5c3a6e', '#3a2757', '#1e1640'], water: ['#70405f', '#120f32'], ink: '#140e2a', mist: 0.16, orb: '#ffd9a0' },
    dawn: { sky: ['#141d4c', '#75588c', '#f0b295'], karst: '#9480aa', ridge: ['#5f5c92', '#3c3f76', '#1e2350'], water: ['#806c96', '#12173f'], ink: '#12183a', mist: 0.22, orb: '#ffe2b8' },
    day: { sky: ['#0d2452', '#2c5f98', '#8ebdd6'], karst: '#6f9dba', ridge: ['#41708f', '#285078', '#142d58'], water: ['#3a7096', '#0d1a44'], ink: '#0b1c3c', mist: 0.2, orb: '#fff3c8' },
  },
  light: {
    night: { sky: ['#dcd8de', '#c2c7da', '#aab4d2'], karst: '#b0b8d0', ridge: ['#8d97b8', '#66719a', '#3c4672'], water: ['#b4bcd6', '#ece3d0'], ink: '#262d52', mist: 0.5, orb: '#fffdf2' },
    dusk: { sky: ['#f1e4d0', '#f1cba6', '#e69c7c'], karst: '#deb7aa', ridge: ['#b98f98', '#8a6c88', '#4f4468'], water: ['#eab99c', '#f1e6d2'], ink: '#3a2c4c', mist: 0.5, orb: '#d9432f' },
    dawn: { sky: ['#f6ecd8', '#f6dcc8', '#f3c4b0'], karst: '#e4c8c6', ridge: ['#c7a9b4', '#9c8aa6', '#5d5c86'], water: ['#f0cfc0', '#f3e9d6'], ink: '#3a3558', mist: 0.6, orb: '#d9432f' },
    day: { sky: ['#f6ecd8', '#e6ede8', '#cde2e6'], karst: '#c5d4d8', ridge: ['#a9bcc4', '#7f98a8', '#4d6a80'], water: ['#cfe0e2', '#f3e9d6'], ink: '#2b3b4d', mist: 0.65, orb: '#d9432f' },
  },
};
function scenePhase(hour) {
  if (hour >= 5 && hour < 8) return 'dawn';
  if (hour >= 8 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
}
// A smooth ridge line through the given heights, closed along the bottom of the picture.
function ridgePath(ys, w, bottom) {
  const step = w / (ys.length - 1);
  let d = 'M0,' + ys[0];
  for (let i = 1; i < ys.length; i++) {
    const x0 = (i - 1) * step,
      x1 = i * step,
      mx = (x0 + x1) / 2;
    d += ' C' + mx.toFixed(1) + ',' + ys[i - 1] + ' ' + mx.toFixed(1) + ',' + ys[i] + ' ' + x1.toFixed(1) + ',' + ys[i];
  }
  return d + ' V' + bottom + ' H0 Z';
}
// The season of a date (northern calendar): light snow from December to February, petals in
// spring, fireflies on summer nights, falling leaves in autumn.
function seasonOf(d) {
  const m = (d || new Date()).getMonth();
  return m === 11 || m < 2 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'autumn';
}
const reducedMotion = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

// The three layers of the picture, as SVG markup: sky, land and the string of lanterns.
function sceneLayers(o) {
  const keys = new Set(o.keys || []);
  const rank = o.rank || 0;
  const hour = o.hour;
  const dark = !!o.dark;
  const phase = scenePhase(hour);
  const P = SCENE_PAL[dark ? 'dark' : 'light'][phase];
  const night = phase === 'night';
  const W = SCENE_W,
    H = SCENE_H;
  const open = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" lang="zh-CN">';
  const stop = (off, col, op) => '<stop offset="' + off + '" stop-color="' + col + '"' + (op == null ? '' : ' stop-opacity="' + op + '"') + '/>';
  const lin = (id, stops) => '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' + stops + '</linearGradient>';

  // ---- sky ----
  const sky = [open, '<defs>', lin('wSky', stop(0, P.sky[0]) + stop(0.24, P.sky[1]) + stop(0.4, P.sky[2]) + stop(1, P.sky[2])), '<radialGradient id="wOrb">' + stop(0, dark ? '#fff' : P.orb, dark ? 0.5 : 0.28) + stop(1, dark ? '#fff' : P.orb, 0) + '</radialGradient>', '</defs>', '<rect width="' + W + '" height="' + H + '" fill="url(#wSky)"/>'];
  if (dark && (night || phase === 'dusk')) {
    let seed = 7;
    const r = () => ((seed = (seed * 16807) % 2147483647) % 1000) / 1000;
    for (let i = 0; i < (night ? 70 : 20); i++) sky.push('<circle cx="' + (r() * W).toFixed(1) + '" cy="' + (r() * r() * 250).toFixed(1) + '" r="' + (0.35 + r() * 0.85).toFixed(2) + '" fill="#fff" opacity="' + (0.35 + r() * 0.6).toFixed(2) + '"/>');
  }
  // sun or moon, travelling across the right of the sky with the clock
  const t = night ? clamp(((hour + 4) % 24) / 9, 0, 1) : clamp((hour - 5) / 15, 0, 1);
  const ox = 272 + t * 84,
    oy = 190 - Math.sin(t * Math.PI) * 44;
  sky.push('<g class="sc-orb">');
  if (night) {
    sky.push('<circle cx="' + ox + '" cy="' + oy + '" r="46" fill="url(#wOrb)"/>', '<circle cx="' + ox + '" cy="' + oy + '" r="14" fill="' + P.orb + '"/>');
    if (dark) sky.push('<circle cx="' + (ox + 5.5) + '" cy="' + (oy - 4.5) + '" r="12.4" fill="' + P.sky[1] + '" opacity=".6"/>');
    else sky.push('<circle cx="' + ox + '" cy="' + oy + '" r="14" fill="none" stroke="' + P.ink + '" stroke-width=".7" opacity=".4"/>');
  } else {
    sky.push('<circle cx="' + ox + '" cy="' + oy + '" r="' + (dark ? 52 : 40) + '" fill="url(#wOrb)"/>', '<circle cx="' + ox + '" cy="' + oy + '" r="' + (dark ? 15 : 13) + '" fill="' + P.orb + '"/>');
  }
  sky.push('</g></svg>');

  // ---- land ----
  const D = 185; // how far down the valley sits
  const ink = P.ink;
  const land = [
    open,
    '<defs>',
    lin('wKarst', stop(0, P.karst, 0.85) + stop(1, P.karst, 0.1)),
    lin('wR1', stop(0, P.ridge[0]) + stop(1, P.ridge[0], 0.55)),
    lin('wR2', stop(0, P.ridge[1]) + stop(1, P.ridge[1], 0.75)),
    lin('wWater', stop(0, P.water[0]) + stop(0.32, P.water[1], 0.85) + stop(0.7, P.water[1], 0)),
    lin('wRefl', stop(0, dark ? '#ffe9b8' : '#fff', dark ? 0.34 : 0.5) + stop(1, '#fff', 0)),
    '<radialGradient id="wGlow">' + stop(0, '#ffd27a', 0.95) + stop(0.45, '#ff9a3c', 0.4) + stop(1, '#ff7a2a', 0) + '</radialGradient>',
    '<radialGradient id="wMist">' + stop(0, '#fff', P.mist) + stop(1, '#fff', 0) + '</radialGradient>',
    '</defs>',
    // far peaks, steep like the hills along the Li river
    '<path fill="url(#wKarst)" d="M0,262 C14,262 20,228 30,226 C40,224 44,252 56,252 C66,252 70,204 82,202 C94,200 98,246 110,248 C122,250 128,222 138,220 C148,218 152,256 170,258 C196,260 204,236 214,234 C224,232 230,250 242,250 C252,250 258,210 270,208 C282,206 288,244 300,246 C312,248 318,226 328,224 C338,222 344,254 358,254 C370,254 376,234 386,234 C394,234 398,250 400,252 V330 H0 Z"/>',
    '<ellipse cx="120" cy="' + (D + 82) + '" rx="210" ry="18" fill="url(#wMist)"/>',
    '<path d="' + ridgePath([118, 96, 108, 74, 100, 86, 110, 78, 98, 70, 96, 84, 100].map((y) => y + D), W, D + 160) + '" fill="url(#wR1)"/>',
    '<ellipse cx="270" cy="' + (D + 122) + '" rx="230" ry="16" fill="url(#wMist)"/>',
    '<path d="' + ridgePath([134, 124, 110, 126, 116, 132, 120, 104, 122, 130, 118, 128, 136].map((y) => y + D), W, D + 160) + '" fill="url(#wR2)"/>',
    '<g transform="translate(0,' + D + ')">',
  ];
  // what the valley has gained with rank, standing on the middle ridge
  if (rank >= 3) {
    const px = 292,
      py = 108;
    let g = '<g fill="' + ink + '">';
    for (let i = 0; i < 4; i++) {
      const w = 22 - i * 4,
        y = py - i * 9;
      g += '<path d="M' + (px - w / 2 - 4) + ',' + y + ' Q' + px + ',' + (y - 5) + ' ' + (px + w / 2 + 4) + ',' + y + ' L' + (px + w / 2) + ',' + (y - 2.5) + ' H' + (px - w / 2) + ' Z"/><rect x="' + (px - w / 2 + 2) + '" y="' + (y - 9) + '" width="' + (w - 4) + '" height="7"/>';
    }
    g += '<rect x="' + (px - 0.7) + '" y="' + (py - 46) + '" width="1.4" height="10"/></g>';
    if (rank >= 7) g += '<circle class="sc-pulse" cx="' + px + '" cy="' + (py - 14) + '" r="26" fill="url(#wGlow)"/>' + [0, 1, 2, 3].map((i) => '<rect x="' + (px - 1.5) + '" y="' + (py - 7 - i * 9) + '" width="3" height="4" fill="#ffd27a"/>').join('');
    land.push(g);
  }
  if (rank >= 1) land.push('<g fill="' + ink + '"><path d="M88,118 Q102,108 116,118 L112,119 H92 Z"/><rect x="93" y="119" width="1.6" height="9"/><rect x="109.4" y="119" width="1.6" height="9"/><rect x="101.2" y="119" width="1.6" height="9"/><rect x="90" y="127.5" width="24" height="1.8"/></g>', dark ? '<circle cx="102" cy="122" r="1.6" fill="#ffc35a"/><circle cx="102" cy="122" r="7" fill="url(#wGlow)" opacity=".6"/>' : '');
  if (rank >= 6) {
    let g = '<g stroke="' + ink + '" stroke-width="1.6" fill="none" stroke-linecap="round"><path d="M352,140 C350,128 356,122 352,112 M352,124 C360,120 364,114 370,112 M353,118 C346,114 342,108 338,106"/></g>';
    const dots = [[352, 111], [370, 111], [338, 105], [361, 117], [345, 112], [357, 106], [366, 116], [342, 109], [349, 104]];
    g += dots.map((d, i) => '<circle cx="' + d[0] + '" cy="' + d[1] + '" r="' + (i % 2 ? 2 : 2.6) + '" fill="' + (i % 3 ? '#f7a8c0' : '#ffd0de') + '"/>').join('');
    land.push(g);
  }
  // near ridge with pines, then the water
  land.push('<path d="' + ridgePath([150, 142, 148, 138, 146, 150, 152, 146, 140, 148, 152, 144, 150], W, 158) + '" fill="' + P.ridge[2] + '"/>');
  const pine = (x, y, k) => '<path transform="translate(' + x + ',' + y + ') scale(' + k + ')" d="M0,-16 L5,-7 H2.5 L7,0 H1 V5 H-1 V0 H-7 L-2.5,-7 H-5 Z" fill="' + ink + '"/>';
  land.push(pine(26, 144, 1), pine(40, 146, 0.75), pine(182, 148, 0.8), pine(232, 146, 1.05), pine(318, 146, 0.7));
  land.push('<rect y="154" width="' + W + '" height="' + (H - D - 154) + '" fill="url(#wWater)"/>');
  // the ridge mirrored in the water, and the light of the sun or moon lying on it
  land.push('<path d="' + ridgePath([150, 142, 148, 138, 146, 150, 152, 146, 140, 148, 152, 144, 150], W, 158) + '" fill="' + P.ridge[2] + '" opacity=".28" transform="translate(0,310) scale(1,-1)"/>');
  land.push('<rect class="sc-refl" x="' + (ox - 16) + '" y="156" width="32" height="150" fill="url(#wRefl)" opacity=".7"/>');
  if (rank >= 2) land.push('<path d="M120,160 Q160,136 200,160" fill="none" stroke="' + ink + '" stroke-width="3"/><path d="M120,160 Q160,141 200,160" fill="none" stroke="' + ink + '" stroke-width="1" opacity=".6" transform="translate(0,-4)"/>');
  land.push('<g stroke="#fff" stroke-linecap="round" opacity="' + (dark ? 0.16 : 0.6) + '"><path d="M20,168 h36 M96,176 h50 M210,170 h30 M270,180 h44 M330,166 h28 M150,190 h40 M40,194 h22 M250,204 h60 M70,214 h46 M320,226 h40 M150,240 h70"/></g>');
  if (rank >= 4) land.push('<g class="sc-boat"><path d="M246,172 q14,7 30,0 l-3,5 h-24 z" fill="' + ink + '"/><path d="M262,172 v-13" stroke="' + ink + '" stroke-width="1.2"/><circle cx="262" cy="158" r="2.4" fill="#ffb84a"/><circle cx="262" cy="158" r="8" fill="url(#wGlow)" opacity=".7"/></g>');
  if (rank >= 5) land.push('<g class="sc-cranes" fill="none" stroke="' + (dark ? '#dfe6f5' : ink) + '" stroke-width="1.4" stroke-linecap="round"><path d="M0,0 q5,-5 9,0 q4,-5 9,0"/><path d="M22,9 q4,-4 7,0 q3,-4 7,0"/><path d="M-14,12 q4,-4 7,0 q3,-4 7,0"/></g>');
  land.push('</g></svg>');

  // ---- the ten lanterns, on a string that sags across the sky ----
  const lan = [open, '<defs><radialGradient id="wHalo">' + stop(0, '#ffd27a', 0.95) + stop(0.45, '#ff9a3c', 0.4) + stop(1, '#ff7a2a', 0) + '</radialGradient>', lin('wLit', stop(0, '#ff7a45') + stop(0.5, '#e3342b') + stop(1, '#a81d1d')), '</defs>'];
  const n = XP.ACTS.length;
  const lx = (i) => 22 + (i * (W - 44)) / (n - 1);
  const ly = (i) => 72 + Math.sin((Math.PI * i) / (n - 1)) * 15;
  const cord = dark ? '#c9d3ea' : ink;
  let str = 'M-4,66';
  for (let i = 0; i < n; i++) str += ' L' + lx(i).toFixed(1) + ',' + ly(i).toFixed(1);
  lan.push('<path d="' + str + ' L' + (W + 4) + ',66" fill="none" stroke="' + cord + '" stroke-width=".8" opacity=".6"/>');
  XP.ACTS.forEach((a, i) => {
    const lit = keys.has(a.key);
    const cls = 'sc-lan' + (lit ? ' lit' : '') + (o.just === a.key ? ' just' : '');
    lan.push(
      '<g transform="translate(' + lx(i).toFixed(1) + ',' + ly(i).toFixed(1) + ')"><g class="' + cls + '" style="animation-delay:' + (-(i * 0.47) % 3).toFixed(2) + 's">',
      lit ? '<circle class="sc-halo" cx="0" cy="17" r="24" fill="url(#wHalo)"/>' : '',
      '<path d="M0,0 v5" stroke="' + cord + '" stroke-width=".8"/>',
      '<rect x="-5" y="4.5" width="10" height="2.4" rx="1" fill="' + (lit ? '#5a1512' : ink) + '" opacity="' + (lit ? 1 : 0.7) + '"/>',
      '<rect x="-9.5" y="6.5" width="19" height="21" rx="8" fill="' + (lit ? 'url(#wLit)' : dark ? 'rgba(222,220,226,.8)' : 'rgba(255,255,255,.7)') + '" stroke="' + (lit ? '#7a1714' : dark ? 'rgba(255,255,255,.75)' : ink) + '" stroke-width="' + (lit ? 0.6 : 0.8) + '"/>',
      '<rect x="-5" y="27" width="10" height="2.2" rx="1" fill="' + (lit ? '#5a1512' : ink) + '" opacity="' + (lit ? 1 : 0.7) + '"/>',
      lit ? '<path d="M0,29 v7" stroke="#ffcf6a" stroke-width="1.1"/>' : '',
      '<text x="0" y="' + (lit ? 21.3 : 21.6) + '" text-anchor="middle" font-size="' + (lit ? 11.5 : 12.5) + '" font-weight="700" fill="' + (lit ? '#ffe9b8' : dark ? '#1a1c3c' : ink) + '">' + a.tag + '</text>',
      '</g></g>',
    );
  });
  lan.push('</svg>');

  // ---- the near bank, seen only inside a round: reeds, a stone lantern, lights set on the water ----
  const fi = dark ? P.ink : P.ridge[2];
  const reed = (x, y, lean, len) => '<path d="M' + x + ',' + y + ' q' + (lean * 0.2).toFixed(1) + ',' + (-len * 0.6).toFixed(1) + ' ' + lean + ',' + -len + '" /><ellipse cx="' + (x + lean * 0.93).toFixed(1) + '" cy="' + (y - len * 0.9).toFixed(1) + '" rx="1.7" ry="6.5" transform="rotate(' + (lean * 1.6).toFixed(0) + ' ' + (x + lean * 0.93).toFixed(1) + ' ' + (y - len * 0.9).toFixed(1) + ')" fill="' + fi + '" stroke="none"/>';
  const float = (x, y, k) =>
    '<g transform="translate(' + x + ',' + y + ') scale(' + k + ')"><ellipse cx="0" cy="3" rx="20" ry="7" fill="url(#wGlowF)" opacity=".8"/><rect x="-1.2" y="4" width="2.4" height="20" fill="url(#wReflF)"/><path d="M-6,2 q6,4 12,0 l-1.5,-2.5 h-9 z" fill="' + (dark ? '#7a1c1a' : '#b3261e') + '"/><path d="M-3.4,-0.5 v-6 q3.4,-2.4 6.8,0 v6 z" fill="#ffc35a"/><path d="M-1.2,-1 v-4 q1.2,-1 2.4,0 v4 z" fill="#fff3c4"/></g>';
  const fore = [
    '<svg viewBox="0 0 400 230" preserveAspectRatio="xMidYMax meet">',
    '<defs><radialGradient id="wGlowF">' + stop(0, '#ffd27a', dark ? 0.9 : 0.75) + stop(0.4, '#ff9a3c', dark ? 0.38 : 0.3) + stop(1, '#ff7a2a', 0) + '</radialGradient>',
    lin('wReflF', stop(0, '#ffc35a', dark ? 0.6 : 0.75) + stop(1, '#ffc35a', 0)),
    '</defs>',
    float(128, 96, 1),
    float(214, 128, 1.25),
    float(268, 84, 0.8),
    float(176, 62, 0.62),
    // the bank on the left, with reeds
    '<path d="M0,230 V174 C30,166 58,170 86,182 C116,195 134,214 152,230 Z" fill="' + fi + '"/>',
    '<g class="sc-reeds" fill="none" stroke="' + fi + '" stroke-width="1.6" stroke-linecap="round">' + reed(14, 176, 10, 112) + reed(24, 174, -6, 88) + reed(36, 174, 16, 124) + reed(48, 176, 4, 76) + reed(62, 178, 20, 96) + reed(76, 182, 9, 60) + '</g>',
    // the bank on the right, with a stone lantern
    '<path d="M400,230 V160 C372,154 344,162 318,178 C292,194 270,214 252,230 Z" fill="' + fi + '"/>',
    '<circle cx="350" cy="112" r="56" fill="url(#wGlowF)"/>',
    '<g transform="translate(0,20)"><g fill="' + fi + '"><path d="M338,142 h24 l3,6 h-30 z"/><rect x="346" y="106" width="8" height="37"/><path d="M339,106 h22 l-3,-5 h-16 z"/><rect x="341" y="82" width="18" height="20" rx="1"/><path d="M328,82 q10,-2 14,-12 h16 q4,10 14,12 l-2,3 h-40 z"/><rect x="347" y="64" width="6" height="7" rx="2"/><circle cx="350" cy="62" r="2.6"/></g>',
    '<rect x="344.5" y="85" width="11" height="14" rx="1.5" fill="#ffd27a"/><rect x="347.5" y="88" width="5" height="9" rx="1" fill="#fff6d2"/></g>',
    '<g fill="none" stroke="' + fi + '" stroke-width="1.5" stroke-linecap="round">' + reed(388, 164, -12, 86) + reed(378, 164, -3, 58) + reed(322, 178, -10, 52) + '</g>',
    '</svg>',
  ];
  return { phase, sky: sky.join(''), land: land.join(''), lan: lan.join(''), fore: fore.join('') };
}

// ---------- the world: the fixed layer under the app ----------
const World = {
  el: null,
  key: '',
  modeName: 'home',
  heat: 0,
  just: null,
  init() {
    if (this.el) return;
    const mk = (cls) => h('div', { class: cls });
    this.sky = mk('w-layer w-sky');
    this.land = mk('w-layer w-land');
    this.lan = mk('w-layer w-lan');
    this.canvas = h('canvas', { class: 'w-air' });
    this.glow = mk('w-warm');
    this.fore = mk('w-fore');
    this.box = h('div', { class: 'w-box' }, this.sky, h('div', { class: 'w-cloud a' }), h('div', { class: 'w-cloud b' }), this.land, h('div', { class: 'w-mist a' }), h('div', { class: 'w-mist b' }), this.lan);
    this.el = h('div', { id: 'world', 'aria-hidden': 'true' }, this.box, mk('w-fog'), this.fore, mk('w-veil'), this.glow, this.canvas, mk('w-pass'), mk('w-grain'));
    document.body.prepend(this.el);
    document.body.setAttribute('data-world', this.modeName);
    const fit = () => {
      const u = Math.max(window.innerWidth / SCENE_W, window.innerHeight / SCENE_H);
      document.documentElement.style.setProperty('--wu', Math.min(u, 1.55).toFixed(4));
      Air.resize();
    };
    window.addEventListener('resize', fit);
    fit();
    // the valley slides away a little as the home screen scrolls
    let raf = 0;
    screenEl.addEventListener(
      'scroll',
      () => {
        if (raf || this.modeName !== 'home') return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          this.el.style.setProperty('--sy', String(this.modeName === 'home' ? clamp(Math.round(screenEl.scrollTop), 0, 320) : 0));
          Air.touch();
        });
      },
      { passive: true },
    );
    // the sky follows the clock
    setInterval(() => !document.hidden && this.paint(), 10 * MIN);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        this.paint();
        Air.touch();
      } else Air.wake();
    });
    try {
      window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', () => Air.wake());
    } catch (e) {}
    Air.init(this.canvas);
    for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, () => Air.touch(), { passive: true, capture: true });
    Air.touch();
  },
  // Redraw if anything the picture shows has changed. o.just: the activity whose lantern lights now.
  paint(o) {
    this.init();
    o = o || {};
    let keys = [],
      rank = 0;
    try {
      keys = Day.score().keys;
      rank = XP.rankFor(Day.lifetime()).index;
    } catch (e) {}
    const now = new Date();
    const hour = now.getHours() + now.getMinutes() / 60;
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    this.season = seasonOf(now);
    const key = [dark, Math.floor(hour * 2), rank, keys.join(), o.just || '', this.season].join('|');
    if (key === this.key) return;
    this.key = key;
    const L = sceneLayers({ keys, rank, hour, dark, just: o.just });
    this.sky.innerHTML = L.sky;
    this.land.innerHTML = L.land;
    this.lan.innerHTML = L.lan;
    // the lamp's glow is its own small layer, so its slow pulse costs no repaint
    this.fore.innerHTML = L.fore + '<div class="w-lamp"></div>';
    this.phase = L.phase;
    this.dark = dark;
    this.el.className = (dark ? 'dark ' : 'light ') + L.phase + ' ' + this.season;
    Air.wake();
    if (typeof Ambience !== 'undefined') Ambience.sync();
    this.bars();
  },
  // The phone's status bar and navigation bar continue the picture: the top takes the colour of
  // the sky at the top edge (behind its veil away from the table), the bottom the colour of the
  // bar at the foot of the page. Sent to the Android app, and to the browser as theme-color.
  bars() {
    clearTimeout(this.barsT);
    this.barsT = setTimeout(() => {
      const pal = (SCENE_PAL[this.dark ? 'dark' : 'light'] || {})[this.phase];
      if (!pal) return;
      const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
      const mix = (a, b, k) => '#' + a.map((v, i) => Math.round(v + (b[i] - v) * k).toString(16).padStart(2, '0')).join('');
      const cs = getComputedStyle(this.el);
      const veil = cs.getPropertyValue('--veil').split(',').map(Number);
      const k = parseFloat(cs.getPropertyValue('--veil-k')) || 0;
      const veiled = this.modeName === 'round' || this.modeName === 'calm';
      const top = veiled && veil.length === 3 ? mix(hex(pal.sky[0]), veil, Math.min(1, k * 1.5)) : pal.sky[0];
      const solid = cssVar('--glass-solid');
      const bottom = bottomEl.childNodes.length && /^#[0-9a-f]{6}$/i.test(solid) ? solid : cssVar('--table');
      const sig = top + bottom + this.dark;
      if (sig === this.barsSig) return;
      this.barsSig = sig;
      const meta = $('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', top);
      try {
        if (window.AndroidApp) window.AndroidApp.setBars(top, bottom, this.dark);
      } catch (e) {
        // an older build of the app knows one colour for both bars
        try {
          window.AndroidApp.setBars(top, this.dark);
        } catch (e2) {}
      }
    }, 60);
  },
  mode(name) {
    this.init();
    if (this.modeName === name) return;
    // Leaving the table or coming back to it is a journey, not a cut: for a moment the layers
    // are allowed to glide (body.w-move), and a bank of mist passes over the picture.
    if ((this.modeName === 'home') !== (name === 'home') && !reducedMotion()) {
      const b = document.body;
      b.classList.remove('w-move');
      void b.offsetWidth;
      b.setAttribute('data-move', name === 'home' ? 'up' : 'down');
      b.classList.add('w-move');
      clearTimeout(this.moveT);
      this.moveT = setTimeout(() => b.classList.remove('w-move'), 1100);
    }
    this.modeName = name;
    document.body.setAttribute('data-world', name);
    if (typeof Ambience !== 'undefined') Ambience.sync();
    this.el.style.setProperty('--sy', '0');
    if (name !== 'round' && name !== 'result') this.warm(0);
    Air.touch();
    this.bars();
  },
  // 0 is a cool night; each right answer in a row brings a little more lantern light and life.
  warm(n) {
    this.init();
    this.heat = clamp(n, 0, 8);
    this.el.style.setProperty('--heat', String(this.heat));
    this.glow.style.opacity = String(this.heat ? Math.min(1, 0.26 + this.heat * 0.1) : 0);
    if (this.heat) Air.touch();
  },
  flicker() {
    this.init();
    this.glow.classList.remove('flick');
    void this.glow.offsetWidth;
    this.glow.classList.add('flick');
  },
};

// ---------- the air: snow, petals, fireflies, leaves, stars that twinkle, light on the water ----------
// One small canvas loop, at most 30 specks, about 30 frames a second, asleep when nothing shows.
// What drifts follows the season (seasonOf): snow in winter, petals in spring, fireflies on summer
// nights, leaves in autumn. The dark theme always keeps a few warm motes by the lanterns.
const AIR_KINDS = ['fly', 'petal', 'snow', 'leaf', 'star', 'glint'];
const Air = {
  ps: [],
  raf: 0,
  timer: 0,
  last: 0,
  touched: 0,
  IDLE: 60000, // after a minute with no touch the air goes still, and the loop sleeps
  init(canvas) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    // a soft dot, drawn once and reused
    const s = (this.dot = document.createElement('canvas'));
    s.width = s.height = 48;
    const g = s.getContext('2d');
    const gr = g.createRadialGradient(24, 24, 0, 24, 24, 24);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.25, 'rgba(255,255,255,.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 48, 48);
    this.gold = this.tint('#ffc85a');
    this.white = this.tint('#ffffff');
    this.flake = this.tint('#8fa2c4'); // snow against rice paper
    this.resize();
  },
  tint(col) {
    const s = document.createElement('canvas');
    s.width = s.height = 48;
    const g = s.getContext('2d');
    g.drawImage(this.dot, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = col;
    g.fillRect(0, 0, 48, 48);
    return s;
  },
  resize() {
    if (!this.c) return;
    this.k = Math.min(window.devicePixelRatio || 1, 1.5);
    this.w = window.innerWidth;
    this.h = window.innerHeight;
    this.c.width = Math.round(this.w * this.k);
    this.c.height = Math.round(this.h * this.k);
  },
  // How many of each kind the moment calls for.
  want() {
    const home = World.modeName === 'home' || World.modeName === 'result';
    const round = World.modeName === 'round';
    const dark = World.dark;
    const night = World.phase === 'night' || World.phase === 'dusk';
    const heat = World.heat;
    const season = World.season || 'spring';
    const w = { fly: 0, petal: 0, snow: 0, leaf: 0, star: 0, glint: 0 };
    if (season === 'winter') w.snow = home ? 14 : 6;
    else if (season === 'spring') w.petal = dark ? (home ? 7 : 3) : home ? 12 : 5;
    else if (season === 'autumn') w.leaf = dark ? (home ? 6 : 3) : home ? 10 : 4;
    else if (!dark) w.petal = home ? 4 : 2;
    if (dark) {
      const full = home ? (night ? 14 : 8) : round ? 5 : 6;
      w.fly = (season === 'summer' ? full : season === 'winter' ? Math.round(full * 0.3) : Math.round(full * 0.6)) + (round ? heat * 2 : 0);
      w.star = World.phase === 'night' ? (home ? 7 : 3) : 0;
    } else {
      w.fly = (season === 'summer' && night ? (home ? 6 : 3) : 0) + (round ? heat : 0);
    }
    w.glint = home ? 6 : 0;
    let room = 30;
    for (const k of AIR_KINDS) {
      w[k] = Math.min(w[k], room);
      room -= w[k];
    }
    return w;
  },
  spawn(kind, fresh) {
    const u = (this.w / SCENE_W) * 1;
    const p = { kind, t: Math.random() * 6.28, life: 0 };
    if (kind === 'fly') {
      p.x = Math.random() * this.w;
      p.y = this.h * (0.25 + Math.random() * 0.75);
      p.vx = (Math.random() - 0.5) * 14;
      p.vy = -4 - Math.random() * 10;
      p.r = 5 + Math.random() * 7;
      p.max = 6 + Math.random() * 6;
    } else if (kind === 'petal') {
      p.x = Math.random() * this.w * 1.2;
      p.y = fresh ? Math.random() * this.h : -10;
      p.vx = -8 - Math.random() * 14;
      p.vy = 14 + Math.random() * 16;
      p.r = 3 + Math.random() * 3;
      p.max = 60;
      p.col = Math.random() < 0.5 ? '#e98aa0' : Math.random() < 0.5 ? '#f3b6c2' : '#d9654e';
    } else if (kind === 'snow') {
      p.x = Math.random() * this.w * 1.1;
      p.y = fresh ? Math.random() * this.h : -10;
      p.vx = -3 - Math.random() * 7;
      p.vy = 16 + Math.random() * 18;
      p.r = 2.5 + Math.random() * 4;
      p.max = 60;
    } else if (kind === 'leaf') {
      p.x = Math.random() * this.w * 1.3;
      p.y = fresh ? Math.random() * this.h : -10;
      p.vx = -12 - Math.random() * 18;
      p.vy = 18 + Math.random() * 16;
      p.r = 4 + Math.random() * 3;
      p.max = 60;
      p.col = ['#d9772e', '#c8962e', '#b3261e', '#e0a13a'][Math.floor(Math.random() * 4)];
    } else if (kind === 'star') {
      p.x = Math.random() * this.w;
      p.y = Math.random() * 230 * u;
      p.r = 2 + Math.random() * 3;
      p.max = 3 + Math.random() * 4;
    } else {
      p.x = Math.random() * this.w;
      p.y = (350 + Math.random() * 110) * u;
      p.r = 8 + Math.random() * 18;
      p.max = 1.6 + Math.random() * 2.4;
    }
    if (fresh) p.life = Math.random() * p.max;
    return p;
  },
  // The player did something: the air comes back to life.
  touch() {
    this.touched = performance.now();
    this.wake();
  },
  sleep() {
    cancelAnimationFrame(this.raf);
    clearTimeout(this.timer);
    this.raf = this.timer = 0;
  },
  // Under browser automation (tools/play-test.js drives the game on a fake clock, where every
  // timer is slow) the air stays still, unless the page asks for it with window.HX_AIR.
  get off() {
    return document.hidden || reducedMotion() || document.body.classList.contains('mapopen') || (navigator.webdriver && !window.HX_AIR);
  },
  wake() {
    if (!this.c) return;
    if (this.off) {
      this.sleep();
      this.ps = [];
      this.g.setTransform(1, 0, 0, 1, 0, 0);
      this.g.clearRect(0, 0, this.c.width, this.c.height);
      return;
    }
    if (!this.raf && !this.timer && performance.now() - this.touched < this.IDLE) {
      this.last = 0;
      this.raf = requestAnimationFrame((t) => this.frame(t));
    }
  },
  frame(t) {
    this.raf = 0;
    const idle = performance.now() - this.touched > this.IDLE;
    if (idle && !this.ps.length) return; // asleep until the next touch
    // about 30 frames a second
    this.timer = setTimeout(() => {
      this.timer = 0;
      this.raf = requestAnimationFrame((x) => this.frame(x));
    }, 28);
    const dt = Math.min(0.1, this.last ? (t - this.last) / 1000 : 0.033);
    this.last = t;
    const g = this.g,
      k = this.k;
    // keep each kind at its wanted number: the old fade out on their own, new ones drift in
    const want = idle ? { fly: 0, petal: 0, snow: 0, leaf: 0, star: 0, glint: 0 } : this.want();
    const have = { fly: 0, petal: 0, snow: 0, leaf: 0, star: 0, glint: 0 };
    for (const p of this.ps) have[p.kind]++;
    for (const kind in want) if (have[kind] < want[kind] && this.ps.length < 30) this.ps.push(this.spawn(kind, !this.seeded));
    this.seeded = true;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    for (let i = this.ps.length - 1; i >= 0; i--) {
      const p = this.ps[i];
      p.life += dt;
      p.t += dt;
      const over = have[p.kind] > want[p.kind];
      if (p.life > p.max || p.y < -30 || p.y > this.h + 30 || p.x < -40) {
        this.ps.splice(i, 1);
        have[p.kind]--;
        continue;
      }
      if (over && p.max - p.life > 1) {
        p.max = p.life + 1; // more than the moment wants: fade this one out
        have[p.kind]--;
      }
      const edge = Math.min(1, p.life / 0.8, (p.max - p.life) / 0.8);
      if (p.kind === 'fly') {
        p.x += (p.vx + Math.sin(p.t * 1.3) * 10) * dt;
        p.y += (p.vy + Math.cos(p.t * 0.9) * 6) * dt;
        g.globalAlpha = edge * (0.45 + 0.55 * Math.abs(Math.sin(p.t * 1.7)));
        g.drawImage(this.gold, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      } else if (p.kind === 'petal') {
        p.x += (p.vx + Math.sin(p.t) * 12) * dt;
        p.y += p.vy * dt;
        g.globalAlpha = edge * 0.85;
        g.fillStyle = p.col;
        g.beginPath();
        g.ellipse(p.x, p.y, p.r, p.r * 0.55, p.t * 0.8, 0, 6.283);
        g.fill();
      } else if (p.kind === 'snow') {
        p.x += (p.vx + Math.sin(p.t * 0.8) * 9) * dt;
        p.y += p.vy * dt;
        g.globalAlpha = edge * (World.dark ? 0.8 : 0.9);
        g.drawImage(World.dark ? this.white : this.flake, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      } else if (p.kind === 'leaf') {
        p.x += (p.vx + Math.sin(p.t * 1.4) * 22) * dt;
        p.y += (p.vy + Math.cos(p.t * 1.4) * 6) * dt;
        g.globalAlpha = edge * 0.85;
        g.fillStyle = p.col;
        g.beginPath();
        g.ellipse(p.x, p.y, p.r, p.r * (0.3 + 0.25 * Math.abs(Math.sin(p.t * 1.1))), p.t * 1.3, 0, 6.283);
        g.fill();
      } else if (p.kind === 'star') {
        g.globalAlpha = edge * 0.9;
        g.drawImage(this.white, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      } else {
        g.globalAlpha = edge * (World.dark ? 0.32 : 0.7);
        g.drawImage(this.white, p.x - p.r, p.y - 1.2, p.r * 2, 2.4);
      }
    }
    g.globalAlpha = 1;
  },
};

// ---------- small rewards ----------
// A burst of gold from the middle of an element: a flash, a ring, and sparks that fly out and fall.
// opts.n: how many sparks; opts.reach: how far.
function sparks(el, opts) {
  if (!el || !el.getBoundingClientRect || reducedMotion()) return;
  opts = opts || {};
  const r = el.getBoundingClientRect();
  if (!r.width) return;
  const n = clamp(opts.n || 16, 8, 22);
  const reach = opts.reach || 1;
  const wide = r.width > 200;
  const box = h('div', { class: 'sparks', 'aria-hidden': 'true' }, h('u'), h('b'));
  box.style.left = r.left + r.width / 2 + 'px';
  box.style.top = r.top + r.height / 2 + 'px';
  for (let i = 0; i < n; i++) {
    const a = (Math.PI * 2 * i) / n + Math.random() * 0.5;
    const d = (50 + Math.random() * 40) * reach;
    const p = h('i', { class: i % 4 === 0 ? 'star' : i % 4 === 2 ? 'red' : '' });
    const size = 4 + Math.round(Math.random() * 3);
    p.style.width = p.style.height = size + (i % 4 === 0 ? 6 : 0) + 'px';
    p.style.setProperty('--dx', (Math.cos(a) * d * (wide ? 1.9 : 1)).toFixed(1) + 'px');
    p.style.setProperty('--dy', (Math.sin(a) * d - 14).toFixed(1) + 'px');
    p.style.animationDelay = Math.round(Math.random() * 60) + 'ms';
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 1100);
}

// Lanterns floating up behind a result card. n: how many (more when points were earned).
function risingLanterns(n) {
  n = n || 11;
  const box = h('div', { class: 'rising', 'aria-hidden': 'true' });
  for (let i = 0; i < n; i++) {
    const l = h('i');
    l.style.left = (4 + ((i * 100) / n + ((i * 37) % 9))).toFixed(1) + '%';
    l.style.animationDelay = (((i * 5) % n) * 0.42).toFixed(2) + 's';
    l.style.animationDuration = (6 + (i % 4) * 1.1).toFixed(1) + 's';
    l.style.setProperty('--s', (0.65 + ((i * 7) % 5) * 0.2).toFixed(2));
    l.style.setProperty('--sw', (i % 2 ? 18 : -16) + 'px');
    box.appendChild(l);
  }
  return box;
}

// Fireworks over the whole screen: four bursts, one after another, for a Dare that was won.
function fireworks() {
  if (reducedMotion()) return;
  const box = h('div', { class: 'fireworks', 'aria-hidden': 'true' }, h('u'));
  const cols = [
    ['#fff3c4', '#ffb94a'],
    ['#ffd9d0', '#ff5a48'],
    ['#e9fff4', '#5fe0b0'],
    ['#fff3c4', '#ffcf5a'],
  ];
  [
    [28, 22, 0.1, 132],
    [72, 17, 0.55, 150],
    [48, 34, 1.05, 160],
    [22, 40, 1.6, 124],
  ].forEach(([x, y, delay, rad], b) => {
    const burst = h('span');
    burst.style.left = x + '%';
    burst.style.top = y + '%';
    burst.style.animationDelay = delay + 's';
    const core = h('b');
    core.style.animationDelay = delay + 's';
    core.style.background = 'radial-gradient(closest-side, #fff, ' + cols[b][1] + ' 40%, transparent)';
    burst.appendChild(core);
    const n = 26;
    for (let i = 0; i < n; i++) {
      const p = h('i');
      p.style.setProperty('--a', ((360 * i) / n + (b % 2) * 7).toFixed(1) + 'deg');
      p.style.setProperty('--d', (rad * (i % 2 ? 1 : 0.62)).toFixed(0) + 'px');
      p.style.background = 'linear-gradient(' + cols[b][0] + ', ' + cols[b][1] + ' 55%, transparent)';
      p.style.animationDelay = delay + 's';
      burst.appendChild(p);
    }
    box.appendChild(burst);
  });
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 3600);
}

// Count a number up in place. fmt turns the number into text.
function countUp(el, from, to, dur, fmt) {
  fmt = fmt || String;
  if (reducedMotion() || from === to) return void (el.textContent = fmt(to));
  const t0 = performance.now();
  dur = dur || 700;
  el.textContent = fmt(from);
  // about 25 steps a second is plenty for a number
  const iv = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / dur);
    if (!el.isConnected || k >= 1) return clearInterval(iv);
    el.textContent = fmt(Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3))));
  }, 40);
  setTimeout(() => {
    if (el.isConnected) el.textContent = fmt(to);
  }, dur + 200);
}
