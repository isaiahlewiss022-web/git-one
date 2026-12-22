/*
 * Hanzi XP - 09-scene.js
 * The landscape at the top of the home screen, and the small flourishes that go with it.
 *
 * The scene is drawn from the player's own day, so it is a picture of progress, not decoration:
 *   - the sky follows the real clock: dawn, day, dusk, night
 *   - ten lanterns hang across it, one for each activity; a lantern is lit when that activity
 *     is done today
 *   - the valley fills in as the lifetime rank rises: a pavilion, a bridge, a pagoda, a boat,
 *     cranes, a plum tree in flower, and at the top rank a lit pagoda
 *
 *   sceneEl({ keys, just, rank, hour, dare })   the picture (an SVG element)
 *   sparks(el)                                  a short burst of gold from an element
 *   risingLanterns()                            lanterns floating up behind a result card
 */
'use strict';

const SCENE_PHASE = {
  night: { sky: ['#081226', '#162a52', '#34487a'], ridge: ['#1b2c56', '#122044', '#0a142c'], water: ['#16284e', '#0a142c'], mist: 0.1, ink: '#060d1e' },
  dusk: { sky: ['#2a2352', '#a34d6c', '#f0a25c'], ridge: ['#6a4674', '#44305e', '#241a40'], water: ['#8c5670', '#2a1f48'], mist: 0.2, ink: '#1a1230' },
  dawn: { sky: ['#5f79b0', '#eeb3a2', '#fde6c4'], ridge: ['#8f95bb', '#626e9c', '#3b4876'], water: ['#b9b3cc', '#5a6796'], mist: 0.34, ink: '#283258' },
  day: { sky: ['#5aa6d3', '#b4def0', '#eef6e8'], ridge: ['#8db8ae', '#5a938a', '#2c6a62'], water: ['#9fd0dc', '#4d8f9a'], mist: 0.3, ink: '#1c4a44' },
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

function sceneEl(o) {
  o = o || {};
  const keys = new Set(o.keys || []);
  const rank = o.rank || 0;
  const hour = o.hour == null ? new Date().getHours() + new Date().getMinutes() / 60 : o.hour;
  const phase = scenePhase(hour);
  const P = SCENE_PHASE[phase];
  const night = phase === 'night';
  const W = 400,
    H = 200;
  const s = [];

  s.push(
    '<defs>',
    '<linearGradient id="scSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + P.sky[0] + '"/><stop offset=".6" stop-color="' + P.sky[1] + '"/><stop offset="1" stop-color="' + P.sky[2] + '"/></linearGradient>',
    '<linearGradient id="scWater" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + P.water[0] + '"/><stop offset="1" stop-color="' + P.water[1] + '"/></linearGradient>',
    '<radialGradient id="scGlow"><stop offset="0" stop-color="#ffd27a" stop-opacity=".95"/><stop offset=".45" stop-color="#ff9a3c" stop-opacity=".4"/><stop offset="1" stop-color="#ff7a2a" stop-opacity="0"/></radialGradient>',
    '<radialGradient id="scOrb"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>',
    '<linearGradient id="scLit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff6a3d"/><stop offset=".5" stop-color="#e3342b"/><stop offset="1" stop-color="#a81d1d"/></linearGradient>',
    '<filter id="scSoft" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="7"/></filter>',
    '</defs>',
    '<rect width="' + W + '" height="' + H + '" fill="url(#scSky)"/>',
  );

  // stars
  if (night || phase === 'dusk') {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) % 1000) / 1000;
    for (let i = 0; i < (night ? 46 : 14); i++) {
      const x = (rnd() * W).toFixed(1),
        y = (rnd() * 92).toFixed(1),
        r = (0.4 + rnd() * 0.9).toFixed(2);
      s.push('<circle class="sc-star" style="animation-delay:' + (rnd() * 4).toFixed(2) + 's" cx="' + x + '" cy="' + y + '" r="' + r + '" fill="#fff"/>');
    }
  }

  // sun or moon, travelling across the sky with the clock
  if (night) {
    const t = ((hour + 4) % 24) / 9; // 20:00 -> 0, 05:00 -> 1
    const x = 60 + clamp(t, 0, 1) * 280,
      y = 62 - Math.sin(clamp(t, 0, 1) * Math.PI) * 26;
    s.push('<circle cx="' + x + '" cy="' + y + '" r="38" fill="url(#scOrb)"/>', '<circle cx="' + x + '" cy="' + y + '" r="13" fill="#f6f1dc"/>', '<circle cx="' + (x + 5) + '" cy="' + (y - 4) + '" r="11.5" fill="' + P.sky[1] + '" opacity=".55"/>');
  } else {
    const t = clamp((hour - 5) / 15, 0, 1); // 05:00 -> 0, 20:00 -> 1
    const x = 40 + t * 320,
      y = 104 - Math.sin(t * Math.PI) * 70;
    const col = phase === 'day' ? '#fff6cf' : '#ffd9a0';
    s.push('<circle cx="' + x + '" cy="' + y + '" r="44" fill="url(#scOrb)"/>', '<circle cx="' + x + '" cy="' + y + '" r="14" fill="' + col + '"/>');
  }

  // clouds
  if (!night) {
    const cloud = (x, y, k, cls) =>
      '<g class="sc-cloud ' + cls + '" opacity="' + (phase === 'day' ? 0.85 : 0.5) + '"><g transform="translate(' + x + ',' + y + ') scale(' + k + ')"><ellipse cx="0" cy="0" rx="26" ry="7" fill="#fff"/><ellipse cx="-10" cy="-5" rx="12" ry="7" fill="#fff"/><ellipse cx="8" cy="-7" rx="14" ry="8" fill="#fff"/></g></g>';
    s.push(cloud(70, 58, 1, 'a'), cloud(300, 44, 0.7, 'b'));
  }

  // three ridges, far to near
  s.push(
    '<path d="' + ridgePath([118, 96, 108, 74, 100, 86, 110, 78, 98, 70, 96, 84, 100], W, H) + '" fill="' + P.ridge[0] + '"/>',
    '<ellipse class="sc-mist a" cx="200" cy="124" rx="260" ry="12" fill="#fff" opacity="' + P.mist + '" filter="url(#scSoft)"/>',
    '<path d="' + ridgePath([134, 124, 110, 126, 116, 132, 120, 104, 122, 130, 118, 128, 136], W, H) + '" fill="' + P.ridge[1] + '"/>',
  );

  // what the valley has gained with rank, standing on the middle ridge
  const ink = P.ink;
  if (rank >= 3) {
    // pagoda
    const px = 292,
      py = 108;
    let g = '<g fill="' + ink + '">';
    for (let i = 0; i < 4; i++) {
      const w = 22 - i * 4,
        y = py - i * 9;
      g += '<path d="M' + (px - w / 2 - 4) + ',' + y + ' Q' + px + ',' + (y - 5) + ' ' + (px + w / 2 + 4) + ',' + y + ' L' + (px + w / 2) + ',' + (y - 2.5) + ' H' + (px - w / 2) + ' Z"/><rect x="' + (px - w / 2 + 2) + '" y="' + (y - 9) + '" width="' + (w - 4) + '" height="7"/>';
    }
    g += '<rect x="' + (px - 0.7) + '" y="' + (py - 46) + '" width="1.4" height="10"/></g>';
    if (rank >= 7) g += '<circle class="sc-pulse" cx="' + px + '" cy="' + (py - 14) + '" r="26" fill="url(#scGlow)"/>' + [0, 1, 2, 3].map((i) => '<rect x="' + (px - 1.5) + '" y="' + (py - 7 - i * 9) + '" width="3" height="4" fill="#ffd27a"/>').join('');
    s.push(g);
  }
  if (rank >= 1) {
    // pavilion
    s.push('<g fill="' + ink + '"><path d="M88,118 Q102,108 116,118 L112,119 H92 Z"/><rect x="93" y="119" width="1.6" height="9"/><rect x="109.4" y="119" width="1.6" height="9"/><rect x="101.2" y="119" width="1.6" height="9"/><rect x="90" y="127.5" width="24" height="1.8"/></g>');
  }
  if (rank >= 6) {
    // plum tree in flower
    let g = '<g stroke="' + ink + '" stroke-width="1.6" fill="none" stroke-linecap="round"><path d="M352,140 C350,128 356,122 352,112 M352,124 C360,120 364,114 370,112 M353,118 C346,114 342,108 338,106"/></g>';
    const dots = [[352, 111], [370, 111], [338, 105], [361, 117], [345, 112], [357, 106], [366, 116], [342, 109], [349, 104]];
    g += dots.map((d, i) => '<circle cx="' + d[0] + '" cy="' + d[1] + '" r="' + (i % 2 ? 2 : 2.6) + '" fill="' + (i % 3 ? '#f7a8c0' : '#ffd0de') + '"/>').join('');
    s.push(g);
  }

  // near ridge with pines
  s.push('<path d="' + ridgePath([150, 142, 148, 138, 146, 150, 152, 146, 140, 148, 152, 144, 150], W, H) + '" fill="' + P.ridge[2] + '"/>');
  const pine = (x, y, k) => '<path transform="translate(' + x + ',' + y + ') scale(' + k + ')" d="M0,-16 L5,-7 H2.5 L7,0 H1 V5 H-1 V0 H-7 L-2.5,-7 H-5 Z" fill="' + ink + '"/>';
  s.push(pine(26, 144, 1), pine(40, 146, 0.75), pine(182, 148, 0.8), pine(232, 146, 1.05));

  // water
  s.push('<rect y="154" width="' + W + '" height="' + (H - 154) + '" fill="url(#scWater)"/>');
  if (rank >= 2) s.push('<path d="M120,160 Q160,136 200,160" fill="none" stroke="' + ink + '" stroke-width="3"/><path d="M120,160 Q160,141 200,160" fill="none" stroke="' + ink + '" stroke-width="1" opacity=".6" transform="translate(0,-4)"/>');
  s.push('<g class="sc-ripple" stroke="#fff" stroke-linecap="round" opacity="' + (night ? 0.18 : 0.4) + '"><path d="M20,168 h36 M96,176 h50 M210,170 h30 M270,180 h44 M330,166 h28 M150,188 h40 M40,190 h22"/></g>');
  if (rank >= 4) s.push('<g class="sc-boat"><path d="M246,172 q14,7 30,0 l-3,5 h-24 z" fill="' + ink + '"/><path d="M262,172 v-13" stroke="' + ink + '" stroke-width="1.2"/><circle cx="262" cy="158" r="2.4" fill="#ffb84a"/><circle cx="262" cy="158" r="8" fill="url(#scGlow)" opacity=".7"/></g>');
  if (rank >= 5) s.push('<g class="sc-cranes" fill="none" stroke="' + (night ? '#dfe6f5' : '#fff') + '" stroke-width="1.4" stroke-linecap="round"><path d="M0,0 q5,-5 9,0 q4,-5 9,0"/><path d="M22,9 q4,-4 7,0 q3,-4 7,0"/><path d="M-14,12 q4,-4 7,0 q3,-4 7,0"/></g>');

  // the ten lanterns, on a string that sags across the sky
  const n = XP.ACTS.length;
  const lx = (i) => 22 + (i * (W - 44)) / (n - 1);
  const ly = (i) => 10 + Math.sin((Math.PI * i) / (n - 1)) * 13;
  let str = 'M-4,6';
  for (let i = 0; i < n; i++) str += ' L' + lx(i).toFixed(1) + ',' + ly(i).toFixed(1);
  s.push('<path d="' + str + ' L' + (W + 4) + ',6" fill="none" stroke="' + (night ? '#c9d3ea' : ink) + '" stroke-width=".8" opacity=".6"/>');
  XP.ACTS.forEach((a, i) => {
    const lit = keys.has(a.key);
    const cls = 'sc-lan' + (lit ? ' lit' : '') + (o.just === a.key ? ' just' : '');
    const x = lx(i),
      y = ly(i);
    s.push(
      '<g transform="translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ')"><g class="' + cls + '" style="animation-delay:' + (-(i * 0.47) % 3).toFixed(2) + 's">',
      lit ? '<circle class="sc-halo" cx="0" cy="17" r="22" fill="url(#scGlow)"/>' : '',
      '<path d="M0,0 v5" stroke="' + (night ? '#c9d3ea' : ink) + '" stroke-width=".8"/>',
      '<rect x="-5" y="4.5" width="10" height="2.4" rx="1" fill="' + (lit ? '#5a1512' : ink) + '" opacity="' + (lit ? 1 : 0.7) + '"/>',
      '<rect x="-9.5" y="6.5" width="19" height="21" rx="8" fill="' + (lit ? 'url(#scLit)' : night ? 'rgba(255,255,255,.1)' : 'rgba(255,255,255,.5)') + '" stroke="' + (lit ? '#7a1714' : night ? 'rgba(255,255,255,.45)' : ink) + '" stroke-width="' + (lit ? 0.6 : 0.8) + '"' + (lit ? '' : ' stroke-dasharray="2 1.6"') + '/>',
      '<rect x="-5" y="27" width="10" height="2.2" rx="1" fill="' + (lit ? '#5a1512' : ink) + '" opacity="' + (lit ? 1 : 0.7) + '"/>',
      lit ? '<path d="M0,29 v7" stroke="#ffcf6a" stroke-width="1.1"/>' : '',
      '<text x="0" y="21.3" text-anchor="middle" font-size="11.5" font-weight="700" fill="' + (lit ? '#ffe9b8' : night ? 'rgba(255,255,255,.6)' : ink) + '">' + a.tag + '</text>',
      '</g></g>',
    );
  });

  const svg = h('div', { class: 'scene ' + phase, 'aria-hidden': 'true', html: '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="xMidYMid slice" lang="zh-CN">' + s.join('') + '</svg>' });
  return svg;
}

