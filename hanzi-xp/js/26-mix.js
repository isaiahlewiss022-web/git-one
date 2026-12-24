/*
 * Hanzi XP - 26-mix.js
 * Mix (混, mixed-skill session, 20): reading, listening and building in one short round.
 * Three boards of five pairs (characters to meaning, sound to characters, sound to meaning),
 * then two sentences to build. Words that slipped recently are dealt first. Every word on a
 * board is one the player has studied, no two of them can be confused, and the round ends.
 * Dare form: every board is sound only.
 */
'use strict';

// Can this word be heard on this phone (a recording of it, or a Chinese voice)?
const heard = (w) => audio.can(w.s);
function mixBoards(dare) {
  if (dare) return [['sound', 'en'], ['sound', 'hz'], ['sound', 'en']];
  return audio.available ? [['hz', 'en'], ['sound', 'hz'], ['sound', 'en']] : [['hz', 'en'], ['en', 'hz'], ['hz', 'en']];
}
const BOARD_TITLE = { 'hz,en': 'Match each word to its meaning.', 'sound,hz': 'Listen, then find the word.', 'sound,en': 'Listen, then find the meaning.', 'en,hz': 'Match each meaning to its word.' };

defineActivity({
  key: 'mix',
  dare: 'sound-only boards',
  log: {
    intro: 'A session that mixed skills: a class, a textbook unit, or a tutor hour with reading, listening and speaking together.',
    chips: [
      { v: 'class', label: 'A class or lesson' },
      { v: 'book', label: 'A textbook unit' },
      { v: 'app', label: 'Another course' },
    ],
  },
  ready(o) {
    const n = boardWords(5).length;
    // the Dare is all by ear: it needs five words the phone can actually say
    if (o.dare && (!audio.available || boardWords(5, [], [], heard).length < 5)) return { ok: false, line: n < 5 ? 'Opens at five studied words' : 'Needs a Chinese voice. See Settings.' };
    if (n < 5) return { ok: false, line: 'Opens at five studied words' + (studiedCount() ? '. You have ' + studiedCount() + '.' : '') };
    return { ok: true, line: '3 boards and 2 sentences · about 4 min', mins: 4 };
  },
  play(run) {
    const kinds = mixBoards(run.dare);
    // Slipped words and words in the mistakes book are dealt first.
    const slipped = studiedWords().filter((w) => state.items[w.s].sd != null || Book.has(w));
    const used = [];
    const avoid = () => (studiedCount() >= 15 ? used : []);
    const boards = kinds.map((k, i) => {
      const prefer = i === 0 ? shuffle(slipped) : [];
      let words;
      if (k.includes('sound')) {
        // A sound tile for a word with no recording, on a phone with no Chinese voice, is silent:
        // sound boards take only words that can be heard.
        words = boardWords(5, prefer, avoid(), heard);
        if (words.length < 5) words = boardWords(5, prefer, [], heard);
        if (words.length < 5) {
          k = k[1] === 'hz' ? ['en', 'hz'] : ['hz', 'en'];
          words = boardWords(5, prefer, avoid());
        }
      } else words = boardWords(5, prefer, avoid());
      used.push(...words);
      return { kinds: k, words };
    });
    const sents = pickSentences(2, { minTiles: 3, maxTiles: 7 });
    useSentences(sents);
    let misses = 0,
      built = 0;
    run.total(boards.length + sents.length);
    const board = (i) => {
      if (i >= boards.length) return build(0);
      const b = boards[i];
      run.show(
        h('div', { class: 'q' }, BOARD_TITLE[b.kinds.join(',')]),
        matchBoard(run, shuffle(b.words), {
          kinds: b.kinds,
          hint: b.kinds[0] === 'sound' ? 'Tap a speaker, then its match.' : 'Tap one tile on each side.',
          onMiss: (a) => {
            misses++;
            return run.miss(a, { book: false });
          },
          onDone: () => {
            run.advance();
            board(i + 1);
          },
        }),
      );
    };
    const build = (j) => {
      if (j >= sents.length) return run.finish({ lines: [plural(misses, 'wrong pair') + ' across ' + plural(boards.length, 'board') + '.' + (sents.length ? ' ' + built + ' of ' + sents.length + ' sentences built.' : '')] });
      const s = sents[j];
      run.show(() => [
        h('div', { class: 'q' }, 'Build the sentence.'),
        h('div', { class: 'face' }, h('div', { class: 'bigword' }, h('span', { class: 'en' }, s.en))),
        buildSentence(run, s, {
          decoys: sentenceDecoys(s, 2),
          onDone: (r) => {
            if (r.ok) {
              built++;
              run.hit();
            } else if (!run.miss(s, { given: r.given })) return;
            run.advance();
            run.feedback({ ok: r.ok, sent: s, next: () => build(j + 1) });
          },
        }),
      ]);
    };
    board(0);
  },
});
