/*
 * Hanzi XP - 13-map.js
 * The road to HSK 6: the whole word list as one journey up a mountain, drawn in the same ink and
 * lantern light as the valley behind the game.
 *
 * The path climbs from a valley village (HSK 1) through a bamboo forest, a river town, tea
 * terraces and a cloud pass to a temple at the summit (HSK 6). The start is at the bottom, the
 * summit at the top, and the screen opens on the traveller.
 *
 *   - Each level's words, in teaching order, are cut into about 18 waypoints (PACE.chunks). A
 *     waypoint is a lantern: dark when untouched, half lit while some of its words are met, lit
 *     when all are met, gold when all are Known (the top rung of the ladder in 05-srs.js).
 *   - A gate closes each region. "Reaching HSK n" on this map means every word of level n has
 *     been met (taught by Guess First, so it is on the ladder); "mastered" means Known. The gate
 *     and the summary on top say both, how many words are still to go, and how long meeting them
 *     takes at the player's own pace (PACE.newPace: new words a day over the last 7 game days,
 *     and no estimate at all before there are three game days to average).
 *   - The traveller stands at the first waypoint that is not fully met, and the path behind is lit.
 *     Coming back after new words were learned, the traveller walks on from where they stood and
 *     the lanterns that changed light up.
 *
 *   Journey.stats()          numbers for every level and waypoint, read from state.items
 *   Journey.snap()           a small picture of progress, to compare with later ({pos, st, met})
 *   journeyStrip({from})     the compact strip of the same road (home, result cards)
 *   SCREENS.map              the map itself; go('map', {from: snap}) plays what changed since
 *
 * The picture is one SVG, built once per visit: a few hundred shapes, nothing drawn per frame.
 * Glows are gradient circles, never CSS filters, and the only things that move (the traveller,
 * the ring and halo of the current waypoint) stop moving while they are off screen.
 */
'use strict';

const REGIONS = [
  { l: 1, zh: '山村', py: 'shāncūn', en: 'Valley Village' },
  { l: 2, zh: '竹林', py: 'zhúlín', en: 'Bamboo Forest' },
  { l: 3, zh: '水乡', py: 'shuǐxiāng', en: 'River Town' },
  { l: 4, zh: '茶山', py: 'cháshān', en: 'Tea Terraces' },
  { l: 5, zh: '云关', py: 'yúnguān', en: 'Cloud Pass' },
  { l: 6, zh: '山寺', py: 'shānsì', en: 'Summit Temple' },
];
const LEVEL_ZH = ['一', '二', '三', '四', '五', '六'];
const STOP_NAME = ['Untouched', 'Some met', 'All met', 'All Known'];
const MAP_W = 400,
  MAP_STEP = 64, // from one waypoint up to the next
  MAP_TO_GATE = 112, // from a level's last waypoint up to its gate
  MAP_FROM_GATE = 128, // from a gate up to the next level's first waypoint
  MAP_FOOT = 230, // the village and the lake under the first waypoint
  MAP_HEAD = 250; // the temple and the sky above the last gate
// the path winds: where each waypoint sits across the picture
const MAP_XS = [200, 262, 300, 262, 200, 138, 100, 138];

const Journey = {
  built: null,
  seen: null, // what the map showed last (a snap)
  homeSeen: null, // what the home strip showed last
  // The fixed shape of the road: levels, waypoints and where everything stands. Built once.
  build() {
    if (this.built) return this.built;
    const levels = [],
      stops = [],
      pts = [];
    let y = 0,
      g = 0;
    REGIONS.forEach((r, li) => {
      const words = ORDER.filter((w) => w.l === r.l);
      const L = Object.assign({ i: li, words, stops: [], total: words.length }, r);
      PACE.chunks(words.length, 18).forEach(([a, b], k) => {
        const s = { i: stops.length, li, k, words: words.slice(a, b), x: MAP_XS[g++ % MAP_XS.length], y, from: a };
        y -= MAP_STEP;
        L.stops.push(s);
        stops.push(s);
        pts.push(s);
      });
      y += MAP_STEP - MAP_TO_GATE;
      // gates stand to one side so their plaque has room beside them
      L.gate = { li, x: li === 5 ? 200 : li % 2 ? 300 : 100, y, left: li % 2 === 0 };
      pts.push(L.gate);
      y -= MAP_FROM_GATE;
      levels.push(L);
    });
    const top = y + MAP_FROM_GATE - MAP_HEAD; // the highest point of the picture (negative)
    const H = MAP_FOOT - top;
    for (const p of pts) p.y += H - MAP_FOOT;
    levels.forEach((L, li) => {
      L.bottom = li ? levels[li - 1].gate.y - 56 : H; // a region starts just above the gate below it
      L.top = li === 5 ? 0 : L.gate.y - 56;
    });
    return (this.built = { levels, stops, pts, H, start: { x: 200, y: H - MAP_FOOT + 74 } });
  },
  // Everything the map counts, from the saved words.
  stats() {
    const J = this.build();
    const lv = J.levels.map((L) => ({ l: L.l, total: L.total, met: 0, known: 0, rungs: [0, 0, 0, 0, 0, 0] }));
    let pos = -1,
      met = 0,
      known = 0;
    const stops = J.stops.map((s) => {
      let m = 0,
        k = 0;
      for (const w of s.words) {
        const it = state.items[w.s];
        if (!it) continue;
        m++;
        lv[s.li].rungs[it.s]++;
        if (it.s >= 5) k++;
      }
      lv[s.li].met += m;
      lv[s.li].known += k;
      met += m;
      known += k;
      const st = PACE.stopState(s.words.length, m, k);
      if (pos < 0 && st < 2) pos = s.i;
      return { met: m, known: k, state: st };
    });
    if (pos < 0) pos = J.stops.length - 1;
    const done = stops.every((s) => s.state >= 2);
    const pace = PACE.newPace(state.days, todayKey());
    let left = 0;
    lv.forEach((x) => {
      x.left = x.total - x.met;
      left += x.left;
      x.cum = left; // words still to meet before this level's gate, counting the levels below it
      x.eta = pace ? PACE.etaDays(left, pace.perDay) : null;
    });
    return { lv, stops, pos, cur: done ? 5 : J.stops[pos].li, met, known, done, pace, wait: pace ? 0 : PACE.paceWait(state.days, todayKey()), total: ORDER.length };
  },
  snap() {
    const s = this.stats();
    return { pos: s.pos, st: s.stops.map((x) => x.state).join(''), met: s.met };
  },
};

// How long meeting the words still to go takes: "about 7 weeks at this week's pace" (or, short,
// "about 7 weeks to meet them"). The estimate counts words met, not words Known, and says so.
// '' while there is no pace; S.wait says whether one is on its way (see paceWaitText).
function paceText(days, short) {
  return days == null || days <= 0 ? '' : PACE.etaText(days) + (short ? ' to meet them' : ' at this week’s pace');
}
function paceWaitText(S, short) {
  return S.wait ? (short ? 'estimate after a few days' : 'play a few more days for an estimate') : '';
}
const fmtN = (n) => n.toLocaleString('en');

