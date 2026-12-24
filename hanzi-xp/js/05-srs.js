/*
 * Hanzi XP - 05-srs.js
 * The memory model: which words are studied, when each is due, and the mistakes book.
 *
 * One record per studied word, state.items['你'] = {
 *   s  rung 1-5: 1 Meaning, 2 Listening, 3 Recall (type it), 4 Write (strokes), 5 Known
 *   e  ease (how fast the interval grows), i  interval in days, d  due (timestamp),
 *   r  reviews, l  lapses, n  last touched, k  unused (kept for old backups),
 *   sd the real due date while a slip has pulled the word forward }
 *
 * Rules that hold everywhere:
 *   - Only a graded card in Reviews moves a word up or down (grade()).
 *   - A wrong answer anywhere else calls miss(): the word is pulled forward to be reviewed now
 *     (no demotion) and the mistake goes into the book that Fix It works through.
 *   - A word pulled forward cannot climb early: answering it right just restores its date.
 *   - Intervals of a day or more land on the start of a game day (04:00), so "tomorrow" means
 *     tomorrow whenever the player opens the app.
 */
'use strict';

const RUNGS = ['New', 'Meaning', 'Listening', 'Recall', 'Write', 'Known'];
const RUNG_HELP = ['Not started yet', 'See it, pick the meaning', 'Hear it, pick the word', 'Type it from the English', 'Write it stroke by stroke', 'Long intervals, typed or written'];
const NEW_PER_ROUND = 5;
const REVIEW_FLOOR = 5; // reviews needed before a cleared pile counts
const REVIEW_CAP = 30; // reviews after which a long backlog counts as cleared for today

function rec(w) {
  return state.items[w.s];
}
function isStudied(w) {
  const it = state.items[w.s];
  return !!(it && it.s > 0);
}
function studiedWords() {
  const out = [];
  for (const s of Object.keys(state.items)) {
    const w = BY.get(s);
    if (w && state.items[s].s > 0) out.push(w);
  }
  return out;
}
function studiedCount() {
  return Object.keys(state.items).length;
}
// The start (04:00) of the game day `n` days after the game day that `now` belongs to.
function dayStartAfter(now, n) {
  const p = XP.shiftKey(XP.dayKey(now), n).split('-');
  return new Date(+p[0], +p[1] - 1, +p[2], XP.DAY_START_HOUR, 0, 0, 0).getTime();
}

