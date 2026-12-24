/*
 * Hanzi XP - 28-selftalk.js
 * Self-talk (自, self-talk in the language, 15): one prompt, five word tiles the player already
 * knows, and sixty seconds of talking to yourself out loud. Tap each word as you use it; three
 * are needed. Two model sentences follow, to compare with.
 * Dare form: ninety seconds, no word tiles, then type one sentence you said.
 */
'use strict';

const SELFTALK = window.HX_SELFTALK || [];
function selftalkPrompts() {
  return SELFTALK.filter((p) => p.need.every((s) => state.items[s]));
}
function selftalkPick() {
  const list = selftalkPrompts();
  if (!list.length) return null;
  const seen = state.seen.selftalk;
  // The least recently used; among those never used, the hardest the player can do.
  let best = null,
    bestRank = Infinity;
  list.forEach((p, i) => {
    const k = seen.lastIndexOf(p.id);
    const rank = k < 0 ? -1000 - i : k;
    if (rank < bestRank) {
      bestRank = rank;
      best = p;
    }
  });
  return best;
}

defineActivity({
  key: 'selftalk',
  dare: '90 seconds, no word tiles',
  log: {
    intro: 'Talking to yourself in Chinese for a minute or more: narrating what you are doing, in the shower, on a walk.',
    chips: [
      { v: 'narrate', label: 'Narrated what I was doing' },
      { v: 'plan', label: 'Talked through my day' },
      { v: 'free', label: 'Just talked' },
    ],
  },
  ready() {
    if (!SELFTALK.length) return { ok: false, line: 'No prompts available' };
    if (!selftalkPrompts().length) return { ok: false, line: 'Opens after a few more words in Guess First' };
    return { ok: true, line: 'One prompt · 60 seconds out loud', mins: 2 };
  },
  play(run) {
    const p = selftalkPick();
    const secs = run.dare ? 90 : 60;
    const words = [];
    for (const s of p.need) if (BY.get(s)) words.push(BY.get(s));
    for (const w of shuffle(studiedWords().filter((x) => !isGrammarWord(x)))) {
      if (words.length >= 5) break;
      if (!words.includes(w)) words.push(w);
    }
    run.total(2);
    const used = new Set();
    const count = h('div', { class: 'hint center', role: 'status' });
    let cont = null,
      timeUp = false;
    const sync = () => {
      if (run.dare) return;
      count.textContent = used.size + ' of 3 words used';
      if (cont) cont.disabled = !(timeUp && used.size >= 3);
    };
    const tiles = run.dare
      ? null
      : h(
          'div',
          { class: 'stiles', style: 'justify-content:center' },
          words.map((w) => {
            const b = h('button', { class: 'stile', type: 'button', 'aria-pressed': 'false' }, h('span', { lang: 'zh-CN' }, w.s), h('small', null, gloss(w).split(';')[0]));
            b.addEventListener('click', () => {
              const on = !used.has(w.s);
              on ? used.add(w.s) : used.delete(w.s);
              b.setAttribute('aria-pressed', String(on));
              b.style.outline = on ? '3px solid var(--tile-green)' : '';
              audio.sfx('tap');
              sync();
            });
            return b;
          }),
        );
    const models = () => {
      remember('selftalk', p.id, 60);
      run.advance();
      run.show(
        h('div', { class: 'q' }, 'Compare with these. Say each one aloud.'),
        p.models.map((m) => h('div', { class: 'face' }, h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', { class: 'hz', lang: 'zh-CN', style: 'font-size:24px' }, m.zh), h('div', { class: 'py' }, m.py), h('div', null, m.en)), speakBtn(m.zh)))),
        h('div', { class: 'honest' }, 'The game cannot hear you. The points are for a minute of real speech.'),
      );
      run.bottom(
        holdSeal('Hold: I spoke out loud', () => {
          run.advance();
          run.finish({ lines: [secs + ' seconds of talking to yourself in Chinese.'] });
        }),
      );
    };
    const typeOne = () => {
      const input = h('input', { class: 'hzin', type: 'text', lang: 'zh-CN', autocomplete: 'off', placeholder: 'One sentence you said', 'aria-label': 'One sentence you said, in Chinese' });
      run.show(h('div', { class: 'q' }, 'Type one sentence you just said.'), h('div', { class: 'typebox' }, input), h('div', { class: 'hint' }, 'At least four characters, using words you have studied.'));
      run.button('Check', () => {
        if (/[A-Za-z]/.test(input.value)) return toast('Pick the characters on your keyboard first.');
        const t = hanOnly(input.value);
        if (!t) return toast('Enter the characters first.');
        const hits = studiedWords().filter((w) => t.includes(w.s)).length;
        if (t.length < 4 || hits < 2) {
          if (!run.miss(null)) return;
          return toast('That needs at least four characters and two words you have studied.');
        }
        run.hit();
        models();
      });
      run.later(() => input.focus({ preventScroll: true }), 60);
    };
    const talk = () => {
      run.touch();
      const head = h('div', { class: 'q center' }, 'Keep talking. Tap each word as you use it.');
      const ring = () =>
        ringTimer(run, secs, {
          onDone: () => {
            timeUp = true;
            audio.sfx('win');
            if (run.dare) return typeOne();
            head.textContent = 'Time. Tap the words you used.';
            sync();
          },
        });
      run.show(() => [h('div', { class: 'face center' }, h('b', null, p.prompt)), ring(), run.dare ? h('div', { class: 'q center' }, 'Keep talking until the ring is empty.') : head, tiles, run.dare ? null : count]);
      // after run.show: the cleanup belongs to the timer card, not to the card before it
      audio.keepAwake(true);
      run.onLeave(() => audio.keepAwake(false));
      if (!run.dare) {
        cont = run.button('See model sentences', models, { disabled: true });
        sync();
      }
    };
    run.show(
      h('div', { class: 'label' }, 'Your prompt'),
      h('div', { class: 'face center' }, h('div', { style: 'font-size:20px;font-weight:700;padding:14px 0' }, p.prompt)),
      run.dare ? h('div', { class: 'hint' }, 'Ninety seconds, out loud, with no word tiles to lean on. Then you type one sentence you said.') : h('div', { class: 'hint' }, 'Talk to yourself out loud for ' + secs + ' seconds. Simple sentences are perfect. These words will help:'),
      run.dare ? null : h('div', { class: 'stiles', style: 'justify-content:center' }, words.map((w) => h('span', { class: 'stile' }, h('span', { lang: 'zh-CN' }, w.s), h('small', null, pyText(w.y))))),
      h('div', { class: 'honest' }, 'The game cannot hear you. Whisper if you must, but move your mouth.'),
    );
    run.button('Start the ' + secs + ' seconds', talk);
  },
});