// ---------- drawing ----------
// One lantern, as SVG, centred on 0,0 (26 wide, about 40 tall). st: 0 dark, 1 half, 2 lit, 3 gold.
function lanternSvg(st, ch, dark, k) {
  k = k || 1;
  const off = dark ? ['#232a5c', '#5a629c', '#8088bb'] : ['rgba(255,252,244,.82)', '#6d7790', '#8a8f9f'];
  const fill = st === 0 ? off[0] : st === 1 ? 'url(#mHalf)' : st === 2 ? 'url(#mLit)' : 'url(#mGold)';
  const edge = st === 0 ? off[1] : st === 1 ? '#a8622a' : st === 2 ? '#7a1714' : '#9a6a10';
  const cap = st === 0 ? off[1] : '#5a1512';
  const ink = st === 0 ? off[2] : st === 1 ? '#4a1d10' : st === 2 ? '#ffe9b8' : '#7a1714';
  return (
    '<g class="mp-l"' + (k !== 1 ? ' transform="scale(' + k + ')"' : '') + '>' +
    (st ? '<circle class="mp-halo" r="' + (st === 3 ? 30 : 26) + '" fill="url(#' + (st === 3 ? 'mHaloG' : 'mHalo') + ')" opacity="' + (st === 1 ? 0.45 : 1) + '"/>' : '') +
    '<rect x="-6.5" y="-19.6" width="13" height="3.6" rx="1.5" fill="' + cap + '"/>' +
    '<rect x="-13" y="-16.5" width="26" height="30" rx="11" fill="' + fill + '" stroke="' + edge + '" stroke-width="1"/>' +
    '<rect x="-6.5" y="13" width="13" height="3.4" rx="1.5" fill="' + cap + '"/>' +
    (st >= 2 ? '<path d="M0,16.4 v6" stroke="#ffcf6a" stroke-width="1.3"/>' : '') +
    '<text y="4.6" text-anchor="middle" font-size="15.5" font-weight="700" fill="' + ink + '">' + ch + '</text>' +
    '</g>'
  );
}
// The traveller: a walker in a straw hat carrying a lantern on a pole. Feet at 0,0.
function travellerSvg(dark) {
  const robe = dark ? '#e9e2cf' : '#27324c',
    hat = dark ? '#c9a45a' : '#8c6422',
    skin = dark ? '#f1d9b8' : '#e9cfa6',
    pole = dark ? '#d8c9a0' : '#4c2615';
  return (
    '<g class="mp-bob">' +
    '<circle cx="15" cy="-15" r="19" fill="url(#mHalo)"/>' +
    '<ellipse cx="0" cy="1" rx="10" ry="2.6" fill="#000" opacity=".28"/>' +
    '<path d="M-7,0 L-5,-17 Q0,-22 5,-17 L7,0 Z" fill="' + robe + '"/>' +
    '<path d="M-5,-10 L5,-10 L5.6,-7.5 L-5.6,-7.5 Z" fill="#b3261e"/>' +
    '<circle cx="0" cy="-22.5" r="4.2" fill="' + skin + '"/>' +
    '<path d="M-11.5,-23.6 L0,-32 L11.5,-23.6 Q0,-26.4 -11.5,-23.6 Z" fill="' + hat + '"/>' +
    '<path d="M3.5,-14 L16,-25.5" stroke="' + pole + '" stroke-width="1.5" stroke-linecap="round"/>' +
    '<path d="M16,-25.5 v4" stroke="' + pole + '" stroke-width=".9"/>' +
    '<rect x="11.8" y="-21.5" width="8.4" height="11" rx="3.6" fill="#ffb84a" stroke="#a8322a" stroke-width=".8"/>' +
    '<rect x="14.2" y="-19" width="3.6" height="6" rx="1.6" fill="#fff3c4"/>' +
    '</g>'
  );
}
// A small seeded generator, so the picture is the same on every visit.
function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 16807) % 2147483647) % 10000) / 10000;
}
// The colours of the six regions, bottom to top, for each theme.
const MAP_PAL = {
  dark: {
    bg: ['#121b50', '#0c2a38', '#132c5c', '#0e3236', '#22265e', '#080b26'],
    tone: ['#3a4a96', '#23745a', '#3463a4', '#2f8058', '#565da6', '#7f88bd'],
    ink: '#050818',
    water: '#1b2c6c',
    path: 'rgba(201,211,234,.34)',
    walk: '#ffcf6a',
    mist: 0.07,
    cloud: 0.1,
  },
  light: {
    bg: ['#efe3c8', '#e2e8cc', '#dbe7e6', '#e2e9c9', '#e6e1ea', '#f5efe2'],
    tone: ['#9aa3c0', '#6f9a76', '#8aa4b4', '#86a462', '#a596b0', '#a9bcc4'],
    ink: '#2b3148',
    water: '#b9cfdc',
    path: 'rgba(43,49,72,.3)',
    walk: '#d9772e',
    mist: 0.6,
    cloud: 0.75,
  },
};
// The scenery of the six regions, as SVG markup behind the path.
function mapScenery(J, P, dark) {
  const o = [];
  const R = seeded(11);
  const H = J.H;
  const side = (s) => (s.x >= 200 ? 62 + R() * 46 : 292 + R() * 46); // the open side beside a waypoint
  const lit = (x, y, r) => (dark ? '<circle cx="' + x + '" cy="' + y + '" r="' + (r || 9) + '" fill="url(#mHalo)" opacity=".75"/><circle cx="' + x + '" cy="' + y + '" r="1.7" fill="#ffc35a"/>' : '<circle cx="' + x + '" cy="' + y + '" r="2" fill="#d9432f"/>');
  const house = (x, y, k) => {
    const f = (n) => (n * k).toFixed(1);
    return (
      '<g transform="translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ')"><path d="M' + f(-19) + ',0 Q0,' + f(-13) + ' ' + f(19) + ',0 L' + f(15) + ',' + f(1.5) + ' H' + f(-15) + ' Z" fill="' + P.ink + '"/><rect x="' + f(-12) + '" y="' + f(1.5) + '" width="' + f(24) + '" height="' + f(12) + '" fill="' + P.ink + '" opacity=".82"/>' +
      '<rect x="' + f(-3) + '" y="' + f(5) + '" width="' + f(6) + '" height="' + f(6) + '" fill="' + (dark ? '#ffc35a' : '#f3e9d6') + '"/></g>'
    );
  };
  const tree = (x, y, k, col) => '<g transform="translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ') scale(' + k + ')"><path d="M0,14 C-1,4 1,0 0,-8" stroke="' + P.ink + '" stroke-width="2" fill="none"/><circle cx="-7" cy="-9" r="9" fill="' + col + '" opacity=".75"/><circle cx="6" cy="-13" r="10" fill="' + col + '" opacity=".6"/><circle cx="1" cy="-21" r="8" fill="' + col + '" opacity=".7"/></g>';
  const pine = (x, y, k) => '<path transform="translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ') scale(' + k + ')" d="M0,-16 L5,-7 H2.5 L7,0 H1 V5 H-1 V0 H-7 L-2.5,-7 H-5 Z" fill="' + P.ink + '"/>';
  // far ridges all the way up, each in its region's tone: the depth of an ink painting
  for (let y = H - 250, n = 0; y > 150; y -= 190 + R() * 70, n++) {
    const li = J.levels.findIndex((L) => y <= L.bottom && y > L.top);
    if (li < 0) continue;
    const ys = [];
    for (let i = 0; i < 9; i++) ys.push(Math.round(y - 14 - R() * (li >= 4 ? 70 : 44)));
    o.push('<path d="' + ridgePath(ys, MAP_W, y + 110) + '" fill="url(#mR' + li + ')" opacity="' + (n % 2 ? 0.75 : 1) + '"/>');
  }
  const mist = (y, x) => '<ellipse cx="' + (x || 200) + '" cy="' + y.toFixed(0) + '" rx="270" ry="30" fill="url(#mMist)"/>';

  // ---- 1. the valley village: a lake, a boat, roofs, paddies ----
  {
    const L = J.levels[0];
    o.push('<rect x="0" y="' + (H - 118) + '" width="400" height="118" fill="url(#mWater)"/>');
    o.push('<g stroke="#fff" stroke-linecap="round" opacity="' + (dark ? 0.16 : 0.7) + '"><path d="M24,' + (H - 92) + ' h40 M110,' + (H - 76) + ' h60 M250,' + (H - 88) + ' h36 M300,' + (H - 60) + ' h54 M60,' + (H - 44) + ' h44 M180,' + (H - 34) + ' h70 M320,' + (H - 22) + ' h40"/></g>');
    o.push('<g transform="translate(286,' + (H - 70) + ')"><path d="M-18,0 q18,8 38,0 l-4,6 h-30 z" fill="' + P.ink + '"/><path d="M2,0 v-15" stroke="' + P.ink + '" stroke-width="1.3"/>' + lit(2, -17, 10) + '</g>');
    // the shore, with the houses the road starts from
    o.push('<path d="M0,' + (H - 112) + ' C80,' + (H - 132) + ' 150,' + (H - 100) + ' 220,' + (H - 118) + ' C290,' + (H - 134) + ' 350,' + (H - 108) + ' 400,' + (H - 120) + ' V' + (H - 180) + ' H0 Z" fill="' + P.tone[0] + '" opacity=".5"/>');
    o.push(house(92, H - 138, 1.25), house(130, H - 130, 0.95), house(318, H - 140, 1.1), tree(52, H - 138, 1, P.tone[0]), tree(352, H - 134, 0.9, P.tone[0]));
    L.stops.forEach((s, k) => {
      const cx = side(s);
      if (k % 3 === 0) o.push(house(cx - 10, s.y + 8, 1), house(cx + 20, s.y + 16, 0.8));
      else if (k % 3 === 1) {
        let d = '';
        for (let i = 0; i < 4; i++) d += 'M' + (cx - 48 + i * 3).toFixed(0) + ',' + (s.y - 8 + i * 9).toFixed(0) + ' q46,' + (-9 + i) + ' 92,0 ';
        o.push('<path d="' + d + '" fill="none" stroke="' + P.tone[0] + '" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>');
      } else o.push(tree(cx, s.y + 6, 1 + R() * 0.3, P.tone[0]), tree(cx + 26, s.y + 14, 0.75, P.tone[0]));
    });
  }
  // ---- 2. the bamboo forest: stalks down both sides ----
  {
    const L = J.levels[1];
    let stalks = '',
      nodes = '',
      leaves = '',
      far = '';
    const clump = (x, y, dir) => {
      for (let i = 0; i < 3; i++) {
        const bx = x + (i - 1) * 9 + R() * 4,
          lean = dir * (4 + R() * 9),
          len = 84 + R() * 34,
          by = y + 40;
        stalks += 'M' + bx.toFixed(1) + ',' + by.toFixed(1) + ' q' + (lean * 0.25).toFixed(1) + ',' + (-len * 0.55).toFixed(1) + ' ' + lean.toFixed(1) + ',' + (-len).toFixed(1) + ' ';
        for (let n = 1; n < 4; n++) {
          const t = n / 4;
          nodes += 'M' + (bx + lean * t * t - 2.2).toFixed(1) + ',' + (by - len * t).toFixed(1) + ' h4.4 ';
        }
        const tx = bx + lean,
          ty = by - len;
        for (let n = 0; n < 4; n++) {
          const a = dir * (10 + n * 8) + (R() - 0.5) * 6,
            ly = ty + n * 9;
          leaves += 'M' + tx.toFixed(1) + ',' + ly.toFixed(1) + ' q' + (a * 0.5).toFixed(1) + ',-5 ' + a.toFixed(1) + ',3 q' + (-a * 0.5).toFixed(1) + ',-1 ' + (-a).toFixed(1) + ',-3 ';
        }
      }
    };
    L.stops.forEach((s, k) => {
      clump(20 + R() * 26, s.y, 1);
      clump(380 - R() * 26, s.y + 20, -1);
      if (k % 2 === 0) {
        const cx = side(s);
        far += 'M' + cx.toFixed(0) + ',' + (s.y + 44) + ' q3,-50 7,-104 M' + (cx + 14).toFixed(0) + ',' + (s.y + 40) + ' q-2,-40 -6,-86 ';
      }
    });
    o.push('<path d="' + far + '" fill="none" stroke="' + P.tone[1] + '" stroke-width="2.4" stroke-linecap="round" opacity=".32"/>');
    o.push('<path d="' + stalks + '" fill="none" stroke="' + P.tone[1] + '" stroke-width="3.2" stroke-linecap="round"/>');
    o.push('<path d="' + nodes + '" fill="none" stroke="' + P.ink + '" stroke-width="1.2" opacity=".55"/>');
    o.push('<path d="' + leaves + '" fill="' + P.tone[1] + '"/>');
  }
  // ---- 3. the river town: a river under a bridge, stilt houses, willows ----
  {
    const L = J.levels[2];
    const a = L.stops[8],
      b = L.stops[9] || a;
    const ry = (a.y + b.y) / 2 - 22,
      bx = (a.x + b.x) / 2;
    o.push('<path d="M0,' + ry + ' C110,' + (ry - 16) + ' 290,' + (ry + 18) + ' 400,' + (ry + 2) + ' V' + (ry + 46) + ' C290,' + (ry + 62) + ' 110,' + (ry + 30) + ' 0,' + (ry + 46) + ' Z" fill="' + P.water + '"/>');
    o.push('<g stroke="#fff" stroke-linecap="round" opacity="' + (dark ? 0.18 : 0.75) + '"><path d="M30,' + (ry + 18) + ' h34 M110,' + (ry + 30) + ' h26 M300,' + (ry + 22) + ' h40 M330,' + (ry + 40) + ' h30"/></g>');
    o.push('<g transform="translate(70,' + (ry + 26) + ')"><path d="M-16,0 q16,7 34,0 l-4,5 h-26 z" fill="' + P.ink + '"/><path d="M2,0 v-12" stroke="' + P.ink + '" stroke-width="1.2"/>' + lit(2, -14, 9) + '</g>');
    o.push('<g transform="translate(332,' + (ry + 30) + ')"><path d="M-14,0 q14,6 30,0 l-3,5 h-24 z" fill="' + P.ink + '"/></g>');
    o.push('<path d="M' + (bx - 40) + ',' + (ry + 34) + ' Q' + bx + ',' + (ry - 10) + ' ' + (bx + 40) + ',' + (ry + 34) + '" fill="none" stroke="' + P.ink + '" stroke-width="7" stroke-linecap="round"/><path d="M' + (bx - 34) + ',' + (ry + 20) + ' Q' + bx + ',' + (ry - 22) + ' ' + (bx + 34) + ',' + (ry + 20) + '" fill="none" stroke="' + P.ink + '" stroke-width="1.4" opacity=".7"/>');
    const stilt = (x, y) => '<g transform="translate(' + x.toFixed(1) + ',' + y.toFixed(1) + ')"><path d="M-20,0 Q0,-12 20,0 L16,1.5 H-16 Z" fill="' + P.ink + '"/><rect x="-13" y="1.5" width="26" height="11" fill="' + P.ink + '" opacity=".85"/><path d="M-11,12.5 v9 M-3.5,12.5 v9 M4,12.5 v9 M11,12.5 v9" stroke="' + P.ink + '" stroke-width="1.5"/><path d="M-17,1 v5" stroke="' + P.ink + '" stroke-width=".8"/><rect x="-19.2" y="6" width="4.4" height="6" rx="2" fill="#e3342b"/>' + (dark ? '<circle cx="-17" cy="9" r="8" fill="url(#mHalo)" opacity=".7"/>' : '') + '<rect x="3" y="4" width="5" height="5" fill="' + (dark ? '#ffc35a' : '#f3e9d6') + '"/></g>';
    const willow = (x, y) => {
      let d = '';
      for (let i = 0; i < 6; i++) d += 'M' + (x - 2 + i * 0.8).toFixed(1) + ',' + (y - 22) + ' q' + (-18 + i * 7) + ',4 ' + (-22 + i * 9) + ',' + (22 + (i % 3) * 5) + ' ';
      return '<path d="M' + x + ',' + (y + 14) + ' C' + (x - 2) + ',' + y + ' ' + (x + 2) + ',' + (y - 10) + ' ' + x + ',' + (y - 22) + '" stroke="' + P.ink + '" stroke-width="2.2" fill="none"/><path d="' + d + '" fill="none" stroke="' + P.tone[2] + '" stroke-width="1.5" stroke-linecap="round" opacity=".9"/>';
    };
    L.stops.forEach((s, k) => {
      if (k === 8 || k === 9) return;
      const cx = side(s);
      o.push(k % 2 ? willow(cx, s.y + 4) : stilt(cx, s.y + 2));
    });
  }
  // ---- 4. the tea terraces: rows of bushes following the slope ----
  {
    const L = J.levels[3];
    let rows = '',
      lines = '';
    L.stops.forEach((s, k) => {
      const cx = side(s),
        w = 58 + R() * 14;
      for (let i = 0; i < 3; i++) {
        const y = s.y - 6 + i * 12,
          d = 'M' + (cx - w + i * 5).toFixed(0) + ',' + (y + 8) + ' Q' + cx.toFixed(0) + ',' + (y - 12) + ' ' + (cx + w - i * 5).toFixed(0) + ',' + (y + 8) + ' ';
        rows += d;
        lines += d.replace(/,(-?\d+) /g, (m, v) => ',' + (+v + 4.5) + ' ').replace(/,(-?\d+) Q/, (m, v) => ',' + (+v + 4.5) + ' Q');
      }
      if (k % 6 === 3) o.push(house(cx, s.y - 24, 0.9));
    });
    o.push('<path d="' + lines + '" fill="none" stroke="' + P.ink + '" stroke-width="1.1" opacity=".4"/>');
    o.push('<path d="' + rows + '" fill="none" stroke="' + P.tone[3] + '" stroke-width="7" stroke-linecap="round" stroke-dasharray="0.1 9.5"/>');
  }
  // ---- 5. the cloud pass: stone spires, pines, banks of cloud ----
  {
    const L = J.levels[4];
    L.stops.forEach((s, k) => {
      if (k % 2) return;
      for (const cx of [34 + R() * 30, 366 - R() * 30]) {
        const h2 = 86 + R() * 46,
          y = s.y + 50;
        o.push('<path d="M' + (cx - 34).toFixed(0) + ',' + y + ' C' + (cx - 24).toFixed(0) + ',' + (y - h2 * 0.5).toFixed(0) + ' ' + (cx - 9).toFixed(0) + ',' + (y - h2 * 0.94).toFixed(0) + ' ' + cx.toFixed(0) + ',' + (y - h2).toFixed(0) + ' C' + (cx + 11).toFixed(0) + ',' + (y - h2 * 0.9).toFixed(0) + ' ' + (cx + 25).toFixed(0) + ',' + (y - h2 * 0.45).toFixed(0) + ' ' + (cx + 38).toFixed(0) + ',' + y + ' Z" fill="url(#mPeak)"/>');
        o.push(pine(cx - 9, y - h2 * 0.86, 0.7), pine(cx + 13, y - h2 * 0.62, 0.55));
      }
    });
    L.stops.forEach((s, k) => {
      if (k % 3 === 1) o.push('<ellipse cx="' + (s.x >= 200 ? 70 : 330) + '" cy="' + (s.y + 26) + '" rx="' + (92 + R() * 40).toFixed(0) + '" ry="11" fill="#fff" opacity="' + P.cloud + '"/><ellipse cx="' + (s.x >= 200 ? 120 : 280) + '" cy="' + (s.y + 36) + '" rx="60" ry="7" fill="#fff" opacity="' + P.cloud * 0.8 + '"/>');
    });
  }
  // ---- 6. the summit: snow peaks, stars, flags, and the temple at the top ----
  {
    const L = J.levels[5];
    if (dark) {
      let st = '';
      for (let i = 0; i < 90; i++) st += '<circle cx="' + (R() * 400).toFixed(1) + '" cy="' + (R() * (L.bottom - 80)).toFixed(1) + '" r="' + (0.4 + R() * 0.9).toFixed(2) + '" opacity="' + (0.3 + R() * 0.6).toFixed(2) + '"/>';
      o.push('<g fill="#fff">' + st + '</g>');
    }
    L.stops.forEach((s, k) => {
      if (k % 3) return;
      for (const cx of [40 + R() * 30, 360 - R() * 30]) {
        const y = s.y + 60,
          h2 = 110 + R() * 40;
        o.push('<path d="M' + (cx - 70).toFixed(0) + ',' + y + ' L' + (cx - 12).toFixed(0) + ',' + (y - h2 * 0.86).toFixed(0) + ' L' + cx.toFixed(0) + ',' + (y - h2 * 0.74).toFixed(0) + ' L' + (cx + 14).toFixed(0) + ',' + (y - h2).toFixed(0) + ' L' + (cx + 78).toFixed(0) + ',' + y + ' Z" fill="url(#mSnow)"/>');
        o.push('<path d="M' + (cx - 12).toFixed(0) + ',' + (y - h2 * 0.86).toFixed(0) + ' L' + cx.toFixed(0) + ',' + (y - h2 * 0.74).toFixed(0) + ' L' + (cx + 14).toFixed(0) + ',' + (y - h2).toFixed(0) + ' L' + (cx + 30).toFixed(0) + ',' + (y - h2 * 0.72).toFixed(0) + ' L' + (cx + 16).toFixed(0) + ',' + (y - h2 * 0.78).toFixed(0) + ' L' + (cx + 4).toFixed(0) + ',' + (y - h2 * 0.6).toFixed(0) + ' L' + (cx - 10).toFixed(0) + ',' + (y - h2 * 0.7).toFixed(0) + ' L' + (cx - 26).toFixed(0) + ',' + (y - h2 * 0.62).toFixed(0) + ' Z" fill="#fff" opacity="' + (dark ? 0.85 : 0.95) + '"/>');
      }
    });
    // the temple: the top of the road
    const g = L.gate,
      py = g.y - 6;
    o.push('<circle cx="226" cy="' + (py - 112) + '" r="' + (dark ? 74 : 56) + '" fill="url(#mOrb)"/><circle cx="226" cy="' + (py - 112) + '" r="' + (dark ? 25 : 22) + '" fill="' + (dark ? '#f6f1dc' : '#d9432f') + '"/>');
    o.push('<path d="M0,' + (py + 30) + ' C60,' + (py - 10) + ' 130,' + (py + 6) + ' 200,' + (py + 2) + ' C270,' + (py - 2) + ' 340,' + (py - 14) + ' 400,' + (py + 26) + ' V' + (py + 60) + ' H0 Z" fill="' + P.tone[5] + '" opacity=".45"/>');
    let pg = '<g fill="' + P.ink + '">';
    for (let i = 0; i < 5; i++) {
      const w = 62 - i * 10,
        y = py - 4 - i * 23;
      pg += '<path d="M' + (200 - w / 2 - 12) + ',' + y + ' Q200,' + (y - 13) + ' ' + (200 + w / 2 + 12) + ',' + y + ' L' + (200 + w / 2) + ',' + (y - 6) + ' H' + (200 - w / 2) + ' Z"/><rect x="' + (200 - w / 2 + 6) + '" y="' + (y - 23) + '" width="' + (w - 12) + '" height="18"/>';
    }
    pg += '<rect x="198.4" y="' + (py - 144) + '" width="3.2" height="26"/></g>';
    o.push(pg);
    let fl = '';
    const cols = ['#e3342b', '#ffc35a', '#74e0b8', '#a3c4ff', '#fff3c4'];
    for (let i = 0; i < 9; i++) {
      const x = 46 + i * 15,
        y = py - 96 + i * 7 + Math.sin(i * 0.7) * 3;
      fl += '<path d="M' + x + ',' + y.toFixed(1) + ' l9,2.5 l-7,7 z" fill="' + cols[i % 5] + '"/>';
    }
    o.push('<path d="M40,' + (py - 100) + ' Q110,' + (py - 62) + ' 184,' + (py - 28) + '" fill="none" stroke="' + P.ink + '" stroke-width=".8" opacity=".7"/>' + fl);
  }
  // mist lies where one region gives way to the next
  J.levels.slice(0, 5).forEach((L, i) => o.push(mist(L.top, i % 2 ? 150 : 250)));
  return o.join('');
}

