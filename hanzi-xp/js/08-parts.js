/*
 * Hanzi XP - 08-parts.js
 * The answer parts that activities are built from. Each returns an element to put on a card.
 *
 *   pickOne(run, {options, answer, two, onDone(ok, value)})       multiple choice
 *   askType(run, w, {onDone({ok, given})})                        type a word in hanzi (or use tiles)
 *   strokeWrite(run, w, {onDone({ok, mistakes, aided})})          write a word stroke by stroke, no outline
 *   buildSentence(run, s, {decoys, onDone({ok, given})})          put a sentence together from word tiles
 *   matchBoard(run, words, {kinds, onMiss, onDone})               pair up two columns of tiles
 *   wordCard(w, opts)   partsEl(w)   sentenceEl(s)                things to read
 *   ringTimer(run, seconds, {onDone})   drainBar(ms)              timers you can see
 *   readable(), pickSentences(n), exampleFor(w), sentenceDecoys(s, n)   sentence supply
 *
 * A part that asks for an answer names what it asks about with run.asks(id); the runner then
 * counts the first answer given for that id (see run.hit and run.flub in 07-run.js).
 */
'use strict';

// ---------- multiple choice ----------
// options: [{value, label, hz}]. The right one is marked after any pick.
function pickOne(run, o) {
  const el = h('div', { class: 'opts' + (o.two ? ' two' : '') });
  run.asks(o.free ? null : o.answer);
  let done = false;
  o.options.forEach((op) => {
    const b = h('button', { class: 'opt', type: 'button' }, op.hz ? h('span', { class: 'hz', lang: 'zh-CN' }, op.hz) : null, op.label != null ? h('span', null, op.label) : null);
    b._right = op.value === o.answer; // read by tools/play-test.js
    b.addEventListener('click', () => {
      if (done || !run.alive) return;
      done = true;
      const ok = op.value === o.answer;
      [...el.children].forEach((c, i) => {
        c.disabled = true;
        if (o.options[i].value === o.answer) c.classList.add('right');
      });
      if (!ok) b.classList.add('wrong');
      o.onDone(ok, op.value);
    });
    el.append(b);
  });
  return el;
}
// Options for "what does this word mean": the word and n fair wrong answers, as English.
function meaningOptions(w, n) {
  return shuffle([w, ...distractors(w, n, 'meaning')]).map((x) => ({ value: x.s, label: gloss(x) }));
}
// Options for "which word is it": as hanzi.
function hanziOptions(w, n) {
  return shuffle([w, ...distractors(w, n, 'hanzi')]).map((x) => ({ value: x.s, hz: x.s }));
}

