/*
 * Hanzi XP - 07-run.js
 * The round runner: the frame every activity plays inside.
 *
 * An activity registers itself once:
 *
 *   defineActivity({
 *     key: 'shadow',
 *     ready(opts)      -> {ok: true,  line: '5 sentences · about 4 min', mins: 4}
 *                       | {ok: false, line: 'Learn your first words in Guess First'}
 *                         opts.dare is true when the question is about the Dare form.
 *     play(run, opts)     build the round and drive it through the `run` handle below.
 *     dare: 'no text on any pass'   (only for activities with a Dare form: its one-line rule)
 *     log:  {...}                    (only for activities that can be logged from real life; see 13-log.js)
 *   });
 *
 * The handle:
 *   run.dare            true in the Dare form (three lives; run.lives counts down)
 *   run.practice        true when this activity already paid today (the round is unpaid practice)
 *   run.total(n)        how many steps the round has        run.step(n) / run.advance()  progress
 *   run.show(...kids)   replace the card; cleans up the previous card (timers, speech, writers).
 *                       Pass one function returning the kids when the card contains answer parts
 *                       (askType, strokeWrite, buildSentence, ringTimer): they must be built after
 *                       the old card has been cleaned up.
 *   run.bottom(...kids) fill the sticky bar under the card   run.button(label, fn, opts) -> button
 *   run.onLeave(fn)     cleanup for the current card
 *   run.later(fn, ms)   a timer that dies with the card
 *   run.say(text, o)    speak; a Promise of {ok, ms} that only resolves while this card is still up
 *   run.wait(ms)        a Promise that only resolves while this card is still up
 *   run.hit()           a right answer: a plucked note that climbs with the run of right answers,
 *                       sparks, a warmer valley. run.cheer(el) is the same for a smaller right move.
 *   run.flub()          how a miss looks and sounds (run.miss calls it; use it alone where a wrong
 *                       answer has no other cost)
 *   run.miss(target, info)  a wrong answer. target: a word, a sentence, or null. Pulls the word
 *                       forward, writes the mistakes book (info: {mode, given, book: false to skip
 *                       the book}), costs a life in the Dare. Returns false when the round is over.
 *   run.feedback({ok, title, detail, word, sent, next})   the strip after an answer plus Continue
 *   run.finish({lines}) the round is complete: pays the activity (once a day) and shows the result
 *
 * Rounds are short and are not resumed: leaving one discards it. Reviews lose nothing that way,
 * because each card is graded the moment it is answered.
 */
'use strict';

const ACTIVITY = {};
function defineActivity(def) {
  ACTIVITY[def.key] = def;
}
let RUN = null;

