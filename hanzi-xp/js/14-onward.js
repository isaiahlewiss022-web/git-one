/*
 * Hanzi XP - 14-onward.js
 * Keep going, and knowing when to stop.
 *
 * Each activity pays once a day (00-xp.js), but the day does not end there. Keep going chains
 * rounds one after another without returning to the table:
 *   - anything that can still pay today comes first, exactly as the Next button would play it;
 *   - after that the rounds are extra rounds, worth no XP: due Reviews first, then a round of new
 *     words (Guess First), and every third extra round one that works on words already studied
 *     (From Memory, Mix, Listen & Read, Shadow, in turn, skipping any that are not ready).
 * Extra rounds teach words, grade reviews and move the traveller up the map like any other round.
 *
 * How the extra rounds go is tallied for the day, and PACE.restDecision (00-pace.js) reads the
 * tally. One hard round is a warning (the next round is then a gentler one); when the rule says
 * rest, the player is sent to camp: Keep going, new words and practice rounds close until the
 * path reopens (the next game day, and never sooner than 8 hours), while due Reviews, anything
 * not yet paid, and logging stay open.
 *
 *   keepGoingNext()   -> {key, ready, paid} | null     what Keep going would start now
 *   campEl(rest, o)   the camp for the night, as an element (result card and SCREENS.rest)
 *   beyondLine()      "Beyond today · 3 extra rounds · 10 new words", or null
 *   greeting(hour)    the words for the hour: 早上好, 下午好, 晚上好
 */
'use strict';

const KG_CONSOLIDATE = ['memory', 'mix', 'input', 'shadow'];
function keepGoingNext() {
  if (Day.resting()) return null;
  const nx = nextUp();
  if (nx) return { key: nx.key, ready: nx.ready, paid: true };
  const n = Day.extra().n;
  const open = (k) => {
    const r = actReady(k);
    return r.ok ? { key: k, ready: r, paid: false } : null;
  };
  const consolidate = () => {
    for (let i = 0; i < KG_CONSOLIDATE.length; i++) {
      const r = open(KG_CONSOLIDATE[(Math.floor(n / 3) + i) % KG_CONSOLIDATE.length]);
      if (r) return r;
    }
    return null;
  };
  // after a hard round (the warning), and every third round: words already studied
  if (Day.extra().hard || n % 3 === 2) {
    const c = consolidate();
    if (c) return c;
  }
  return open('review') || open('predict') || consolidate();
}
function startKeepGoing() {
  const nx = keepGoingNext();
  if (!nx) return toast(Day.resting() ? 'Camp for the night. The path opens again ' + reopenText() + '.' : 'Nothing more can be played right now.');
  startRound(nx.key, { chain: true });
}

// "Beyond today": what the player has done past the daily set.
function beyondLine() {
  const kg = Day.extra();
  if (!kg.n && !kg.w) return null;
  const parts = [];
  if (kg.n) parts.push(plural(kg.n, 'extra round'));
  if (kg.w) parts.push(plural(kg.w, 'new word') + ' past the daily set');
  return parts.join(' · ');
}
// When the rest ends, the long way and the short: "tomorrow at 04:00" (reopenText), read from the
// stored rest so that every screen says the same time.
function restUntil() {
  const r = Day.resting();
  return r ? r.until || XP.dayEnd(Date.now()) : 0;
}

// ---------- the greeting ----------
function greeting(hour) {
  if (hour >= 5 && hour < 12) return { zh: '早上好', py: 'zǎoshang hǎo', en: 'Good morning' };
  if (hour >= 12 && hour < 18) return { zh: '下午好', py: 'xiàwǔ hǎo', en: 'Good afternoon' };
  return { zh: '晚上好', py: 'wǎnshang hǎo', en: 'Good evening' };
}

