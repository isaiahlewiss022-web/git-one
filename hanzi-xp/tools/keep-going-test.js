/*
 * Hanzi XP - tools/keep-going-test.js
 * Plays past the daily set in a headless browser and checks what Keep going promises:
 * the chain of extra rounds and its order, that extra rounds pay nothing but teach words,
 * the warning after one hard round, the rest (camp) when play goes badly, what stays open and
 * what is closed while resting, when it reopens (never sooner than 8 hours),
 * and that the day's tally survives a backup and a reload. Also the gear and the map.
 *
 *   python3 -m http.server 8765 --directory hanzi-xp &
 *   node hanzi-xp/tools/keep-going-test.js [http://localhost:8765/index.html]
 *
 * It plays with the same hands as tools/play-test.js (bridge and step).
 */
const { chromium } = require('playwright');
const { bridge, step } = require('./play-test.js');
const URL = process.argv[2] || 'http://localhost:8765/index.html';

const problems = [];
let checks = 0;
const ok = (cond, label, extra) => {
  checks++;
  if (cond) return;
  problems.push(label);
  console.log('  PROBLEM: ' + label + (extra !== undefined ? '  ' + JSON.stringify(extra) : ''));
};
let seed = 777;
const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);

// Plays the round that is on screen to its result card (the round stays open there).
async function playToCard(page, wrongRate) {
  for (let i = 0; i < 500; i++) {
    if (await page.evaluate(() => !RUN || RUN._ended)) return true;
    const did = await page.evaluate(`(${step.toString()})(${wrongRate}, ${rand()})`);
    if (did.startsWith('ERR')) ok(false, 'step error: ' + did);
    await page.clock.runFor(did === 'wait' || !did ? 1500 : 700);
    await page.waitForTimeout(did === 'seal' ? 1800 : 10);
  }
  ok(false, 'a round never reached its result card: ' + (await page.evaluate(() => RUN && RUN.key)));
  return false;
}
const snap = (page) =>
  page.evaluate(() => ({
    xp: Day.score().total,
    life: Day.lifetime(),
    words: studiedCount(),
    kg: dayOf().kg || null,
    rest: dayOf().rest || null,
    run: RUN ? RUN.key : null,
    ended: !!(RUN && RUN._ended),
    screen: document.querySelector('#screen').innerText,
    bottom: document.querySelector('#bottom').innerText,
    onward: !!document.querySelector('#bottom .btn.onward'),
    primary: (document.querySelector('#bottom .btn.primary') || {}).textContent || '',
  }));
// A player with `n` words, nothing due, and everything but Real Talk paid.
const seedDone = (page, n) =>
  page.evaluate((n) => {
    for (const w of ORDER.slice(0, n)) introduce(w);
    for (const k of Object.keys(state.items)) state.items[k].d = Date.now() + 3 * 86400000;
    for (const a of XP.ACTS) if (a.key !== 'talk') Day.complete(a.key);
    flushLocal();
    go('home');
  }, n);

async function fresh(browser, time) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') ok(false, 'console: ' + m.text());
  });
  page.on('pageerror', (e) => ok(false, 'page error: ' + e.message));
  page.on('requestfailed', (r) => console.log('  (request failed: ' + r.url().slice(0, 120) + ')'));
  await page.clock.install({ time });
  await page.addInitScript(bridge);
  await page.goto(URL);
  await page.clock.runFor(500);
  return page;
}

