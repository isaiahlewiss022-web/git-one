/*
 * Hanzi XP - 20-predict.js
 * Guess First (猜, predict-then-check, 20): the only place new words come from.
 * For each new word the player guesses the meaning from its parts before seeing the answer, then
 * reads the full card. A closing check runs over all of them. Words join the review pile when the
 * round is finished, due ten minutes later.
 */
'use strict';

defineActivity({
  key: 'predict',
  ready() {
    const size = newRoundSize();
    if (!size) {
      if (Day.resting()) return { ok: false, line: 'Camp for the night. New words reopen ' + reopenText() + '.' };
      return { ok: false, line: 'No new words left to learn.' };
    }
    const backlog = size < NEW_PER_ROUND && dueTomorrow() > BACKLOG;
    return { ok: true, line: plural(size, 'new word') + ' · about ' + Math.max(1, Math.round(size * 0.6)) + ' min' + (backlog ? ' · fewer while reviews pile up' : ''), mins: size };
  },
  play(run) {
    const words = newWords(newRoundSize());
    const known = new Set();
    const guessed = new Map();
    run.total(words.length * 2);

    const guess = (i) => {
      const w = words[i];
      let sure = false;
      const sureBtn = h('button', { class: 'chip', type: 'button', 'aria-pressed': 'false' }, 'I know this one already');
      sureBtn.addEventListener('click', () => {
        sure = !sure;
        sureBtn.setAttribute('aria-pressed', String(sure));
      });
      const ex = exampleFor(w);
      const clue = partsEl(w, { noSound: true, rows: true });
      run.show(
        h('div', { class: 'q' }, 'New word. What do you think it means?'),
        h(
          'div',
          { class: 'face stack wordcard guess' },
          h('div', { class: 'bigword' + (w.s.length > 2 ? ' long' : '') }, chopEl(w), glyphEl(w), h('span', { class: 'muted small' }, posText(w))),
          clue,
        ),
        pickOne(run, {
          options: meaningOptions(w, 3),
          answer: w.s,
          free: true, // a guess at a word not taught yet says nothing about how the player is doing
          onDone: (ok) => {
            run.touch();
            guessed.set(w.s, ok);
            if (ok && sure) known.add(w.s);
            if (ok) run.hit();
            else audio.sfx('tick');
            run.later(() => reveal(i, ok), 500);
          },
        }),
        h('div', { class: 'chips' }, sureBtn),
        // The word in use, and why to guess: under the answers, so the answers are in reach at once.
        ex && ex.zh !== w.s ? h('div', { class: 'seenin' }, h('span', { class: 'label' }, 'Seen in'), h('span', { class: 'hz', lang: 'zh-CN' }, ex.zh)) : null,
        h('div', { class: 'hint' }, 'A guess costs nothing. Guessing before you look is what makes the answer stick.'),
      );
    };
    const reveal = (i, ok) => {
      const w = words[i];
      run.advance();
      run.show(h('div', { class: 'q' }, ok ? 'Good guess. Here is the whole word.' : 'Not this time. Here is the word.'), wordCard(w), h('div', { class: 'hint' }, 'Say it aloud once before you go on.'));
      audio.speak(w.s);
      run.button(i + 1 < words.length ? 'Next word' : 'Check all ' + words.length, () => (i + 1 < words.length ? guess(i + 1) : check(shuffle(words.slice()), new Set())));
    };
    // The closing check: see the word, pick the meaning. A miss comes back once at the end.
    const check = (queue, again) => {
      if (!queue.length) return bank();
      const w = queue[0];
      run.show(
        h('div', { class: 'q' }, 'Which meaning?'),
        h('div', { class: 'face' }, h('div', { class: 'bigword' + (w.s.length > 2 ? ' long' : '') }, h('span', { class: 'hz', lang: 'zh-CN' }, w.s), speakBtn(w.s))),
        pickOne(run, {
          options: meaningOptions(w, 2),
          answer: w.s,
          onDone: (ok) => {
            const rest = queue.slice(1);
            if (ok) {
              run.hit();
              run.advance();
            } else {
              run.flub();
              if (!again.has(w.s)) {
                again.add(w.s);
                rest.push(w);
              } else run.advance();
            }
            run.feedback({ ok, word: w, next: () => check(rest, again) });
          },
        }),
      );
      audio.speak(w.s);
    };
    const bank = () => {
      for (const w of words) introduce(w, known.has(w.s));
      flushLocal();
      const right = [...guessed.values()].filter(Boolean).length;
      const lines = [plural(words.length, 'new word') + ' in your pile. You guessed ' + right + ' of ' + words.length + ' before looking.'];
      if (known.size) lines.push(plural(known.size, 'word') + ' you already knew ' + (known.size === 1 ? 'starts' : 'start') + ' higher up, at Recall.');
      lines.push('First review in 10 minutes, in Reviews.');
      run.finish({ lines });
    };
    guess(0);
  },
});
