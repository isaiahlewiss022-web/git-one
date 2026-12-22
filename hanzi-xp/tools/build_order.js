/*
 * Hanzi XP - tools/build_order.js
 * Decides the order in which new words are taught and writes it to js/c-order.js.
 *
 * The first days are chosen by hand (HEAD): everyday words that combine into sentences at once.
 * After that the order is greedy: always take the word that turns the most sentences into ones
 * the learner can read in full, hand-written sentences counting triple. Grammar particles
 * therefore arrive exactly when they start completing sentences, never as abstract day-one items.
 *
 * Run: node hanzi-xp/tools/build_order.js          (writes js/c-order.js and prints a report)
 *      node hanzi-xp/tools/build_order.js --check  (report only)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..');
global.window = global;
const load = (f) => vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
['data/vocab.js', 'data/chars.js', 'data/glosses.js', 'data/sentences.js', 'js/c-sentences.js', 'js/00-xp.js', 'js/01-util.js', 'js/02-data.js'].forEach(load);
/* global W, BY, SENT, tilesOf, isGrammarWord, clash */

const PER_DAY = 5;
const HEAD = `
  你 好 我 很 谢谢
  吗 是 学生 老师 不
  他 她 朋友 的 不客气
  这 那 什么 妈妈 爸爸
  喜欢 喝 茶 水 想
  吃 米饭 有 没有 狗
  对不起 没关系 再见 谁 叫
  在 家 去 学校 今天
`
  .trim()
  .split(/\s+/);

const missing = HEAD.filter((s) => !BY.has(s));
if (missing.length) throw new Error('HEAD words not in the word list: ' + missing.join(' '));
if (new Set(HEAD).size !== HEAD.length) throw new Error('HEAD has a repeated word');

// Sentences the greedy step may count: short, cut into tiles, made only of list words.
const pool = [];
for (const s of SENT) {
  const tiles = tilesOf(s);
  if (!tiles || s.l > 2) continue;
  const n = hanOnly(s.zh).length;
  if (n < 2 || n > 14) continue;
  const words = [...new Set(tiles)];
  if (words.some((t) => !BY.has(t))) continue; // a name or a rare character: never fully readable
  pool.push({ s, need: new Set(words), w: s.hand ? 3 : 1 });
}

const order = [];
const known = new Set();
const take = (word) => {
  order.push(word);
  known.add(word);
  for (const p of pool) p.need.delete(word);
};
HEAD.forEach(take);

function fill(level) {
  const cands = new Set(W.filter((w) => w.l === level && !known.has(w.s)).map((w) => w.s));
  while (cands.size) {
    const block = order.slice(order.length - (order.length % PER_DAY));
    const one = new Map(),
      two = new Map();
    for (const p of pool) {
      if (p.need.size === 1) {
        const [a] = p.need;
        one.set(a, (one.get(a) || 0) + p.w);
      } else if (p.need.size === 2) for (const a of p.need) two.set(a, (two.get(a) || 0) + p.w);
    }
    let best = null,
      bestScore = -1;
    for (const c of cands) {
      const w = BY.get(c);
      // Keep each day learnable: one long word at most, one grammar particle at most, and no two
      // words that could be mistaken for each other.
      if (block.length) {
        if (c.length >= 3 && block.some((b) => b.length >= 3)) continue;
        if (isGrammarWord(w) && block.some((b) => isGrammarWord(BY.get(b)))) continue;
        if (block.some((b) => clash(BY.get(b), w))) continue;
      }
      const score = (one.get(c) || 0) + 0.15 * (two.get(c) || 0) - w.id * 1e-7;
      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }
    if (!best) best = [...cands].sort((a, b) => BY.get(a).id - BY.get(b).id)[0]; // constraints blocked everything
    cands.delete(best);
    take(best);
  }
}
fill(1);
fill(2);

// ---- report ----
function stats(n) {
  const kn = new Set(order.slice(0, n));
  let full = 0,
    build = 0,
    shadow = 0,
    plusOne = 0,
    handFull = 0;
  for (const s of SENT) {
    const tiles = tilesOf(s);
    if (!tiles) continue;
    const len = hanOnly(s.zh).length;
    if (len > 14) continue;
    const unk = [...new Set(tiles)].filter((t) => !kn.has(t));
    if (!unk.length) {
      full++;
      if (s.hand) handFull++;
      if (tiles.length >= 3 && tiles.length <= 8) build++;
      if (len >= 2) shadow++;
    } else if (unk.length === 1 && BY.has(unk[0]) && BY.get(unk[0]).l <= 2) plusOne++;
  }
  return { full, handFull, build, shadow, plusOne };
}
console.log('words in order:', order.length, '(level 1:', W.filter((w) => w.l === 1).length + ', level 2:', W.filter((w) => w.l === 2).length + ')');
console.log('\nday  words                                   readable  hand  buildable  one-new');
for (let d = 1; d <= 16; d++) {
  const st = stats(d * PER_DAY);
  const words = order.slice((d - 1) * PER_DAY, d * PER_DAY).join(' ');
  console.log(String(d).padStart(3) + '  ' + words.padEnd(34, '　').slice(0, 34) + String(st.full).padStart(8) + String(st.handFull).padStart(6) + String(st.build).padStart(11) + String(st.plusOne).padStart(9));
}
for (const n of [100, 150, 200, 300, 364, 500, 847]) {
  const st = stats(n);
  console.log('N=' + String(n).padEnd(4) + ' readable ' + st.full + ', hand ' + st.handFull + ', buildable ' + st.build + ', one-new ' + st.plusOne);
}
console.log('\ndays 9-20:');
for (let d = 9; d <= 20; d++) console.log(String(d).padStart(3) + '  ' + order.slice((d - 1) * PER_DAY, d * PER_DAY).join(' '));

if (!process.argv.includes('--check')) {
  const out =
    '/*\n * Hanzi XP - c-order.js\n * The order new words are taught in (levels 1 and 2). Written by tools/build_order.js; do not edit by hand.\n */\n' +
    "window.HX_ORDER = '" +
    order.join(' ') +
    "'.split(' ');\n";
  fs.writeFileSync(path.join(root, 'js', 'c-order.js'), out);
  console.log('\nwrote js/c-order.js');
}
