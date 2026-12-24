/*
 * Hanzi XP - 12-words.js
 * The Words screen: everything studied, soonest review first, and a search over the whole
 * dictionary (characters, pinyin without tones, or English).
 */
'use strict';

function plainPinyin(w) {
  return w._pp || (w._pp = w.y.map((s) => s[0].replace('ü', 'v')).join(''));
}
function searchWords(q, limit) {
  q = q.trim().toLowerCase();
  if (!q) return [];
  const han = hanOnly(q);
  const out = [];
  const add = (w) => {
    if (out.length < limit && !out.includes(w)) out.push(w);
  };
  if (han) {
    for (const w of W) if (w.s === han || w.t === han) add(w);
    for (const w of W) if (w.s.includes(han) || (w.t && w.t.includes(han))) add(w);
    // A phrase that is not an entry itself (你好, 谢谢你): the words it is made of, longest first.
    if (!out.length) for (const w of W.filter((w) => han.includes(w.s) || (w.t && han.includes(w.t))).sort((a, b) => b.s.length - a.s.length)) add(w);
    return out;
  }
  const py = q.replace(/[\s'1-5]/g, '').replace(/ü/g, 'v');
  for (const w of W) if (plainPinyin(w) === py) add(w);
  // Pinyin of a phrase (nihao): two entries that spell it between them, the commonest pair first.
  if (!out.length && /^[a-z]{2,}$/.test(py)) {
    const head = new Map();
    for (const w of W) {
      const p = plainPinyin(w);
      if (p && p.length < py.length && py.startsWith(p)) (head.get(p) || head.set(p, []).get(p)).push(w);
    }
    const pairs = [];
    for (const w of W) {
      const p = plainPinyin(w);
      const a = p && p.length < py.length && py.endsWith(p) ? head.get(py.slice(0, py.length - p.length)) : null;
      if (a) pairs.push([a[0], w]);
    }
    pairs.sort((x, y) => x[0].l + x[1].l - (y[0].l + y[1].l));
    for (const [a, b] of pairs.slice(0, 3)) {
      add(a);
      add(b);
    }
  }
  const re = new RegExp('\\b' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  for (const w of W) if (w.m.some((m) => m.toLowerCase() === q)) add(w);
  for (const w of W) if (w.m.slice(0, 3).some((m) => re.test(m.toLowerCase()))) add(w);
  for (const w of W) if (py.length > 1 && plainPinyin(w).startsWith(py)) add(w);
  return out;
}
function wordStatus(w) {
  const it = state.items[w.s];
  if (!it) return { text: 'HSK ' + w.l, due: false };
  const due = it.d <= Date.now();
  return { text: RUNGS[it.s] + ' · ' + (due ? 'due' : fmtIn(it.d)), due };
}
function openWord(w) {
  const it = state.items[w.s];
  const queued = state.queue.includes(w.s);
  const info = h(
    'div',
    { class: 'stack tight' },
    rungLadder(w),
    it
      ? h('p', { class: 'muted small' }, 'A right answer in Reviews moves it up a rung and sends it further away; a miss moves it down one. Reviewed ' + plural(it.r, 'time') + (it.l ? ', missed ' + plural(it.l, 'time') : '') + '.')
      : h('p', { class: 'muted small' }, 'Not studied yet. HSK ' + w.l + '. Guess First teaches it; then it climbs these five rungs in Reviews, each one harder than the last.'),
  );
  const queueBtn = it
    ? null
    : h(
        'button',
        {
          class: 'btn wide',
          type: 'button',
          disabled: queued,
          onclick: (e) => {
            if (!state.queue.includes(w.s)) state.queue.unshift(w.s);
            state.queue = state.queue.slice(0, 50);
            save();
            e.currentTarget.disabled = true;
            e.currentTarget.textContent = 'Queued for Guess First';
          },
        },
        queued ? 'Queued for Guess First' : 'Teach me this next',
      );
  openSheet(w.s, h('div', { class: 'stack' }, wordCard(w), info, queueBtn));
}
// The difficulty ladder with this word's place on it, and when the word comes back.
// Five rungs, easiest at the bottom: a lantern for each, lit up to where the word stands.
function rungLadder(w) {
  const it = state.items[w.s];
  const due = it && it.d <= Date.now();
  const when = !it ? 'Not started' : due ? 'Due for review now' : 'Comes back ' + fmtClock(it.d) + ' (' + fmtIn(it.d) + ')';
  const steps = rungSteps(w).reverse();
  return h(
    'div',
    { class: 'ladder', role: 'img', 'aria-label': (it ? 'Rung ' + it.s + ' of 5, ' + RUNGS[it.s] : 'Not on the ladder yet') + '. ' + when + '.' },
    h('div', { class: 'ld-head' }, h('span', { class: 'label' }, 'The ladder'), h('span', { class: 'ld-when' + (due ? ' due' : '') }, when)),
    steps.map((s) =>
      h(
        'div',
        { class: 'ld-row ' + s.state },
        h('i', { class: 'ld-lan' }, String(s.n)),
        h('span', { class: 'ld-name' }, s.name),
        h('span', { class: 'ld-help' }, s.help),
        s.state === 'here' ? h('span', { class: 'ld-here' }, 'here') : null,
      ),
    ),
  );
}
SCREENS.words = function () {
  World.mode('calm');
  const n = studiedCount();
  const due = dueWords().length;
  setKids(
    topEl,
    h('div', { class: 'runbar' }, h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Back to the table', html: ICON.back, onclick: () => go('home') }), h('span', { class: 'title' }, 'Words'), h('span', { class: 'grow' }), h('span', { class: 'count' }, n + ' studied' + (due ? ' · ' + due + ' due' : ''))),
  );
  const input = h('input', { type: 'search', placeholder: 'Search: 你好, nihao or hello', 'aria-label': 'Search words', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const list = h('div');
  // A word is a paper tile: the characters in practice squares, and five small lanterns, one lit
  // for each rung it has climbed (wordRow in 13-map.js, shared with the map's waypoint sheets).
  const rowFor = wordRow;
  const paint = () => {
    const q = input.value;
    if (q.trim()) {
      const res = searchWords(q, 60);
      setKids(list, res.length ? res.map(rowFor) : h('p', { class: 'muted', style: 'padding:16px 0' }, 'Nothing found. Try characters, pinyin without tones, or one English word.'));
      return;
    }
    const words = studiedWords().sort((a, b) => state.items[a.s].d - state.items[b.s].d);
    if (!words.length) return setKids(list, h('p', { class: 'muted', style: 'padding:16px 0' }, 'No words yet. Guess First teaches your first five. You can also search the whole dictionary above and queue any word.'));
    const counts = [0, 0, 0, 0, 0, 0];
    for (const w of words) counts[state.items[w.s].s]++;
    setKids(list, h('div', { class: 'rungsum' }, [1, 2, 3, 4, 5].map((r) => h('span', { class: 'rs' + (counts[r] ? ' has' : '') }, h('b', { class: 'num' }, String(counts[r])), h('span', null, RUNGS[r])))), h('p', { class: 'muted small ladderhint' }, 'Five rungs, each harder than the last: pick the meaning, pick it by ear, type it, write it, then Known. Soonest back comes first.'), words.slice(0, 400).map(rowFor));
  };
  let t = null;
  input.addEventListener('input', () => {
    clearTimeout(t);
    t = setTimeout(paint, 120);
  });
  setKids(screenEl, h('div', { class: 'search' }, h('span', { class: 'ico', html: ICON.search }), input), list);
  list.className = 'wlist';
  setKids(bottomEl);
  screenEl.scrollTop = 0;
  paint();
};