// The whole picture: scenery, the path, gates with their numbers, waypoints, the traveller.
function mapSvg(J, S, dark) {
  const P = MAP_PAL[dark ? 'dark' : 'light'];
  const H = J.H;
  const stop = (off, col, op) => '<stop offset="' + off + '" stop-color="' + col + '"' + (op == null ? '' : ' stop-opacity="' + op + '"') + '/>';
  const o = ['<svg class="mapsvg" viewBox="0 0 ' + MAP_W + ' ' + H + '" lang="zh-CN" role="group" aria-label="The road from HSK 1 to HSK 6">'];
  // the ground: each region has its own colour, and they run into one another
  o.push(
    '<defs>',
    '<linearGradient id="mBg" x1="0" y1="1" x2="0" y2="0">' + J.levels.map((L, i) => stop((1 - (L.top + (L.bottom - L.top) * 0.8) / H).toFixed(4), P.bg[i]) + stop((1 - (L.top + (L.bottom - L.top) * 0.22) / H).toFixed(4), P.bg[i])).join('') + '</linearGradient>',
    J.levels.map((L, i) => '<linearGradient id="mR' + i + '" x1="0" y1="0" x2="0" y2="1">' + stop(0, P.tone[i], dark ? 0.5 : 0.42) + stop(1, P.tone[i], 0) + '</linearGradient>').join(''),
    '<linearGradient id="mWater" x1="0" y1="0" x2="0" y2="1">' + stop(0, P.water, 0.95) + stop(1, P.water, 0.25) + '</linearGradient>',
    '<linearGradient id="mPeak" x1="0" y1="0" x2="0" y2="1">' + stop(0, P.tone[4], 0.95) + stop(1, P.tone[4], 0.05) + '</linearGradient>',
    '<linearGradient id="mSnow" x1="0" y1="0" x2="0" y2="1">' + stop(0, P.tone[5], 0.95) + stop(1, P.tone[5], 0.08) + '</linearGradient>',
    '<linearGradient id="mLit" x1="0" y1="0" x2="0" y2="1">' + stop(0, '#ff7a45') + stop(0.5, '#e3342b') + stop(1, '#a81d1d') + '</linearGradient>',
    '<linearGradient id="mGold" x1="0" y1="0" x2="0" y2="1">' + stop(0, '#fff3c4') + stop(0.45, '#ffcf5a') + stop(1, '#d29a1e') + '</linearGradient>',
    '<linearGradient id="mHalf" x1="0" y1="0" x2="0" y2="1">' + stop(0, dark ? '#c9c2b4' : '#fffaf0') + stop(0.42, dark ? '#d8c49c' : '#fbe9c4') + stop(0.62, '#ffb056') + stop(1, '#e8703a') + '</linearGradient>',
    '<radialGradient id="mHalo">' + stop(0, '#ffd27a', 0.9) + stop(0.45, '#ff9a3c', 0.36) + stop(1, '#ff7a2a', 0) + '</radialGradient>',
    '<radialGradient id="mHaloG">' + stop(0, '#fff3c4', 0.95) + stop(0.4, '#ffcf5a', 0.5) + stop(1, '#ffb030', 0) + '</radialGradient>',
    '<radialGradient id="mMist">' + stop(0, '#fff', P.mist) + stop(1, '#fff', 0) + '</radialGradient>',
    '<radialGradient id="mOrb">' + stop(0, dark ? '#fff' : '#d9432f', dark ? 0.5 : 0.28) + stop(1, dark ? '#fff' : '#d9432f', 0) + '</radialGradient>',
    '</defs>',
    '<rect width="' + MAP_W + '" height="' + H + '" fill="url(#mBg)"/>',
  );
  o.push(mapScenery(J, P, dark));

  // ---- the path ----
  const pts = [J.start].concat(J.pts);
  const seg = (a, b) => ' C' + a.x + ',' + ((a.y + b.y) / 2).toFixed(1) + ' ' + b.x + ',' + ((a.y + b.y) / 2).toFixed(1) + ' ' + b.x + ',' + b.y.toFixed(1);
  let d = 'M' + pts[0].x + ',' + pts[0].y;
  for (let i = 1; i < pts.length; i++) d += seg(pts[i - 1], pts[i]);
  const here = J.stops[S.pos];
  const reach = S.done ? pts.length - 1 : pts.indexOf(here);
  let dw = 'M' + pts[0].x + ',' + pts[0].y;
  for (let i = 1; i <= reach; i++) dw += seg(pts[i - 1], pts[i]);
  o.push('<path class="mp-path" d="' + d + '" fill="none" stroke="' + P.path + '" stroke-width="5" stroke-linecap="round" stroke-dasharray="1 11"/>');
  o.push('<path class="mp-glow" d="' + dw + '" fill="none" stroke="' + P.walk + '" stroke-width="11" stroke-linecap="round" opacity="' + (dark ? 0.2 : 0.22) + '"/>');
  o.push('<path class="mp-walk" d="' + dw + '" fill="none" stroke="' + P.walk + '" stroke-width="3.4" stroke-linecap="round"/>');
  // where the road begins
  o.push('<g transform="translate(' + (J.start.x + 52) + ',' + (J.start.y + 4) + ')"><path d="M0,10 v-30" stroke="' + P.ink + '" stroke-width="2.4"/><rect x="-15" y="-34" width="30" height="17" rx="2" fill="' + (dark ? '#f5ecd8' : '#fffaf0') + '" stroke="#8c6422" stroke-width="1"/><text class="kai" x="0" y="-21" text-anchor="middle" font-size="12.5" font-weight="700" fill="#1b1a2e">起点</text></g>');

  // ---- region names ----
  J.levels.forEach((L, i) => {
    const s = L.stops[0];
    const left = s.x >= 200;
    const x = left ? 26 : 374,
      y = s.y + (i ? 2 : 54);
    o.push(
      '<g class="mp-region" text-anchor="' + (left ? 'start' : 'end') + '">' +
        '<rect class="mp-plate" rx="9"/>' +
        '<text class="kai mp-rz" x="' + x + '" y="' + y + '" font-size="30" font-weight="700">' + L.zh + '</text>' +
        '<text class="mp-re" x="' + x + '" y="' + (y + 17) + '" font-size="12.5" lang="en">' + L.en.toUpperCase() + ' · HSK ' + L.l + '</text>' +
        '</g>',
    );
  });

  // ---- gates ----
  J.levels.forEach((L, i) => {
    const g = L.gate,
      v = S.lv[i],
      got = v.left === 0;
    const x = g.x,
      y = g.y;
    const summit = i === 5;
    const lines = [fmtN(v.met) + ' / ' + fmtN(v.total) + ' met · ' + fmtN(v.known) + ' Known', got ? 'Reached' : fmtN(v.cum) + ' to go', got ? (v.known >= v.total ? 'Every word Known' : fmtN(v.total - v.known) + ' not yet Known') : paceText(v.eta, true)];
    const label = 'HSK ' + L.l + ' gate. ' + lines.filter(Boolean).join('. ') + '. Tap for the totals.';
    o.push('<g class="mp-gate' + (got ? ' got' : '') + '" data-gate="' + i + '" role="button" tabindex="0" aria-label="' + label + '">');
    if (!summit) {
      o.push(
        '<rect x="' + (x - 52) + '" y="' + (y - 66) + '" width="104" height="80" fill="transparent"/>',
        '<g fill="' + (got ? '#a8241c' : P.ink) + '">' +
          '<rect x="' + (x - 36) + '" y="' + (y - 50) + '" width="6" height="58" rx="1"/><rect x="' + (x + 30) + '" y="' + (y - 50) + '" width="6" height="58" rx="1"/>' +
          '<path d="M' + (x - 54) + ',' + (y - 50) + ' Q' + x + ',' + (y - 66) + ' ' + (x + 54) + ',' + (y - 50) + ' L' + (x + 46) + ',' + (y - 45) + ' H' + (x - 46) + ' Z"/>' +
          '<rect x="' + (x - 42) + '" y="' + (y - 40) + '" width="84" height="5"/>' +
          '</g>',
        '<rect x="' + (x - 19) + '" y="' + (y - 43) + '" width="38" height="19" rx="2" fill="' + (dark ? '#f5ecd8' : '#fffaf0') + '" stroke="#8c6422" stroke-width="1"/>',
        '<text class="kai" x="' + x + '" y="' + (y - 28.5) + '" text-anchor="middle" font-size="14" font-weight="700" fill="#1b1a2e">' + LEVEL_ZH[i] + '级</text>',
      );
      for (const lx of [x - 33, x + 33]) o.push('<g transform="translate(' + lx + ',' + (y - 22) + ')"><path d="M0,-12 v4" stroke="' + P.ink + '" stroke-width=".8"/>' + lanternSvg(got ? 2 : 0, '', dark, 0.42) + '</g>');
    } else {
      // the summit gate is the temple itself: its windows light when HSK 6 is reached
      o.push('<rect x="' + (x - 60) + '" y="' + (y - 150) + '" width="120" height="160" fill="transparent"/>');
      if (got) o.push('<circle class="mp-halo" cx="' + x + '" cy="' + (y - 60) + '" r="80" fill="url(#mHaloG)"/>' + [0, 1, 2, 3, 4].map((k) => '<rect x="' + (x - 3) + '" y="' + (y - 24 - k * 23) + '" width="6" height="9" fill="#ffd27a"/>').join(''));
    }
    // the plaque with the numbers
    const pw = 196,
      px = summit ? (L.stops[L.stops.length - 1].x >= 200 ? 8 : MAP_W - 8 - pw) : g.left ? x + 62 : x - 62 - pw,
      py = summit ? y + 34 : y - 62;
    o.push(
      '<rect class="mp-plq" x="' + px + '" y="' + py + '" width="' + pw + '" height="' + (lines[2] ? 76 : 60) + '" rx="10"/>',
      '<text class="mp-t1" x="' + (px + 12) + '" y="' + (py + 21) + '" font-size="15.5" font-weight="700" lang="en">HSK ' + L.l + (summit ? ' · the summit' : ' gate') + '</text>',
      '<text class="mp-t2" x="' + (px + 12) + '" y="' + (py + 39) + '" font-size="12.5" lang="en">' + lines[0] + '</text>',
      '<text class="mp-t3' + (got ? ' got' : '') + '" x="' + (px + 12) + '" y="' + (py + 55) + '" font-size="12.5" font-weight="700" lang="en">' + lines[1] + '</text>',
      lines[2] ? '<text class="mp-t2" x="' + (px + 12) + '" y="' + (py + 70) + '" font-size="12" lang="en">' + lines[2] + '</text>' : '',
      '<text class="mp-chev" x="' + (px + pw - 12) + '" y="' + (py + 22) + '" text-anchor="end" font-size="16" lang="en">›</text>',
      '</g>',
    );
  });

  // ---- waypoints ----
  J.stops.forEach((s) => {
    const v = S.stops[s.i];
    const L = J.levels[s.li];
    const label = L.en + ', stop ' + (s.k + 1) + ' of ' + L.stops.length + '. ' + v.met + ' of ' + s.words.length + ' words met, ' + v.known + ' Known.';
    o.push(
      '<g class="mp-stop s' + v.state + (s.i === S.pos && !S.done ? ' cur' : '') + '" data-stop="' + s.i + '" role="button" tabindex="0" aria-label="' + label + '" transform="translate(' + s.x + ',' + s.y.toFixed(1) + ')">',
      '<circle r="27" fill="transparent"/>',
      s.i === S.pos && !S.done ? '<circle class="mp-ring" r="24" fill="none" stroke="' + P.walk + '" stroke-width="1.6"/>' : '',
      lanternSvg(v.state, s.words[0].s[0], dark),
      v.state === 1 ? '<text class="mp-frac" y="33" text-anchor="middle" font-size="11" font-weight="700" lang="en">' + v.met + '/' + s.words.length + '</text>' : '',
      '</g>',
    );
  });

  // ---- the traveller ----
  const at = S.done ? J.levels[5].gate : here;
  const [tx, ty] = travellerAt(at);
  o.push('<g class="mp-me" style="transform:translate(' + tx + 'px,' + ty.toFixed(1) + 'px)" data-x="' + tx + '" data-y="' + ty.toFixed(1) + '"><g transform="scale(1.35)">' + travellerSvg(dark) + '</g></g>');
  o.push('</svg>');
  return o.join('');
}
// Where the traveller stands beside waypoint `s` (the same offset mapSvg uses).
function travellerAt(s) {
  return [s.x + (s.x > 250 ? -40 : 40), s.y + 20];
}

