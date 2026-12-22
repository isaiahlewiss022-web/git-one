/*
 * Hanzi XP - 10-home.js
 * The table: today's score with its tally always on show, the ten activities in their two tiers,
 * the Dare, and one Next button that says what to do now, how long it takes and what it pays.
 */
'use strict';

const TIER_NAME = { 1: 'Tier 1 · produce it', 2: 'Tier 2 · take it in' };
// The order the Next button walks through. Real Talk happens away from the phone, so it is
// never "next"; it is logged from its own row.
const NEXT_ORDER = ['predict', 'review', 'fix', 'memory', 'shadow', 'input', 'mix', 'culture', 'selftalk'];
const DARE_KEYS = ['memory', 'shadow', 'fix', 'input', 'mix', 'selftalk'];
const DARE_MIN_WORDS = 10;

function actReady(key, dare) {
  const def = ACTIVITY[key];
  if (!def) return { ok: false, line: 'Not available' };
  try {
    return def.ready({ dare: !!dare });
  } catch (e) {
    console.error(e);
    return { ok: false, line: 'Not available right now' };
  }
}
// Today's Dare: {key, state: 'open' | 'won' | 'lost'}, or null when none is on offer.
// It is the activity done least in the last 14 days, in its hard form. One attempt a day.
function dareToday() {
  const d = dayOf();
  if (d.dare) return d.dare;
  if (studiedCount() < DARE_MIN_WORDS) return null;
  const eligible = DARE_KEYS.filter((k) => ACTIVITY[k] && ACTIVITY[k].dare && actReady(k, true).ok);
  const key = XP.darePick(state.days, todayKey(), eligible);
  return key ? { key, state: 'open' } : null;
}
function nextUp() {
  // A brand-new player learns words first; after that, clearing what is due comes first.
  const order = studiedCount() < NEW_PER_ROUND ? NEXT_ORDER : ['review', 'fix', 'predict'].concat(NEXT_ORDER.slice(3));
  for (const key of order) {
    if (Day.isDone(key)) continue;
    const r = actReady(key);
    if (r.ok) return { key, ready: r };
  }
  return null;
}
function openActivity(key) {
  const def = ACTIVITY[key];
  if (!def) return;
  if (def.open) return def.open();
  const r = actReady(key);
  if (!r.ok) return toast(r.line);
  startRound(key);
}

// A log can be taken back until the day turns over.
function undoLogged(key) {
  if (!Day.undoLog(key)) return;
  closeAllSheets();
  render();
  toast(XP.ACT[key].name + ' log removed');
}

