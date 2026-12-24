/*
 * Hanzi XP - 02-data.js
 * Turns the raw tables in data/*.js into what the game uses:
 *   W        all words: {id, s (simplified), t (traditional), p (pinyin text), y ([[syllable, tone]]),
 *            m ([meanings]), l (level 1-6), pos, cl}
 *   BY       Map hanzi -> word
 *   CH       character table: CH['好'] = [definition, pinyin, decomposition, hint, component, strokeLevel]
 *   SENT     all sentences: {zh, py, en, l (level), words ([hanzi]), hand (hand-written), i (index)}
 *   ORDER    the order in which new words are taught
 * plus the questions the rest of the game keeps asking about words ("do these two sound the same?",
 * "could this English gloss mean both?") and sentences ("which tiles is it made of?").
 * No DOM here: tools/*.js load this file in Node.
 */
'use strict';

const V = window.CF_VOCAB || [];
// Short, hand-checked meanings for common words (data/glosses.js) replace the dictionary ones.
const GLOSS = window.CF_GLOSS || {};
// Dictionary glosses can run long. Keep the first meaning short enough for a button, and keep
// the full text as a later meaning so the word sheet still shows it.
function tidyMeanings(m) {
  const first = m[0] || '';
  if (first.length <= 60) return m;
  let s = first,
    prev;
  do {
    prev = s;
    s = s.replace(/\s*\([^()]*\)/g, '');
  } while (s !== prev);
  s = s.replace(/\s+([,;])/g, '$1').trim();
  if (s.length > 60 && s.includes(';')) {
    let cut = '';
    for (const part of s.split(';')) {
      if (cut && (cut + ';' + part).length > 60) break;
      cut = cut ? cut + ';' + part : part;
    }
    s = cut.trim();
  }
  if (!s || s === first) return m;
  return [s, ...m.slice(1, 3), first];
}
// Corrections laid over the generated tables.
// Readings: the dictionary row carried the sound of a different word written the same way.
const PY_FIX = {
  东西: ['dōng xi', [['dong', 1], ['xi', 5]]],
  告诉: ['gào su', [['gao', 4], ['su', 5]]],
  妻子: ['qī zi', [['qi', 1], ['zi', 5]]],
  教: ['jiāo', [['jiao', 1]]],
  长: ['cháng', [['chang', 2]]],
  脏: ['zāng', [['zang', 1]]],
};
// Meanings: near-synonyms get a gloss in common so they are never offered against each other,
// and a few words lose senses that do not belong in a beginner's game.
Object.assign(GLOSS, {
  教: ['to teach'],
  长: ['long', '(zhǎng) to grow; chief'],
  脏: ['dirty'],
  哥: ['older brother'],
  早上: ['morning; early morning'],
  没事儿: ["it's OK; it doesn't matter; never mind", 'to be free; to have nothing to do'],
  电视机: ['TV set; television'],
  那边: ['over there; there'],
  唱歌: ['to sing; to sing a song'],
  前面: ['front; ahead'],
  小姐: ['young lady; miss'],
  二: ['two; 2'],
  黄: ['yellow'],
  黄色: ['yellow (colour)'],
  克服: ['to overcome'],
  难怪: ['no wonder'],
  模特儿: ['model (fashion)'],
  环节: ['link; step; segment'],
  为期: ['lasting (a period); by (a date)'],
});
const UNWANTED_SENSE = /\((slang|vulgar|[A-Za-z ]*dialect)\)|prostitut|pornograph/i;
const W = V.map((r, i) => ({
  id: i,
  s: r[0],
  t: r[1],
  p: PY_FIX[r[0]] ? PY_FIX[r[0]][0] : r[2],
  y: PY_FIX[r[0]] ? PY_FIX[r[0]][1] : r[3],
  m: tidyMeanings((GLOSS[r[0]] || r[4]).filter((x, k) => k === 0 || !UNWANTED_SENSE.test(x))),
  l: r[5],
  pos: r[6] || '',
  cl: r[7] || '',
}));
const BY = new Map(W.map((w) => [w.s, w]));
// Words by their traditional spelling, for answers typed on a traditional keyboard.
const BY_T = new Map(W.filter((w) => w.t).map((w) => [w.t, w]));
const CH = window.CF_CHARS || {};
const LEVELS = [1, 2, 3, 4, 5, 6];
const BY_LEVEL = {};
LEVELS.forEach((l) => (BY_LEVEL[l] = W.filter((w) => w.l === l)));

