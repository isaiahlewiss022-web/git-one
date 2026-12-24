/*
 * Hanzi XP - 03-store.js
 * Everything the game remembers, in one object, saved to the device.
 *
 *   state.settings   theme ('auto' | 'light' | 'dark'), rate ('slow' | 'normal'), sfx, tiles,
 *                    voice ('recorded' | 'phone'), ambience (the valley's own sounds)
 *   state.items      one record per studied word (see 05-srs.js)
 *   state.days       the day-by-day record that all XP is computed from (see 00-xp.js):
 *                    days['2026-12-21'] = {
 *                      done: { review: {t, via: 'play' | 'dare' | 'log', note?}, ... },
 *                      u:    {t, via: 'dare' | 'talk'}        did something uncomfortable
 *                      dare: {key, state: 'open' | 'won' | 'lost'}
 *                      r: reviews graded, n: new words learned
 *                      kg:   the tally of extra rounds (see 00-pace.js)
 *                      rest: {t, why, until}   the player was stopped; the path reopens at `until` }
 *   state.book       the mistakes book (05-srs.js)
 *   state.queue      words that jump the new-word order
 *   state.culture    {i: next card index, last: id of the last finished card}
 *   state.seen       small "recently used" lists so rounds do not repeat themselves
 *
 * There is no stored XP total and no stored streak: both are read from state.days every time.
 */
'use strict';

const LS_KEY = 'hanzixp.v1';
const DEFAULT_SETTINGS = { theme: 'auto', rate: 'normal', sfx: true, tiles: false, ambience: true };
function freshState() {
  return {
    v: 1,
    created: Date.now(),
    settings: Object.assign({}, DEFAULT_SETTINGS),
    items: {},
    days: {},
    book: [],
    queue: [],
    culture: { i: 0, last: null },
    seen: { sent: [], selftalk: [], kit: [] },
  };
}
let state = freshState();

