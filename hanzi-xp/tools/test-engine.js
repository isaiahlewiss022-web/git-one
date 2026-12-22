/*
 * Hanzi XP - tools/test-engine.js
 * Checks the scoring rules in js/00-xp.js against the rules as the player wrote them.
 * Run: node hanzi-xp/tools/test-engine.js
 */
'use strict';
const path = require('path');
const XP = require(path.join(__dirname, '..', 'js', '00-xp.js'));

let failed = 0,
  passed = 0;
function eq(got, want, label) {
  const a = JSON.stringify(got),
    b = JSON.stringify(want);
  if (a === b) passed++;
  else {
    failed++;
    console.error('FAIL ' + label + '\n  got  ' + a + '\n  want ' + b);
  }
}
const done = (...keys) => {
  const o = {};
  keys.forEach((k) => (o[k] = { t: 1 }));
  return o;
};
// A run of `n` consecutive days ending on `end`, each with the same activities.
function run(end, n, keys, extra) {
  const days = {};
  for (let i = 0; i < n; i++) days[XP.shiftKey(end, -i)] = Object.assign({ done: done(...keys) }, extra || {});
  return days;
}
const ALL = XP.ACTS.map((a) => a.key);
const T = '2026-12-21';

// ---- the ten values ----
eq(
  XP.ACTS.map((a) => [a.rule, a.xp]),
  [
    ['Native conversation', 50],
    ['Speaking/writing from memory', 40],
    ['SRS reviews cleared', 35],
    ['Shadowing', 30],
    ['Got corrected + redid it', 30],
    ['Comprehensible input', 25],
    ['Predict-then-check', 20],
    ['Mixed-skill session', 20],
    ['Culture learning', 15],
    ['Self-talk in the language', 15],
  ],
  'activity values',
);
eq(XP.BASE_MAX, 280, 'base maximum');
eq(XP.ACTS.filter((a) => a.tier === 1).length, 5, 'five tier 1 activities');
eq(new Set(XP.ACTS.map((a) => a.tag)).size, 10, 'ten distinct tags');

// ---- a plain day ----
eq(XP.score({ [T]: { done: done('predict', 'review', 'mix', 'culture', 'selftalk') } }, T).total, 105, 'day 1 example');
eq(XP.score({}, T).total, 0, 'empty day');
eq(XP.score({ [T]: { done: {} } }, T).total, 0, 'day with nothing done');
eq(XP.score({ [T]: { done: done('nonsense') } }, T).total, 0, 'unknown activity key is ignored');
eq(XP.score({ [T]: { done: done(...ALL) } }, T).base, 280, 'all ten base');

// ---- once per day: the record is a set, so doing it twice changes nothing ----
{
  const d = { [T]: { done: done('review') } };
  d[T].done.review = { t: 2 };
  eq(XP.score(d, T).total, 35, 'an activity pays once');
}

// ---- streak: +0.1 per full 7 days, capped at 1.5 ----
eq(
  [0, 1, 6, 7, 13, 14, 20, 21, 27, 28, 34, 35, 36, 100, 1000].map(XP.streakTenths),
  [10, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15],
  'streak tiers',
);
eq(XP.score(run(T, 6, ['review']), T).total, 35, 'six days: x1.0');
eq(XP.score(run(T, 7, ['review']), T).total, 39, 'seven days: 35 x 1.1 = 38.5, rounds up to 39');
eq(XP.score(run(T, 9, ['memory', 'review', 'shadow', 'predict', 'mix']), T).total, 160, '145 x 1.1 = 159.5 rounds to 160');
eq(XP.score(run(T, 35, ALL), T).total, 420, '280 x 1.5');
eq(XP.score(run(T, 400, ALL), T).total, 420, 'cap holds');
{
  // a gap resets the streak
  const days = run(T, 3, ['review']);
  Object.assign(days, run(XP.shiftKey(T, -4), 30, ['review']));
  eq(XP.streakAt(days, T), 3, 'gap resets streak');
  eq(XP.score(days, T).s, 10, 'gap resets multiplier');
  eq(XP.streakAt(days, XP.shiftKey(T, -4)), 30, 'older run intact');
}
{
  // a day with a record but nothing done breaks the streak
  const days = run(T, 10, ['review']);
  days[XP.shiftKey(T, -2)] = { done: {} };
  eq(XP.streakAt(days, T), 2, 'empty record breaks streak');
}
{
  // today not played yet: the streak from yesterday is still alive
  const days = run(XP.shiftKey(T, -1), 8, ['review']);
  eq(XP.streakAt(days, T), 0, 'no score today');
  eq(XP.streakNow(days, T), 8, 'streak still alive today');
  eq(XP.streakNow(days, XP.shiftKey(T, 1)), 0, 'and gone a day later');
}