SCREENS.home = function (p) {
  settleReviews();
  const key = todayKey();
  const sc = Day.score();
  const streak = Day.streak();
  const life = Day.lifetime();
  const cel = p.celebrate || null;
  // Before the first activity of the day, show the streak bonus that activity will get.
  const sShown = sc.keys.length ? sc.s : XP.streakTenths(streak + 1);
  const nx = nextUp();
  // The valley behind everything. Before a celebration the lantern of the activity just finished
  // is still dark; it lights as the score counts up.
  World.mode('home');
  World.paint({ just: cel ? cel.key : null });

  // ---- top bar ----
  setKids(
    topEl,
    h(
      'div',
      { class: 'homebar' },
      h('div', { class: 'date' }, h('b', null, fmtDay(key)), h('span', null, streak ? plural(streak, 'day') + ' in a row' : 'Day one starts now')),
      h('button', { class: 'pill', type: 'button', onclick: () => go('words') }, 'Words'),
      themeButton(),
      h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Settings', html: ICON.gear, onclick: () => openSettings() }),
    ),
  );

  // ---- score and tally ----
  const totalEl = h('b', { class: 'num' }, String(cel ? cel.before.total : sc.total));
  const f = (value, label, cls) => h('div', { class: 'f' + (cls ? ' ' + cls : '') }, h('b', null, value), h('span', null, label));
  const x = () => h('span', { class: 'x', 'aria-hidden': 'true' }, '×');
  const stampIf = (field) => (cel && cel.before[field] !== cel.after[field] ? ' stamp' : '');
  const tally = h(
    'div',
    { class: 'tally' },
    f(String(sc.base), 'base', cel && cel.before.base !== cel.after.base ? 'stamp' : ''),
    x(),
    f(XP.fmtMult(sShown).slice(1), 'streak', (sShown > 10 ? 'up' : '') + stampIf('s')),
    x(),
    f(XP.fmtMult(sc.u).slice(1), 'dare', (sc.u > 10 ? 'up' : '') + stampIf('u')),
    x(),
    f(XP.fmtMult(sc.p).slice(1), 'passive', (sc.p < 10 ? 'down' : '') + stampIf('p')),
  );
  const score = h(
    'button',
    { class: 'score', type: 'button', 'aria-label': 'Today ' + sc.total + ' XP. Open the ledger.', onclick: () => openLedger() },
    // The hero is a window onto the valley: the lanterns and the hills show through it.
    h('div', { class: 'hero' }, h('div', { class: 'total' }, totalEl, h('span', null, 'XP TODAY')), tally),
  );

  const kids = [score];
  if (sc.p < 10) kids.push(h('div', { class: 'notice' }, 'Only listening so far, so today counts ×0.5. Finish any active task and the full score comes back.'));
  else if (!studiedCount()) kids.push(h('div', { class: 'notice info' }, 'Start with Guess First. It teaches your first five words in about three minutes, and everything else opens from there.'));
  else if (loadFailed) kids.push(h('div', { class: 'notice' }, 'Your saved progress could not be read just now, so nothing is being saved over it. Close the game and open it again. If this stays, restore a backup in Settings.'));
  else if (!storageOK) kids.push(h('div', { class: 'notice' }, 'This browser is not saving your progress. Copy a backup from Settings before you close it.'));

  // ---- the ten activities ----
  for (const tier of [1, 2]) {
    const box = h('section', { class: 'tierbox' }, h('div', { class: 'tier' }, h('span', { class: 'label' }, TIER_NAME[tier]), h('span', { class: 'label' }, 'points')));
    kids.push(box);
    for (const a of XP.ACTS.filter((q) => q.tier === tier)) {
      const def = ACTIVITY[a.key];
      const done = Day.entry(a.key);
      const r = actReady(a.key);
      let status;
      if (done) status = done.via === 'log' ? 'Logged' + (done.note ? ': ' + done.note : '') : done.via === 'dare' ? 'Done as the Dare' : 'Done today';
      else status = r.line;
      const row = h(
        'button',
        { class: 'act tier' + tier + (done ? ' done' : !r.ok && !(def && def.open) ? ' locked' : '') + (cel && cel.key === a.key ? ' landing' : '') + (nx && nx.key === a.key ? ' nextup' : ''), type: 'button', onclick: () => openActivity(a.key) },
        h('span', { class: 'tile tag', lang: 'zh-CN', 'aria-hidden': 'true' }, a.tag),
        h('span', { class: 'text' }, h('span', { class: 'name' }, a.name), h('span', { class: 'status' }, status)),
        h('span', { class: 'pts' }, String(a.xp)),
      );
      const canLog = def && def.log && !done && !def.open;
      const canUndo = done && done.via === 'log';
      const side = canLog
        ? h('button', { class: 'logbtn', type: 'button', 'aria-label': 'Log ' + a.name + ' done away from the app', onclick: () => openLog(a.key) }, 'Log')
        : canUndo
          ? h('button', { class: 'logbtn', type: 'button', 'aria-label': 'Undo the ' + a.name + ' log', onclick: () => undoLogged(a.key) }, 'Undo')
          : null;
      box.append(h('div', { class: 'actwrap' + (side ? ' haslog' : '') }, row, side));
    }
  }

  // ---- the Dare ----
  const dare = dareToday();
  const talkU = dayOf().u && dayOf().u.via === 'talk';
  if (dare || talkU) {
    let cls = '',
      title,
      sub,
      fn = null;
    if (dare && dare.state === 'won') {
      cls = ' won';
      title = 'Dare won: ' + XP.ACT[dare.key].name;
      sub = 'Everything today counts ×1.5.';
    } else if (talkU) {
      cls = ' won';
      title = 'Real Talk counts as today’s Dare';
      sub = 'You spoke with a real person. Everything today counts ×1.5.';
    } else if (dare.state === 'lost') {
      cls = ' lost';
      title = 'Dare lost: ' + XP.ACT[dare.key].name;
      sub = 'No points were lost. A new Dare comes tomorrow.';
    } else {
      const a = XP.ACT[dare.key];
      title = 'Dare: ' + a.name + ', ' + ACTIVITY[dare.key].dare;
      sub = 'Three lives, one try today. Win and everything today counts ×1.5.';
      fn = () => {
        const r = actReady(dare.key, true);
        if (!r.ok) return toast(r.line);
        startRound(dare.key, { dare: true });
      };
    }
    kids.push(
      h(
        fn ? 'button' : 'div',
        { class: 'dare' + cls, type: fn ? 'button' : null, onclick: fn },
        h('span', { class: 'tile tag', lang: 'zh-CN', 'aria-hidden': 'true' }, '敢'),
        h('span', { class: 'grow' }, h('b', null, title), h('span', null, sub)),
        h('span', { class: 'x' }, '×1.5'),
      ),
    );
  } else if (studiedCount()) {
    kids.push(h('p', { class: 'small', style: 'margin:2px 4px 14px' }, 'The daily Dare opens once you have studied ' + DARE_MIN_WORDS + ' words.'));
  }

  // ---- streak and rank ----
  const cells = [];
  for (let i = 34; i >= 0; i--) {
    const k = XP.shiftKey(key, -i);
    cells.push(h('i', { class: XP.doneKeys(state.days[k]).length ? 'on' : '', title: fmtDay(k) }));
  }
  const toNext = streak ? 7 - (streak % 7) : 7;
  const almanac = h(
    'section',
    { class: 'tierbox pad' },
    h('div', { class: 'tier' }, h('span', { class: 'label' }, 'Last 35 days'), h('span', { class: 'label' }, 'streak ' + XP.fmtMult(XP.streakTenths(streak)))),
    h('div', { class: 'almanac', role: 'img', 'aria-label': streak + ' days in a row' }, cells),
    h('p', { class: 'muted small' }, XP.streakTenths(streak) >= 15 ? 'Streak bonus is at its ×1.5 ceiling.' : plural(toNext, 'more day') + ' in a row for ' + XP.fmtMult(XP.streakTenths(streak) + 1) + '. Any one activity keeps the streak.'),
  );
  const rank = XP.rankFor(life);
  kids.push(almanac);
  almanac.append(
    h(
      'div',
      { class: 'rank' },
      h('div', { class: 'seal', lang: 'zh-CN', 'aria-hidden': 'true' }, rank.hanzi),
      h(
        'div',
        { class: 'grow stack tight' },
        h('div', null, h('b', null, rank.english), ' ', h('span', { class: 'muted' }, rank.pinyin)),
        rankPath(rank),
        h('div', { class: 'muted small' }, life.toLocaleString('en') + ' XP in all' + (rank.next ? ' · ' + (rank.next.at - life).toLocaleString('en') + ' to ' + rank.next.english : '')),
      ),
    ),
  );
  setKids(screenEl, kids);
  screenEl.scrollTop = 0;

  // ---- the Next button ----
  if (nx) {
    const a = XP.ACT[nx.key];
    const gain = XP.gainIf(state.days, key, nx.key);
    setKids(
      bottomEl,
      h(
        'button',
        { class: 'next', type: 'button', onclick: () => startRound(nx.key) },
        h('span', { class: 'what' }, 'Next: ' + a.name),
        h('span', { class: 'sub' }, nx.ready.line),
        h('span', { class: 'gain' }, plus(gain)),
      ),
    );
  } else {
    const left = XP.ACTS.filter((a) => !Day.isDone(a.key));
    const msg = !left.length ? 'All ten done. The table is clear until tomorrow.' : left.every((a) => a.key === 'talk') ? 'Everything here is done. Real Talk is the one left: go and speak with someone.' : 'Nothing more can be played right now. Check the rows above for what opens next.';
    setKids(bottomEl, h('div', { class: 'next rest' }, h('span', { class: 'sub' }, msg)));
  }

  // ---- the count after a round ----
  if (cel) {
    countUp(totalEl, cel.before.total, sc.total, 900);
    audio.sfx('light');
    setTimeout(() => {
      const row = screenEl.querySelector('.act.landing .tag');
      if (row) sparks(row, { n: 10 });
      if (totalEl.isConnected) sparks(totalEl, { n: 14, reach: 1.3 });
    }, 650);
  }
};

