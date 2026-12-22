/*
 * Hanzi XP - 23-shadow.js
 * Shadow (跟, shadowing, 30): five sentences, three passes each. Listen; say it together with the
 * voice; say it alone while a bar drains for exactly as long as the voice took. Then rebuild the
 * sentence from tiles without hearing it again, which is the part the game can check.
 * Dare form: no text on any pass. Ears only.
 */
'use strict';

function shadowSentences(n) {
  return pickSentences(n, { minTiles: 2, maxTiles: 7, filter: (s) => audio.can(s.zh) });
}

defineActivity({
  key: 'shadow',
  dare: 'no text, ears only',
  log: {
    intro: 'Shadowing means speaking along with real audio, a beat behind the speaker, for a few minutes.',
    chips: [
      { v: 'video', label: 'A video or show' },
      { v: 'pod', label: 'A podcast or lesson audio' },
      { v: 'song', label: 'A song' },
    ],
  },
  ready() {
    if (!audio.available) return { ok: false, line: 'Needs a Chinese voice. See Settings.' };
    const n = shadowSentences(5).length;
    if (n < 3) return { ok: false, line: 'Opens when you can read three sentences. Learn more words.' };
    return { ok: true, line: plural(Math.min(5, n), 'sentence') + ' · about 4 min', mins: 4 };
  },
  play(run) {
    const sents = shadowSentences(5);
    useSentences(sents);
    let built = 0;
    run.total(sents.length);
    const PASS = ['Listen', 'Together', 'Alone'];
    const one = (i) => {
      if (i >= sents.length) return run.finish({ lines: [built + ' of ' + sents.length + ' rebuilt from memory after shadowing.'] });
      const s = sents[i];
      const passEls = PASS.map((p) => h('span', null, p));
      const say = h('div', { class: 'q', role: 'status' });
      const bar = drainBar(1000);
      const text = run.dare
        ? h('div', { class: 'face center' }, h('div', { class: 'muted', style: 'padding:26px 0' }, 'No text in the Dare. Listen closely.'))
        : h('div', { class: 'face stack' }, sentenceEl(s, { noInfo: true }), h('div', { class: 'muted' }, s.py), h('div', null, s.en));
      const mark = (n) => passEls.forEach((el, k) => (el.className = k < n ? 'did' : k === n ? 'on' : ''));
      const go3 = async (replay) => {
        setKids(bottomEl);
        audio.keepAwake(true);
        mark(0);
        say.textContent = 'Listen.';
        bar.reset();
        const a = await run.say(s.zh);
        const ms = a && a.ok && a.ms > 300 ? a.ms : speechMs(s.zh, audio.rate(1));
        await run.wait(500);
        mark(1);
        say.textContent = 'Now say it with the voice.';
        bar.start(ms);
        await run.say(s.zh);
        await run.wait(600);
        mark(2);
        say.textContent = 'Your turn. Say it alone before the bar runs out.';
        const solo = Math.round(ms * 1.25) + 500;
        bar.start(solo);
        await run.wait(solo);
        mark(3);
        audio.keepAwake(false);
        say.textContent = replay ? 'Once more done. Now rebuild it.' : 'Now rebuild it without hearing it again.';
        run.bottom(h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: () => go3(true) }, 'Shadow again'), h('button', { class: 'btn primary grow', type: 'button', onclick: rebuild }, 'Rebuild it')));
      };
      const rebuild = () => {
        const tiles = tilesOf(s);
        const done = (ok, given) => {
          if (ok) {
            built++;
            run.hit();
          } else if (!run.miss(s, { given, book: tiles.length >= 3 })) return;
          run.advance();
          run.feedback({ ok, sent: s, next: () => one(i + 1) });
        };
        if (tiles.length >= 3) {
          run.show(() => [h('div', { class: 'q' }, 'Put it back together.'), h('div', { class: 'hint' }, s.en), buildSentence(run, s, { decoys: sentenceDecoys(s, 2), quiet: true, onDone: (r) => done(r.ok, r.given) })]);
        } else {
          run.show(h('div', { class: 'q' }, 'What did it mean?'), pickOne(run, { options: englishOptions(s, 2), answer: s.zh, onDone: (ok) => done(ok, '') }));
        }
      };
      run.show(h('div', { class: 'passes' }, passEls), say, text, bar, h('div', { class: 'honest' }, 'The game cannot hear you. Shadowing only works out loud, so use your voice.'));
      say.textContent = 'Three passes: listen, say it together, say it alone.';
      mark(-1);
      run.onLeave(() => audio.keepAwake(false));
      run.button(i ? 'Start' : 'Start shadowing', () => {
        run.touch();
        go3(false);
      });
    };
    one(0);
  },
});