// ---- uncomfortable x1.5 ----
eq(XP.score({ [T]: { done: done('review'), u: { t: 1 } } }, T).total, 53, '35 x 1.5 = 52.5 rounds to 53');
eq(XP.score({ [T]: { done: {}, u: { t: 1 } } }, T).total, 0, 'a multiplier alone is worth nothing');
eq(XP.score(run(T, 36, ALL, { u: { t: 1 } }), T).total, 630, 'maximum day: 280 x 1.5 x 1.5');

// ---- passive x0.5 ----
eq(XP.score({ [T]: { done: done('input') } }, T).total, 13, 'input only: 25 x 0.5 = 12.5 rounds to 13');
eq(XP.score({ [T]: { done: done('input', 'culture') } }, T).total, 20, 'input + culture is still passive: 40 x 0.5');
eq(XP.score({ [T]: { done: done('culture') } }, T).total, 15, 'culture alone is not passive listening');
eq(XP.score({ [T]: { done: done('input', 'selftalk') } }, T).total, 40, 'any active activity lifts it');
eq(XP.score({ [T]: { done: done('input', 'review') } }, T).p, 10, 'reviews lift it');
eq(XP.isPassive({ done: {} }), false, 'nothing done is not passive');
eq(XP.score(run(T, 16, ['input']), T).total, 15, 'tired day 16: 25 x 1.2 x 0.5 = 15');
eq(XP.score({ [T]: { done: done('input'), u: { t: 1 } } }, T).total, 19, 'all three stack: 25 x 1.5 x 0.5 = 18.75 rounds to 19');

// ---- rounding is half up, exactly ----
{
  // every reachable combination: the integer formula must equal the exact rational rounded half up
  let bad = 0;
  const subsets = 1 << ALL.length;
  for (let m = 0; m < subsets; m++) {
    let base = 0;
    ALL.forEach((k, i) => {
      if (m & (1 << i)) base += XP.ACT[k].xp;
    });
    for (let s = 10; s <= 15; s++)
      for (const u of [10, 15])
        for (const p of [5, 10]) {
          const num = base * s * u * p; // thousandths
          const want = (num - (num % 1000)) / 1000 + (num % 1000 >= 500 ? 1 : 0);
          const got = Math.floor((num + 500) / 1000);
          if (got !== want) bad++;
        }
  }
  eq(bad, 0, 'integer rounding matches half-up for every base and multiplier');
}

// ---- lifetime is a pure function of the record ----
{
  const days = run(T, 10, ['review', 'predict']); // 55 a day
  const want = 6 * 55 + 4 * Math.floor((55 * 11 * 10 * 10 + 500) / 1000);
  eq(XP.lifetime(days), want, 'lifetime sums each day at its own streak');
  eq(XP.ledger(days).map((r) => r.streak), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 'ledger streaks');
  eq(XP.ledger(days).length, 10, 'ledger length');
  const again = JSON.parse(JSON.stringify(days));
  eq(XP.lifetime(again), want, 'same record, same total');
  days['garbage'] = { done: done('review') };
  days['2026-13-45'] = { done: done('review') };
  eq(XP.lifetime(days), want, 'invalid day keys are ignored');
  eq(XP.lifetime({}), 0, 'empty lifetime');
  eq(XP.lifetime(undefined), 0, 'missing record');
}
{
  // ledger agrees with score() day by day
  const days = Object.assign(run(T, 20, ['review']), run(XP.shiftKey(T, -25), 9, ['input']));
  const mismatch = XP.ledger(days).filter((r) => XP.score(days, r.key).total !== r.total).length;
  eq(mismatch, 0, 'ledger and score agree');
}

// ---- gainIf ----
{
  const days = { [T]: { done: done('input') } };
  eq(XP.gainIf(days, T, 'review'), 60 - 13, 'adding an active activity also lifts the passive halving');
  eq(XP.gainIf(days, T, 'input'), 0, 'already done: nothing more');
  eq(XP.gainIf({}, T, 'memory'), 40, 'first activity of a day');
  eq(XP.gainIf({}, T, 'talk'), 75, 'a real conversation brings its x1.5 with it');
  eq(XP.gainIf({ [T]: { done: done('memory'), u: { t: 1, via: 'dare' } } }, T, 'talk'), 135 - 60, 'no second x1.5 after a won Dare');
}