// The way up to the next rank, as a mountain path: the walked part is lit, a lantern marks where
// the player stands, and the next title waits at the summit.
function rankPath(rank) {
  const t = clamp(rank.progress, 0, 1);
  const P = [
    [10, 52],
    [150, 50],
    [282, 14],
  ];
  const at = (k) => (1 - t) * (1 - t) * P[0][k] + 2 * (1 - t) * t * P[1][k] + t * t * P[2][k];
  const d = 'M' + P[0] + ' Q' + P[1] + ' ' + P[2];
  const pct = Math.round(t * 100);
  return h('div', {
    class: 'rankpath',
    role: 'img',
    'aria-label': rank.next ? pct + '% of the way to ' + rank.next.english : 'The highest rank',
    html:
      '<svg viewBox="0 0 320 60" preserveAspectRatio="none">' +
      '<path class="hill" d="M0,60 V55 Q150,53 282,12 Q292,10 300,24 T320,38 V60 Z"/>' +
      '<path class="hill far" d="M0,60 V44 C30,40 50,30 80,34 C120,40 140,50 200,50 V60 Z"/>' +
      '<path class="trail" d="' + d + '"/>' +
      '<path class="walked" pathLength="100" stroke-dasharray="' + pct + ' 100" d="' + d + '"/>' +
      '<path class="gate" d="M274,10 h16 M277,10 v-9 M287,10 v-9 M273,2.500 h18 M275.500,5 h13"/>' +
      '<circle class="halo" cx="' + at(0).toFixed(1) + '" cy="' + at(1).toFixed(1) + '" r="9"/>' +
      '<circle class="me" cx="' + at(0).toFixed(1) + '" cy="' + at(1).toFixed(1) + '" r="3.2"/>' +
      '</svg>' +
      (rank.next ? '<span class="peak" lang="zh-CN">' + rank.next.hanzi + '</span>' : ''),
  });
}