// ---------- the sheets ----------
// One word as a row: characters in practice squares, sound and meaning, its rung and when it
// returns. Used by the Words screen and by a waypoint's sheet.
function wordRow(w) {
  const st = wordStatus(w);
  const it = state.items[w.s];
  const meter = it ? h('span', { class: 'rung', 'aria-hidden': 'true' }, [1, 2, 3, 4, 5].map((r) => h('i', { class: r <= it.s ? 'on' : '' }))) : null;
  return h(
    'button',
    { class: 'wrow' + (it ? '' : ' unmet'), type: 'button', onclick: () => openWord(w) },
    h('span', { class: 'hz glyph' + (w.s.length > 2 ? ' long' : ''), lang: 'zh-CN' }, [...w.s].map((c) => h('span', { class: 'gc' }, c))),
    h('span', { class: 'grow' }, h('span', { class: 'py small' }, pyText(w.y)), h('span', { class: 'en', style: 'display:block' }, gloss(w))),
    h('span', { class: 'stw' }, meter, h('span', { class: 'st' + (st.due ? ' due' : '') }, st.text)),
  );
}
function openStop(i) {
  const J = Journey.build(),
    S = Journey.stats();
  const s = J.stops[i],
    v = S.stops[i],
    L = J.levels[s.li];
  const n = s.words.length;
  const head = h(
    'div',
    { class: 'stophead' },
    h('span', { class: 'lanbig', html: '<svg viewBox="-32 -32 64 64" lang="zh-CN"><defs>' + lanternDefs(isDark()) + '</defs>' + lanternSvg(v.state, s.words[0].s[0], isDark(), 1.25) + '</svg>' }),
    h(
      'div',
      { class: 'grow' },
      h('div', null, h('b', null, STOP_NAME[v.state]), ' · ', v.met + ' of ' + n + ' met · ' + v.known + ' Known'),
      h('div', { class: 'muted small' }, v.state === 0 ? 'Guess First brings these words in, a few at a time, in this order.' : v.state === 1 ? plural(n - v.met, 'word') + ' still to meet here.' : v.state === 2 ? 'All met. The lantern turns gold when every word here is Known.' : 'Every word here is Known.'),
    ),
  );
  openSheet(L.en + ' · stop ' + (s.k + 1) + ' of ' + L.stops.length, h('div', { class: 'stack' }, head, h('div', { class: 'wlist' }, s.words.map(wordRow))));
}
// The gradients a lantern needs when it is drawn outside the map's own SVG.
function lanternDefs(dark) {
  const stop = (off, col, op) => '<stop offset="' + off + '" stop-color="' + col + '"' + (op == null ? '' : ' stop-opacity="' + op + '"') + '/>';
  return (
    '<linearGradient id="mLit" x1="0" y1="0" x2="0" y2="1">' + stop(0, '#ff7a45') + stop(0.5, '#e3342b') + stop(1, '#a81d1d') + '</linearGradient>' +
    '<linearGradient id="mGold" x1="0" y1="0" x2="0" y2="1">' + stop(0, '#fff3c4') + stop(0.45, '#ffcf5a') + stop(1, '#d29a1e') + '</linearGradient>' +
    '<linearGradient id="mHalf" x1="0" y1="0" x2="0" y2="1">' + stop(0, dark ? '#c9c2b4' : '#fffaf0') + stop(0.42, dark ? '#d8c49c' : '#fbe9c4') + stop(0.62, '#ffb056') + stop(1, '#e8703a') + '</linearGradient>' +
    '<radialGradient id="mHalo">' + stop(0, '#ffd27a', 0.9) + stop(0.45, '#ff9a3c', 0.36) + stop(1, '#ff7a2a', 0) + '</radialGradient>' +
    '<radialGradient id="mHaloG">' + stop(0, '#fff3c4', 0.95) + stop(0.4, '#ffcf5a', 0.5) + stop(1, '#ffb030', 0) + '</radialGradient>'
  );
}
function openGate(i) {
  const J = Journey.build(),
    S = Journey.stats();
  const L = J.levels[i],
    v = S.lv[i];
  const got = v.left === 0;
  const pct = (n) => (v.total ? (100 * n) / v.total : 0).toFixed(2) + '%';
  const bar = h(
    'div',
    { class: 'gatebar', role: 'img', 'aria-label': v.met + ' of ' + v.total + ' met, ' + v.known + ' Known' },
    h('i', { class: 'known', style: 'width:' + pct(v.known) }),
    h('i', { class: 'met', style: 'width:' + pct(v.met - v.known) }),
  );
  const cell = (n, label, cls) => h('div', { class: 'gc3' + (cls ? ' ' + cls : '') }, h('b', { class: 'num' }, fmtN(n)), h('span', null, label));
  const rungs = h(
    'div',
    { class: 'rungsum' },
    [1, 2, 3, 4, 5].map((r) => h('span', { class: 'rs' + (v.rungs[r] ? ' has' : '') }, h('b', { class: 'num' }, String(v.rungs[r])), h('span', null, RUNGS[r]))),
  );
  const pace = S.pace;
  let when;
  if (got) when = 'You are through this gate: every HSK ' + L.l + ' word has been met.';
  else if (S.wait) when = 'Too early for an honest estimate: it needs three days of play to average. Play a few more days for an estimate.';
  else if (!pace) when = 'No pace yet. Learn new words in Guess First and an estimate appears here.';
  else {
    const below = v.cum - v.left;
    when = 'To meet them all: ' + PACE.etaText(v.eta) + ' at this week’s pace (' + (Math.round(pace.perDay * 10) / 10).toLocaleString('en') + ' new words a day over the last ' + pace.over + ' days)' + (below ? ': ' + fmtN(below) + ' words on the road below this gate, then ' + fmtN(v.left) + ' of its own.' : '.') + ' Meeting is not mastering: Known takes longer.';
  }
  const body = h(
    'div',
    { class: 'stack' },
    h('div', { class: 'gatehead' }, h('span', { class: 'kai gz', lang: 'zh-CN' }, L.zh), h('div', { class: 'grow' }, h('div', null, h('b', null, L.en)), h('div', { class: 'muted small' }, L.py + ' · the road through the HSK ' + L.l + ' words'))),
    h('div', { class: 'gate3' }, cell(v.met, 'met of ' + fmtN(v.total)), cell(v.known, 'Known', 'gold'), cell(v.cum, got ? 'to go' : i && v.cum !== v.left ? 'to go, from where you stand' : 'to go')),
    bar,
    h('p', null, when),
    h('div', { class: 'label' }, 'Where the ' + fmtN(v.met) + ' met words stand on the ladder'),
    rungs,
    h(
      'p',
      { class: 'honest' },
      'Reaching HSK ' + L.l + ' on this map means you have met all ' + fmtN(v.total) + ' of its words: each one was taught in Guess First and is now on the ladder. Mastering it is a longer road: a word is mastered when it is Known, the top rung, after it has been read, heard, typed and written right in Reviews. ' + (v.known ? fmtN(v.known) + ' of these words ' + (v.known === 1 ? 'is' : 'are') + ' Known so far.' : 'None of these words is Known yet.'),
    ),
  );
  openSheet('HSK ' + L.l + (i === 5 ? ' · the summit' : ' gate'), body);
}