// ---------- the camp ----------
const REST_WHY = {
  round: (kg) => 'Two hard rounds in a row' + (kg.last ? ': the last one went ' + kg.last[0] + ' for ' + kg.last[1] + ' on the first try' : '') + '. That is the sign to stop.',
  choice: () => 'You chose to stop when it got hard. That is the right call more often than not.',
  slump: () => 'Your last ' + PACE.REST.WINDOW + ' answers ran under ' + Math.round(PACE.REST.SLUMP * 100) + '% right. Past this point more practice stops helping.',
  quit: () => 'Two extra rounds in a row left unfinished. That is enough for one day.',
};
// A camp for the night in the valley: a tent, a fire, the traveller, stars. Always a night scene;
// the light theme paints it as ink on paper at dusk.
function campSvg(dark) {
  const P = dark
    ? { sky: ['#070a22', '#141b52', '#2b3172'], far: '#26326c', near: '#0d1538', ink: '#050818', star: 0.9, tent: '#e9dcc0', tent2: '#b9a67c' }
    : { sky: ['#cfc8d8', '#e2cfc8', '#f1d2b4'], far: '#a9a0b8', near: '#5d5c86', ink: '#2b2a48', star: 0.0, tent: '#fffaf0', tent2: '#d9c9a4' };
  const stop = (off, col, op) => '<stop offset="' + off + '" stop-color="' + col + '"' + (op == null ? '' : ' stop-opacity="' + op + '"') + '/>';
  const R = seeded(5);
  let stars = '';
  for (let i = 0; i < 46; i++) stars += '<circle cx="' + (R() * 360).toFixed(1) + '" cy="' + (R() * R() * 120).toFixed(1) + '" r="' + (0.4 + R() * 1).toFixed(2) + '" opacity="' + (0.35 + R() * 0.6).toFixed(2) + '"/>';
  return (
    '<svg viewBox="0 0 360 210" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' +
    '<defs><linearGradient id="cSky" x1="0" y1="0" x2="0" y2="1">' + stop(0, P.sky[0]) + stop(0.55, P.sky[1]) + stop(1, P.sky[2]) + '</linearGradient>' +
    '<radialGradient id="cFire">' + stop(0, '#ffd27a', 0.95) + stop(0.4, '#ff9a3c', 0.42) + stop(1, '#ff7a2a', 0) + '</radialGradient>' +
    '<linearGradient id="cFlame" x1="0" y1="1" x2="0" y2="0">' + stop(0, '#ff5a2a') + stop(0.55, '#ffb84a') + stop(1, '#fff3c4') + '</linearGradient></defs>' +
    '<rect width="360" height="210" fill="url(#cSky)"/>' +
    (dark ? '<g fill="#fff">' + stars + '</g>' : '') +
    // a thin moon
    '<circle cx="292" cy="44" r="15" fill="' + (dark ? '#f6f1dc' : '#fffdf2') + '"/><circle cx="298" cy="39" r="13.5" fill="' + P.sky[dark ? 1 : 0] + '"/>' +
    '<path d="M0,132 C30,120 44,96 64,98 C84,100 92,126 118,124 C146,122 156,84 176,84 C196,84 206,118 232,118 C256,118 268,100 286,100 C306,100 322,122 360,116 V210 H0 Z" fill="' + P.far + '" opacity=".75"/>' +
    '<path d="M0,160 C60,148 120,152 180,156 C240,160 300,146 360,154 V210 H0 Z" fill="' + P.near + '"/>' +
    '<path d="M0,186 C80,176 150,182 220,180 C280,178 320,184 360,180 V210 H0 Z" fill="' + P.ink + '"/>' +
    // pines
    [[28, 160, 1.3], [48, 164, 0.9], [326, 156, 1.4], [344, 162, 1]].map(([x, y, k]) => '<path transform="translate(' + x + ',' + y + ') scale(' + k + ')" d="M0,-16 L5,-7 H2.5 L7,0 H1 V5 H-1 V0 H-7 L-2.5,-7 H-5 Z" fill="' + P.ink + '"/>').join('') +
    // the fire's light on the ground
    '<ellipse class="c-glow" cx="186" cy="176" rx="96" ry="40" fill="url(#cFire)"/>' +
    // the tent
    '<path d="M70,182 L118,122 L166,182 Z" fill="' + P.tent + '"/><path d="M118,122 L166,182 H138 Z" fill="' + P.tent2 + '"/><path d="M118,122 L108,182 H128 Z" fill="#ffb84a" opacity=".85"/><path d="M118,116 v8 M114,119 l8,0" stroke="' + P.ink + '" stroke-width="1.4"/>' +
    // the traveller sitting by the fire, and the lantern pole set in the ground
    '<g transform="translate(232,182)"><path d="M-11,0 Q-12,-16 -2,-19 Q8,-16 10,0 Z" fill="' + (dark ? '#e9e2cf' : '#27324c') + '"/><circle cx="-1" cy="-23" r="5" fill="#e9cfa6"/><path d="M-14,-24.5 L-1,-34 L12,-24.5 Q-1,-28 -14,-24.5 Z" fill="' + (dark ? '#c9a45a' : '#8c6422') + '"/></g>' +
    '<g transform="translate(262,182)"><path d="M0,0 V-44 M0,-44 h10 v4" stroke="' + (dark ? '#d8c9a0' : '#4c2615') + '" stroke-width="1.6" fill="none"/><circle cx="10" cy="-33" r="14" fill="url(#cFire)" opacity=".8"/><rect x="5.6" y="-40" width="8.8" height="12" rx="3.8" fill="#e3342b" stroke="#7a1714" stroke-width=".7"/></g>' +
    // logs and flames
    '<path d="M170,184 l34,-7 M172,177 l32,8" stroke="#4c2615" stroke-width="4.5" stroke-linecap="round"/>' +
    '<g class="c-flame"><path d="M186,180 C174,170 182,160 184,150 C190,158 200,164 196,176 C194,180 190,181 186,180 Z" fill="url(#cFlame)"/></g>' +
    '<g class="c-flame b"><path d="M188,180 C182,174 186,168 189,162 C192,168 196,172 193,178 C192,180 190,180.500 188,180 Z" fill="#fff3c4"/></g>' +
    '<g fill="#ffc35a"><circle class="c-spark" cx="184" cy="150" r="1.2"/><circle class="c-spark b" cx="192" cy="146" r="1"/><circle class="c-spark c" cx="188" cy="142" r=".9"/></g>' +
    '</svg>'
  );
}
// rest: {t, why}. o.lines: what the round that ended here has to say. o.cls: an extra class.
function campEl(rest, o) {
  o = o || {};
  rest = rest || Day.resting() || { why: 'slump' };
  const kg = Day.extra();
  const why = (REST_WHY[rest.why] || REST_WHY.slump)(kg);
  const beyond = beyondLine();
  const cost = tomorrowLine(true);
  return h(
    'div',
    { class: 'camp stack ' + (o.cls || '') },
    h('div', { class: 'campscene', html: campSvg(isDark()) }),
    h('div', { class: 'label camp-k' }, h('span', { class: 'kai', lang: 'zh-CN', 'aria-hidden': 'true' }, '晚安'), ' Camp for the night'),
    h('h2', null, 'That is your edge for today.'),
    // both sentences about when read the one stored time (reopenText)
    h('p', { class: 'camp-say' }, 'Sleep is when it sticks. ', h('b', { class: 'camp-when' }, 'The path opens again ' + reopenText() + '.')),
    h(
      'div',
      { class: 'lines stack tight' },
      (o.lines || []).map((l) => h('p', { class: 'muted' }, l)),
      h('p', { class: 'muted' }, why),
      beyond ? h('p', { class: 'muted' }, 'Beyond today: ' + beyond + '.') : null,
      cost ? h('p', { class: 'muted' }, cost) : null,
      h('p', { class: 'muted' }, 'Closed until then: Keep going, new words and practice rounds.'),
      h('p', { class: 'muted' }, 'Still open: due Reviews, anything that has not paid yet today, and logging.'),
    ),
  );
}
SCREENS.rest = function () {
  if (!Day.resting()) return SCREENS.home({}); // the day turned over while the camp was on screen
  World.mode('calm');
  setKids(topEl, h('div', { class: 'runbar' }, h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Back to the table', html: ICON.back, onclick: () => go('home') }), h('span', { class: 'title' }, h('span', { class: 'hz kai', lang: 'zh-CN', 'aria-hidden': 'true' }, '歇'), 'Rest')));
  setKids(screenEl, campEl(Day.resting()));
  setKids(bottomEl, h('button', { class: 'btn primary wide', type: 'button', onclick: () => go('home') }, 'Back to the table'));
  screenEl.scrollTop = 0;
};
