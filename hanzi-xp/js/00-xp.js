/*
 * Hanzi XP - 00-xp.js
 * The scoring rules, and nothing else. Pure functions: no DOM, no storage, no clock unless asked.
 *
 * The rules, as the player wrote them:
 *   TIER 1  Native conversation 50 | Speaking/writing from memory 40 | SRS reviews cleared 35 |
 *           Shadowing 30 | Got corrected + redid it 30
 *   TIER 2  Comprehensible input 25 | Predict-then-check 20 | Mixed-skill session 20 |
 *           Culture learning 15 | Self-talk in the language (no value given: 15 assumed)
 *   MULTIPLIERS  Streak x1.1 per 7 days (max x1.5) | Did something uncomfortable x1.5 |
 *                Only passive listening today x0.5
 *
 * How this file reads them:
 *   - Each activity pays its value once per day. Base maximum 280.
 *   - Streak: +0.1 for every full 7 days in a row, so x1.1 at 7 days and x1.5 from 35 days on.
 *   - Uncomfortable: x1.5 on days the Dare was won or a real conversation was logged.
 *   - Passive: x0.5 when Listen & Read was done and nothing was produced or recalled that day
 *     (Culture does not lift it: it is input too).
 *   - All three multiply the day's base. The result is rounded once, halves up.
 *   - XP is always recomputed from the day-by-day record. No total is stored anywhere.
 *
 * Loaded as a plain script in the page (global XP) and with require() by tools/test-engine.js.
 */
