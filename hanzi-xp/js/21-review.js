/*
 * Hanzi XP - 21-review.js
 * Reviews (复, SRS reviews cleared, 35): every due word gets the card its rung calls for.
 * This is the only place a word moves up or down the ladder. Each card is graded the moment it is
 * answered, so leaving early loses nothing. It pays when the pile is empty with at least five
 * reviews done today, or after thirty reviews when the pile is long.
 */
'use strict';

// One review card for `w`. Calls done({ok: true | 'almost' | false, given}) once.
function reviewCard(run, w, kind, done) {
  const big = (kids) => h('div', { class: 'face' }, h('div', { class: 'bigword' + (w.s.length > 2 ? ' long' : '') }, kids));
  const prompt = () => (isGrammarWord(w) ? [h('span', { class: 'py' }, pyText(w.y)), h('span', { class: 'en' }, gloss(w)), speakBtn(w.s)] : [h('span', { class: 'en' }, w.m.slice(0, 2).join('; ')), w.cl ? h('span', { class: 'muted small' }, 'measure word ' + w.cl) : null]);
  if (kind === 'meaning') {
    run.show(h('div', { class: 'q' }, 'What does it mean?'), big([h('span', { class: 'hz', lang: 'zh-CN' }, w.s)]), pickOne(run, { options: meaningOptions(w, 3), answer: w.s, onDone: (ok) => done({ ok }) }));
  } else if (kind === 'listen') {
    run.show(h('div', { class: 'q' }, 'Listen. Which word is it?'), h('div', { class: 'center', style: 'padding:14px 0' }, speakBtn(w.s, { big: true, label: 'Play again' })), pickOne(run, { options: hanziOptions(w, 3), answer: w.s, two: true, onDone: (ok) => done({ ok }) }));
    run.later(() => audio.speak(w.s), 250);
  } else if (kind === 'write') {
    const typeInstead = () => reviewCard(run, w, 'recall', done);
    run.show(() => [
      h('div', { class: 'q' }, 'Write it from memory.'),
      big([prompt(), isGrammarWord(w) ? null : h('span', { class: 'py' }, pyText(w.y))]),
      strokeWrite(run, w, { onDone: done, onUnavailable: typeInstead }),
    ]);
  } else {
    run.show(() => [h('div', { class: 'q' }, 'Type it in Chinese.'), big(prompt()), askType(run, w, { onDone: done })]);
  }
}

// Reviews is earned by the state of the pile, not by reaching the end of a round: leaving a
// round after the last card, or closing the app, must not lose the day's points.
function settleReviews() {
  if (Day.isDone('review') || !studiedCount()) return;
  const graded = dayOf().r || 0;
  if (graded >= REVIEW_CAP || (graded >= REVIEW_FLOOR && !dueWords().length)) Day.complete('review');
}

defineActivity({
  key: 'review',
  ready() {
    if (!studiedCount()) return { ok: false, line: 'Opens after your first words in Guess First' };
    const due = dueWords().length;
    const graded = dayOf().r || 0;
    if (!due) {
      const next = nextDueAt();
      return { ok: false, line: next ? 'Nothing due. Next word ' + fmtClock(next) : 'Nothing due' };
    }
    const short = graded + due < REVIEW_FLOOR;
    return { ok: true, line: due + ' due · about ' + Math.max(1, Math.round(Math.min(due, REVIEW_CAP) * 0.3)) + ' min' + (short ? ' · pays after ' + REVIEW_FLOOR + ' reviews in a day' : ''), mins: Math.round(due * 0.3) };
  },
  play(run) {
    const queue = dueWords().slice(0, REVIEW_CAP);
    const back = new Map(); // word -> times it came back in this round
    let good = 0,
      seen = 0,
      up = 0;
    run.total(queue.length);
    const end = () => {
      const graded = dayOf().r || 0;
      const left = dueWords().length;
      const paid = (left === 0 && graded >= REVIEW_FLOOR) || graded >= REVIEW_CAP;
      const lines = [good + ' of ' + seen + ' right first time.' + (up ? ' ' + plural(up, 'word') + ' moved up a rung.' : '')];
      if (left) lines.push(plural(left, 'word') + ' still due.' + (paid ? ' They can wait, or play again.' : ''));
      const next = nextDueAt();
      if (!left && next) lines.push('Next word comes due ' + fmtClock(next) + '.');
      if (!paid && !Day.isDone('review')) {
        lines.push(left ? 'Reviews pays when the pile is empty.' : 'Reviews pays once you have done ' + REVIEW_FLOOR + ' in a day. You have done ' + graded + '.');
        return run.finish({ nopay: true, title: 'Pile worked through', lines });
      }
      run.finish({ lines });
    };
    const next = () => {
      if (!queue.length) return end();
      const w = queue.shift();
      const first = !back.has(w.s);
      const before = state.items[w.s] ? state.items[w.s].s : 0;
      reviewCard(run, w, cardKind(w), (res) => {
        const outcome = res.ok === true ? 'good' : res.ok === 'almost' ? 'almost' : 'again';
        // Only the first answer of the round is graded; a card that comes back is just practice.
        if (first) grade(w, outcome);
        if (first) {
          seen++;
          if (outcome === 'good') good++;
          run.advance();
        }
        if (outcome === 'good') {
          run.hit();
          if (state.items[w.s].s > before) up++;
        } else {
          run.touch();
          if (outcome === 'almost') audio.sfx('tick');
          else run.flub();
          const n = back.get(w.s) || 0;
          if (n < 2) {
            back.set(w.s, n + 1);
            queue.splice(Math.min(queue.length, 3), 0, w);
          }
        }
        const it = state.items[w.s];
        const title = outcome === 'good' ? (it.s > before ? 'Right. Up to ' + RUNGS[it.s] : 'Right') : outcome === 'almost' ? 'Close' : 'Not yet';
        const detail = outcome === 'good' ? 'Next ' + fmtIn(it.d) : outcome === 'almost' ? 'Many stroke slips. It stays on this rung.' : (res.given ? 'You answered ' + res.given + '. ' : '') + 'It drops to ' + RUNGS[it.s] + ' and comes back soon.';
        run.feedback({ ok: res.ok, title, detail, word: w, next });
        if (outcome !== 'good') audio.speak(w.s);
      });
    };
    next();
  },
});
