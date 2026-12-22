/*
 * Hanzi XP - tools/voice-list.js
 * Writes the list of Chinese text for tools/make-voice.js, most useful first:
 * the conversation kit, self-talk models and culture lines, then words and sentences in the
 * order a player meets them.
 *
 *   node tools/voice-list.js <url of the game> <out.json>
 */
'use strict';
const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto(process.argv[2]);
  await p.waitForTimeout(800);
  const list = await p.evaluate(() => {
    const out = ['你好，我在学中文。'];
    for (const k of HX_KIT) out.push(k.zh);
    for (const x of HX_SELFTALK) for (const m of x.models) out.push(m.zh);
    for (const c of HX_CULTURE) {
      if (c.say) out.push(c.say.zh);
      for (const t of c.terms || []) out.push(t.zh);
    }
    const rank = new Map(ORDER.map((w, i) => [w.s, i]));
    // Each sentence becomes readable when its last word has been taught.
    const items = ORDER.map((w, i) => [i, 0, w.s]);
    for (const s of SENT) {
      const t = tilesOf(s);
      if (!t || !t.every((x) => rank.has(x))) continue;
      items.push([Math.max(...t.map((x) => rank.get(x))), s.hand ? 1 : 2, s.zh]);
    }
    items.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const it of items) out.push(it[2]);
    // Last, whatever a word card can still show: example sentences off the path, and their tiles.
    for (const s of SENT) {
      const t = tilesOf(s);
      if (!t) continue;
      out.push(s.zh);
      for (const x of t) out.push(x);
    }
    for (const w of W) out.push(w.s);
    return out;
  });
  require('fs').writeFileSync(process.argv[3], JSON.stringify(list));
  console.log(list.length + ' lines, ' + list.join('').length + ' characters');
  await b.close();
})();
