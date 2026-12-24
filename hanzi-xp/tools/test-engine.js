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

// ---- keep going: the tally of extra rounds, and when it says rest (js/00-pace.js) ----
{
  const PACE = require(path.join(__dirname, '..', 'js', '00-pace.js'));
  const R = PACE.restDecision;
  const tally = (a, more) => Object.assign({ a, n: 0, w: 0, q: 0 }, more || {});
  eq(R(null).rest, false, 'no tally, no rest');
  eq(R({}).rest, false, 'empty tally, no rest');
  eq(R(tally('00000000000')).rest, false, '11 first answers, all wrong: too few to judge');
  eq(R(tally('000000000000')), { rest: true, why: 'slump', right: 0, of: 12, warn: false }, '12 first answers, all wrong: rest');
  eq(R(tally('111111100000')).rest, true, '7 of 12 is under 60%: rest');
  eq(R(tally('111111110000')).rest, false, '8 of 12 is over 60%: go on');
  eq(R(tally('1'.repeat(12) + '0'.repeat(8))).rest, false, 'exactly 60% of the last 20: go on');
  eq(R(tally('1'.repeat(11) + '0'.repeat(9))), { rest: true, why: 'slump', right: 11, of: 20, warn: false }, '11 of the last 20: rest');
  eq(R(tally('0'.repeat(30) + '1'.repeat(20))).rest, false, 'only the last 20 count: a bad start is forgiven');
  eq(R(tally('1'.repeat(30) + '0'.repeat(9) + '1'.repeat(11))).rest, true, 'a good start does not hide a slump');
  // one hard round is a warning; two in a row is a rest (changed on purpose: one rough round used
  // to end the day on the spot)
  eq(R(tally('110', { last: [2, 6], hard: 1 })), { rest: false, why: null, right: 2, of: 6, warn: true }, 'one hard round (2 for 6): a warning, not a rest');
  eq(R(tally('110', { last: [2, 6], hard: 2 })), { rest: true, why: 'round', right: 2, of: 6, warn: false }, 'two hard rounds in a row: rest');
  eq(R(tally('110', { last: [2, 6] })).rest, false, 'a tally without a run of hard rounds does not rest on its last round alone');
  eq(R(tally('111', { last: [3, 6] })).warn, false, 'a round of 3 for 6 is exactly half: no warning');
  eq(R(tally('', { q: 1 })).rest, false, 'one round left early: go on');
  eq(R(tally('', { q: 2 })), { rest: true, why: 'quit', right: 0, of: 0, warn: false }, 'two rounds in a row left early: rest');
  {
    // the run of hard rounds as play builds it
    const good = '1'.repeat(40);
    let t = PACE.addRound(tally(good), 3, 8, 0);
    eq([t.hard, R(t).warn, R(t).rest], [1, true, false], '3 for 8 after a clean run: warned');
    eq(PACE.addRound(t, 0, 5, 0).hard, 1, 'a round of 5 answers is too short to judge: the warning stands');
    eq(R(PACE.addRound(t, 0, 5, 0)).rest, false, 'and too short to end the day');
    const t2 = PACE.addRound(t, 5, 8, 0);
    eq([t2.hard, R(t2).warn, R(t2).rest], [undefined, false, false], 'a round at 50% or better clears the warning');
    const t3 = PACE.addRound(t, 2, 7, 0);
    eq([t3.hard, R(t3).rest, R(t3).why], [2, true, 'round'], 'a second hard round in a row: rest');
    eq(R(PACE.addRound(t2, 2, 7, 0)).rest, false, 'two hard rounds with a good one between: only a warning again');
    eq(PACE.cleanKg(t).hard, 1, 'the warning survives a save');
    eq(PACE.cleanKg(t2).hard, undefined, 'no warning, nothing saved for it');
  }
  // the tally as play builds it
  let kg = null;
  for (const ok of [1, 1, 0, 1]) kg = PACE.addAnswer(kg, ok);
  eq(kg, { a: '1101', n: 0, w: 0, q: 0 }, 'answers join the tally in order');
  kg = PACE.addQuit(kg);
  eq(kg.q, 1, 'a round left early is counted');
  const fin = PACE.addRound(kg, 3, 4, 5);
  eq(fin, { a: '1101', n: 1, w: 5, q: 0, last: [3, 4] }, 'a finished round: counted, its new words added, the run of early exits broken');
  eq(kg.n, 0, 'the old tally is left alone');
  eq(PACE.addRound(fin, 0, 0, 0).last, undefined, 'a round with no first answers leaves no last round');
  eq(R(PACE.addQuit(PACE.addQuit(fin))).why, 'quit', 'two early exits after a finished round: rest');
  let long = null;
  for (let i = 0; i < 260; i++) long = PACE.addAnswer(long, true);
  eq(long.a.length, PACE.REST.KEEP, 'the tally keeps a bounded number of answers');
  // what a save may hold
  eq(PACE.cleanKg(null), null, 'no tally stays none');
  eq(PACE.cleanKg({}), null, 'an empty tally is dropped');
  eq(PACE.cleanKg('junk'), null, 'junk is dropped');
  eq(PACE.cleanKg({ a: '10x1<b>', n: '2', w: -3, q: 1.4, last: [9, 4], extra: 1 }), { a: '101', n: 2, w: 0, q: 1, last: [4, 4] }, 'a tally is made sound');
  eq(PACE.cleanKg({ a: '1', last: [1, 0] }), { a: '1', n: 0, w: 0, q: 0 }, 'a last round of nothing is dropped');
  eq(PACE.cleanKg(PACE.cleanKg(fin)), fin, 'cleaning a sound tally changes nothing');
  eq(PACE.cleanRest(null), null, 'no rest stays none');
  {
    // when a rest ends: the next 04:00, and never sooner than 8 hours
    const at = (h, m) => new Date(2026, 11, 24, h, m || 0, 0).getTime();
    const H = 3600000;
    eq(PACE.reopenAt(at(10)), at(28), 'a rest at 10:00 ends at 04:00 the next morning');
    eq(PACE.reopenAt(at(20)), at(28), 'a rest at 20:00 ends at 04:00: exactly 8 hours');
    eq(PACE.reopenAt(at(23)), at(31), 'a rest at 23:00 ends at 07:00, 8 hours on');
    eq(PACE.reopenAt(at(1)), at(9), 'a rest at 01:00 ends at 09:00, not three hours later');
    eq(PACE.reopenAt(at(3, 50)), at(12), 'a rest at 03:50 ends at 12:00 (8 hours, to the quarter hour), not ten minutes later');
    eq(PACE.reopenAt(at(21, 3)), at(29, 15), 'a rest at 21:03 ends at 05:15');
    for (let h = 0; h < 24; h++) eq(PACE.reopenAt(at(h, 31)) - at(h, 31) >= 8 * H && PACE.reopenAt(at(h, 31)) - at(h, 31) <= 24 * H, true, 'a rest at ' + h + ':31 lasts between 8 and 24 hours');
    const r = { t: at(1), why: 'round', until: at(9) };
    eq(PACE.cleanRest(r), r, 'a rest is kept, with the time it ends');
    eq(PACE.cleanRest({ t: at(1), why: 'choice', until: at(9) }).why, 'choice', 'a rest the player chose is kept as one');
    eq(PACE.cleanRest({ t: at(22), why: 'round' }), { t: at(22), why: 'round', until: at(28) }, 'a rest saved before it had an end ends with its game day, as it did then');
    eq(PACE.cleanRest({ t: at(1), why: 'quit', until: at(1) + 900 * H }).until, at(9), 'an end too far off is worked out again');
    eq(PACE.cleanRest({ t: at(1), why: 'quit', until: 'soon' }).until, at(9), 'a broken end is worked out again');
  }
  eq(PACE.cleanRest({ t: 'x', why: '<script>' }), { t: 0, why: 'slump', until: 0 }, 'a broken rest is still a rest, for the day it is filed under');
  // pace and the honest estimate
  const T2 = '2026-12-24';
  eq(PACE.newPace({}, T2), null, 'no days, no pace');
  eq(PACE.newPace({ [T2]: { done: {} } }, T2), null, 'no new words, no pace');
  // changed on purpose: one or two days of play give no pace (a first long sitting is not a week)
  eq(PACE.newPace({ [T2]: { n: 130 } }, T2), null, 'a first day gives no pace');
  eq(PACE.paceWait({ [T2]: { n: 130 } }, T2), 2, 'and says two more game days are needed');
  eq(PACE.newPace({ [XP.shiftKey(T2, -1)]: { n: 5 }, [T2]: { n: 10 } }, T2), null, 'two days give no pace');
  eq(PACE.paceWait({ [XP.shiftKey(T2, -1)]: { n: 5 }, [T2]: { n: 10 } }, T2), 1, 'one more day is needed');
  eq(PACE.paceWait({}, T2), 0, 'nothing learned: nothing to wait for');
  eq(PACE.paceWait({ [XP.shiftKey(T2, -2)]: { n: 5 }, [T2]: { n: 10 } }, T2), 0, 'with a pace there is nothing to wait for');
  eq(PACE.newPace({ [XP.shiftKey(T2, -2)]: { n: 5 }, [T2]: { n: 10 } }, T2), { perDay: 5, words: 15, over: 3 }, 'days off count in the average');
  {
    const days = {};
    for (let i = 0; i < 20; i++) days[XP.shiftKey(T2, -i)] = { n: 7 };
    eq(PACE.newPace(days, T2), { perDay: 7, words: 49, over: 7 }, 'only the last seven game days count');
    eq(PACE.newPace({ [XP.shiftKey(T2, -9)]: { n: 70 } }, T2), null, 'words from before the week give no pace');
  }
  eq(PACE.etaDays(100, 0), null, 'no pace, no estimate');
  eq(PACE.etaDays(0, 5), 0, 'nothing left');
  eq(PACE.etaDays(1, 5), 1, 'less than a day is a day');
  eq(PACE.etaDays(101, 10), 11, 'days round up');
  eq(PACE.etaText(null), '', 'no estimate, no text');
  eq(PACE.etaText(1), 'about a day', 'one day');
  eq(PACE.etaText(12), 'about 12 days', 'days');
  eq(PACE.etaText(49), 'about 7 weeks', 'weeks');
  eq(PACE.etaText(365), 'about 12 months', 'months');
  eq(PACE.etaText(1095), 'about 3 years', 'years');
  // the map's waypoints
  for (const n of [364, 483, 607, 949, 1721, 3295, 1, 17, 18, 19]) {
    const c = PACE.chunks(n, 18);
    const whole = c.length >= 1 && c.length <= 20 && c[0][0] === 0 && c[c.length - 1][1] === n && c.every((x, i) => x[1] > x[0] && (!i || x[0] === c[i - 1][1]));
    eq(whole, true, 'waypoints cover ' + n + ' words with no gap and no overlap');
  }
  eq(PACE.chunks(364, 18).length >= 8, true, 'a level has at least 8 waypoints');
  eq(PACE.chunks(0, 18), [], 'no words, no waypoints');
  eq([PACE.stopState(20, 0, 0), PACE.stopState(20, 1, 0), PACE.stopState(20, 20, 19), PACE.stopState(20, 20, 20)], [0, 1, 2, 3], 'a waypoint is dark, half lit, lit, then gold');
}

console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
