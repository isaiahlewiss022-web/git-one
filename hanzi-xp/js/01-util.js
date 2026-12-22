/*
 * Hanzi XP - 01-util.js
 * Small tools used everywhere: the h() element builder, shuffling, time and pinyin formatting, icons.
 * Nothing here touches the page at load, so tools/*.js can load this file in Node as well.
 */
'use strict';

// The name a line of Chinese has in the recorded voice pack: its text without spaces or punctuation.
function voiceKey(t) {
  return String(t).replace(/[\s，。？！、；：“”‘’（）《》,.?!;:"'()…—\-·]/g, '');
}

const DAY = 86400000,
  HOUR = 3600000,
  MIN = 60000;

const $ = (s, r = document) => r.querySelector(s);

// h('button', {class: 'btn', onclick: fn}, 'Label', child, ...) -> element.
// Attributes: class, html (innerHTML), style (css text), on<event>, anything else as an attribute.
// Children: elements, strings, numbers, nested arrays; null and false are skipped.
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs)
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'html') el.innerHTML = v;
      else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'style') el.style.cssText = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

const shuffle = (a) => {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const rnd = (a) => a[Math.floor(Math.random() * a.length)];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const uniq = (a) => [...new Set(a)];
const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many || one + 's');

const HAN_RE = /\p{Script=Han}/u;
// Only the Chinese characters of a string (drops spaces, punctuation, Latin letters).
function hanOnly(str) {
  return [...String(str == null ? '' : str)].filter((c) => HAN_RE.test(c)).join('');
}

// "in 6 min", "in 3 h", "in 2 d" for a moment in the future; "now" otherwise.
function fmtIn(ts, now = Date.now()) {
  const d = ts - now;
  if (d <= 0) return 'now';
  if (d < HOUR) return 'in ' + Math.max(1, Math.round(d / MIN)) + ' min';
  if (d < DAY) return 'in ' + Math.round(d / HOUR) + ' h';
  return 'in ' + Math.round(d / DAY) + ' d';
}
// "14:20", or "tomorrow 08:10", or "Fri 08:10" for later days.
function fmtClock(ts, now = Date.now()) {
  const d = new Date(ts);
  const hm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  const a = XP.dayKey(now),
    b = XP.dayKey(ts);
  if (a === b) return hm;
  if (XP.shiftKey(a, 1) === b) return 'tomorrow ' + hm;
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] + ' ' + hm;
}
// "Mon 21 Dec" for a day key.
function fmtDay(key) {
  const p = key.split('-');
  const d = new Date(+p[0], +p[1] - 1, +p[2]);
  return (
    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()] +
    ' ' +
    d.getDate() +
    ' ' +
    ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]
  );
}

// ======== pinyin ========
// A word's pinyin is stored as [[syllable, tone], ...] with tone 5 for the neutral tone.
const MARKS = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' };
function markIndex(b) {
  if (b.includes('a')) return b.indexOf('a');
  if (b.includes('e')) return b.indexOf('e');
  if (b.includes('ou')) return b.indexOf('o');
  for (let i = b.length - 1; i >= 0; i--) if ('aeiouü'.includes(b[i])) return i;
  return -1;
}
function mark(b, t) {
  if (!t || t === 5) return b;
  const i = markIndex(b);
  if (i < 0) return b;
  return b.slice(0, i) + MARKS[b[i]][t - 1] + b.slice(i + 1);
}
function pyText(y) {
  return y.map(([b, t]) => mark(b, t)).join(' ');
}
function pyEl(y, cls) {
  return h('span', { class: 'py ' + (cls || ''), lang: 'zh-Latn' }, pyText(y));
}

// ======== icons (inline SVG, stroke = currentColor) ========
const ICON = {
  speaker:
    '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>',
  close: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
  check: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5L20 7"/></svg>',
  back: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
  next: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>',
  play: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>',
  gear: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" style="stroke-width:1.7"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
  sun: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3 7 7M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.7 1.7"/></svg>',
  moon: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/></svg>',
  auto: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17" /><path d="M12 7.5h5.6M12 12h7.6M12 16.5h5.6"/></svg>',
  search: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
  undo: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5 3.5 9.5 8 14"/><path d="M4 9.500h10a6 6 0 0 1 0 12h-3"/></svg>',
  pen: '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.5L16.5 4l3.500 3.500L8.500 19z"/><path d="M14 6.500l3.500 3.500"/></svg>',
  heart: '<svg class="i fill" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.500s-7.500-4.600-7.500-10.200A4.300 4.300 0 0 1 12 7.600a4.300 4.300 0 0 1 7.500 2.700c0 5.600-7.500 10.200-7.500 10.200z"/></svg>',
};
function icon(name, cls) {
  const s = h('span', { class: 'ico ' + (cls || ''), html: ICON[name] || '' });
  return s;
}