// ---------- the strip: the same road, a few waypoints wide ----------
// journeyStrip({from, compact, button}) -> element. from: an earlier Journey.snap(); what changed
// since then is played (the traveller walks on, lanterns light). button: tapping opens the map.
function journeyStrip(o) {
  o = o || {};
  const J = Journey.build(),
    S = Journey.stats();
  const dark = isDark();
  const L = J.levels[S.cur],
    v = S.lv[S.cur];
  const N = J.stops.length;
  const from = o.from && o.from.st && o.from.st.length === N ? o.from : null;
  // a window of seven waypoints around the traveller
  const a = clamp(S.pos - 2, 0, Math.max(0, N - 7)),
    b = Math.min(N, a + 7);
  const W2 = 320,
    step = 44,
    x0 = 40,
    y = 40,
    my = y + 15; // the traveller stands on the path, just before their lantern
  const xs = (i) => x0 + (i - a) * step;
  const P = MAP_PAL[dark ? 'dark' : 'light'];
  const svg = ['<svg viewBox="0 10 ' + W2 + ' 56" lang="zh-CN" aria-hidden="true"><defs>' + lanternDefs(dark) + '</defs>'];
  svg.push('<path d="M0,' + y + ' H' + W2 + '" stroke="' + P.path + '" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 9"/>');
  svg.push('<path class="js-walk" d="M0,' + y + ' H' + xs(S.pos) + '" stroke="' + P.walk + '" stroke-width="3" stroke-linecap="round"/>');
  for (let i = a; i < b; i++) {
    const s = J.stops[i],
      st = S.stops[i].state;
    const was = from ? +from.st[i] : st;
    // a gate stands between the last waypoint of one level and the first of the next
    if (i > a && J.stops[i - 1].li !== s.li) {
      const gx = xs(i) - step / 2;
      svg.push('<g fill="' + (S.lv[s.li - 1].left === 0 ? '#c8372b' : dark ? '#8088bb' : '#6d7790') + '"><rect x="' + (gx - 8) + '" y="' + (y - 22) + '" width="2.6" height="30"/><rect x="' + (gx + 5.4) + '" y="' + (y - 22) + '" width="2.6" height="30"/><path d="M' + (gx - 13) + ',' + (y - 22) + ' Q' + gx + ',' + (y - 29) + ' ' + (gx + 13) + ',' + (y - 22) + ' l-3,2.6 h-20 z"/><rect x="' + (gx - 10) + '" y="' + (y - 17) + '" width="20" height="2.2"/></g>');
    }
    svg.push('<g class="js-stop' + (st > was ? ' just' : '') + '" transform="translate(' + xs(i) + ',' + y + ')">' + lanternSvg(st, s.words[0].s[0], dark, 0.78) + '</g>');
  }
  const mx = xs(S.pos) - 24,
    fx = from ? xs(clamp(from.pos, a, b - 1)) - 24 : mx;
  svg.push('<g class="js-me" style="transform:translate(' + mx + 'px,' + my + 'px)"><g transform="scale(.7)">' + travellerSvg(dark) + '</g></g>');
  svg.push('</svg>');
  const moved = from && (from.pos !== S.pos || from.st !== S.stops.map((x) => x.state).join(''));
  const eta = S.done ? '' : paceText(v.eta, true) || paceWaitText(S, true);
  const foot = S.done
    ? h('span', { class: 'js-foot' }, h('b', null, 'Every word met.'), ' ' + fmtN(S.known) + ' of ' + fmtN(S.total) + ' Known.')
    : h('span', { class: 'js-foot' }, h('b', { class: 'num' }, fmtN(v.left)), ' ' + (v.left === 1 ? 'word' : 'words') + ' to HSK\u00a0' + L.l, eta ? h('span', { class: 'js-eta' }, eta) : null);
  const el = h(
    o.button ? 'button' : 'div',
    { class: 'jstrip' + (o.compact ? ' compact' : ''), type: o.button ? 'button' : null, 'aria-label': o.button ? 'The road to HSK 6. ' + (S.done ? 'Every word met.' : fmtN(v.left) + ' words to HSK ' + L.l + '.') + ' Open the map.' : null },
    h('span', { class: 'js-head' }, h('span', { class: 'label' }, 'HSK ' + L.l + ' · ' + L.en), h('span', { class: 'js-zh kai', lang: 'zh-CN', 'aria-hidden': 'true' }, L.zh), o.button ? h('span', { class: 'js-open' }, 'Map ›') : null),
    h('span', { class: 'js-road', html: svg.join('') }),
    foot,
  );
  if (o.button) el.addEventListener('click', () => go('map'));
  // play what changed: the traveller walks from where they stood
  if (moved && !reducedMotion()) {
    const me = el.querySelector('.js-me');
    const walk = el.querySelector('.js-walk');
    const dx = fx - mx;
    if (dx && me.animate) {
      me.animate([{ transform: 'translate(' + fx + 'px,' + my + 'px)' }, { transform: 'translate(' + mx + 'px,' + my + 'px)' }], { duration: 1100, delay: 500, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'backwards' });
      walk.animate([{ transform: 'translateX(' + dx + 'px)' }, { transform: 'none' }], { duration: 1100, delay: 500, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'backwards' });
    }
  }
  return el;
}