// A new word enters the game. Called by Guess First when its round is finished.
// `known`: the player said "I know this already": it starts at Recall, three days out.
function introduce(w, known) {
  const now = Date.now();
  if (state.items[w.s]) return state.items[w.s];
  state.items[w.s] = known
    ? { s: 3, e: 2.5, i: 3, d: dayStartAfter(now, 3), r: 1, l: 0, n: now, k: 0 }
    : { s: 1, e: 2.5, i: 0, d: now + 10 * MIN, r: 0, l: 0, n: now, k: 0 };
  const d = dayRec();
  d.n = (d.n || 0) + 1;
  const q = state.queue.indexOf(w.s);
  if (q >= 0) state.queue.splice(q, 1);
  save();
  return state.items[w.s];
}
// Grade one review. outcome: 'good' | 'almost' (right idea, small slip: stays put) | 'again'.
function grade(w, outcome) {
  const it = state.items[w.s];
  if (!it) return null;
  const now = Date.now();
  it.n = now;
  it.r++;
  const early = it.sd != null && it.sd > now && it.i > 0;
  const sd = it.sd;
  delete it.sd;
  if (outcome === 'again') {
    it.l++;
    it.e = Math.max(1.3, it.e - 0.2);
    it.i = 0;
    it.s = Math.max(1, it.s - 1);
    it.d = now + 10 * MIN;
  } else if (outcome === 'almost') {
    // A word that was only pulled forward keeps its real date in reserve.
    if (early) it.sd = sd;
    else it.i = it.i ? Math.max(1, Math.round(it.i * 0.5)) : 0;
    it.d = now + 10 * MIN;
  } else if (early) {
    it.d = sd;
  } else {
    if (it.i === 0) it.i = 1;
    else if (it.i < 3) it.i = 3;
    else it.i = Math.min(180, it.i * it.e);
    const days = it.i < 3 ? it.i : Math.max(1, Math.round(it.i * (0.92 + Math.random() * 0.16)));
    it.d = dayStartAfter(now, days);
    it.s = Math.min(5, it.s + 1);
  }
  const d = dayRec();
  d.r = (d.r || 0) + 1;
  save();
  return it;
}
// Pull a word forward so it shows up in Reviews now. Its rung and interval are untouched.
function slip(w) {
  const it = state.items[w.s];
  if (!it) return;
  const now = Date.now();
  if (it.d > now) {
    if (it.sd == null) it.sd = it.d;
    it.d = now;
    save();
  }
}
function dueWords(now) {
  now = now || Date.now();
  const out = [];
  for (const s of Object.keys(state.items)) {
    const it = state.items[s];
    const w = BY.get(s);
    if (w && it.d <= now) out.push(w);
  }
  return out.sort((a, b) => state.items[a.s].d - state.items[b.s].d);
}
// When the next word comes due, or 0 when nothing is scheduled.
function nextDueAt(now) {
  now = now || Date.now();
  let best = 0;
  for (const s of Object.keys(state.items)) {
    const d = state.items[s].d;
    if (d > now && (!best || d < best)) best = d;
  }
  return best;
}
// The next `n` words to teach: queued words first, then the teaching order.
function newWords(n) {
  const out = [];
  for (const s of state.queue) {
    const w = BY.get(s);
    if (w && !state.items[w.s] && !out.includes(w)) out.push(w);
    if (out.length >= n) return out;
  }
  for (const w of ORDER) {
    if (out.length >= n) break;
    if (!state.items[w.s] && !out.includes(w)) out.push(w);
  }
  return out;
}
// How many words will be waiting in Reviews when the next game day starts: what is due now, what
// comes due before then, and every word learned today (its second review falls there). This is
// what a long day costs tomorrow.
const BACKLOG = 50;
function dueTomorrow(now) {
  now = now || Date.now();
  const end = XP.dayEnd(now);
  let n = 0;
  for (const s of Object.keys(state.items)) if (state.items[s].d <= end && BY.has(s)) n++;
  return n;
}
// "Tomorrow: about 130 reviews waiting.", or null when it is too few to mention. Past BACKLOG it
// also says what that does to new words, unless `plain`.
function tomorrowLine(plain) {
  const n = dueTomorrow();
  if (n < 20) return null;
  return 'Tomorrow: about ' + (n >= 100 ? Math.round(n / 10) * 10 : n) + ' reviews waiting' + (n > BACKLOG && !plain ? ', so new words now come two at a time.' : '.');
}
// How many new words a Guess First round deals right now: fewer once more than BACKLOG reviews
// are waiting for tomorrow, none while the player is resting (see 00-pace.js). There is no fixed
// ceiling for a day: the player may keep going for as long as it goes well.
function newRoundSize() {
  if (Day.resting()) return 0;
  const size = dueTomorrow() > BACKLOG ? 2 : NEW_PER_ROUND;
  return Math.min(size, newWords(size).length);
}
// When the rest the player is in ends (see PACE.reopenAt), as words: "tomorrow at 04:00", or
// "at 09:00" when that is later the same calendar day (the player is up after midnight).
function reopenText(now) {
  now = now || Date.now();
  const r = Day.resting(now);
  const d = new Date(r && r.until ? r.until : XP.dayEnd(now));
  const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  return d.getDate() === new Date(now).getDate() ? 'at ' + hm : 'tomorrow at ' + hm;
}
// The rungs of the ladder with the word's own place on it, for word cards.
// Returns [{n, name, help, state: 'done' | 'here' | 'ahead'}].
function rungSteps(w) {
  const it = state.items[w.s];
  const s = it ? it.s : 0;
  return [1, 2, 3, 4, 5].map((n) => ({ n, name: RUNGS[n], help: RUNG_HELP[n], state: n < s ? 'done' : n === s ? 'here' : 'ahead' }));
}
// Which kind of card a word gets in Reviews, from its rung.
function cardKind(w) {
  const it = state.items[w.s];
  const s = it ? it.s : 1;
  if (s <= 1) return 'meaning';
  if (s === 2) return audio.can(w.s) ? 'listen' : 'meaning';
  const writable = canWrite(w) && w.s.length <= 2;
  if (s === 3 || !writable) return 'recall';
  if (s === 4) return 'write';
  return it.r % 2 ? 'write' : 'recall';
}