// ---------- typed answers ----------
// 'right' | 'synonym' (another word with the same English: worth a free second try) | 'wrong' | 'empty'
function judgeTyped(text, w) {
  const t = hanOnly(text);
  if (!t) return 'empty';
  if (sameWord(t, w)) return 'right';
  const other = BY.get(t) || BY_T.get(t);
  // Another word with the same English, or the short or long form of this one (唱 / 唱歌).
  if (other && !isGrammarWord(w) && (sharesMeaning(other, w) || other.s.includes(w.s) || w.s.includes(other.s))) return 'synonym';
  return 'wrong';
}
// Ask for one word in hanzi. With a Chinese keyboard the player types it; "Use tiles" swaps the
// keyboard for character tiles (Settings can make tiles the default).
function askType(run, w, o) {
  const wrap = h('div', { class: 'stack asktype' });
  wrap._answer = w.s; // read by tools/play-test.js
  run.asks(w.s);
  const note = h('div', { class: 'note', hidden: true, role: 'status' });
  let locked = false,
    retried = false,
    reset = () => {};
  const finish = (ok, given) => {
    if (locked) return;
    locked = true;
    o.onDone({ ok, given });
  };
  const submit = (text) => {
    if (locked || !run.alive) return;
    // Latin letters mean the keyboard is still composing: tapping Check must not grade half a word.
    if (/[A-Za-z]/.test(text)) return toast('Pick the characters on your keyboard first.');
    const j = judgeTyped(text, w);
    if (j === 'empty') return toast('Enter the characters first.');
    if (j === 'right') return finish(true, hanOnly(text));
    if (j === 'synonym' && !retried) {
      retried = true;
      note.hidden = false;
      note.textContent = hanOnly(text) + ' can mean that too. The word wanted here is said “' + pyText(w.y) + '”. Try once more.';
      reset();
      return;
    }
    finish(false, hanOnly(text));
  };
  const giveUp = h('button', { class: 'link', type: 'button', onclick: () => finish(false, '') }, 'I don’t know');

  const typed = () => {
    const input = h('input', { class: 'hzin', type: 'text', lang: 'zh-CN', autocomplete: 'off', autocorrect: 'off', autocapitalize: 'off', spellcheck: 'false', enterkeyhint: 'done', placeholder: 'Type it in Chinese', 'aria-label': 'Your answer in Chinese characters' });
    // A Chinese keyboard composes: Enter while composing picks a candidate, it does not submit.
    let composing = false,
      justComposed = 0;
    input.addEventListener('compositionstart', () => (composing = true));
    input.addEventListener('compositionend', () => {
      composing = false;
      justComposed = Date.now();
    });
    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      if (composing || e.isComposing || e.keyCode === 229 || Date.now() - justComposed < 80) return;
      e.preventDefault();
      submit(input.value);
    });
    reset = () => {
      input.value = '';
      input.focus();
    };
    const useTiles = h('button', { class: 'link', type: 'button', onclick: () => !locked && tiles() }, 'Use tiles');
    setKids(wrap, note, h('div', { class: 'typebox' }, input), h('div', { class: 'row', style: 'justify-content:space-between' }, giveUp, useTiles));
    run.button('Check', () => submit(input.value));
    run.later(() => input.focus({ preventScroll: true }), 60);
  };
  const tiles = () => {
    const need = [...w.s];
    const extra = [];
    for (const d of distractors(w, 4, 'hanzi')) for (const c of d.s) if (!need.includes(c) && !extra.includes(c)) extra.push(c);
    const pool = shuffle(need.concat(extra.slice(0, Math.max(3, 7 - need.length))));
    const tray = h('div', { class: 'stiles tray', 'aria-label': 'Your answer' });
    const rack = h('div', { class: 'stiles' });
    const check = () => btn && (btn.disabled = !tray.children.length);
    pool.forEach((c) => {
      const b = h('button', { class: 'stile', type: 'button', lang: 'zh-CN' }, c);
      b.addEventListener('click', () => {
        if (locked || b.classList.contains('used')) return;
        audio.sfx('tap');
        b.classList.add('used');
        const t = h('button', { class: 'stile', type: 'button', lang: 'zh-CN' }, c);
        t.addEventListener('click', () => {
          if (locked) return;
          t.remove();
          b.classList.remove('used');
          check();
        });
        tray.append(t);
        check();
      });
      rack.append(b);
    });
    reset = () => {
      tray.replaceChildren();
      [...rack.children].forEach((b) => b.classList.remove('used'));
      check();
    };
    setKids(wrap, note, tray, rack, h('div', { class: 'row' }, giveUp));
    const btn = run.button('Check', () => submit(tray.textContent), { disabled: true });
  };
  state.settings.tiles ? tiles() : typed();
  return wrap;
}

