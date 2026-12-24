/*
 * Hanzi XP - 00-pace.js
 * How far to go, and when to stop. Pure functions: no DOM, no storage, no clock.
 * Nothing here is worth XP; js/00-xp.js is the only place points come from.
 *
 * EXTRA ROUNDS. A round of an activity that has already paid today is an extra round ("keep
 * going"). The day record keeps a small tally of them:
 *   day.kg = { a: '1101…'   first answers in extra rounds today, oldest first (1 right, 0 wrong)
 *              n            extra rounds finished today
 *              w            new words learned in extra rounds today
 *              q            extra rounds left early in a row
 *              hard         hard rounds in a row (see below); absent when 0
 *              last: [right, total]   first answers of the last finished extra round }
 *
 * THE REST RULE. The player may keep going for as long as it is going well. They are stopped for
 * the day when any one of these is true:
 *   slump   at least 12 first answers in extra rounds today, and fewer than 60% of the last 20
 *           (or of all of them, when there are fewer than 20) were right
 *   round   two hard rounds in a row. A hard round is a finished extra round with at least 6 first
 *           answers and fewer than 50% of them right. One hard round is only a warning
 *           (restDecision().warn): the player is asked "one more, or camp?", and the next round
 *           is an easier one, on words already studied. A round at 50% or better clears it.
 *   quit    two extra rounds in a row were left early
 *   choice  the player chose to make camp at the warning
 * restDecision() is the whole rule. The rest itself is stored as day.rest = {t, why, until}:
 * `until` is when the path opens again, the start of the next game day or 8 hours after the rest
 * began (rounded up to the quarter hour), whichever is later (reopenAt), so a rest taken at 01:00
 * is still a night's sleep.
 *
 * Loaded as a plain script in the page (global PACE) and with require() by tools/test-engine.js.
 */
