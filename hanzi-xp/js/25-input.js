/*
 * Hanzi XP - 25-input.js
 * Listen & Read (听, comprehensible input, 25): eight sentences made only of words already
 * studied. Each is heard first, then the player says what it meant, then reads it.
 * On its own this is passive, so a day with nothing else counts at half.
 * Dare form: the text is never shown.
 */
'use strict';

function inputSentences(n) {
  return pickSentences(n, { minTiles: 2, maxTiles: 9, filter: (s) => audio.can(s.zh) });
}

defineActivity({
  key: 'input',
  dare: 'the text is never shown',
  log: {
    intro: 'Listening to or reading Chinese at your level for ten minutes or more: a graded reader, a learner podcast, a show with Chinese subtitles.',
    q: 'How much did you follow?',
    chips: [
      { v: 'most', label: 'Most of it', short: 'understood most' },
      { v: 'half', label: 'About half', short: 'understood about half' },
      { v: 'little', label: 'Less than half', pay: false, why: 'Under half is too hard to learn from, so it does not count. Find something easier and it will.' },
    ],
  },
  ready() {
    if (!audio.available) return { ok: false, line: 'Needs a Chinese voice. See Settings.' };
    const n = inputSentences(8).length;
    if (n < 4) return { ok: false, line: 'Opens when you can read four sentences. Learn more words.' };
    return { ok: true, line: plural(n, 'sentence') + ' you can follow · about 3 min', mins: 3 };
  },
  play(run) {
    const sents = inputSentences(8);
    useSentences(sents);
    const queue = sents.slice();
    const back = new Set();
    let first = 0;
    run.total(sents.length);
    const next = () => {
      if (!queue.length) {
        const lines = [first + ' of ' + sents.length + ' understood on the first hearing.'];
        if (!run.dare && !run.practice && XP.isPassive(Object.assign({}, dayOf(), { done: Object.assign({ input: { t: 0 } }, dayOf().done) }))) lines.push('Listening alone counts at half. Any active task today brings the full score back.');
        return run.finish({ lines });
      }
      const s = queue.shift();
      const spk = speakBtn(s.zh, { big: true, label: 'Play again' });
      const textBox = h('div');
      const showText = () => setKids(textBox, h('div', { class: 'face stack fade' }, sentenceEl(s), h('div', { class: 'muted' }, s.py)));
      const peek = run.dare ? null : h('button', { class: 'link', type: 'button', onclick: () => { showText(); peek.remove(); } }, 'Show the text');
      run.show(
        h('div', { class: 'q' }, 'Listen. What does it mean?'),
        h('div', { class: 'center', style: 'padding:6px 0' }, spk),
        textBox,
        peek ? h('div', { class: 'center' }, peek) : null,
        pickOne(run, {
          options: englishOptions(s, 2),
          answer: s.zh,
          onDone: (ok) => {
            if (peek) peek.remove();
            if (!run.dare) showText();
            if (ok) {
              run.hit();
              if (!back.has(s)) first++;
              run.advance();
            } else {
              if (!run.miss(null)) return;
              if (!back.has(s) && !run.dare) {
                back.add(s);
                queue.push(s);
              } else run.advance();
            }
            run.feedback({ ok, title: ok ? 'Understood' : 'It meant', detail: s.en, next });
          },
        }),
      );
      run.later(() => audio.speak(s.zh), 300);
    };
    next();
  },
});
