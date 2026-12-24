/*
 * Hanzi XP - 22-memory.js
 * From Memory (默, speaking/writing from memory, 40): nothing to recognise, everything produced.
 * Five words typed from their English, two written stroke by stroke with no outline, one sentence
 * said aloud before it is shown. A missed item comes back, at most twice.
 * Dare form: five words written blind, three lives.
 */
'use strict';

function memoryWords() {
  // Words worth producing: not grammar particles, weakest first.
  return studiedWords()
    .filter((w) => !isGrammarWord(w))
    .sort((a, b) => state.items[a.s].s - state.items[b.s].s || state.items[a.s].d - state.items[b.s].d);
}
function blindWritable() {
  return memoryWords().filter((w) => canWrite(w) && w.s.length <= 2);
}
// What a normal round holds: five words to type, two to write, one sentence to say. With only a
// handful of words studied the writing reuses the typed words, so day one has writing too.
function memoryPlan() {
  const typed = shuffle(memoryWords().slice(0, 10)).slice(0, 5);
  const wr = blindWritable();
  const other = wr.filter((w) => !typed.includes(w));
  const writes = shuffle((other.length >= 2 ? other : wr).slice(0, 8)).slice(0, 2);
  const s = pickSentences(1, { minTiles: 2, maxTiles: 6 })[0] || null;
  return { typed, writes, s };
}

defineActivity({
  key: 'memory',
  dare: 'five words written blind',
  log: {
    intro: 'Writing or speaking Chinese from memory, away from this app: no notes, nothing to copy from.',
    chips: [
      { v: 'hand', label: 'Wrote by hand' },
      { v: 'spoke', label: 'Spoke without notes' },
      { v: 'msg', label: 'Wrote a message' },
    ],
  },
  ready(o) {
    const n = memoryWords().length;
    if (o.dare) return blindWritable().length >= 5 ? { ok: true, line: '5 words written blind' } : { ok: false, line: 'Needs five studied words you can write' };
    if (n < 5) return { ok: false, line: n ? 'Opens at five studied words. You have ' + n + '.' : 'Opens after your first words in Guess First' };
    const p = memoryPlan();
    return { ok: true, line: p.typed.length + p.writes.length + (p.s ? 1 : 0) + ' from memory · about 5 min', mins: 5 };
  },
  play(run) {
    const items = [];
    if (run.dare) {
      for (const w of shuffle(blindWritable().slice(0, 12)).slice(0, 5)) items.push({ k: 'write', w });
    } else {
      const p = memoryPlan();
      for (const w of p.typed) items.push({ k: 'type', w });
      for (const w of p.writes) items.push({ k: 'write', w });
      if (p.s) items.push({ k: 'say', s: p.s });
    }
    const queue = items.slice();
    const back = new Map();
    let clean = 0;
    run.total(items.length);
    const settle = (item, ok, info, fb) => {
      const first = !back.has(item);
      if (ok) {
        run.hit();
        if (first) clean++;
        run.advance();
      } else {
        const alive = run.miss(item.w || null, info);
        if (!alive) return;
        const n = back.get(item) || 0;
        if (n < 2 && !run.dare) {
          back.set(item, n + 1);
          queue.push(item);
        } else run.advance();
      }
      run.feedback(Object.assign({ ok, next }, fb));
    };
    const head = (w) => h('div', { class: 'face' }, h('div', { class: 'bigword' }, h('span', { class: 'en' }, w.m.slice(0, 2).join('; ')), w.cl ? h('span', { class: 'muted small' }, 'measure word ' + w.cl) : null));
    const next = () => {
      if (!queue.length) {
        return run.finish({ lines: [clean + ' of ' + items.length + ' right first time, with nothing to copy from.'] });
      }
      const item = queue.shift();
      if (item.k === 'type') {
        const w = item.w;
        run.show(() => [h('div', { class: 'q' }, 'Type it in Chinese.'), head(w), askType(run, w, { onDone: (r) => settle(item, r.ok, { mode: 'type', given: r.given }, { word: w, detail: !r.ok && r.given ? 'You answered ' + r.given + '.' : null }) })]);
      } else if (item.k === 'write') {
        const w = item.w;
        run.show(() => [
          h('div', { class: 'q' }, 'Write it. No outline to follow.'),
          h('div', { class: 'face' }, h('div', { class: 'bigword' }, h('span', { class: 'en' }, w.m.slice(0, 2).join('; ')), h('span', { class: 'py' }, pyText(w.y)))),
          strokeWrite(run, w, {
            onDone: (r) => settle(item, r.ok !== false, { mode: 'write', given: '' }, { ok: r.ok, word: w, title: r.ok === true ? 'Written from memory' : r.ok === 'almost' ? 'Written, with slips' : 'Needed to be shown', detail: plural(r.mistakes, 'stroke slip') + '.' }),
            onUnavailable: () => {
              run.advance();
              next();
            },
          }),
        ]);
      } else {
        const s = item.s;
        useSentences([s]);
        run.asks(s.zh);
        run.show(h('div', { class: 'q' }, 'Say this in Chinese, out loud.'), h('div', { class: 'face' }, h('div', { class: 'bigword' }, h('span', { class: 'en' }, s.en))), h('div', { class: 'hint' }, 'Say the whole sentence before you look.'));
        run.button('I said it. Show me.', () => {
          run.show(
            h('div', { class: 'q' }, 'Did you say this?'),
            h('div', { class: 'face stack' }, h('div', { class: 'row' }, h('div', { class: 'grow' }, sentenceEl(s, { noInfo: true })), speakBtn(s.zh)), h('div', { class: 'muted' }, s.py), h('div', null, s.en)),
            h('div', { class: 'honest' }, 'The game cannot hear you. Mark it honestly: a miss here just brings it back.'),
          );
          audio.speak(s.zh);
          run.bottom(
            h(
              'div',
              { class: 'row' },
              h('button', { class: 'btn grow', type: 'button', onclick: () => settle(item, false, {}, { title: 'Back it comes', sent: s }) }, 'Not quite'),
              h('button', { class: 'btn primary grow', type: 'button', onclick: () => settle(item, true, {}, { title: 'Said from memory', sent: s }) }, 'Yes, I said that'),
            ),
          );
        });
      }
    };
    next();
  },
});