// ======== the mistakes book ========
// An entry: {id, k: 'word', w} or {id, k: 'sent', zh}, plus mode (how it was asked: 'pick',
// 'listen', 'type', 'write', 'build'), given (what the player answered, may be ''), src (activity
// key), t (when), fixed (day keys on which it was redone correctly). An entry leaves the book
// after correct redos on two different days.
const Book = {
  target(e) {
    return e.k === 'word' ? 'w:' + e.w : 's:' + e.zh;
  },
  add(e) {
    const key = Book.target(e);
    const old = state.book.find((x) => Book.target(x) === key);
    if (old) {
      old.given = e.given || old.given || '';
      old.mode = e.mode || old.mode;
      old.src = e.src || old.src;
      old.fixed = [];
      old.t2 = Date.now();
    } else {
      state.book.push({ id: uid(), k: e.k, w: e.w, zh: e.zh, mode: e.mode || 'type', given: e.given || '', src: e.src || '', t: Date.now(), fixed: [] });
      if (state.book.length > 60) state.book.splice(0, state.book.length - 60);
    }
    save();
  },
  all() {
    return state.book.slice().sort((a, b) => a.t - b.t);
  },
  // Entries that can still be redone today (not yet redone correctly today).
  todo() {
    const k = todayKey();
    return Book.all().filter((e) => !e.fixed.includes(k));
  },
  // A correct redo. Returns true when the entry is now cleared for good.
  fix(e) {
    const k = todayKey();
    if (!e.fixed.includes(k)) e.fixed.push(k);
    const cleared = e.fixed.length >= 2;
    if (cleared) {
      const i = state.book.indexOf(e);
      if (i >= 0) state.book.splice(i, 1);
    }
    save();
    return cleared;
  },
  has(w) {
    return state.book.some((e) => e.k === 'word' && e.w === w.s);
  },
};
// A wrong answer on a word outside Reviews: pull it forward and write it in the book.
// info: {mode, given, src}. Pass {book: false} for misses that are only guesses (match boards).
function missWord(w, info) {
  info = info || {};
  slip(w);
  if (info.book !== false && isStudied(w)) Book.add({ k: 'word', w: w.s, mode: info.mode, given: info.given, src: info.src });
}
// A wrong sentence build: the sentence goes in the book and its studied words are pulled forward.
function missSentence(s, info) {
  info = info || {};
  for (const t of new Set(tilesOf(s) || [])) {
    const w = BY.get(t);
    if (w && isStudied(w)) slip(w);
  }
  if (info.book !== false) Book.add({ k: 'sent', zh: s.zh, mode: 'build', given: info.given, src: info.src });
}