// A short burst of gold from the middle of an element: the small reward for a right answer.
function sparks(el) {
  if (!el || !el.getBoundingClientRect) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = el.getBoundingClientRect();
  if (!r.width) return;
  const box = h('div', { class: 'sparks', 'aria-hidden': 'true' });
  box.style.left = r.left + r.width / 2 + 'px';
  box.style.top = r.top + r.height / 2 + 'px';
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI * 2 * i) / 10 + Math.random() * 0.5;
    const d = 26 + Math.random() * 30;
    const p = h('i');
    p.style.setProperty('--dx', Math.cos(a) * d + 'px');
    p.style.setProperty('--dy', Math.sin(a) * d - 8 + 'px');
    p.style.animationDelay = Math.random() * 60 + 'ms';
    box.appendChild(p);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 800);
}

// Lanterns floating up behind a result card when points were earned.
function risingLanterns() {
  const box = h('div', { class: 'rising', 'aria-hidden': 'true' });
  for (let i = 0; i < 9; i++) {
    const l = h('i');
    l.style.left = 6 + ((i * 37) % 88) + '%';
    l.style.animationDelay = (i * 0.37).toFixed(2) + 's';
    l.style.animationDuration = (5.5 + (i % 4) * 0.9).toFixed(1) + 's';
    l.style.setProperty('--s', (0.7 + (i % 3) * 0.25).toFixed(2));
    box.appendChild(l);
  }
  return box;
}