(function (root) {
  'use strict';

  // Order matters: highest value first. Ties in the Dare pick go to the earlier entry.
  var ACTS = [
    { key: 'talk', tag: '聊', py: 'liáo', name: 'Real Talk', rule: 'Native conversation', xp: 50, tier: 1 },
    { key: 'memory', tag: '默', py: 'mò', name: 'From Memory', rule: 'Speaking/writing from memory', xp: 40, tier: 1 },
    { key: 'review', tag: '复', py: 'fù', name: 'Reviews', rule: 'SRS reviews cleared', xp: 35, tier: 1 },
    { key: 'shadow', tag: '跟', py: 'gēn', name: 'Shadow', rule: 'Shadowing', xp: 30, tier: 1 },
    { key: 'fix', tag: '改', py: 'gǎi', name: 'Fix It', rule: 'Got corrected + redid it', xp: 30, tier: 1 },
    { key: 'input', tag: '听', py: 'tīng', name: 'Listen & Read', rule: 'Comprehensible input', xp: 25, tier: 2 },
    { key: 'predict', tag: '猜', py: 'cāi', name: 'Guess First', rule: 'Predict-then-check', xp: 20, tier: 2 },
    { key: 'mix', tag: '混', py: 'hùn', name: 'Mix', rule: 'Mixed-skill session', xp: 20, tier: 2 },
    { key: 'culture', tag: '文', py: 'wén', name: 'Culture', rule: 'Culture learning', xp: 15, tier: 2 },
    { key: 'selftalk', tag: '自', py: 'zì', name: 'Self-talk', rule: 'Self-talk in the language', xp: 15, tier: 2 },
  ];
  var ACT = {};
  ACTS.forEach(function (a) {
    ACT[a.key] = a;
  });
  var BASE_MAX = ACTS.reduce(function (n, a) {
    return n + a.xp;
  }, 0);

  var DAY_START_HOUR = 4; // a game day runs 04:00 to 04:00 local time
  var STREAK_STEP = 7; // days per +0.1
  var STREAK_CAP = 15; // tenths: x1.5
  var PASSIVE = { input: 1, culture: 1 }; // activities with no production and no recall

  function pad(n) {
    return (n < 10 ? '0' : '') + n;
  }
  // The key of the game day that the moment `ts` belongs to. Calendar fields are used, not
  // millisecond arithmetic, so daylight-saving changes cannot shift the 04:00 boundary.
  function dayKey(ts) {
    var d = ts == null ? new Date() : new Date(ts);
    var y = d.getFullYear(),
      m = d.getMonth(),
      day = d.getDate();
    if (d.getHours() < DAY_START_HOUR) {
      var p = new Date(y, m, day - 1);
      y = p.getFullYear();
      m = p.getMonth();
      day = p.getDate();
    }
    return y + '-' + pad(m + 1) + '-' + pad(day);
  }
  // Whole-day arithmetic on keys, done in UTC so it is exact everywhere.
  function shiftKey(key, n) {
    var p = String(key).split('-');
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]) + n * 86400000);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  // Number of days from key a to key b (b - a).
  function keyDiff(a, b) {
    var pa = String(a).split('-'),
      pb = String(b).split('-');
    return Math.round((Date.UTC(+pb[0], +pb[1] - 1, +pb[2]) - Date.UTC(+pa[0], +pa[1] - 1, +pa[2])) / 86400000);
  }
  // The moment the game day of `ts` ends (the next 04:00 local).
  function dayEnd(ts) {
    var d = ts == null ? new Date() : new Date(ts);
    var end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), DAY_START_HOUR, 0, 0, 0);
    if (d.getHours() >= DAY_START_HOUR) end = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, DAY_START_HOUR, 0, 0, 0);
    return end.getTime();
  }
  function validKey(k) {
    return typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && shiftKey(k, 0) === k;
  }

  // A day record is { done: { <activity key>: {...} }, u: {...} | undefined }.
  function doneKeys(day) {
    if (!day || !day.done) return [];
    return ACTS.filter(function (a) {
      return !!day.done[a.key];
    }).map(function (a) {
      return a.key;
    });
  }
  function baseOf(day) {
    return doneKeys(day).reduce(function (n, k) {
      return n + ACT[k].xp;
    }, 0);
  }
  // x0.5 when the day had passive listening and nothing active beside it.
  function isPassive(day) {
    var keys = doneKeys(day);
    if (keys.indexOf('input') < 0) return false;
    return keys.every(function (k) {
      return PASSIVE[k];
    });
  }
  function streakTenths(len) {
    return Math.min(STREAK_CAP, 10 + Math.floor(Math.max(0, len) / STREAK_STEP));
  }
  // Days in a row with at least one scored activity, ending on (and including) `key`.
  function streakAt(days, key) {
    var n = 0,
      k = key;
    while (doneKeys(days[k]).length) {
      n++;
      k = shiftKey(k, -1);
    }
    return n;
  }
  // The streak the player sees: today's if today has a score, otherwise the one still alive
  // from yesterday (it only breaks once a whole game day passes with nothing).
  function streakNow(days, todayKey) {
    var t = streakAt(days, todayKey);
    return t || streakAt(days, shiftKey(todayKey, -1));
  }
  function total(base, s, u, p) {
    // base x s/10 x u/10 x p/10, rounded half up, in whole numbers only.
    return Math.floor((base * s * u * p + 500) / 1000);
  }
  function scoreWith(day, streakLen, key) {
    var keys = doneKeys(day);
    var base = baseOf(day);
    var s = streakTenths(streakLen);
    var u = day && day.u ? 15 : 10;
    var p = isPassive(day) ? 5 : 10;
    return { key: key, keys: keys, base: base, streak: streakLen, s: s, u: u, p: p, total: total(base, s, u, p) };
  }
  // The score of one day, read from the record.
  function score(days, key) {
    return scoreWith(days[key], streakAt(days, key), key);
  }
  // Every scored day, oldest first.
  function ledger(days) {
    var keys = Object.keys(days || {})
      .filter(function (k) {
        return validKey(k) && doneKeys(days[k]).length;
      })
      .sort();
    var out = [],
      prev = null,
      run = 0;
    keys.forEach(function (k) {
      run = prev && shiftKey(prev, 1) === k ? run + 1 : 1;
      prev = k;
      out.push(scoreWith(days[k], run, k));
    });
    return out;
  }
  function lifetime(days) {
    return ledger(days).reduce(function (n, r) {
      return n + r.total;
    }, 0);
  }
  function fmtMult(tenths) {
    return '×' + Math.floor(tenths / 10) + '.' + (tenths % 10);
  }
  // What one more activity would be worth today, multipliers included.
  function gainIf(days, key, actKey) {
    var day = days[key] || { done: {} };
    if (day.done && day.done[actKey]) return 0;
    // Logging a real conversation is also the day's uncomfortable thing.
    var next = { done: Object.assign({}, day.done || {}), u: day.u || (actKey === 'talk' ? { t: 0, via: 'talk' } : undefined) };
    next.done[actKey] = { t: 0 };
    var copy = Object.assign({}, days);
    copy[key] = next;
    return score(copy, key).total - score(days, key).total;
  }

  // The Dare: the activity the player has done least in the 14 days before today, among the
  // ones offered. Ties go to the one dared longest ago (so a player who does everything gets a
  // different Dare each day), then to the higher value (the order of ACTS).
  function darePick(days, todayKey, eligible) {
    var best = null,
      bestN = Infinity,
      bestAgo = -1;
    ACTS.forEach(function (a) {
      if (eligible.indexOf(a.key) < 0) return;
      var n = 0,
        ago = 99;
      for (var i = 14; i >= 1; i--) {
        var d = days[shiftKey(todayKey, -i)];
        if (d && d.done && d.done[a.key]) n++;
        if (d && d.dare && d.dare.key === a.key) ago = i;
      }
      if (n < bestN || (n === bestN && ago > bestAgo)) {
        bestN = n;
        bestAgo = ago;
        best = a.key;
      }
    });
    return best;
  }

  // Imperial examination ranks, read from lifetime XP. A rank is a readout, never a source of XP.
  var RANKS = [
    [0, '童生', 'Tóngshēng', 'Student'],
    [500, '秀才', 'Xiùcai', 'Flourishing Talent'],
    [2000, '举人', 'Jǔrén', 'Recommended Scholar'],
    [5000, '贡士', 'Gòngshì', 'Tribute Scholar'],
    [10000, '进士', 'Jìnshì', 'Presented Scholar'],
    [20000, '探花', 'Tànhuā', 'Third Place'],
    [40000, '榜眼', 'Bǎngyǎn', 'Second Place'],
    [70000, '状元', 'Zhuàngyuan', 'Top Graduate'],
  ];
  function rankFor(xp) {
    var i = 0;
    for (var j = 0; j < RANKS.length; j++) if (xp >= RANKS[j][0]) i = j;
    var cur = RANKS[i],
      next = RANKS[i + 1] || null;
    return {
      index: i,
      hanzi: cur[1],
      pinyin: cur[2],
      english: cur[3],
      from: cur[0],
      next: next ? { at: next[0], hanzi: next[1], pinyin: next[2], english: next[3] } : null,
      progress: next ? (xp - cur[0]) / (next[0] - cur[0]) : 1,
    };
  }

  var api = {
    ACTS: ACTS,
    ACT: ACT,
    BASE_MAX: BASE_MAX,
    DAY_START_HOUR: DAY_START_HOUR,
    RANKS: RANKS,
    dayKey: dayKey,
    shiftKey: shiftKey,
    keyDiff: keyDiff,
    dayEnd: dayEnd,
    validKey: validKey,
    doneKeys: doneKeys,
    baseOf: baseOf,
    isPassive: isPassive,
    streakTenths: streakTenths,
    streakAt: streakAt,
    streakNow: streakNow,
    score: score,
    ledger: ledger,
    lifetime: lifetime,
    fmtMult: fmtMult,
    gainIf: gainIf,
    darePick: darePick,
    rankFor: rankFor,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.XP = api;
})(typeof window !== 'undefined' ? window : this);