// ======== wrong answers that are fair ========
// n other words to show beside `w`. kind 'meaning': their English is shown; kind 'hanzi': their
// characters are shown (after hearing the word or reading its meaning). No option can be taken
// for the answer or for another option: no shared sound, no shared gloss.
function distractors(w, n, kind) {
  const studied = studiedWords().filter((x) => x !== w);
  const level = BY_LEVEL[w.l].filter((x) => x !== w);
  let cands;
  if (kind === 'hanzi') {
    const bases = new Set(w.y.map((s) => s[0]));
    const tones = w.y.map((s) => s[1]).join('');
    const like = (x) => x.s.length === w.s.length && (x.y.some((s) => bases.has(s[0])) || x.y.map((s) => s[1]).join('') === tones);
    const sameLen = (x) => x.s.length === w.s.length;
    cands = shuffle(studied.filter(like)).concat(shuffle(studied.filter(sameLen)), shuffle(studied), shuffle(level.filter(like)), shuffle(level.filter(sameLen)), shuffle(level));
  } else {
    const pos = w.pos.split(',')[0];
    const samePos = (x) => pos && x.pos.split(',')[0] === pos;
    cands = shuffle(studied.filter(samePos)).concat(shuffle(level.filter(samePos)), shuffle(studied), shuffle(level));
  }
  const out = [];
  for (const x of cands) {
    if (out.length >= n) break;
    if (out.includes(x) || clash(w, x) || out.some((o) => clash(o, x))) continue;
    if (kind !== 'hanzi' && isGrammarWord(x) !== isGrammarWord(w)) continue;
    out.push(x);
  }
  if (out.length < n)
    for (const x of shuffle(W)) {
      if (out.length >= n) break;
      if (x === w || out.includes(x) || clash(w, x) || out.some((o) => clash(o, x))) continue;
      out.push(x);
    }
  return out;
}

// ======== stroke data and the writing widget ========
// Stroke files are large, so each level's file is loaded the first time one of its characters is needed.
const strokeLoads = {};
function ensureStrokes(chars) {
  const lv = new Set();
  for (const c of chars) {
    const info = CH[c];
    if (info && info[5] >= 1) lv.add(info[5]);
  }
  return Promise.all(
    [...lv].map((l) => {
      if (window.CF_STROKES_LOADED && window.CF_STROKES_LOADED[l]) return null;
      if (!strokeLoads[l])
        strokeLoads[l] = new Promise((res, rej) => {
          const s = document.createElement('script');
          s.src = 'data/strokes-' + l + '.js';
          s.onload = res;
          s.onerror = () => {
            delete strokeLoads[l];
            rej(new Error('strokes ' + l));
          };
          document.head.appendChild(s);
        });
      return strokeLoads[l];
    }),
  );
}
function hasStrokes(ch) {
  return !!(window.CF_STROKES && window.CF_STROKES[ch]);
}
function cssVar(n) {
  return getComputedStyle(document.documentElement).getPropertyValue(n).trim() || '#888';
}
// A Hanzi Writer instance inside `el`. The cell it draws in is always a bone-coloured tile, in
// both themes, so the colours come from the tile tokens. Returns null without stroke data.
function makeWriter(el, ch, opts) {
  opts = opts || {};
  if (!window.HanziWriter || !hasStrokes(ch)) return null;
  const size = opts.size || 240;
  return HanziWriter.create(
    el,
    ch,
    Object.assign(
      {
        width: size,
        height: size,
        padding: Math.round(size * 0.08),
        showOutline: !!opts.outline,
        showCharacter: !!opts.showCharacter,
        strokeColor: cssVar('--tile-ink'),
        outlineColor: cssVar('--tile-ghost'),
        drawingColor: cssVar('--tile-blue'),
        highlightColor: cssVar('--tile-green'),
        drawingWidth: Math.max(8, Math.round(size / 18)),
        strokeAnimationSpeed: 1,
        delayBetweenStrokes: 200,
        showHintAfterMisses: opts.hintAfter == null ? 3 : opts.hintAfter,
        highlightOnComplete: true,
        charDataLoader: (c, onLoad, onError) => {
          const d = window.CF_STROKES && window.CF_STROKES[c];
          d ? onLoad(d) : onError(new Error('no stroke data'));
        },
      },
      opts.extra || {},
    ),
  );
}