// ---------- stroke writing ----------
// Write every character of `w` from memory in a practice grid: no outline. "Show me" plays the
// character and then lets the player trace it; that counts as aided. ok: true (clean enough),
// 'almost' (many stroke slips), false (needed to be shown).
function strokeWrite(run, w, o) {
  const chars = [...w.s];
  run.asks(w.s);
  const size = clamp(Math.round(window.innerWidth * 0.62), 180, 250);
  const prog = h('div', { class: 'writeprog', 'aria-hidden': 'true' }, chars.map(() => h('i')));
  const cell = h('div', { class: 'tzg', style: '--size:' + size + 'px' });
  const tools = h('div', { class: 'row', style: 'justify-content:center' });
  const wrap = h('div', { class: 'stack strokes' }, chars.length > 1 ? prog : null, h('div', { class: 'tzgrow' }, cell), tools);
  let idx = 0,
    mistakes = 0,
    aided = 0,
    writer = null,
    over = false;
  run.onLeave(() => {
    over = true;
    try {
      if (writer) writer.cancelQuiz();
    } catch (e) {}
  });
  const done = () => {
    if (over) return;
    over = true;
    setKids(tools);
    const per = mistakes / chars.length;
    o.onDone({ ok: aided ? false : per <= 2 ? true : 'almost', mistakes, aided });
  };
  const paint = (state2) => {
    [...prog.children].forEach((d, i) => {
      if (i < idx) return;
      d.className = i === idx ? state2 || 'cur' : '';
    });
  };
  const startChar = () => {
    if (over) return;
    cell.replaceChildren();
    paint();
    let charAided = false,
      charDone = false,
      showing = false;
    writer = makeWriter(cell, chars[idx], { size: size - 4, hintAfter: 3 });
    if (!writer) {
      idx++;
      return idx < chars.length ? startChar() : done();
    }
    const complete = () => {
      if (charDone || over) return;
      charDone = true;
      const d = prog.children[idx];
      if (d) {
        d.className = charAided ? 'aided' : 'ok';
        d.textContent = chars[idx];
      }
      audio.sfx('tick');
      idx++;
      setKids(tools);
      run.later(() => (idx < chars.length ? startChar() : done()), 600);
    };
    const quiz = (outline) => {
      if (outline) writer.showOutline();
      writer.quiz({
        onMistake: () => {
          run.touch();
          if (!charDone && !showing) mistakes++;
        },
        onComplete: complete,
      });
    };
    quiz(false);
    setKids(
      tools,
      h(
        'button',
        {
          class: 'link',
          type: 'button',
          onclick: () => {
            if (charDone || showing || over) return;
            run.touch(); // being shown the answer spends a Dare attempt
            showing = true;
            if (!charAided) {
              charAided = true;
              aided++;
            }
            writer.cancelQuiz();
            writer.animateCharacter({
              onComplete: () => {
                if (over || charDone) return;
                run.later(() => {
                  writer.hideCharacter();
                  showing = false;
                  quiz(true);
                }, 500);
              },
            });
          },
        },
        'Show me',
      ),
    );
  };
  // For tools/play-test.js, which cannot draw: end the card as written (or as shown).
  wrap._settle = (shown) => {
    if (shown) aided = 1;
    done();
  };
  setKids(tools, h('span', { class: 'muted small' }, 'Loading strokes…'));
  ensureStrokes(chars).then(
    () => {
      if (!over && run.alive) startChar();
    },
    () => {
      if (over || !run.alive) return;
      over = true;
      setKids(tools);
      if (o.onUnavailable) o.onUnavailable();
      else o.onDone({ ok: true, mistakes: 0, aided: 0, skipped: true });
    },
  );
  return wrap;
}
// Watch a character being written (for reveal cards and the words screen).
function strokeDemo(ch, size) {
  size = size || 150;
  const cell = h('div', { class: 'tzg', style: '--size:' + size + 'px' });
  let wr = null;
  const play = () => {
    ensureStrokes([ch]).then(
      () => {
        if (!wr) wr = makeWriter(cell, ch, { size: size - 4, showCharacter: false, outline: true });
        if (wr) wr.animateCharacter();
      },
      () => toast('Stroke data could not be loaded.'),
    );
  };
  cell.addEventListener('click', play);
  cell.play = play;
  return cell;
}