(function (root) {
  'use strict';
  var XP = typeof module !== 'undefined' && module.exports ? require('./00-xp.js') : root.XP;

  var REST = {
    MIN_ANSWERS: 12, // first answers needed before the slump rule can speak
    WINDOW: 20, // how many of the latest first answers it looks at
    SLUMP: 0.6, // under this share right: rest
    ROUND_MIN: 6, // first answers a single round needs before it can end the day
    ROUND_FLOOR: 0.5, // under this share right in one round: a hard round
    HARD_ROUNDS: 2, // hard rounds in a row: rest (one is a warning)
    MIN_HOURS: 8, // a rest lasts at least this long
    QUITS: 2, // extra rounds left early in a row
    KEEP: 200, // first answers remembered per day
  };
  var WHY = { slump: 1, round: 1, quit: 1, choice: 1 };
  var HOUR = 3600000;

  function int(x) {
    x = Math.round(+x);
    return x > 0 && isFinite(x) ? x : 0;
  }
  // Anything that claims to be a tally, made sound. Returns null when there is nothing in it.
  function cleanKg(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var kg = { a: String(raw.a == null ? '' : raw.a).replace(/[^01]/g, '').slice(-REST.KEEP), n: int(raw.n), w: int(raw.w), q: int(raw.q) };
    if (int(raw.hard)) kg.hard = Math.min(int(raw.hard), 9);
    if (Array.isArray(raw.last) && raw.last.length === 2) {
      var t = int(raw.last[1]),
        r = Math.min(int(raw.last[0]), t);
      if (t) kg.last = [r, t];
    }
    return kg.a || kg.n || kg.w || kg.q || kg.last || kg.hard ? kg : null;
  }
  // When a rest that began at `t` ends: the next start of a game day, but never sooner than
  // MIN_HOURS after it began.
  // (a time past the day's start is rounded up to the quarter hour: "at 09:15" reads as a time)
  function reopenAt(t) {
    var end = XP.dayEnd(t),
      min = t + REST.MIN_HOURS * HOUR,
      q = HOUR / 4;
    return min <= end ? end : Math.ceil(min / q) * q;
  }
  // A rest saved before `until` existed ended with its game day; a broken `until` is worked out
  // again from `t`. A rest with no sound time at all lasts the game day it is filed under.
  function cleanRest(raw) {
    if (!raw || typeof raw !== 'object') return null;
    var t = isFinite(+raw.t) && +raw.t > 0 ? +raw.t : 0;
    var until = isFinite(+raw.until) ? +raw.until : 0;
    if (t && !(until > t && until <= t + 36 * HOUR)) until = raw.until == null ? XP.dayEnd(t) : reopenAt(t);
    if (!t) until = 0;
    return { t: t, why: WHY[raw.why] ? raw.why : 'slump', until: until };
  }
  function blank() {
    return { a: '', n: 0, w: 0, q: 0 };
  }
  // The three ways the tally grows. Each returns a new tally and leaves the old one alone.
  function addAnswer(kg, ok) {
    var k = Object.assign(blank(), kg || {});
    k.a = (k.a + (ok ? '1' : '0')).slice(-REST.KEEP);
    return k;
  }
  function addRound(kg, right, total, newWords) {
    var k = Object.assign(blank(), kg || {});
    k.n++;
    k.q = 0;
    k.w += int(newWords);
    total = int(total);
    if (total) k.last = [Math.min(int(right), total), total];
    else delete k.last;
    // a round long enough to judge either adds to the run of hard rounds or ends it
    if (total >= REST.ROUND_MIN) {
      if (k.last[0] / total < REST.ROUND_FLOOR) k.hard = int(k.hard) + 1;
      else delete k.hard;
    }
    return k;
  }
  function addQuit(kg) {
    var k = Object.assign(blank(), kg || {});
    k.q++;
    return k;
  }
  function share(a) {
    var r = 0;
    for (var i = 0; i < a.length; i++) if (a[i] === '1') r++;
    return a.length ? r / a.length : 1;
  }
  // The rule. In: the day's tally. Out: {rest, why: 'round' | 'slump' | 'quit' | null, right, of,
  // warn} where right/of are the numbers the reason was read from, and warn is true when the last
  // round was hard but it is not yet time to rest.
  function restDecision(kg) {
    var no = { rest: false, why: null, right: 0, of: 0, warn: false };
    if (!kg || typeof kg !== 'object') return no;
    var last = kg.last || [0, 0];
    var hard = int(kg.hard);
    if (hard >= REST.HARD_ROUNDS) return { rest: true, why: 'round', right: last[0], of: last[1], warn: false };
    var a = String(kg.a || '');
    if (a.length >= REST.MIN_ANSWERS) {
      var tail = a.slice(-REST.WINDOW);
      if (share(tail) < REST.SLUMP) return { rest: true, why: 'slump', right: Math.round(share(tail) * tail.length), of: tail.length, warn: false };
    }
    if ((kg.q || 0) >= REST.QUITS) return { rest: true, why: 'quit', right: 0, of: 0, warn: false };
    if (hard) return { rest: false, why: null, right: last[0], of: last[1], warn: true };
    return no;
  }

  // ---- pace: new words per day ----
  // The average over the last 7 game days ending today (a player who started fewer than 7 days
  // ago is averaged over the days since they started). null when no word was learned in that
  // time, and null while there are fewer than PACE_MIN_DAYS game days to average over: one long
  // sitting on the first day says nothing about a week. paceWait() tells the two apart.
  var PACE_MIN_DAYS = 3;
  function paceSpan(days, todayKey) {
    var first = todayKey;
    Object.keys(days).forEach(function (k) {
      if (XP.validKey(k) && k < first) first = k;
    });
    return Math.max(1, Math.min(7, XP.keyDiff(first, todayKey) + 1));
  }
  // Game days still to play before there is a pace: 0 when there is one, or when no word has
  // been learned this week (then there is nothing to wait for but new words).
  function paceWait(days, todayKey) {
    days = days || {};
    var any = false;
    for (var i = 0; i < 7; i++) {
      var d = days[XP.shiftKey(todayKey, -i)];
      if (d && d.n > 0) any = true;
    }
    return any ? Math.max(0, PACE_MIN_DAYS - paceSpan(days, todayKey)) : 0;
  }
  function newPace(days, todayKey) {
    days = days || {};
    var sum = 0;
    for (var i = 0; i < 7; i++) {
      var d = days[XP.shiftKey(todayKey, -i)];
      if (d && d.n > 0) sum += d.n;
    }
    if (!sum) return null;
    var over = paceSpan(days, todayKey);
    if (over < PACE_MIN_DAYS) return null;
    return { perDay: sum / over, words: sum, over: over };
  }
  // Whole days needed for `left` words at `perDay`. null without a pace.
  function etaDays(left, perDay) {
    if (!(perDay > 0)) return null;
    return left <= 0 ? 0 : Math.max(1, Math.ceil(left / perDay));
  }
  // "about 3 days", "about 7 weeks", "about 2 years": an estimate reads as one.
  function etaText(days) {
    if (days == null) return '';
    if (days <= 0) return 'today';
    if (days === 1) return 'about a day';
    if (days < 21) return 'about ' + days + ' days';
    if (days < 84) return 'about ' + Math.round(days / 7) + ' weeks';
    if (days < 730) return 'about ' + Math.round(days / 30.4) + ' months';
    return 'about ' + (days / 365).toFixed(1).replace(/\.0$/, '') + ' years';
  }

  // ---- the map: a level's words cut into waypoints ----
  // [start, end) slices of `total` words, about `target` of them, all the same size but the last.
  function chunks(total, target) {
    var out = [];
    if (!(total > 0)) return out;
    var size = Math.max(1, Math.ceil(total / (target || 18)));
    for (var i = 0; i < total; i += size) out.push([i, Math.min(total, i + size)]);
    return out;
  }
  // What a waypoint shows: 0 dark (untouched), 1 half lit (some met), 2 lit (all met),
  // 3 gold (all Known).
  function stopState(total, met, known) {
    if (!met) return 0;
    if (met < total) return 1;
    return known >= total ? 3 : 2;
  }

  var api = {
    REST: REST,
    cleanKg: cleanKg,
    cleanRest: cleanRest,
    reopenAt: reopenAt,
    paceWait: paceWait,
    addAnswer: addAnswer,
    addRound: addRound,
    addQuit: addQuit,
    restDecision: restDecision,
    newPace: newPace,
    etaDays: etaDays,
    etaText: etaText,
    chunks: chunks,
    stopState: stopState,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PACE = api;
})(typeof window !== 'undefined' ? window : this);