// ---------- the screen ----------
SCREENS.map = function (p) {
  World.mode('calm');
  const J = Journey.build(),
    S = Journey.stats();
  const dark = isDark();
  const now = { pos: S.pos, st: S.stops.map((x) => x.state).join(''), met: S.met };
  const from = p.from || Journey.seen;
  Journey.seen = now;
  const L = J.levels[S.cur],
    v = S.lv[S.cur];

  // ---- top: the way back, and the numbers that answer "how far to the next level" ----
  const eta = paceText(v.eta) || paceWaitText(S);
  const legend = h(
    'div',
    { class: 'ms-legend', 'aria-hidden': 'true' },
    [0, 1, 2, 3].map((st) => h('span', null, h('i', { class: 'lg s' + st }), ['untouched', 'some met', 'all met', 'all Known'][st])),
  );
  const sum = S.done
    ? h('div', { class: 'mapsum' }, h('div', { class: 'ms-main' }, h('b', { class: 'num' }, fmtN(S.known)), h('span', null, 'of ', fmtN(S.total), ' words Known. Every word on the road has been met.')), legend)
    : h(
        'div',
        { class: 'mapsum' },
        h('div', { class: 'ms-main' }, h('b', { class: 'num' }, fmtN(v.left)), h('span', null, v.left === 1 ? 'word' : 'words', ' to meet before the ', h('b', null, 'HSK ' + L.l), ' gate', eta ? h('em', null, ' · ' + eta) : null)),
        h('div', { class: 'ms-bar', 'aria-hidden': 'true' }, h('i', { class: 'known', style: 'width:' + ((100 * v.known) / v.total).toFixed(2) + '%' }), h('i', { class: 'met', style: 'width:' + ((100 * (v.met - v.known)) / v.total).toFixed(2) + '%' })),
        h('div', { class: 'ms-sub' }, h('span', null, fmtN(v.met) + ' of ' + fmtN(v.total) + ' met'), h('span', { class: 'k' }, fmtN(v.known) + ' Known'), h('span', null, L.en)),
        legend,
      );
  setKids(
    topEl,
    h('div', { class: 'runbar' }, h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Back to the table', html: ICON.back, onclick: () => go('home') }), h('span', { class: 'title' }, h('span', { class: 'hz kai', lang: 'zh-CN', 'aria-hidden': 'true' }, '路'), 'The road to HSK 6'), h('span', { class: 'grow' }), h('span', { class: 'count' }, fmtN(S.met) + ' / ' + fmtN(S.total))),
    sum,
  );

  // ---- the picture ----
  const world = h('div', { class: 'mapworld', html: mapSvg(J, S, dark) });
  const svg = world.firstChild;
  const find = h('button', { class: 'mapfind', type: 'button', 'aria-label': 'Show where I am' }, h('span', { 'aria-hidden': 'true', html: '<svg viewBox="-16 -34 34 38" lang="zh-CN"><defs>' + lanternDefs(dark) + '</defs>' + travellerSvg(dark) + '</svg>' }), 'Find me');
  const act = (el) => {
    const s = el.closest('[data-stop]'),
      g = el.closest('[data-gate]');
    if (s) openStop(+s.getAttribute('data-stop'));
    else if (g) openGate(+g.getAttribute('data-gate'));
  };
  svg.addEventListener('click', (e) => act(e.target));
  svg.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    act(e.target);
  });
  setKids(screenEl, world, find);
  setKids(bottomEl);
  screenEl.classList.add('mapscreen');
  // the map covers the valley behind it: while it is open the valley's clouds and its air hold
  // still (styles.css, Air.off), so scrolling the road is all the phone has to do
  document.body.classList.add('mapopen');
  Air.wake();
  // each region's name stands on a plate of paper, sized to its words
  for (const g of svg.querySelectorAll('.mp-region')) {
    try {
      const plate = g.firstChild;
      plate.setAttribute('width', 0);
      const b = g.getBBox();
      for (const [k, val] of [['x', b.x - 9], ['y', b.y - 3], ['width', b.width + 18], ['height', b.height + 8]]) plate.setAttribute(k, val.toFixed(1));
    } catch (e) {}
  }

  // ---- open on the traveller; play what changed since the map was last seen ----
  const k = () => svg.getBoundingClientRect().width / MAP_W;
  const centre = (yy, smooth) => {
    const top = Math.max(0, yy * k() - screenEl.clientHeight * 0.58);
    if (smooth && screenEl.scrollTo) screenEl.scrollTo({ top, behavior: 'smooth' });
    else screenEl.scrollTop = top;
  };
  const me = svg.querySelector('.mp-me');
  const here = S.done ? J.levels[5].gate : J.stops[S.pos];
  find.addEventListener('click', () => centre(here.y, !reducedMotion()));
  // What moves on the map is all where the traveller is. Scrolled away from there, nothing moves,
  // so a scroll through the rest of the road repaints nothing but the scroll itself.
  if (typeof IntersectionObserver !== 'undefined') {
    const io = new IntersectionObserver(
      (es) => {
        if (!svg.isConnected) return io.disconnect();
        svg.classList.toggle('away', !es[es.length - 1].isIntersecting);
      },
      { root: screenEl, rootMargin: '80px 0px' },
    );
    io.observe(me);
  }
  const moved = from && from.st && from.st.length === now.st.length && (from.pos !== now.pos || from.st !== now.st);
  if (!moved || reducedMotion()) return centre(here.y);
  // a long way (a backup restored, say) is not walked or played: the traveller is simply there
  if (Math.abs(from.pos - now.pos) > 8) return centre(here.y);
  // the lanterns that changed light up: those near the traveller, where the player is looking
  [...svg.querySelectorAll('.mp-stop')].forEach((el, i) => {
    if (+now.st[i] > +from.st[i] && Math.abs(i - now.pos) <= 9) el.classList.add('just');
  });
  if (from.pos === now.pos) return centre(here.y);
  // the walk: from the old waypoint to the new one, through each one between
  const lo = Math.min(from.pos, now.pos),
    hi = Math.max(from.pos, now.pos);
  const way = J.stops.slice(lo, hi + 1).map(travellerAt);
  if (from.pos > now.pos) way.reverse();
  const ms = clamp(700 + (hi - lo) * 420, 900, 3200);
  centre(J.stops[from.pos].y);
  if (!me.animate) return centre(here.y);
  const walkAnim = me.animate(way.map(([x, y]) => ({ transform: 'translate(' + x + 'px,' + y.toFixed(1) + 'px)' })), { duration: ms, delay: 450, easing: 'ease-in-out', fill: 'backwards' });
  me.classList.add('walking');
  // the lit path grows with the walk
  const walk = svg.querySelector('.mp-walk'),
    glow = svg.querySelector('.mp-glow');
  try {
    const total = walk.getTotalLength();
    const part = Math.abs(J.stops[hi].y - J.stops[lo].y) * 1.25 + (hi - lo) * 8;
    for (const el of [walk, glow]) {
      el.style.strokeDasharray = total + ' ' + total;
      el.animate([{ strokeDashoffset: Math.min(total, part) }, { strokeDashoffset: 0 }], { duration: ms, delay: 450, easing: 'ease-in-out', fill: 'backwards' });
    }
  } catch (e) {}
  // The view walks with the traveller: every frame of the walk it is scrolled so that they stay
  // where the map opened on them. A touch hands the scroll back to the player.
  let follow = true;
  const letGo = () => (follow = false);
  for (const ev of ['pointerdown', 'wheel', 'touchstart']) screenEl.addEventListener(ev, letGo, { once: true, passive: true });
  const end = performance.now() + 450 + ms + 80;
  const tick = () => {
    if (!world.isConnected) return;
    if (follow) {
      const r = me.getBoundingClientRect(),
        v = screenEl.getBoundingClientRect();
      // the traveller's feet are at the bottom of their box
      const d = r.bottom - (v.top + screenEl.clientHeight * 0.58 + 20 * k());
      if (Math.abs(d) > 0.5) screenEl.scrollTop = Math.max(0, screenEl.scrollTop + d);
    }
    if (performance.now() < end) return requestAnimationFrame(tick);
    me.classList.remove('walking');
    for (const ev of ['pointerdown', 'wheel', 'touchstart']) screenEl.removeEventListener(ev, letGo);
  };
  requestAnimationFrame(tick);
  walkAnim.onfinish = () => me.classList.remove('walking');
};
