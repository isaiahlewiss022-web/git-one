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
    return out;
  }
  const py = q.replace(/[\s'1-5]/g, '').replace(/ü/g, 'v');
  for (const w of W) if (plainPinyin(w) === py) add(w);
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
  return { text: RUNGS[it.s] + ' · ' + (due ? 'due' : fmtIn(it.d).replace('in ', '')), due };
}
function openWord(w) {
  const it = state.items[w.s];
  const queued = state.queue.includes(w.s);
  const info = it
    ? h('p', { class: 'muted small' }, 'Rung ' + it.s + ' of 5: ' + RUNGS[it.s] + '. ' + RUNG_HELP[it.s] + '. ' + (it.d <= Date.now() ? 'Due for review now.' : 'Next review ' + fmtClock(it.d) + '.') + ' Reviewed ' + plural(it.r, 'time') + (it.l ? ', missed ' + plural(it.l, 'time') : '') + '.')
    : h('p', { class: 'muted small' }, 'Not studied yet. HSK ' + w.l + '.');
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
  // for each rung it has climbed.
  const rowFor = (w) => {
    const st = wordStatus(w);
    const it = state.items[w.s];
    const meter = it ? h('span', { class: 'rung', 'aria-hidden': 'true' }, [1, 2, 3, 4, 5].map((r) => h('i', { class: r <= it.s ? 'on' : '' }))) : null;
    return h(
      'button',
      { class: 'wrow', type: 'button', onclick: () => openWord(w) },
      h('span', { class: 'hz glyph' + (w.s.length > 2 ? ' long' : ''), lang: 'zh-CN' }, [...w.s].map((c) => h('span', { class: 'gc' }, c))),
      h('span', { class: 'grow' }, h('span', { class: 'py small' }, pyText(w.y)), h('span', { class: 'en', style: 'display:block' }, gloss(w))),
      h('span', { class: 'stw' }, meter, h('span', { class: 'st' + (st.due ? ' due' : '') }, st.text)),
    );
  };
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
    setKids(list, h('div', { class: 'rungsum' }, [1, 2, 3, 4, 5].map((r) => h('span', { class: 'rs' + (counts[r] ? ' has' : '') }, h('b', { class: 'num' }, String(counts[r])), h('span', null, RUNGS[r])))), words.slice(0, 400).map(rowFor));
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