// ---- reading anything that claims to be a saved state: keep what is sound, drop the rest ----
function cleanItem(v, now) {
  if (!v || typeof v !== 'object') return null;
  const s = Math.round(+v.s);
  if (!(s >= 1 && s <= 5)) return null;
  const num = (x, d) => (Number.isFinite(+x) ? +x : d);
  const it = {
    s,
    e: clamp(num(v.e, 2.5), 1.3, 3),
    i: clamp(num(v.i, 0), 0, 365),
    d: num(v.d, now),
    r: Math.max(0, Math.round(num(v.r, 0))),
    l: Math.max(0, Math.round(num(v.l, 0))),
    n: num(v.n, now),
    k: v.k ? 1 : 0,
  };
  if (v.sd != null && Number.isFinite(+v.sd)) it.sd = +v.sd;
  return it;
}
function cleanDay(d) {
  if (!d || typeof d !== 'object') return null;
  const out = { done: {} };
  if (d.done && typeof d.done === 'object')
    for (const a of XP.ACTS) {
      const x = d.done[a.key];
      if (!x || typeof x !== 'object') continue;
      const e = { t: Number.isFinite(+x.t) ? +x.t : 0, via: ['play', 'dare', 'log'].includes(x.via) ? x.via : 'play' };
      if (typeof x.note === 'string') e.note = x.note.slice(0, 200);
      out.done[a.key] = e;
    }
  if (d.u && typeof d.u === 'object') out.u = { t: Number.isFinite(+d.u.t) ? +d.u.t : 0, via: d.u.via === 'talk' ? 'talk' : 'dare' };
  if (d.dare && typeof d.dare === 'object' && XP.ACT[d.dare.key])
    out.dare = { key: d.dare.key, state: ['open', 'won', 'lost'].includes(d.dare.state) ? d.dare.state : 'open' };
  if (typeof d.dareKey === 'string' && XP.ACT[d.dareKey]) out.dareKey = d.dareKey; // the Dare offered that day
  if (d.r > 0) out.r = Math.round(+d.r);
  if (d.n > 0) out.n = Math.round(+d.n);
  const kg = PACE.cleanKg(d.kg);
  if (kg) out.kg = kg;
  const rest = PACE.cleanRest(d.rest);
  if (rest) out.rest = rest;
  return out;
}
function cleanState(raw) {
  const st = freshState();
  if (!raw || typeof raw !== 'object') return st;
  const now = Date.now();
  if (Number.isFinite(+raw.created)) st.created = +raw.created;
  if (raw.settings && typeof raw.settings === 'object') {
    const s = raw.settings;
    if (['auto', 'light', 'dark'].includes(s.theme)) st.settings.theme = s.theme;
    if (['slow', 'normal'].includes(s.rate)) st.settings.rate = s.rate;
    st.settings.sfx = s.sfx !== false;
    st.settings.tiles = s.tiles === true;
    st.settings.ambience = s.ambience !== false;
    if (['recorded', 'phone'].includes(s.voice)) st.settings.voice = s.voice;
  }
  if (raw.items && typeof raw.items === 'object')
    for (const [k, v] of Object.entries(raw.items)) {
      if (!BY.has(k)) continue;
      const it = cleanItem(v, now);
      if (it) st.items[k] = it;
    }
  if (raw.days && typeof raw.days === 'object')
    for (const [k, v] of Object.entries(raw.days)) {
      if (!XP.validKey(k)) continue;
      const d = cleanDay(v);
      if (d) st.days[k] = d;
    }
  if (Array.isArray(raw.book))
    for (const b of raw.book.slice(-80)) {
      if (!b || typeof b !== 'object') continue;
      const e = { id: String(b.id || uid()), k: b.k === 'sent' ? 'sent' : 'word', mode: String(b.mode || 'type'), given: String(b.given || '').slice(0, 60), src: String(b.src || ''), t: Number.isFinite(+b.t) ? +b.t : now, fixed: Array.isArray(b.fixed) ? b.fixed.filter(XP.validKey).slice(0, 2) : [] };
      if (e.k === 'word') {
        if (!BY.has(b.w)) continue;
        e.w = b.w;
      } else {
        if (!SENT_KEY.has(b.zh)) continue;
        e.zh = b.zh;
      }
      st.book.push(e);
    }
  if (Array.isArray(raw.queue)) st.queue = uniq(raw.queue.filter((s) => BY.has(s))).slice(0, 50);
  if (raw.culture && typeof raw.culture === 'object') {
    st.culture.i = Math.max(0, Math.round(+raw.culture.i) || 0);
    st.culture.last = typeof raw.culture.last === 'string' ? raw.culture.last : null;
  }
  if (raw.seen && typeof raw.seen === 'object')
    for (const k of Object.keys(st.seen)) if (Array.isArray(raw.seen[k])) st.seen[k] = raw.seen[k].filter((x) => typeof x === 'string').slice(-120);
  return st;
}
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ---- device storage ----
let storageOK = true;
// True when saved progress exists but could not be read. Nothing is saved while it is set, so a
// bad start (a data file that failed to load, say) can never write an empty game over a real one.
let loadFailed = false;
function loadLocal() {
  let txt = null;
  try {
    txt = localStorage.getItem(LS_KEY);
    if (!txt) return;
    if (!W.length) throw new Error('word data did not load');
    state = cleanState(JSON.parse(txt));
    loadFailed = false;
  } catch (e) {
    storageOK = false;
    loadFailed = !!txt;
  }
}
let saveT = null;
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(flushLocal, 250);
}
function flushLocal() {
  clearTimeout(saveT);
  saveT = null;
  if (loadFailed) return;
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
    storageOK = true;
  } catch (e) {
    storageOK = false;
  }
  if (typeof onStateSaved === 'function') onStateSaved();
}
function setSetting(k, v) {
  state.settings[k] = v;
  save();
}
function remember(list, value, max) {
  const a = state.seen[list] || (state.seen[list] = []);
  const i = a.indexOf(value);
  if (i >= 0) a.splice(i, 1);
  a.push(value);
  if (a.length > (max || 80)) a.splice(0, a.length - (max || 80));
  save();
}