function startRound(key, opts) {
  opts = opts || {};
  const def = ACTIVITY[key];
  if (!def || RUN) return;
  const ready = def.ready({ dare: !!opts.dare });
  if (!ready.ok) return toast(ready.line);
  closeAllSheets();
  audio.stop();
  const a = XP.ACT[key];
  const run = {
    key,
    act: a,
    opts,
    dare: !!opts.dare,
    practice: Day.isDone(key) && !opts.dare,
    lives: opts.dare ? 3 : null,
    misses: 0,
    combo: 0, // right answers in a row: only for show (sound, glow), never for scoring
    alive: true,
    lost: false,
    touched: false,
    token: 0,
    _total: 0,
    _done: 0,
    _cleanups: [],
    card: h('div', { class: 'card' }),
  };
  RUN = run;

  // ---- the bar on top: leave, title, progress, lives ----
  const stepsEl = h('div', { class: 'steps', 'aria-hidden': 'true' });
  const countEl = h('span', { class: 'count' });
  const livesEl = h('span', { class: 'lives', hidden: !run.dare });
  const comboEl = h('span', { class: 'combo', hidden: true, 'aria-hidden': 'true' });
  // Progress is a string of small lanterns, one for each step; a long round gets a line of light.
  let shownDone = 0;
  const paintBar = () => {
    const n = run._total;
    if (n > 0 && n <= 12) {
      stepsEl.className = 'steps';
      stepsEl.style.setProperty('--n', n);
      setKids(stepsEl, Array.from({ length: n }, (_, i) => h('i', { class: i < run._done ? 'on' + (i >= shownDone ? ' just' : '') : '' })));
      countEl.textContent = '';
    } else {
      stepsEl.className = 'steps long';
      setKids(stepsEl, n ? h('b', { style: 'transform:scaleX(' + clamp(run._done / n, 0, 1).toFixed(3) + ')' }) : null);
      countEl.textContent = n ? Math.min(run._done + 1, n) + ' / ' + n : '';
    }
    shownDone = run._done;
    if (run.dare) {
      setKids(livesEl, [0, 1, 2].map((i) => h('span', { class: 'ico' + (i < run.lives ? '' : ' gone'), html: ICON.heart })));
      livesEl.setAttribute('aria-label', run.lives + ' lives left');
    }
  };
  setKids(
    topEl,
    h(
      'div',
      { class: 'runbar' },
      h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Leave this round', html: ICON.close, onclick: () => run.quit() }),
      // In the Dare the bar also carries three hearts, so the title is short: the red 敢 seal says it.
      run.dare ? h('span', { class: 'title indare', 'aria-label': a.name + ', Dare' }, h('span', { class: 'hz', lang: 'zh-CN', 'aria-hidden': 'true' }, a.tag), h('span', { class: 'dareseal', lang: 'zh-CN', 'aria-hidden': 'true' }, '敢'), 'Dare') : h('span', { class: 'title' }, h('span', { class: 'hz', lang: 'zh-CN' }, a.tag), a.name),
      stepsEl,
      countEl,
      comboEl,
      livesEl,
    ),
  );
  setKids(screenEl, run.card);
  setKids(bottomEl);
  paintBar();
  World.mode('round');
  enterScreen();
  // The run of right answers: a small seal in the bar, a warmer valley, a higher note.
  const paintCombo = (bump) => {
    comboEl.hidden = run.combo < 2;
    comboEl.textContent = '×' + run.combo;
    comboEl.style.setProperty('--k', Math.min(run.combo, 8));
    if (bump && run.combo >= 2) {
      comboEl.classList.remove('bump');
      void comboEl.offsetWidth;
      comboEl.classList.add('bump');
      // a run of five, and of eight, is worth a small burst of its own
      if (run.combo === 5 || run.combo === 8) sparks(comboEl, { n: 12, reach: 0.8 });
    }
    World.warm(run.combo);
  };

  run._leave = () => {
    const fns = run._cleanups;
    run._cleanups = [];
    for (const fn of fns) {
      try {
        fn();
      } catch (e) {}
    }
    audio.stop();
  };
  run.total = (n) => {
    run._total = Math.max(0, n | 0);
    paintBar();
  };
  run.step = (n) => {
    run._done = Math.max(0, n | 0);
    paintBar();
  };
  run.advance = () => run.step(run._done + 1);
  run.show = (...kids) => {
    if (!run.alive) return;
    if (run.lost) return lostCard();
    run.token++;
    run._leave();
    run._asking = false;
    setKids(bottomEl);
    // A card given as a function is built now, after the old card is gone, so the timers,
    // buttons and cleanups its parts set up belong to the new card.
    if (kids.length === 1 && typeof kids[0] === 'function') kids = [kids[0]()];
    setKids(run.card, ...kids);
    run.card.classList.remove('fade');
    void run.card.offsetWidth;
    run.card.classList.add('fade');
    screenEl.scrollTop = 0;
  };
  run.bottom = (...kids) => {
    if (!run.alive) return;
    run._asking = false; // a "Leave?" prompt that was showing is gone with the old bar
    setKids(bottomEl, ...kids);
  };
  run.button = (label, fn, o) => {
    o = o || {};
    const b = h('button', { class: 'btn wide' + (o.secondary ? '' : ' primary'), type: 'button', disabled: !!o.disabled }, label);
    b.addEventListener('click', () => {
      if (run.alive && !b.disabled) fn(b);
    });
    if (!o.keep) run.bottom(b);
    return b;
  };
  run.onLeave = (fn) => run._cleanups.push(fn);
  run.later = (fn, ms) => {
    const my = run.token;
    const t = setTimeout(() => {
      if (run.alive && run.token === my) fn();
    }, ms);
    run.onLeave(() => clearTimeout(t));
    return t;
  };
  run.wait = (ms) => new Promise((res) => run.later(res, ms));
  run.say = (text, o) => {
    const my = run.token;
    return new Promise((res) => {
      audio.speak(
        text,
        Object.assign({}, o, {
          onend: (r) => {
            if (run.alive && run.token === my) res(r);
          },
        }),
      );
    });
  };
  // The first answer of a Dare spends today's attempt: from here on, leaving means losing it.
  run.touch = () => {
    if (run.touched) return;
    run.touched = true;
    if (run.dare) {
      dayRec().dare = { key, state: 'lost' };
      flushLocal();
    }
  };
  run.hit = () => {
    run.touch();
    run.combo++;
    audio.pluck(run.combo);
    audio.haptic('good');
    paintCombo(true);
    const at = screenEl.querySelector('.opt.right, .tray.right') || screenEl.querySelector('.typebox, .tzg, .ring') || document.querySelector('.runbar .title');
    if (at.classList.contains('typebox') || at.classList.contains('tzg')) at.classList.add('glow');
    sparks(at, { n: 10 + Math.min(run.combo, 6) * 2, reach: 1 + Math.min(run.combo, 6) * 0.06 });
  };
  // A right move that is not a whole answer (a pair matched on a board): the same small reward.
  run.cheer = (el) => {
    run.combo++;
    audio.pluck(run.combo);
    paintCombo(true);
    sparks(el, { n: 8 });
  };
  // What a miss looks and sounds like: a low note, the lantern light flickers, the answer shakes.
  // Only for show; run.miss() is the one that counts.
  run.flub = () => {
    run.combo = 0;
    paintCombo(false);
    audio.sfx('low');
    World.flicker();
    stepsEl.classList.remove('flick');
    void stepsEl.offsetWidth;
    stepsEl.classList.add('flick');
    const at = screenEl.querySelector('.typebox, .tzg');
    if (at && !screenEl.querySelector('.opt.wrong, .tray.wrong')) {
      at.classList.remove('shake');
      void at.offsetWidth;
      at.classList.add('shake');
    }
  };
  run.miss = (target, info) => {
    run.touch();
    run.misses++;
    info = Object.assign({ src: key }, info || {});
    if (target && target.zh) missSentence(target, info);
    else if (target && target.s) missWord(target, info);
    run.flub();
    audio.haptic('bad');
    if (run.dare && !run.lost) {
      run.lives--;
      paintBar();
      if (run.lives <= 0) {
        run.lost = true;
        const my = run.token;
        setTimeout(() => {
          if (run.alive && run.lost && run.token === my) lostCard();
        }, 1400);
      }
    }
    return !run.lost;
  };
  run.feedback = (f) => {
    run.touch();
    const cls = f.ok === true ? '' : f.ok === 'almost' ? ' almost' : ' bad';
    const body = h('div', { class: 'grow' }, h('div', { class: 't' }, f.title || (f.ok === true ? 'Correct' : 'Not quite')), f.detail ? h('div', { class: 'd' }, f.detail) : null);
    let spk = null;
    if (f.word) {
      body.append(h('div', { style: 'margin-top:6px' }, h('span', { class: 'hz', lang: 'zh-CN' }, f.word.s), ' ', pyEl(f.word.y), h('div', { class: 'd' }, gloss(f.word))));
      spk = speakBtn(f.word.s);
    } else if (f.sent) {
      body.append(h('div', { style: 'margin-top:6px' }, h('div', { class: 'hz', lang: 'zh-CN' }, f.sent.zh), h('div', { class: 'd' }, f.sent.py), h('div', null, f.sent.en)));
      spk = speakBtn(f.sent.zh);
    }
    const mark = h('span', { class: 'mark', lang: 'zh-CN', 'aria-hidden': 'true' }, f.ok === true ? '对' : f.ok === 'almost' ? '近' : '错');
    const el = h('div', { class: 'fb fade' + cls, role: 'status' }, mark, body, spk);
    run.card.append(el);
    const btn = run.button(f.label || 'Continue', () => f.next && f.next());
    requestAnimationFrame(() => {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      if (!f.noFocus) btn.focus({ preventScroll: true });
    });
    return el;
  };

  const resultCard = (stampCls, stampChar, big, title, lines, params) => {
    run.token++;
    run._leave();
    const won = run.dare && !run.lost;
    const bigEl = big != null ? h('div', { class: 'big num' }, plus(big)) : null;
    setKids(
      run.card,
      h(
        'div',
        { class: 'result stack' + (big != null ? ' paid' : '') },
        run.lost ? null : risingLanterns(big != null ? 11 : 5),
        h('div', { class: 'stampwrap' }, h('div', { class: 'stampbox ' + stampCls, lang: 'zh-CN', 'aria-hidden': 'true' }, stampChar)),
        bigEl,
        h('h2', null, title),
        h('div', { class: 'lines stack tight' }, (lines || []).map((l) => h('p', { class: 'muted' }, l))),
      ),
    );
    run.card.classList.remove('fade');
    // The seal comes down first; the points count up once it has landed.
    if (bigEl) {
      bigEl.textContent = plus(0);
      setTimeout(() => bigEl.isConnected && countUp(bigEl, 0, big, 800, plus), 380);
      setTimeout(() => bigEl.isConnected && sparks(bigEl, { n: 18, reach: 1.5 }), 1200);
    }
    setTimeout(() => run.card.isConnected && audio.sfx('stamp'), 240);
    if (won) setTimeout(() => run.card.isConnected && fireworks(), 500);
    // the valley comes out from behind its veil for the result
    World.mode('result');
    World.warm(big != null ? 6 : 0);
    comboEl.hidden = true;
    screenEl.scrollTop = 0;
    setKids(bottomEl, h('button', { class: 'btn primary wide', type: 'button', onclick: () => endRound(params) }, 'Back to the table'));
    const b = bottomEl.querySelector('button');
    if (b) b.focus({ preventScroll: true });
  };
  const lostCard = () => {
    if (!run.alive || run._ended) return;
    run._ended = true;
    resultCard('', '敢', null, 'Dare lost', ['Three misses. No points were lost.', a.name + ' is still open to play the normal way.', 'A new Dare comes tomorrow.'], null);
  };
  run.finish = (sum) => {
    if (!run.alive || run._ended) return;
    if (run.lost) return lostCard();
    run._ended = true;
    sum = sum || {};
    const before = Day.score();
    const wasDone = Day.isDone(key);
    if (run.dare) dayRec().dare = { key, state: 'won' };
    // sum.nopay: the round ended without meeting what the activity asks for (too few reviews).
    if (!wasDone && !sum.nopay) Day.complete(key, { via: run.dare ? 'dare' : 'play' });
    if (run.dare) Day.uncomfortable('dare');
    flushLocal();
    const after = Day.score();
    const gain = after.total - before.total;
    audio.sfx(gain > 0 ? 'chord' : 'good');
    audio.haptic('good');
    const lines = (sum.lines || []).slice();
    let title;
    if (run.dare) {
      title = 'Dare won';
      lines.unshift('×1.5 on everything you earn today.' + (wasDone ? '' : ' ' + a.name + ' is paid too: ' + a.xp + '.'));
    } else if (sum.nopay) {
      title = sum.title || 'Round done';
    } else if (wasDone) {
      title = 'Practice round done';
      lines.unshift(a.name + ' already paid today, so this one was for you.');
    } else {
      title = a.name + ' done';
      const parts = [a.xp + ' base'];
      if (after.s !== 10) parts.push(XP.fmtMult(after.s) + ' streak');
      if (after.u !== 10) parts.push(XP.fmtMult(after.u) + ' dare');
      if (after.p !== 10) parts.push(XP.fmtMult(after.p) + ' passive');
      if (parts.length > 1 || gain !== a.xp) lines.unshift(parts.join(' · '));
    }
    lines.push('Today: ' + after.total + ' XP');
    resultCard(run.dare ? '' : 'green', run.dare ? '敢' : a.tag, gain > 0 ? gain : null, title, lines, gain > 0 ? { celebrate: { key, before, after, dare: run.dare } } : null);
  };
  run.quit = () => {
    if (!run.alive) return;
    if (!run.touched || run._ended) return endRound();
    if (run._asking) return;
    run._asking = true;
    const saved = [...bottomEl.childNodes];
    const stay = () => {
      run._asking = false;
      setKids(bottomEl, ...saved);
    };
    setKids(
      bottomEl,
      h('p', { style: 'margin-bottom:10px' }, run.dare ? 'Leave now and today’s Dare is lost.' : 'Leave this round? It starts over next time.'),
      h('div', { class: 'row' }, h('button', { class: 'btn grow', type: 'button', onclick: () => endRound() }, 'Leave'), h('button', { class: 'btn primary grow', type: 'button', onclick: stay }, 'Keep playing')),
    );
  };

  try {
    def.play(run, opts);
  } catch (e) {
    console.error(e);
    endRound();
    toast('This round could not start.');
  }
}
function endRound(params) {
  const run = RUN;
  if (!run) return;
  run.alive = false;
  run.token++;
  run._leave();
  RUN = null;
  go('home', params);
}
// Enter presses the main button of a round (handy with a real keyboard).
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !RUN || e.isComposing || e.keyCode === 229) return;
  const t = e.target;
  if (t && /^(INPUT|TEXTAREA|BUTTON|SELECT)$/.test(t.tagName)) return;
  const b = bottomEl.querySelector('.btn.primary:not(:disabled)');
  if (b) {
    e.preventDefault();
    b.click();
  }
});
