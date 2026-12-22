/*
 * Hanzi XP - 24-fix.js
 * Fix It (改, got corrected and redid it, 30): the mistakes book.
 * Wrong answers from other rounds land in the book. Here the player first reads each correction
 * next to what they answered, then produces every one again from scratch. An entry leaves the
 * book after correct redos on two different days.
 * Dare form: no corrections first. Redo them cold.
 */
'use strict';

const FIX_MIN = 3;
const FIX_MAX = 6;

defineActivity({
  key: 'fix',
  dare: 'redo them cold, no corrections first',
  log: {
    intro: 'A person corrected your Chinese (a teacher, a friend, a language partner) and you said or wrote it again the right way.',
    chips: [
      { v: 'spoken', label: 'Corrected while speaking' },
      { v: 'written', label: 'Corrected writing' },
      { v: 'tutor', label: 'In a lesson' },
    ],
  },
  ready() {
    const n = Book.todo().length;
    const all = state.book.length;
    if (n < FIX_MIN) {
      if (all >= FIX_MIN) return { ok: false, line: 'Fixed for today. They come back tomorrow to make sure.' };
      return { ok: false, line: all ? all + ' in the mistakes book. Opens at ' + FIX_MIN + '.' : 'Empty. Mistakes from other rounds land here.' };
    }
    return { ok: true, line: plural(Math.min(n, FIX_MAX), 'mistake') + ' to put right · about 3 min', mins: 3 };
  },
  play(run) {
    const entries = Book.todo().slice(0, FIX_MAX);
    const target = (e) => (e.k === 'word' ? BY.get(e.w) : SENT_KEY.get(e.zh));
    const live = entries.filter((e) => target(e));
    let fixed = 0,
      cleared = 0;
    // Correct redos are written to the book only when the round is finished, so leaving half-way
    // cannot close Fix It for the day without paying it.
    const redone = [];
    run.total(live.length * (run.dare ? 1 : 2));

    const correction = (i) => {
      if (i >= live.length) return redo(shuffle(live.slice()));
      const e = live[i];
      const t = target(e);
      const yours = e.given ? h('div', { class: 'fb bad' }, h('div', { class: 'grow' }, h('div', { class: 't' }, 'You answered'), h('div', { class: 'hz', lang: 'zh-CN' }, e.given))) : h('div', { class: 'fb bad' }, h('div', { class: 'grow' }, h('div', { class: 't' }, e.mode === 'write' ? 'You needed to be shown the strokes' : 'You did not know this one')));
      const right = e.k === 'word' ? wordCard(t) : h('div', { class: 'face stack' }, h('div', { class: 'row' }, h('div', { class: 'grow' }, sentenceEl(t)), speakBtn(t.zh)), h('div', { class: 'muted' }, t.py), h('div', null, t.en));
      run.show(h('div', { class: 'q' }, 'Correction ' + (i + 1) + ' of ' + live.length), yours, h('div', { class: 'label' }, 'It should be'), right, h('div', { class: 'hint' }, 'Say the right one aloud. You will produce it again in a moment.'));
      audio.speak(e.k === 'word' ? t.s : t.zh);
      run.button(i + 1 < live.length ? 'Next correction' : 'Now redo them', () => {
        run.touch();
        run.advance();
        correction(i + 1);
      });
    };
    const redo = (queue) => {
      if (!queue.length) {
        for (const x of redone) if (Book.fix(x)) cleared++;
        const lines = [fixed + ' of ' + live.length + ' put right.'];
        if (cleared) lines.push(plural(cleared, 'mistake') + ' cleared for good.');
        if (fixed - cleared > 0) lines.push('The rest come back tomorrow, to check they stayed fixed.');
        return run.finish({ lines });
      }
      const e = queue[0];
      const t = target(e);
      const done = (ok, given) => {
        if (ok) {
          fixed++;
          redone.push(e);
          run.hit();
        } else if (!run.miss(t, { mode: e.mode, given })) return;
        run.advance();
        run.feedback(Object.assign({ ok, next: () => redo(queue.slice(1)) }, e.k === 'word' ? { word: t } : { sent: t }, ok ? { title: 'Fixed' } : { title: 'Still wrong', detail: 'It stays in the book.' }));
      };
      if (e.k === 'sent') {
        run.show(() => [h('div', { class: 'q' }, 'Build it again.'), h('div', { class: 'face' }, h('div', { class: 'bigword' }, h('span', { class: 'en' }, t.en))), buildSentence(run, t, { decoys: sentenceDecoys(t, 2), onDone: (r) => done(r.ok, r.given) })]);
      } else if (e.mode === 'write' && canWrite(t) && t.s.length <= 2) {
        run.show(() => [
          h('div', { class: 'q' }, 'Write it again, from memory.'),
          h('div', { class: 'face' }, h('div', { class: 'bigword' }, h('span', { class: 'en' }, gloss(t)), h('span', { class: 'py' }, pyText(t.y)))),
          strokeWrite(run, t, { onDone: (r) => done(r.ok !== false, ''), onUnavailable: () => done(true, '') }),
        ]);
      } else {
        const prompt = isGrammarWord(t) ? [h('span', { class: 'py' }, pyText(t.y)), h('span', { class: 'en' }, gloss(t)), speakBtn(t.s)] : [h('span', { class: 'en' }, t.m.slice(0, 2).join('; '))];
        run.show(() => [h('div', { class: 'q' }, 'Type it again, in Chinese.'), h('div', { class: 'face' }, h('div', { class: 'bigword' }, prompt)), askType(run, t, { onDone: (r) => done(r.ok, r.given) })]);
      }
    };
    if (!live.length) return run.finish({ nopay: true, title: 'Nothing to fix', lines: ['The mistakes book is empty.'] });
    run.dare ? redo(shuffle(live.slice())) : correction(0);
  },
});