// ---- the day record ----
function todayKey() {
  return XP.dayKey(Date.now());
}
// Read-only view of a day; never creates one.
function dayOf(key) {
  return state.days[key || todayKey()] || { done: {} };
}
// The day record to write to; created on first use.
function dayRec(key) {
  const k = key || todayKey();
  return state.days[k] || (state.days[k] = { done: {} });
}
const Day = {
  isDone(actKey) {
    return !!dayOf().done[actKey];
  },
  entry(actKey) {
    return dayOf().done[actKey] || null;
  },
  score() {
    return XP.score(state.days, todayKey());
  },
  // Mark an activity as done today. Pays once: a second call changes nothing.
  // Returns {first, before, after} where before/after are XP.score() results.
  complete(actKey, info) {
    const before = Day.score();
    const d = dayRec();
    const first = !d.done[actKey];
    if (first) d.done[actKey] = Object.assign({ t: Date.now(), via: 'play' }, info || {});
    flushLocal();
    return { first, before, after: Day.score() };
  },
  // Take back a logged activity (same day only). Played activities cannot be undone.
  undoLog(actKey) {
    const d = dayOf();
    const e = d.done[actKey];
    if (!e || e.via !== 'log') return false;
    delete d.done[actKey];
    if (actKey === 'talk' && d.u && d.u.via === 'talk') {
      // A Dare won the same day keeps the bonus on its own account.
      if (d.dare && d.dare.state === 'won') d.u = { t: d.u.t, via: 'dare' };
      else delete d.u;
    }
    flushLocal();
    return true;
  },
  uncomfortable(via) {
    const d = dayRec();
    if (!d.u) d.u = { t: Date.now(), via };
    flushLocal();
  },
  streak() {
    return XP.streakNow(state.days, todayKey());
  },
  // The rest the player is in ({t, why, until}), or null. It ends at `until`: the start of the
  // next game day, or later when the rest began in the small hours (PACE.reopenAt), so a rest
  // filed under yesterday can still hold this morning.
  resting(now) {
    now = now || Date.now();
    const r = dayOf().rest;
    if (r && (!r.until || now < r.until)) return r;
    const y = dayOf(XP.shiftKey(todayKey(), -1)).rest;
    return y && y.until && now < y.until ? y : null;
  },
  // Send the player to camp. Returns the rest.
  rest(why) {
    const d = dayRec();
    if (!d.rest) d.rest = { t: Date.now(), why, until: PACE.reopenAt(Date.now()) };
    return d.rest;
  },
  // Today's tally of extra rounds (see 00-pace.js); never creates one.
  extra() {
    return dayOf().kg || { a: '', n: 0, w: 0, q: 0 };
  },
  lifetime() {
    return XP.lifetime(state.days);
  },
};

// ---- backup text ----
function exportText() {
  return JSON.stringify({ app: 'hanzi-xp', v: 1, at: Date.now(), state });
}
// Old Hanzi Flow ladders had seven rungs; the new ladder has five.
const OLD_STAGE = { 1: 1, 2: 2, 3: 2, 4: 3, 5: 3, 6: 4, 7: 5 };
// Reads a backup text. Returns {ok, kind, words, days, dropped} or {ok: false, why}.
// `apply` false only inspects it.
function importText(txt, apply) {
  let raw;
  try {
    raw = JSON.parse(String(txt).trim());
  } catch (e) {
    return { ok: false, why: 'That is not a backup text. Copy the whole text and try again.' };
  }
  if (!raw || typeof raw !== 'object') return { ok: false, why: 'That is not a backup text.' };
  // A Hanzi XP backup.
  if (raw.app === 'hanzi-xp' && raw.state) {
    const st = cleanState(raw.state);
    const res = { ok: true, kind: 'Hanzi XP', words: Object.keys(st.items).length, days: Object.keys(st.days).length, dropped: 0 };
    if (apply) {
      state = st;
      loadFailed = false;
      flushLocal();
    }
    return res;
  }
  // A Hanzi Flow backup: {items: {...}} at the top or under "state" / "data". Word records carry
  // over (stage mapped to the new ladder, due dates kept). Its XP does not: it was scored by
  // other rules.
  const src = [raw, raw.state, raw.data].find((o) => o && typeof o === 'object' && o.items && typeof o.items === 'object');
  if (src) {
    const now = Date.now();
    const items = {};
    let dropped = 0;
    for (const [k, v] of Object.entries(src.items)) {
      const s = v && OLD_STAGE[Math.round(+v.s)];
      const it = s && BY.has(k) ? cleanItem(Object.assign({}, v, { s }), now) : null;
      if (it) items[k] = it;
      else if (!v || +v.s !== 0) dropped++;
    }
    const res = { ok: true, kind: 'Hanzi Flow', words: Object.keys(items).length, days: 0, dropped };
    if (!res.words) return { ok: false, why: 'This backup has no studied words in it.' };
    if (apply) {
      // Keep whatever was already learned here; the record seen most recently wins.
      for (const [k, it] of Object.entries(items)) if (!state.items[k] || state.items[k].n < it.n) state.items[k] = it;
      flushLocal();
    }
    return res;
  }
  return { ok: false, why: 'This text is not a Hanzi XP or Hanzi Flow backup.' };
}
function resetAll() {
  const keep = { theme: state.settings.theme, ambience: state.settings.ambience };
  state = freshState();
  loadFailed = false;
  state.settings.theme = keep.theme;
  state.settings.ambience = keep.ambience;
  flushLocal();
}
