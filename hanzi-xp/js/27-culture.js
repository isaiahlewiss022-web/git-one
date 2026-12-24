/*
 * Hanzi XP - 27-culture.js
 * Culture (文, culture learning, 15): one short card a day about how the language is lived:
 * manners, food, festivals, names, numbers. It opens with a recall question on yesterday's card,
 * then the reading, a line to say aloud, and two questions. A wrong answer reopens the card.
 */
'use strict';

const CULTURE = window.HX_CULTURE || [];
function cultureToday(practice) {
  if (!CULTURE.length) return null;
  // After today's card is finished the index has moved on; a practice round reads it again.
  // (A logged day did not move the index, so it reads the card that is still waiting.)
  const e = Day.entry('culture');
  const i = practice && e && e.via !== 'log' ? state.culture.i - 1 : state.culture.i;
  return CULTURE[((i % CULTURE.length) + CULTURE.length) % CULTURE.length];
}

defineActivity({
  key: 'culture',
  log: {
    intro: 'Learning about Chinese culture away from this app: a documentary, an article, a museum, a meal with someone who explained it.',
    chips: [
      { v: 'watch', label: 'Watched something' },
      { v: 'read', label: 'Read something' },
      { v: 'live', label: 'Learned it in person' },
    ],
  },
  ready() {
    const c = cultureToday(Day.isDone('culture'));
    if (!c) return { ok: false, line: 'No cards available' };
    return { ok: true, line: c.title + ' · about 2 min', mins: 2 };
  },
  play(run) {
    const card = cultureToday(run.practice);
    const prev = !run.practice && state.culture.last ? CULTURE.find((c) => c.id === state.culture.last) : null;
    const recall = prev && prev.id !== card.id && prev.recall ? prev.recall : null;
    let right = 0;
    run.total(3 + (recall ? 1 : 0));
    const opts = (q) => shuffle(q.a.map((label, i) => ({ value: i, label })));

    const reading = (again, then) => {
      run.show(
        h('div', { class: 'label' }, again ? 'Read it once more' : 'Today’s card'),
        h('h2', null, card.title),
        h('p', { style: 'font-size:17px;line-height:1.55' }, card.body),
        h(
          'div',
          { class: 'face stack' },
          card.terms.map((t) => h('div', { class: 'row' }, h('span', { class: 'hz', lang: 'zh-CN', style: 'font-size:24px;min-width:64px' }, t.zh), h('span', { class: 'grow' }, h('span', { class: 'py' }, t.py), h('br'), t.en), speakBtn(t.zh))),
        ),
        again
          ? null
          : h('div', { class: 'panel stack tight' }, h('div', { class: 'label' }, 'Say it aloud'), h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', { class: 'hz', lang: 'zh-CN', style: 'font-size:22px' }, card.say.zh), h('div', { class: 'py' }, card.say.py), h('div', null, card.say.en)), speakBtn(card.say.zh))),
      );
      run.button(again ? 'Back to the question' : 'I read it. Ask me.', () => {
        run.touch();
        if (!again) run.advance();
        then();
      });
    };
    const ask = (q, label, onRight, canReopen, retry) => {
      run.show(
        h('div', { class: 'label' }, label),
        h('div', { class: 'q' }, q.q),
        pickOne(run, {
          options: opts(q),
          answer: 0,
          onDone: (ok) => {
            if (ok) {
              run.hit();
              if (!retry) right++;
              run.advance();
              return run.feedback({ ok: true, next: onRight });
            }
            run.flub();
            run.touch();
            if (canReopen) return run.feedback({ ok: false, title: 'Not quite', detail: 'Have another look at the card.', label: 'Reopen the card', next: () => reading(true, () => ask(q, label, onRight, false, true)) });
            run.advance();
            run.feedback({ ok: false, title: 'The answer', detail: q.a[0], next: onRight });
          },
        }),
      );
    };
    const finish = () => {
      if (!run.practice) {
        state.culture.i = (state.culture.i + 1) % Math.max(1, CULTURE.length);
        state.culture.last = card.id;
        save();
      }
      run.finish({ lines: [right + ' of ' + (2 + (recall ? 1 : 0)) + ' answered right first time.', 'Tomorrow starts with a question about this card.'] });
    };
    const questions = () => ask(card.q[0], 'Question 1 of 2', () => ask(card.q[1], 'Question 2 of 2', finish, true), true);
    const start = () => reading(false, questions);
    if (recall) ask(recall, 'From your last card: ' + prev.title, start, false);
    else start();
  },
});