const POS = {
  a: 'adjective', ad: 'adverbial adj.', an: 'adj./noun', b: 'attributive', c: 'conjunction',
  d: 'adverb', e: 'interjection', f: 'locality', g: 'morpheme', h: 'prefix', i: 'idiom',
  j: 'abbreviation', k: 'suffix', l: 'fixed phrase', m: 'numeral', n: 'noun', ng: 'noun morpheme',
  nr: 'name', ns: 'place name', nt: 'organization', nz: 'proper noun', o: 'onomatopoeia',
  p: 'preposition', q: 'measure word', r: 'pronoun', s: 'place', t: 'time word', u: 'particle',
  v: 'verb', vd: 'verb (adverbial)', vn: 'verb/noun', w: 'punctuation', x: 'other',
  y: 'modal particle', z: 'descriptive',
};
function posText(w) {
  return w.pos
    .split(',')
    .filter(Boolean)
    .map((p) => POS[p] || p)
    .slice(0, 2)
    .join(', ');
}

// ======== questions about words ========
// "ni3 hao3" as one comparable string: same key means same sounds and same tones (他 / 她).
function soundKey(w) {
  return w.y.map((s) => s[0] + s[1]).join(' ');
}
// 哪儿, 一点儿: the final 儿 is a sound change on the syllable before it, not its own syllable.
function isErhuaWord(w) {
  return w.s.length > 1 && w.s.endsWith('儿') && w.y.length < w.s.length;
}
// Is `typed` this word? Simplified or traditional, and a final 儿 may be left off or added
// as long as that spelling is not a different word in the list (哪 is not 哪儿).
function sameWord(typed, w) {
  for (const f of w.t ? [w.s, w.t] : [w.s]) {
    if (typed === f) return true;
    if (isErhuaWord(w) && typed === f.slice(0, -1) && !BY.has(typed)) return true;
    if (!f.endsWith('儿') && typed === f + '儿' && !BY.has(typed)) return true;
  }
  return false;
}
// The short English glosses of a word, normalized, for spotting synonyms:
// 但是 "but; however" and 可是 "but; however" share the keys "but" and "however".
// With `shown`, only the meanings a card displays (the first two).
function glossKeys(w, shown) {
  const slot = shown ? '_gs' : '_gk';
  if (w[slot]) return w[slot];
  const out = new Set();
  for (const m of shown ? w.m.slice(0, 2) : w.m) {
    let s = m.toLowerCase(),
      prev;
    do {
      prev = s;
      s = s.replace(/\([^()]*\)/g, ' ');
    } while (s !== prev);
    for (const part of s.split(/[;,/]/)) {
      const k = part
        .replace(/[^a-z0-9' ]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/^to /, '');
      if (k.length >= 2) out.add(k);
    }
  }
  return (w[slot] = out);
}
// Does `other` also mean what a card for `w` shows?
function sharesMeaning(other, w) {
  const shown = glossKeys(w, true);
  for (const k of glossKeys(other)) if (shown.has(k)) return true;
  return false;
}
// Two words clash when one could be taken for the other: same sound, or an English gloss in common.
// Never put two clashing words on one board or in one set of answer options.
function clash(a, b) {
  if (a === b) return true;
  // The short and long form of one word (哥 / 哥哥, 唱 / 唱歌) count as the same answer.
  if (a.s.includes(b.s) || b.s.includes(a.s)) return true;
  return (
    soundKey(a) === soundKey(b) ||
    a.m.includes(b.m[0]) ||
    b.m.includes(a.m[0]) ||
    sharesMeaning(a, b) ||
    sharesMeaning(b, a)
  );
}
// A word whose only "meaning" is a grammar note, such as 了 "(completed action marker)".
// An English prompt cannot ask for these; cards give the sound instead.
function isGrammarWord(w) {
  return /^\([^()]*\)$/.test((w.m[0] || '').trim());
}
// The first meaning, for buttons and prompts.
function gloss(w) {
  return w.m[0] || '';
}
// Every character has stroke data; long words are just too much to write on a phone.
function canWrite(w) {
  return w.s.length <= 3 && [...w.s].every((c) => CH[c] && CH[c][5] >= 1);
}
function strokeCount(w) {
  // Stroke data is loaded lazily, so this only works after ensureStrokes(); 0 when unknown.
  const S = window.CF_STROKES || {};
  let n = 0;
  for (const c of w.s) n += S[c] && S[c].strokes ? S[c].strokes.length : 0;
  return n;
}

// ======== sentences ========
// A few themes are kept out of the game entirely; milder ones only out of drills.
const SENT_BLOCK =
  /\b(murder|suicid|sex|rape|naked|nude|porn|shit|fuck|bitch|whore|prostitut|corpse|nazi|kill|drunk|drug(?!store)|die[sd]?\b|dead(?!line)|death|damn|hell\b|stupid|idiot|hate|gun|shoot|shot\b|blood(?! (test|supply|pressure|type|donor))|stab\b|bomb|terror|racis|slave|ugly|fat\b)/i;
const SENT_PUNCT = /[\s\p{P}\p{S}]/u;
const SENT = [];
const SENT_KEY = new Map(); // hanzi text -> sentence
const SENT_BY = new Map(); // word -> [sentence]
(function loadSentences() {
  // Hand-written sentences for the first days come first (js/c-sentences.js), then the bundled table.
  const rows = (window.HX_SENT_EXTRA || []).map((r) => [r[0], r[1], r[2], r[3] || 1, r[4], 'x']).concat(window.CF_SENTENCES || []);
  // A row of the bundled table that was left without its English.
  const EN_FIX = { '我们应该看自己的优点，也要改变缺点。': 'We should see our own strengths, and also change our weaknesses.' };
  for (const r of rows) {
    if (r && /^PLACEHOLDER/.test(r[2] || '')) {
      if (!EN_FIX[r[0]]) continue; // never show a placeholder as a translation
      r[2] = EN_FIX[r[0]];
    }
    if (!r || !r[0] || SENT_BLOCK.test(r[2] || '') || SENT_KEY.has(r[0])) continue;
    const s = { i: SENT.length, zh: r[0], py: r[1] || '', en: r[2] || '', l: r[3] || 1, words: r[4] || [], hand: r[5] !== 't', starter: r[5] === 'x' };
    SENT.push(s);
    SENT_KEY.set(s.zh, s);
  }
})();

// Cut a sentence into tiles. Tagged vocabulary words become one tile each (longest match first).
// Characters no tag covers are matched against the whole word list (这个, 不是, 一个), and what
// is still left becomes single loose characters (names). Returns null for sentences with digits
// or Latin letters, or with more than three loose characters in a row.
function tilesOf(s) {
  if (s._tiles !== undefined) return s._tiles;
  const zh = s.zh;
  const words = [...new Set(s.words)].sort((a, b) => b.length - a.length);
  const tiles = [];
  let looseRun = 0;
  for (let i = 0; i < zh.length; ) {
    const ch = zh[i];
    if (SENT_PUNCT.test(ch)) {
      looseRun = 0;
      i++;
      continue;
    }
    if (!HAN_RE.test(ch)) return (s._tiles = null);
    let hit = words.find((wd) => wd && zh.startsWith(wd, i));
    if (!hit) {
      for (let n = Math.min(4, zh.length - i); n >= 1 && !hit; n--) {
        const cand = zh.substr(i, n);
        if (BY.has(cand) && ![...cand].some((c) => SENT_PUNCT.test(c))) hit = cand;
      }
    }
    if (hit) {
      tiles.push(hit);
      looseRun = 0;
      i += hit.length;
    } else {
      tiles.push(ch);
      i++;
      if (++looseRun > 3) return (s._tiles = null);
    }
  }
  return (s._tiles = tiles);
}
// Bundled (not hand-written) sentences came with pinyin made one character at a time, which
// picks the wrong reading of characters like 得, 地, 长 and 便宜. Rebuild it from the words.
function wordPinyin(tiles, i) {
  const t = tiles[i];
  const prev = i ? BY.get(tiles[i - 1]) : null;
  const pos = prev ? prev.pos.split(',')[0] : '';
  if (t === '得') return prev && /^[va]/.test(pos) ? 'de' : 'děi';
  if (t === '地' && prev && /^[ad]/.test(pos)) return 'de';
  return tilePinyin(t).replace(/ /g, '');
}
function rebuildPinyin(s, tiles) {
  if (!tiles.every((t) => BY.has(t))) return;
  const out = [];
  let k = 0;
  for (let i = 0; i < s.zh.length; ) {
    const t = tiles[k];
    if (t && s.zh.startsWith(t, i)) {
      out.push((out.length && !/[“(]$/.test(out[out.length - 1]) ? ' ' : '') + wordPinyin(tiles, k));
      i += t.length;
      k++;
    } else {
      const c = s.zh[i++];
      const p = { '，': ',', '。': '.', '？': '?', '！': '!', '、': ',', '；': ';', '：': ':' }[c];
      if (p) out.push(p);
    }
  }
  const txt = out.join('');
  if (txt) s.py = (txt[0].toUpperCase() + txt.slice(1)).replace(/([.?!] )(\p{Ll})/gu, (m, a, c) => a + c.toUpperCase());
}
SENT.forEach((s) => {
  const t = tilesOf(s);
  if (!t) return;
  if (!s.hand) rebuildPinyin(s, t);
  for (const w of new Set(t)) {
    if (!SENT_BY.has(w)) SENT_BY.set(w, []);
    SENT_BY.get(w).push(s);
  }
});
// The pinyin of one tile: from the word list, or character by character for loose tiles.
function tilePinyin(t) {
  const w = BY.get(t);
  if (w) return pyText(w.y);
  return [...t]
    .map((c) => (CH[c] && CH[c][1] ? CH[c][1].split(' / ')[0] : ''))
    .join(' ')
    .trim();
}
// The meaning of one tile: the word's first gloss, or the character's definition for loose tiles.
function tileGloss(t) {
  const w = BY.get(t);
  if (w) return gloss(w);
  return [...t]
    .map((c) => (CH[c] && CH[c][0] ? CH[c][0].split(/[;,]/)[0] : ''))
    .filter(Boolean)
    .join(' + ');
}
// How long a sentence takes to say, roughly, in milliseconds. Used only as a fallback when the
// speech engine does not report that it finished.
function speechMs(text, rate) {
  const n = hanOnly(text).length;
  return Math.round((500 + n * 300) / (rate || 1));
}

// ======== the order new words are taught in ========
// js/c-order.js lists level 1 and 2 (built by tools/build_order.js so that each day's words
// combine into sentences as early as possible). Later levels follow in frequency order.
const ORDER = (function buildOrder() {
  const out = [],
    seen = new Set();
  for (const s of window.HX_ORDER || []) {
    const w = BY.get(s);
    if (w && !seen.has(w.s)) {
      seen.add(w.s);
      out.push(w);
    }
  }
  for (const w of W)
    if (!seen.has(w.s)) {
      seen.add(w.s);
      out.push(w);
    }
  return out;
})();
const ORDER_IDX = new Map(ORDER.map((w, i) => [w.s, i]));