const main = async () => {
  const browser = await chromium.launch();

  // ---- 1. the header: Words, Map, and a gear that opens Settings with Lighting first ----
  console.log('Header and settings');
  let page = await fresh(browser, new Date(2026, 11, 22, 9, 0, 0));
  for (const state of ['a fresh save', 'a played day']) {
    if (state === 'a played day') await seedDone(page, 40);
    await page.clock.runFor(400);
    const bar = await page.evaluate(() => {
      const b = document.querySelector('.homebar');
      const gear = b.querySelector('.gear');
      const r = gear.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { text: b.innerText, label: gear.getAttribute('aria-label'), w: r.width, h: r.height, onTop: !!hit && gear.contains(hit), pills: [...b.querySelectorAll('.pill')].map((p) => p.textContent.trim()), theme: !!b.querySelector('.themebtn, [aria-label*="ighting"]') };
    });
    ok(bar.pills.join() === 'Words,Map', state + ': the header has Words and Map', bar.pills);
    ok(bar.label === 'Settings' && bar.w >= 44 && bar.h >= 44, state + ': the gear is labelled and at least 44px', bar);
    ok(bar.onTop, state + ': nothing lies over the gear');
    ok(!bar.theme, state + ': no lighting button in the header');
    await page.click('.homebar .gear');
    await page.clock.runFor(400);
    const sheet = await page.evaluate(() => {
      const s = document.querySelector('#sheets .sheet');
      if (!s) return null;
      const rows = [...s.querySelectorAll('.setrow')];
      return { title: (s.querySelector('h2') || {}).textContent, first: rows[0] ? rows[0].innerText : '', opts: [...s.querySelectorAll('.lightopt')].map((b) => b.textContent.trim() + ':' + b.getAttribute('aria-pressed')), all: s.innerText };
    });
    ok(sheet && /Settings/.test(sheet.title), state + ': the gear opens Settings', sheet && sheet.title);
    ok(sheet && /^Lighting/.test(sheet.first), state + ': Lighting is the first row of Settings', sheet && sheet.first.slice(0, 40));
    ok(sheet && sheet.opts.length === 3 && /Auto/.test(sheet.opts[0]) && /Light/.test(sheet.opts[1]) && /Dark/.test(sheet.opts[2]), state + ': Lighting offers Auto, Light and Dark', sheet && sheet.opts);
    ok(sheet && /Ambience/.test(sheet.all), state + ': Settings has an Ambience row');
    if (state === 'a played day') {
      // live preview: the page behind the sheet relights at once, and the choice is saved
      for (const [i, want] of [[2, 'dark'], [1, 'light']]) {
        await page.evaluate((i) => document.querySelectorAll('#sheets .lightopt')[i].click(), i);
        await page.clock.runFor(300);
        const got = await page.evaluate(() => ({ attr: document.documentElement.getAttribute('data-theme'), saved: state.settings.theme, open: !!document.querySelector('#sheets .sheet'), pressed: [...document.querySelectorAll('#sheets .lightopt')].map((b) => b.getAttribute('aria-pressed')).join() }));
        ok(got.attr === want && got.saved === want && got.open, 'choosing ' + want + ' relights the game behind the open sheet', got);
        ok(got.pressed.split(',')[i] === 'true', want + ' shows as chosen', got.pressed);
      }
      await page.evaluate(() => [...document.querySelectorAll('#sheets .setrow')].find((r) => /^Ambience/.test(r.innerText)).querySelectorAll('button')[1].click());
      await page.clock.runFor(200);
      ok(await page.evaluate(() => state.settings.ambience === false), 'Ambience can be turned off');
    }
    await page.evaluate(() => closeSheet());
    await page.clock.runFor(600);
  }

  // ---- 2. keep going: the chain, its order, no XP, words grow ----
  console.log('Keep going');
  let s = await snap(page);
  const xp0 = s.xp,
    life0 = s.life,
    words0 = s.words;
  const home = await page.evaluate(() => {
    const b = document.querySelector('#bottom .next.onward');
    return b ? b.innerText : null;
  });
  ok(home && /^Keep going/.test(home), 'with nothing left to pay, the bottom button is Keep going', home);
  ok(home && /Practice: no XP, but it moves you up the mountain/.test(home), 'the button says extra rounds earn no XP', home);
  ok(await page.evaluate(() => !!document.querySelector('.tierbox.road .jstrip')), 'home has the road strip');
  await page.click('#bottom .next.onward');
  const keys = [];
  for (let r = 0; r < 7; r++) {
    await page.clock.runFor(900);
    s = await snap(page);
    ok(!!s.run, 'extra round ' + (r + 1) + ' started');
    if (!s.run) break;
    keys.push(s.run);
    const extra = await page.evaluate(() => ({ extra: RUN.extra, practice: RUN.practice }));
    ok(extra.extra === true, 'round ' + (r + 1) + ' (' + s.run + ') is an extra round');
    const w = s.words;
    await playToCard(page, 0);
    await page.clock.runFor(1500);
    s = await snap(page);
    ok(s.xp === xp0 && s.life === life0, 'extra round ' + (r + 1) + ' earned no XP', { xp: s.xp, xp0 });
    ok(/Practice: no XP, but it moves you up the mountain/.test(s.screen), 'the result card of round ' + (r + 1) + ' says it was practice');
    ok(s.kg && s.kg.n === r + 1, 'the day counts ' + (r + 1) + ' extra rounds', s.kg);
    ok(!s.rest, 'good play is never sent to rest (round ' + (r + 1) + ')', s.kg);
    if (keys[r] === 'predict') ok(s.words === w + 5 && /\.jstrip/.test('.jstrip') && (await page.evaluate(() => !!document.querySelector('#screen .jstrip.compact'))), 'a round of new words adds 5 words and shows the traveller on the road', { before: w, after: s.words });
    ok(s.onward && /Back to the table/.test(s.primary), 'the result card offers Keep going beside Back to the table', s.bottom);
    ok(await page.evaluate(() => !document.querySelector('#bottom .btn.onward').classList.contains('primary')), 'Keep going is not the default button');
    // before the fourth round, the words of the first rounds come due
    if (r === 2) await page.clock.runFor(11 * 60 * 1000);
    if (r < 6) await page.click('#bottom .btn.onward');
  }
  console.log('  chain: ' + keys.join(' -> '));
  const CONS = ['memory', 'mix', 'input', 'shadow'];
  ok(keys[0] === 'predict' && keys[1] === 'predict', 'with nothing due, the chain teaches new words first', keys);
  ok(CONS.includes(keys[2]) && CONS.includes(keys[5]), 'every third extra round works on studied words', keys);
  ok(keys[2] !== keys[5], 'the consolidation rounds rotate', keys);
  ok(keys[3] === 'review', 'due reviews come before new words', keys);
  ok(keys[4] === 'review' || keys[4] === 'predict', 'then reviews or new words again', keys);
  await page.evaluate(() => document.querySelector('#bottom .btn.primary').click());
  await page.clock.runFor(900);
  s = await snap(page);
  ok(!s.run, 'Back to the table goes home');
  const beyond = await page.evaluate(() => (document.querySelector('.tierbox.road .beyond') || {}).innerText || '');
  ok(/7 extra rounds/.test(beyond) && new RegExp(s.kg.w + ' new words past the daily set').test(beyond) && s.kg.w === s.words - words0, 'home counts what was done beyond today', { beyond, kg: s.kg, learned: s.words - words0 });
  ok(s.kg.a.length >= 20 && !/0/.test(s.kg.a), 'first answers of extra rounds were tallied', s.kg);

  // ---- 3. the map reacts ----
  console.log('Map');
  const mapWords = s.words;
  await page.evaluate(() => [...document.querySelectorAll('.homebar .pill')].find((b) => b.textContent.trim() === 'Map').click());
  await page.clock.runFor(1200);
  let map = await page.evaluate(() => {
    const S = Journey.stats();
    const stops = [...document.querySelectorAll('.mapsvg .mp-stop')];
    const scr = document.querySelector('#screen');
    const me = document.querySelector('.mapsvg .mp-me').getBoundingClientRect();
    const vr = scr.getBoundingClientRect();
    return { title: document.querySelector('#top').innerText, stops: stops.length, gates: document.querySelectorAll('.mapsvg .mp-gate').length, lit: stops.filter((x) => !x.classList.contains('s0')).length, cur: document.querySelectorAll('.mapsvg .mp-stop.cur').length, sum: document.querySelector('.mapsum').innerText, met: S.met, total: S.total, meVisible: me.top >= vr.top && me.bottom <= vr.bottom, svgs: document.querySelectorAll('.mapsvg').length };
  });
  ok(/The road to HSK 6/.test(map.title), 'the Map button opens the road to HSK 6', map.title);
  ok(map.gates === 6 && map.stops >= 48 && map.stops <= 120, 'six gates, and 8 to 20 waypoints a level', map);
  ok(map.met === mapWords && map.total === 7419, 'the map counts every word met', map);
  ok(map.lit >= 1 && map.cur === 1 && map.meVisible, 'the map opens on the traveller, lanterns lit behind them', map);
  ok(new RegExp((364 - mapWords) + '\\s*words to meet before the HSK 1').test(map.sum.replace(/\n/g, ' ')), 'the summary says how far the next gate is', map.sum);
  // (changed on purpose: one day of play is too thin for an estimate; it used to give one)
  ok(!/about/.test(map.sum) && /play a few more days for an estimate/.test(map.sum), 'on the first day the map gives no estimate, and says one is coming', map.sum);
  const paced = await page.evaluate(() => {
    state.days[XP.shiftKey(todayKey(), -2)] = { done: {}, n: 10 };
    go('map');
    const sum = document.querySelector('.mapsum').innerText;
    const plq = document.querySelector('.mapsvg .mp-gate').textContent;
    document.querySelector('.mapsvg .mp-gate').dispatchEvent(new MouseEvent('click', { bubbles: true }));
    const sheet = document.querySelector('#sheets .sheet').innerText;
    closeSheet();
    go('home');
    const strip = document.querySelector('.tierbox.road .jstrip').innerText;
    delete state.days[XP.shiftKey(todayKey(), -2)];
    go('map');
    return { sum, plq, sheet, strip };
  });
  await page.clock.runFor(1200);
  ok(/about .+ at this week’s pace/.test(paced.sum), 'with three game days behind them, the map gives an estimate at this week’s pace', paced.sum);
  ok(/to meet them/.test(paced.plq) && /to meet them/.test(paced.strip), 'the estimate says it is for meeting the words', paced);
  ok(/To meet them all: about .+ at this week’s pace/.test(paced.sheet) && /over the last 3 days/.test(paced.sheet) && /Known takes longer/.test(paced.sheet), 'the gate sheet spells the estimate out', paced.sheet.slice(0, 300));
  await page.evaluate(() => document.querySelector('.mapsvg .mp-stop.cur').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await page.clock.runFor(500);
  let sheet = await page.evaluate(() => {
    const sh = document.querySelector('#sheets .sheet');
    return sh ? { text: sh.innerText.slice(0, 200), rows: sh.querySelectorAll('.wrow').length, unmet: sh.querySelectorAll('.wrow.unmet').length } : null;
  });
  ok(sheet && sheet.rows >= 8 && /stop \d+ of \d+/.test(sheet.text), 'a waypoint opens a sheet with its words', sheet);
  await page.evaluate(() => document.querySelector('#sheets .wrow').click());
  await page.clock.runFor(500);
  ok(await page.evaluate(() => document.querySelectorAll('#sheets .sheet').length === 2 && !!document.querySelector('#sheets .sheet:first-child .ladder')), 'a word in the sheet opens its card, with the rung ladder');
  const ladder = await page.evaluate(() => {
    const l = document.querySelector('#sheets .sheet:first-child .ladder');
    return { names: [...l.querySelectorAll('.ld-name')].map((x) => x.textContent).join(), here: l.querySelectorAll('.ld-row.here').length, when: (l.querySelector('.ld-when') || {}).textContent || '' };
  });
  ok(['Meaning', 'Listening', 'Recall', 'Write', 'Known'].every((n) => ladder.names.includes(n)) && ladder.here === 1 && ladder.when.length > 2, 'the ladder names five rungs, marks this word’s rung and says when it returns', ladder);
  await page.evaluate(() => {
    closeSheet();
    closeSheet();
  });
  await page.clock.runFor(600);
  await page.evaluate(() => document.querySelector('.mapsvg .mp-gate').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await page.clock.runFor(500);
  sheet = await page.evaluate(() => (document.querySelector('#sheets .sheet') || {}).innerText || '');
  ok(/gate/.test(sheet) && /Known/.test(sheet) && /to go/.test(sheet) && /met all/.test(sheet) && /Mastering/.test(sheet), 'a gate opens its totals, and says what reaching and mastering mean', sheet.slice(0, 120));
  await page.evaluate(() => closeSheet());
  await page.clock.runFor(600);
  // a player with no words this week gets no estimate
  const noPace = await page.evaluate(() => {
    const keep = state.days;
    state.days = {};
    go('map');
    const t = document.querySelector('.mapsum').innerText + ' ' + [...document.querySelectorAll('.mapsvg .mp-gate')].map((g) => g.textContent).join(' ');
    state.days = keep;
    return t;
  });
  ok(!/pace|about/.test(noPace), 'no words learned this week: the map gives no estimate', noPace.slice(0, 160));
  await page.evaluate(() => go('home'));
  await page.clock.runFor(600);

  // ---- 4. play that goes badly ends at the camp ----
  console.log('Rest');
  await page.click('#bottom .next.onward');
  let rounds = 0;
  for (; rounds < 8; rounds++) {
    await page.clock.runFor(900);
    await playToCard(page, 1);
    await page.clock.runFor(1500);
    s = await snap(page);
    if (s.rest) break;
    ok(s.onward, 'not resting yet: Keep going is offered', s.bottom);
    await page.click('#bottom .btn.onward');
  }
  ok(!!s.rest, 'wrong answers round after round end in a rest', s.kg);
  const dec = await page.evaluate(() => PACE.restDecision(dayOf().kg));
  ok(dec.rest && dec.why === s.rest.why, 'the stored rest is what the rule says', { dec, rest: s.rest });
  ok(/That is your edge for today/.test(s.screen) && /Sleep is when it sticks/.test(s.screen) && /opens again tomorrow at 04:00/.test(s.screen) && !/opens again tomorrow\./.test(s.screen), 'the camp card says why, and when the path reopens', s.screen.slice(0, 300));
  ok(/Closed until then: Keep going, new words and practice rounds/.test(s.screen), 'the camp card says what is closed', s.screen.slice(0, 400));
  ok(await page.evaluate(() => !!document.querySelector('#screen .camp .campscene svg')), 'the camp is drawn');
  ok(!s.onward && /Back to the table/.test(s.primary), 'the camp card offers only the way back', s.bottom);
  ok(s.xp === xp0, 'still no XP from extra rounds');
  await page.evaluate(() => document.querySelector('#bottom .btn.primary').click());
  await page.clock.runFor(900);
  let st = await page.evaluate(() => ({
    bottom: document.querySelector('#bottom').innerText,
    onward: !!document.querySelector('#bottom .next.onward'),
    camped: !!document.querySelector('#bottom .next.rest.camped'),
    road: (document.querySelector('.tierbox.road') || {}).innerText || '',
    next: keepGoingNext(),
    size: newRoundSize(),
    predict: actReady('predict'),
    memory: actReady('memory'),
    rows: [...document.querySelectorAll('#screen .act')].map((r) => r.className + '|' + r.querySelector('.status').textContent),
    talkDone: Day.isDone('talk'),
  }));
  ok(!st.onward && st.camped && /opens again tomorrow at 04:00/.test(st.bottom), 'home while resting: no Keep going, and a clear line on when it reopens', st.bottom);
  ok(/Camp for the night/i.test(st.road), 'the road strip shows the camp', st.road);
  ok(st.next === null && st.size === 0 && !st.predict.ok && /opens again/.test(st.predict.line), 'while resting, Keep going and new words are closed', st);
  // (changed on purpose: a paid activity used to open as a practice round while resting)
  ok(!st.memory.ok && /Camp for the night/.test(st.memory.line), 'while resting, an activity that has paid is closed', st.memory);
  ok(st.rows.filter((r) => /camped/.test(r) && /closed for the night/.test(r)).length === 8 && st.rows.some((r) => /Reviews|Done today$/.test(r) && !/camped/.test(r)), 'home shows the paid rows closed, and Reviews not', st.rows);
  const refused = await page.evaluate(() => {
    const n = Day.extra().n;
    startRound('memory');
    const a = !!RUN;
    [...document.querySelectorAll('#screen .act')].find((r) => /From Memory/.test(r.textContent)).click();
    const b = !!RUN;
    startRound('shadow', { chain: true });
    const toastText = (document.querySelector('#toast') || {}).textContent || '';
    // an activity that has not paid yet today stays open, and so does the Dare form
    const done = dayOf().done.memory;
    delete dayOf().done.memory;
    const unpaid = actReady('memory').ok && !campLock('memory');
    dayOf().done.memory = done;
    return { a, b, c: !!RUN, n: Day.extra().n - n, toastText, unpaid, dare: campLock('memory', true) };
  });
  ok(!refused.a && !refused.b && !refused.c && refused.n === 0, 'startRound(\'memory\') is refused while resting, from code and from its row', refused);
  ok(/Camp for the night\. The path opens again tomorrow at 04:00/.test(refused.toastText), 'and a toast says when the path opens', refused.toastText);
  ok(refused.unpaid && refused.dare === null, 'what has not paid yet today, and the Dare, stay open while resting', refused);
  // due Reviews stay open, and so does logging (which still pays)
  await page.clock.runFor(11 * 60 * 1000);
  ok(await page.evaluate(() => actReady('review').ok), 'while resting, due Reviews stay open');
  await page.evaluate(() => {
    startRound('review');
  });
  await page.clock.runFor(900);
  ok(await page.evaluate(() => !!RUN && RUN.key === 'review'), 'a Reviews round starts while resting');
  await playToCard(page, 0);
  await page.clock.runFor(1500);
  s = await snap(page);
  ok(!s.onward, 'a round finished while resting does not offer Keep going', s.bottom);
  await page.evaluate(() => endRound());
  await page.clock.runFor(600);
  await page.evaluate(() => openActivity('talk'));
  await page.clock.runFor(300);
  await page.evaluate(() => document.querySelector('#sheets .chip').click());
  await page.evaluate(() => document.querySelector('#sheets .seal').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
  await page.waitForTimeout(1800);
  await page.clock.runFor(1500);
  s = await snap(page);
  ok(s.xp > xp0, 'while resting, logging Real Talk still pays', { xp: s.xp, xp0 });
  await page.evaluate(() => {
    closeSheet();
    go('home');
  });
  await page.clock.runFor(600);
  // the camp has its own screen
  await page.evaluate(() => document.querySelector('#bottom .next.rest.camped').click());
  await page.clock.runFor(600);
  ok(await page.evaluate(() => !!document.querySelector('#screen .camp') && /04:00/.test(document.querySelector('#screen').innerText)), 'the camp button opens the camp screen');
  await page.evaluate(() => go('home'));
  await page.clock.runFor(300);

  // ---- 5. the tally and the rest survive a backup, a reload, and old saves load unchanged ----
  console.log('Saved state');
  const rt = await page.evaluate(() => {
    // JSON with sorted keys: the same data reads the same whatever order it was written in
    const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => ((o[key] = v[key]), o), {}) : v));
    const day = canon(dayOf());
    const text = exportText();
    const old = JSON.parse(text);
    // the same save as an older version wrote it: no tally, no rest, no ambience setting
    for (const k of Object.keys(old.state.days)) {
      delete old.state.days[k].kg;
      delete old.state.days[k].rest;
    }
    delete old.state.settings.ambience;
    const before = JSON.stringify(old.state);
    const cleaned = cleanState(JSON.parse(before));
    const oldDays = canon(cleaned.days) === canon(old.state.days) && canon(cleaned.items) === canon(old.state.items) && canon(cleaned.book) === canon(old.state.book);
    // wipe, then bring the backup back
    state.days = {};
    state.items = {};
    state.settings.ambience = true;
    const res = importText(text, true);
    return { res, same: canon(dayOf()) === day, amb: state.settings.ambience, theme: state.settings.theme, resting: !!Day.resting(), oldDays, oldAmb: cleaned.settings.ambience, junk: JSON.stringify(cleanState({ days: { [todayKey()]: { kg: { a: 'zz', n: -1 }, rest: 'yes' } } }).days[todayKey()] || {}) };
  });
  ok(rt.res && rt.res.ok && rt.same && rt.resting, 'a backup carries the day’s tally and the rest, and restores them', rt);
  ok(rt.amb === false && rt.theme === 'light', 'a backup carries the Ambience and Lighting settings', rt);
  ok(rt.oldDays && rt.oldAmb === true, 'an older save loads unchanged, with Ambience on', rt);
  ok(!/kg|rest/.test(rt.junk), 'a broken tally or rest in a save is dropped', rt.junk);
  await page.evaluate(() => flushLocal());
  await page.reload();
  await page.clock.runFor(600);
  st = await page.evaluate(() => ({ resting: !!Day.resting(), kg: dayOf().kg, camped: !!document.querySelector('#bottom .next.rest.camped'), amb: state.settings.ambience }));
  ok(st.resting && st.kg && st.kg.n >= 8 && st.camped && st.amb === false, 'the rest, the tally and the settings survive a reload', st);

  // ---- 6. the next game day at 04:00 ----
  console.log('Next day');
  const until = await page.evaluate(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 3, 59, 0).getTime() - Date.now();
  });
  await page.clock.runFor(until);
  await page.evaluate(() => render());
  ok(await page.evaluate(() => !!Day.resting() && newRoundSize() === 0), 'at 03:59 the camp still stands');
  await page.clock.runFor(2 * 60 * 1000);
  await page.evaluate(() => render());
  await page.clock.runFor(300);
  st = await page.evaluate(() => ({ resting: !!Day.resting(), size: newRoundSize(), predict: actReady('predict').ok, extra: Day.extra(), bottom: document.querySelector('#bottom').innerText }));
  ok(!st.resting && st.size > 0 && st.predict && st.extra.n === 0 && /^Next:/.test(st.bottom), 'at 04:01 the path is open again and the day starts clean', st);

  // ---- 7. two extra rounds in a row left early ----
  console.log('Leaving early');
  await seedDone(page, 0);
  await page.clock.runFor(600);
  for (let i = 1; i <= 2; i++) {
    await page.evaluate(() => document.querySelector('#bottom .next.onward').click());
    await page.clock.runFor(900);
    // answer once, then leave by the cross and confirm
    for (let n = 0; n < 40 && !(await page.evaluate(() => RUN && RUN.touched)); n++) {
      await page.evaluate(`(${step.toString()})(0, ${rand()})`);
      await page.clock.runFor(700);
    }
    await page.evaluate(() => document.querySelector('#top .iconbtn').click());
    await page.clock.runFor(300);
    await page.evaluate(() => [...document.querySelectorAll('#bottom .btn')].find((b) => b.textContent.trim() === 'Leave').click());
    await page.clock.runFor(900);
    st = await page.evaluate(() => ({ q: (dayOf().kg || {}).q, rest: dayOf().rest || null, camp: !!document.querySelector('#screen .camp'), run: !!RUN }));
    if (i === 1) ok(st.q === 1 && !st.rest && !st.run, 'one extra round left early is noted, nothing more', st);
    else ok(st.rest && st.rest.why === 'quit' && st.camp, 'a second one in a row sends the player to camp', st);
  }
  await page.context().close();

  // ---- 7b. one hard round is a warning; a second in a row is the camp; a rest lasts 8 hours ----
  console.log('Warning, then camp');
  page = await fresh(browser, new Date(2026, 11, 23, 0, 40, 0));
  const CONS2 = ['memory', 'mix', 'input', 'shadow'];
  const hardRound = async () => {
    await page.evaluate(() => RUN && endRound());
    await seedDone(page, 40);
    await page.evaluate(() => {
      const d = dayRec();
      delete d.rest;
      d.kg = { a: '1'.repeat(40), n: 11, w: 0, q: 0 }; // (after 12 rounds the round on studied words is From Memory, which can be failed)
      startRound('memory', { chain: true });
    });
    await page.clock.runFor(900);
    await playToCard(page, 1);
    await page.clock.runFor(1500);
    return snap(page);
  };
  s = await hardRound();
  ok(s.kg && s.kg.hard === 1 && s.kg.last && s.kg.last[1] >= 6 && s.kg.last[0] * 2 < s.kg.last[1], 'a From Memory round answered wrong is a hard round', s.kg);
  ok(!s.rest, 'one hard round after a clean run does not end the day', s.rest);
  ok(/That one was hard/.test(s.screen) && /One more, or camp\?/.test(s.screen), 'the card asks: one more, or camp?', s.screen.slice(0, 200));
  ok(s.onward && (await page.evaluate(() => !!document.querySelector('#screen .btn.campnow'))), 'it offers Keep going and Camp for the night', s.bottom);
  let nxt = await page.evaluate(() => keepGoingNext().key);
  ok(CONS2.includes(nxt), 'after a hard round the next round is one on studied words', nxt);
  await page.click('#bottom .btn.onward');
  await page.clock.runFor(900);
  ok(CONS2.includes(await page.evaluate(() => RUN && RUN.key)), 'and that is the round Keep going starts');
  await playToCard(page, 1);
  await page.clock.runFor(1500);
  s = await snap(page);
  ok(s.rest && s.rest.why === 'round' && /Two hard rounds in a row/.test(s.screen), 'a second hard round in a row ends at the camp', { rest: s.rest, kg: s.kg });
  const span = s.rest ? s.rest.until - s.rest.t : 0;
  ok(span >= 8 * 3600000 && span <= 8.25 * 3600000, 'a rest that begins after midnight lasts 8 hours (to the quarter hour), not until 04:00', span / 3600000);
  ok(/opens again at 0[89]:\d\d\./.test(s.screen) && !/tomorrow/.test(s.screen), 'the camp card gives that one time', s.screen.slice(0, 260));
  await page.evaluate(() => document.querySelector('#bottom .btn.primary').click());
  await page.clock.runFor(900);
  // 04:01: a new game day, and still camped
  await page.clock.runFor((await page.evaluate(() => XP.dayEnd(Date.now()) - Date.now())) + 60000);
  st = await page.evaluate(() => ({ resting: !!Day.resting(), predict: actReady('predict'), memory: actReady('memory').ok, bottom: document.querySelector('#bottom').innerText, road: document.querySelector('.tierbox.road').innerText, key: todayKey() }));
  ok(st.resting && !st.predict.ok && /reopen at 0[89]:\d\d/.test(st.predict.line), 'at 04:01 the camp still stands: new words are closed', st);
  ok(st.memory && /^Next:/.test(st.bottom) && /opens again at 0[89]:\d\d/.test(st.road), 'what can pay on the new day is open, and home says when the path reopens', st);
  await page.clock.runFor((await page.evaluate(() => Day.resting().until - Date.now())) + 60000);
  await page.clock.runFor(300);
  st = await page.evaluate(() => ({ resting: !!Day.resting(), predict: actReady('predict').ok, road: document.querySelector('.tierbox.road').innerText }));
  ok(!st.resting && st.predict && !/Camp for the night/i.test(st.road), '8 hours on the path is open again, and home has redrawn itself', st);
  // the player's own choice at the warning
  s = await hardRound();
  ok(/That one was hard/.test(s.screen) && !s.rest, 'warned again on the new day');
  await page.click('#screen .btn.campnow');
  await page.clock.runFor(900);
  s = await snap(page);
  ok(s.rest && s.rest.why === 'choice' && /That is your edge for today/.test(s.screen) && !s.onward, 'Camp for the night at the warning makes camp', { rest: s.rest, bottom: s.bottom });
  // a good round after the warning clears it
  s = await hardRound();
  await page.click('#bottom .btn.onward');
  await page.clock.runFor(900);
  await playToCard(page, 0);
  await page.clock.runFor(1500);
  s = await snap(page);
  ok(!s.rest && s.kg && !s.kg.hard && !/That one was hard/.test(s.screen) && s.onward, 'a good round after the warning clears it', { kg: s.kg, rest: s.rest });
  // what a long day costs tomorrow, and the brake on new words
  const cost = await page.evaluate(() => {
    endRound();
    for (const w of ORDER.slice(40, 100)) introduce(w);
    const end = XP.dayEnd(Date.now());
    let i = 0;
    for (const k of Object.keys(state.items)) state.items[k].d = i++ < 70 ? end : end + 3 * 86400000;
    go('home');
    return { due: dueWords().length, tomorrow: dueTomorrow(), size: newRoundSize(), line: tomorrowLine(), beyond: (document.querySelector('.tierbox.road .beyond') || {}).innerText || '', predict: actReady('predict').line };
  });
  ok(cost.due === 0 && cost.tomorrow === 70 && cost.size === 2, 'with 70 reviews waiting tomorrow and none due now, new words come two at a time', cost);
  ok(/Tomorrow: about 70 reviews waiting/.test(cost.line) && /Tomorrow: about 70 reviews waiting/.test(cost.beyond) && /fewer while reviews pile up/.test(cost.predict), 'home says what the long day costs tomorrow', cost);
  await page.context().close();

  // ---- 8. small phone, dark: nothing spills, targets are big enough ----
  console.log('Small phone');
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 1 });
  page = await ctx.newPage();
  page.on('pageerror', (e) => ok(false, 'page error: ' + e.message));
  await page.clock.install({ time: new Date(2026, 11, 22, 21, 0, 0) });
  await page.addInitScript(bridge);
  await page.goto(URL);
  await page.clock.runFor(500);
  await page.evaluate(() => {
    state.settings.theme = 'dark';
    applyTheme();
  });
  await seedDone(page, 60);
  await page.clock.runFor(600);
  const fit = () =>
    page.evaluate(() => {
      const bad = [];
      const vw = innerWidth;
      for (const el of document.querySelectorAll('#top *, #screen *, #bottom *, #sheets *')) {
        if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        if (r.right > vw + 1 || r.left < -1) bad.push('spills: ' + el.tagName + '.' + String(el.className.baseVal || el.className).slice(0, 30));
        if (el.tagName === 'BUTTON' && getComputedStyle(el).visibility !== 'hidden' && (r.height < 43.5 || r.width < 43.5)) bad.push('small: ' + (el.getAttribute('aria-label') || el.textContent.trim().slice(0, 20)) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
      }
      return bad.slice(0, 6);
    });
  let bad = await fit();
  ok(!bad.length, 'home at 360x640: nothing spills, buttons are at least 44px', bad);
  await page.evaluate(() => go('map'));
  await page.clock.runFor(1200);
  bad = await fit();
  ok(!bad.length, 'the map at 360x640: nothing spills, buttons are at least 44px', bad);
  ok(await page.evaluate(() => /晚上好/.test(document.querySelector('#screen').innerText + document.querySelector('#top').innerText) || (go('home'), /晚上好/.test(document.querySelector('#top').innerText + document.querySelector('#screen').innerText))), 'at nine in the evening the header says 晚上好');

  await browser.close();
  console.log('\n' + checks + ' checks. ' + (problems.length ? problems.length + ' problem(s)' : 'No problems found'));
  process.exit(problems.length ? 1 : 0);
};
main();