// ---------- sentences ----------
// English lines compared loosely: "He's my friend." and "He is my friend." are the same answer.
function enKey(e) {
  return String(e)
    .toLowerCase()
    .replace(/\b(he|she|it|that|this|what|who|where|there|here|how)'s\b/g, '$1 is')
    .replace(/'m\b/g, ' am')
    .replace(/'re\b/g, ' are')
    .replace(/n't\b/g, ' not')
    .replace(/\b(mom|mum|mommy|mother)\b/g, 'mum')
    .replace(/\b(dad|daddy|father)\b/g, 'dad')
    .replace(/[^a-z0-9 ]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
// Sentences by their characters alone, to recognise a different but equally right build.
const HAN_SENT = new Map();
for (const s of SENT) {
  const k = hanOnly(s.zh);
  if (!HAN_SENT.has(k)) HAN_SENT.set(k, []);
  HAN_SENT.get(k).push(s);
}
// A sentence walked into pieces: [{t: '你好', w: true}, {t: '，', w: false}, ...].
function sentSegments(s) {
  const tiles = tilesOf(s) || [];
  const out = [];
  let i = 0,
    k = 0;
  while (i < s.zh.length) {
    const t = tiles[k];
    if (t && s.zh.startsWith(t, i)) {
      out.push({ t, w: true });
      i += t.length;
      k++;
    } else {
      const c = s.zh[i++];
      if (/\s/.test(c)) continue;
      out.push({ t: c, w: false });
    }
  }
  return out;
}
// A sentence to read. Each word can be tapped for its sound and meaning. opts.py shows pinyin
// under every word; opts.mark underlines words that are not studied yet.
function sentenceEl(s, opts) {
  opts = opts || {};
  const info = h('div', { class: 'small muted', style: 'min-height:1.45em', role: 'status' }, opts.hintText || 'Tap a word to hear it.');
  const line = h(
    'div',
    { class: 'sent', lang: 'zh-CN' },
    sentSegments(s).map((seg, i, all) => {
      // Punctuation hugs the word before it, so a full stop never wraps onto a line of its own.
      if (!seg.w) return h('span', { class: 'p', style: i ? 'margin-left:-4px' : null }, seg.t);
      const w = BY.get(seg.t);
      const b = h('button', { class: 'w' + (opts.mark && !(w && isStudied(w)) ? ' new' : ''), type: 'button' }, seg.t, opts.py ? h('small', { lang: 'en' }, tilePinyin(seg.t)) : null);
      b.addEventListener('click', () => {
        audio.speak(seg.t);
        info.textContent = seg.t + '  ' + tilePinyin(seg.t) + '  ·  ' + tileGloss(seg.t);
      });
      return b;
    }),
  );
  return h('div', { class: 'stack tight' }, line, opts.noInfo ? null : info);
}
// Every sentence the player can read in full: each piece is a studied word.
function readable() {
  return SENT.filter((s) => {
    const t = tilesOf(s);
    if (!t || t.length < 2) return false;
    for (const x of t) {
      const w = BY.get(x);
      if (!w || !state.items[w.s]) return false;
    }
    return true;
  });
}
// n readable sentences, least recently used first, hand-written ones preferred.
// opts.minTiles / maxTiles bound the length; opts.filter is an extra test.
function pickSentences(n, opts) {
  opts = opts || {};
  const seen = state.seen.sent;
  const list = readable().filter((s) => {
    const len = tilesOf(s).length;
    if (len < (opts.minTiles || 2) || len > (opts.maxTiles || 9)) return false;
    return !opts.filter || opts.filter(s);
  });
  const rank = (s) => {
    const i = seen.lastIndexOf(s.zh);
    return (i < 0 ? 0 : 1000 + i) + (s.hand ? 0 : 300) + Math.random() * 200;
  };
  const scored = list.map((s) => [rank(s), s]).sort((a, b) => a[0] - b[0]);
  const out = [];
  const usedEn = new Set();
  for (const [, s] of scored) {
    if (out.length >= n) break;
    if (usedEn.has(enKey(s.en))) continue;
    usedEn.add(enKey(s.en));
    out.push(s);
  }
  return out;
}
function useSentences(list) {
  for (const s of list) remember('sent', s.zh, 120);
}
// A sentence that shows `w` in use, as easy as possible for this player.
function exampleFor(w) {
  const list = SENT_BY.get(w.s) || [];
  let best = null,
    bestScore = Infinity;
  for (const s of list) {
    const t = tilesOf(s);
    if (!t || t.length > 8) continue;
    let unknown = 0;
    for (const x of new Set(t)) {
      if (x === w.s) continue;
      const o = BY.get(x);
      if (!o || !state.items[o.s]) unknown++;
    }
    const score = unknown * 10 + t.length + (s.hand ? 0 : 6);
    if (score < bestScore) {
      bestScore = score;
      best = s;
    }
  }
  return best;
}
// Extra tiles for a sentence build: studied words that are not in the sentence and could not be
// mistaken for one that is.
function sentenceDecoys(s, n) {
  const tiles = tilesOf(s) || [];
  const inSent = tiles.map((t) => BY.get(t)).filter(Boolean);
  const out = [];
  for (const w of shuffle(studiedWords())) {
    if (out.length >= n) break;
    // No particles as extra tiles: 的 or 吗 often fit somewhere and would make a second right answer.
    if (tiles.includes(w.s) || w.s.length > 2 || /^[uy]/.test(w.pos) || isGrammarWord(w)) continue;
    if (inSent.some((x) => clash(x, w)) || out.some((x) => clash(x, w))) continue;
    out.push(w);
  }
  return out.map((w) => w.s);
}
// Three English lines for "what did that mean": the right one and two other readable sentences'.
function englishOptions(s, n) {
  const mine = new Set(tilesOf(s) || []);
  const others = readable().filter((x) => x !== s && enKey(x.en) !== enKey(s.en));
  // Sentences that share a word make the fairest wrong answers: the gist is not enough.
  const near = shuffle(others.filter((x) => (tilesOf(x) || []).some((t) => mine.has(t) && t.length > 1)));
  const far = shuffle(others.filter((x) => !near.includes(x)));
  const picks = [];
  for (const x of near.concat(far)) {
    if (picks.length >= n) break;
    if (picks.some((p) => enKey(p.en) === enKey(x.en))) continue;
    picks.push(x);
  }
  return shuffle([s, ...picks]).map((x) => ({ value: x.zh, label: x.en }));
}
// Build a sentence from word tiles. o.decoys: extra tiles; o.quiet: tiles do not speak when tapped.
function buildSentence(run, s, o) {
  o = o || {};
  const target = tilesOf(s) || [];
  run.asks(s.zh);
  const pool = shuffle(target.concat(o.decoys || []));
  // A long sentence gets its second row from the start: the rack must not drop between two taps.
  const long = target.length > 5 || target.join('').length > 9;
  const tray = h('div', { class: 'stiles tray' + (long ? ' two' : ''), lang: 'zh-CN', 'aria-label': 'Your sentence' });
  const rack = h('div', { class: 'stiles', lang: 'zh-CN' });
  let locked = false,
    btn = null;
  const sync = () => btn && (btn.disabled = !tray.children.length);
  pool.forEach((t) => {
    const b = h('button', { class: 'stile', type: 'button' }, t);
    b.addEventListener('click', () => {
      if (locked || b.classList.contains('used')) return;
      audio.sfx('tap');
      if (!o.quiet) audio.speak(t);
      b.classList.add('used');
      const c = h('button', { class: 'stile', type: 'button' }, t);
      c.addEventListener('click', () => {
        if (locked) return;
        c.remove();
        b.classList.remove('used');
        sync();
      });
      tray.append(c);
      sync();
    });
    rack.append(b);
  });
  btn = run.button(
    'Check',
    () => {
      if (locked) return;
      locked = true;
      audio.stop();
      const given = tray.textContent;
      // Right when it is the sentence, or another sentence in the book that says the same thing.
      const ok = given === target.join('') || (HAN_SENT.get(given) || []).some((x) => enKey(x.en) === enKey(s.en));
      tray.classList.add(ok ? 'right' : 'wrong');
      o.onDone({ ok, given });
    },
    { disabled: true },
  );
  const el = h('div', { class: 'stack build' }, tray, rack);
  el._answer = target; // read by tools/play-test.js
  return el;
}

// ---------- the match board ----------
// Two columns of five tiles. kinds: what each column shows, e.g. ['hz', 'en'], ['sound', 'hz'],
// ['sound', 'en']. A wrong pair shakes and calls onMiss(a, b); a right pair lies down, and the
// word is shown (and said) in the strip above. onDone(misses) when the board is clear.
function matchBoard(run, words, o) {
  const kinds = o.kinds;
  const strip = h('div', { class: 'lastmatch', role: 'status' }, h('span', { class: 'muted' }, o.hint || 'Tap one tile on each side.'));
  const board = h('div', { class: 'board' });
  const cols = [shuffle(words.slice()), shuffle(words.slice())];
  let sel = [null, null],
    left = words.length,
    misses = 0,
    busy = false;
  const face = (w, kind) => {
    if (kind === 'hz') return h('span', { class: 'hz', lang: 'zh-CN' }, w.s);
    if (kind === 'sound') return h('span', { class: 'ico', html: ICON.speaker, 'aria-label': 'Play sound' });
    return h('span', null, gloss(w));
  };
  const tiles = [[], []];
  const tap = (side, w, el) => {
    if (busy || !run.alive || el.classList.contains('gone')) return;
    if (kinds[side] === 'sound') audio.speak(w.s);
    else audio.sfx('tap');
    if (sel[side]) sel[side].el.classList.remove('sel');
    sel[side] = { w, el };
    el.classList.add('sel');
    if (!sel[0] || !sel[1]) return;
    const a = sel[0],
      b = sel[1];
    sel = [null, null];
    if (a.w === b.w) {
      a.el.classList.remove('sel');
      b.el.classList.remove('sel');
      a.el.classList.add('gone');
      b.el.classList.add('gone');
      a.el.disabled = b.el.disabled = true;
      left--;
      run.touch();
      audio.sfx('clack');
      audio.haptic('tick');
      if (run.cheer) run.cheer(b.el);
      setKids(strip, h('span', { class: 'hz', lang: 'zh-CN' }, a.w.s), h('span', { class: 'grow' }, pyEl(a.w.y), ' · ', gloss(a.w)), speakBtn(a.w.s));
      if (kinds.indexOf('sound') < 0 || o.sayOnMatch) audio.speak(a.w.s);
      if (!left) {
        busy = true;
        run.later(() => o.onDone(misses), 900);
      }
    } else {
      busy = true;
      misses++;
      a.el.classList.remove('sel');
      b.el.classList.remove('sel');
      a.el.classList.add('no');
      b.el.classList.add('no');
      const go2 = o.onMiss ? o.onMiss(a.w, b.w) : true;
      run.later(() => {
        a.el.classList.remove('no');
        b.el.classList.remove('no');
        if (go2 !== false) busy = false;
      }, 420);
      if (go2 === false) busy = true;
    }
  };
  for (let i = 0; i < words.length; i++)
    for (const side of [0, 1]) {
      const w = cols[side][i];
      const el = h('button', { class: 'mt', type: 'button' }, face(w, kinds[side]));
      el._w = w.s; // read by tools/play-test.js
      el.addEventListener('click', () => tap(side, w, el));
      tiles[side].push(el);
      board.append(el);
    }
  return h('div', { class: 'stack' }, strip, board);
}
// Up to n studied words for one board, none of which can be mistaken for another.
// `prefer` (a list of words) is tried first.
// keep: an optional test each word must pass (a sound board takes only words that can be heard).
function boardWords(n, prefer, avoid, keep) {
  const out = [];
  const skip = new Set((avoid || []).map((w) => w.s));
  const now = Date.now();
  const rest = studiedWords().sort((a, b) => state.items[a.s].d - state.items[b.s].d + (Math.random() - 0.5) * DAY);
  for (const w of (prefer || []).concat(rest)) {
    if (out.length >= n) break;
    if (!w || skip.has(w.s) || out.includes(w) || isGrammarWord(w)) continue;
    if (keep && !keep(w)) continue;
    if (out.some((x) => clash(x, w))) continue;
    out.push(w);
  }
  void now;
  return out;
}

// ---------- reading a word ----------
// What each character of a word is made of. opts.noSound hides the pinyin (for guessing).
function partsEl(w, opts) {
  opts = opts || {};
  const chars = [...new Set([...w.s])].filter((c) => CH[c] && CH[c][0]);
  if (!chars.length) return null;
  // A one-character word with no hint has nothing to show that the big character does not.
  if (w.s.length === 1 && !CH[w.s][3] && !opts.always) return null;
  const all = [...w.s];
  // The reading a character has in this word (觉 is jiào in 睡觉), not its commonest one.
  const reading = (c, info) => (w.y.length === all.length ? pyText([w.y[all.indexOf(c)]]) : info[1].split(' / ')[0]);
  return h(
    'div',
    { class: 'parts' + (opts.rows ? ' rows' : '') },
    chars.map((c) => {
      const info = CH[c];
      const gl = w.s.length > 1 || opts.always ? info[0].split(';')[0] : '';
      return h(
        'div',
        { class: 'part' },
        h('span', { class: 'hz', lang: 'zh-CN' }, c),
        opts.noSound || !info[1] ? null : h('span', { class: 'pr' }, reading(c, info)),
        // opts.rows: one slim plaque to a line, the character beside its notes (the guess card).
        opts.rows ? h('span', { class: 'tx' }, gl ? h('b', null, gl) : null, gl && info[3] ? ' · ' : null, info[3] || null) : [gl ? h('span', null, gl) : null, info[3] ? h('span', null, info[3]) : null],
      );
    }),
  );
}
// A word written large, each character in its own practice square (田字格).
function glyphEl(w) {
  return h('span', { class: 'hz glyph', lang: 'zh-CN' }, [...w.s].map((c) => h('span', { class: 'gc' }, c)));
}
// The small red seal in the corner of a word's scroll: its HSK level, as a seal would carve it.
function chopEl(w) {
  const n = ['一', '二', '三', '四', '五', '六'][w.l - 1];
  return n ? h('span', { class: 'chop', lang: 'zh-CN', 'aria-hidden': 'true' }, n + '级') : null;
}
// The full card for a word: characters, sound, meanings, what it is made of, an example, strokes.
function wordCard(w, opts) {
  opts = opts || {};
  const ex = opts.example === false ? null : exampleFor(w);
  const demo = h('div', { class: 'tzgrow' });
  const strokeBtn = canWrite(w)
    ? h(
        'button',
        {
          class: 'link',
          type: 'button',
          onclick: () => {
            if (!demo.children.length) {
              const size = w.s.length > 2 ? 96 : 130;
              [...w.s].forEach((c) => demo.append(strokeDemo(c, size)));
            }
            [...demo.children].forEach((d, i) => setTimeout(() => d.isConnected && d.play(), i * 900));
          },
        },
        'Watch the strokes',
      )
    : null;
  return h(
    'div',
    { class: 'face stack wordcard' },
    h(
      'div',
      { class: 'bigword' + (w.s.length > 2 ? ' long' : '') },
      chopEl(w),
      glyphEl(w),
      pyEl(w.y),
      h('span', { class: 'en' }, w.m.slice(0, 3).join('; ')),
      h('span', { class: 'muted small' }, [posText(w), w.cl ? 'measure word ' + w.cl : null, w.t && w.t !== w.s ? 'traditional ' + w.t : null].filter(Boolean).join(' · ')),
      speakBtn(w.s, { label: 'Hear ' + w.s }),
    ),
    partsEl(w),
    ex ? h('div', { class: 'stack tight example' }, h('div', { class: 'label' }, 'In a sentence'), h('div', { class: 'row' }, h('div', { class: 'grow' }, sentenceEl(ex, { noInfo: true })), speakBtn(ex.zh)), h('div', { class: 'muted small' }, ex.py), h('div', null, ex.en)) : null,
    strokeBtn ? h('div', { class: 'center' }, strokeBtn) : null,
    demo,
  );
}

// ---------- timers ----------
// A ring that counts `seconds` down. It only runs while the page is visible. Returns the element;
// el.stop() ends it early without calling onDone.
function ringTimer(run, seconds, o) {
  const R = 74,
    C = 2 * Math.PI * R;
  const fg = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  for (const c of [bg, fg]) {
    c.setAttribute('cx', 84);
    c.setAttribute('cy', 84);
    c.setAttribute('r', R);
  }
  bg.setAttribute('class', 'bg');
  fg.setAttribute('class', 'fg');
  fg.setAttribute('stroke-dasharray', C);
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 168 168');
  svg.append(bg, fg);
  const mid = h('div', { class: 'mid', role: 'timer' }, String(seconds));
  const el = h('div', { class: 'ring' }, svg, mid);
  let used = 0,
    last = Date.now(),
    over = false;
  const iv = setInterval(() => {
    const now = Date.now();
    const dt = now - last;
    last = now;
    if (over || document.visibilityState !== 'visible' || dt > 1500) return;
    used += dt;
    const leftMs = Math.max(0, seconds * 1000 - used);
    fg.setAttribute('stroke-dashoffset', C * (1 - leftMs / (seconds * 1000)));
    const secs = Math.ceil(leftMs / 1000);
    if (mid.textContent !== String(secs)) mid.textContent = String(secs);
    if (leftMs <= 0) {
      over = true;
      clearInterval(iv);
      if (run.alive) o.onDone();
    }
  }, 200);
  el.stop = () => {
    over = true;
    clearInterval(iv);
  };
  run.onLeave(el.stop);
  return el;
}
// A bar that empties over `ms`.
function drainBar(ms) {
  const fill = h('i');
  const el = h('div', { class: 'drain', 'aria-hidden': 'true' }, fill);
  el.start = (dur) => {
    try {
      fill.getAnimations().forEach((a) => a.cancel());
      fill.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], { duration: dur || ms, fill: 'forwards', easing: 'linear' });
    } catch (e) {}
  };
  el.reset = () => {
    try {
      fill.getAnimations().forEach((a) => a.cancel());
    } catch (e) {}
  };
  return el;
}