// ---- day keys ----
eq(XP.dayKey(new Date(2026, 11, 21, 12, 0).getTime()), '2026-12-21', 'midday');
eq(XP.dayKey(new Date(2026, 11, 21, 3, 59).getTime()), '2026-12-20', '03:59 belongs to the day before');
eq(XP.dayKey(new Date(2026, 11, 21, 4, 0).getTime()), '2026-12-21', '04:00 starts the day');
eq(XP.dayKey(new Date(2027, 0, 1, 1, 0).getTime()), '2026-12-31', 'new year night belongs to 31 December');
eq(XP.dayKey(new Date(2028, 2, 1, 2, 0).getTime()), '2028-02-29', 'leap day');
eq(XP.shiftKey('2026-12-31', 1), '2027-01-01', 'year rollover');
eq(XP.shiftKey('2028-03-01', -1), '2028-02-29', 'leap year back');
eq(XP.shiftKey('2026-03-08', 1), '2026-03-09', 'across a daylight-saving date');
eq(XP.keyDiff('2026-12-01', '2026-12-21'), 20, 'key difference');
eq(XP.keyDiff('2026-12-21', '2026-12-01'), -20, 'negative key difference');
eq(XP.validKey('2026-12-21'), true, 'valid key');
eq(XP.validKey('2026-02-30'), false, 'impossible date');
eq(XP.validKey('21-12-2026'), false, 'wrong shape');
{
  const noon = new Date(2026, 11, 21, 12, 0).getTime();
  const end = new Date(XP.dayEnd(noon));
  eq([end.getDate(), end.getHours(), end.getMinutes()], [22, 4, 0], 'day ends at the next 04:00');
  const night = new Date(2026, 11, 21, 2, 0).getTime();
  const end2 = new Date(XP.dayEnd(night));
  eq([end2.getDate(), end2.getHours()], [21, 4], 'before 04:00 the day ends the same morning');
  eq(XP.dayKey(XP.dayEnd(noon) - 1), '2026-12-21', 'one millisecond before the end is still today');
  eq(XP.dayKey(XP.dayEnd(noon)), '2026-12-22', 'the end is the next day');
}

// ---- the Dare pick ----
{
  const elig = ['memory', 'shadow', 'fix', 'input', 'mix', 'selftalk'];
  eq(XP.darePick({}, T, elig), 'memory', 'no history: highest value');
  const days = run(XP.shiftKey(T, -1), 14, ['memory', 'shadow', 'fix', 'input', 'mix']);
  eq(XP.darePick(days, T, elig), 'selftalk', 'the one never done');
  days[XP.shiftKey(T, -3)].done.selftalk = { t: 1 };
  delete days[XP.shiftKey(T, -3)].done.shadow;
  delete days[XP.shiftKey(T, -5)].done.shadow;
  eq(XP.darePick(days, T, elig), 'selftalk', 'still the least done');
  eq(XP.darePick(days, T, ['memory', 'shadow']), 'shadow', 'restricted to what is offered');
  eq(XP.darePick(days, T, []), null, 'nothing offered');
  // today's own completions do not change today's pick
  days[T] = { done: done('selftalk') };
  eq(XP.darePick(days, T, elig), 'selftalk', 'today is not counted');
  // activity older than 14 days is not counted
  const old = { [XP.shiftKey(T, -15)]: { done: done('memory') } };
  eq(XP.darePick(old, T, ['memory', 'shadow']), 'memory', 'older than 14 days is forgotten');
  // A player who does everything every day gets a different Dare each day.
  const all = {};
  const picks = [];
  for (let i = 6; i >= 1; i--) {
    const k = XP.shiftKey(T, -i);
    const key = XP.darePick(all, k, elig);
    picks.push(key);
    all[k] = { done: {}, dare: { key, state: 'won' } };
    for (const e of elig) all[k].done[e] = { t: 1 };
  }
  eq(new Set(picks).size, Math.min(6, elig.length), 'the Dare rotates through every offered activity');
}

// ---- ranks ----
eq(XP.rankFor(0).hanzi, '童生', 'first rank');
eq(XP.rankFor(499).hanzi, '童生', 'just under the second');
eq(XP.rankFor(500).hanzi, '秀才', 'second rank at its threshold');
eq(XP.rankFor(70000).next, null, 'top rank has no next');
eq(XP.rankFor(250).progress, 0.5, 'progress to next');
eq(XP.rankFor(10 ** 9).hanzi, '状元', 'huge XP');

eq(XP.fmtMult(10), '×1.0', 'format x1.0');
eq(XP.fmtMult(15), '×1.5', 'format x1.5');
eq(XP.fmtMult(5), '×0.5', 'format x0.5');

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
