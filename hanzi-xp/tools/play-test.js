/*
 * Hanzi XP - tools/play-test.js
 * Plays the real game in a headless browser, the way a player would, across several game days,
 * and checks the score against the rules. Needs Playwright and a static server:
 *
 *   python3 -m http.server 8765 --directory hanzi-xp &
 *   node hanzi-xp/tools/play-test.js [http://localhost:8765/index.html] [screenshot-dir]
 *
 * The page gets a stand-in for the Android bridge so that speech "works" and finishes on time.
 * Answer parts expose what is needed to answer them (see "read by tools/play-test.js" in
 * js/08-parts.js). The bot answers wrongly now and then on purpose, to walk the miss paths.
 */
const { chromium } = require('playwright');
const URL = process.argv[2] || 'http://localhost:8765/index.html';
const SHOTS = process.argv[3] || null;

let seed = 12345;
const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
const problems = [];
let snaps = 0,
  curDay = 0;
const note = (m) => {
  problems.push(m);
  console.log('  PROBLEM: ' + m);
};

function bridge() {
  let n = 0;
  window.__spoken = [];
  window.AndroidApp = {
    voiceReady: () => true,
    speak: (text, rate, id) => {
      window.__spoken.push(text);
      const my = ++n;
      setTimeout(() => window.onAndroidSpeech && window.onAndroidSpeech(id, 'start'), 20);
      setTimeout(() => my === n && window.onAndroidSpeech && window.onAndroidSpeech(id, 'done'), 200 + text.length * 60);
    },
    stop: () => {
      n++;
    },
    openVoiceSettings: () => {},
    systemDark: () => false,
    setBars: () => {},
    haptic: () => {},
    keepAwake: () => {},
    copyText: (t) => (window.__copied = t),
    pasteText: () => window.__copied || '',
    version: () => 'test',
  };
}

// One step of play inside the page. Returns a short description of what it did, or '' if idle.
function step(wrongRate, r) {
  const q = (s, root) => (root || document).querySelector(s);
  const qa = (s, root) => [...(root || document).querySelectorAll(s)];
  const screen = q('#screen'),
    bottom = q('#bottom');
  const clickable = (b) => b && !b.disabled && b.offsetParent !== null;
  // feedback strip or any enabled primary button that is not a "Check"
  const primary = qa('.btn.primary', bottom).find(clickable);
  const check = qa('.btn.primary', bottom).find((x) => x.textContent === 'Check');
  const opts = qa('.opt', screen);
  if (opts.length && !opts[0].disabled) {
    const right = opts.find((o) => o._right);
    if (!right) return 'ERR no right option';
    const wrong = opts.filter((o) => !o._right);
    (r < wrongRate && wrong.length ? wrong[0] : right).click();
    return 'pick';
  }
  const board = q('.board', screen);
  if (board) {
    const tiles = qa('.mt', board).filter((t) => !t.classList.contains('gone'));
    if (tiles.length && !tiles.some((t) => t.classList.contains('no'))) {
      const left = tiles.filter((t, i) => qa('.mt', board).indexOf(t) % 2 === 0);
      const rightCol = tiles.filter((t) => !left.includes(t));
      const a = left[0];
      let b = rightCol.find((t) => t._w === a._w);
      if (r < wrongRate && rightCol.length > 1) b = rightCol.find((t) => t._w !== a._w);
      a.click();
      b.click();
      return 'match';
    }
    if (tiles.length) return 'wait';
  }
  const type = q('.asktype', screen);
  if (type && check) {
    const input = q('.hzin', type);
    const ans = r < wrongRate ? '错' : type._answer;
    if (input) input.value = ans;
    else {
      for (const ch of ans) {
        const t = qa('.stiles:not(.tray) .stile', type).find((x) => x.textContent === ch && !x.classList.contains('used'));
        if (t) t.click();
      }
      if (!q('.tray', type).children.length) qa('.stiles:not(.tray) .stile', type)[0].click();
    }
    q('.btn.primary', bottom).click();
    return 'type';
  }
  const strokes = q('.strokes', screen);
  if (strokes && strokes._settle && !strokes._settled) {
    if (q('.tzg svg', strokes)) {
      strokes._settled = true;
      strokes._settle(r < wrongRate);
      return 'write';
    }
    return 'wait';
  }
  const build = q('.build', screen);
  if (build && check && !q('.tray', build).classList.contains('right') && !q('.tray', build).classList.contains('wrong')) {
    const want = r < wrongRate ? build._answer.slice().reverse() : build._answer;
    for (const t of want) {
      const b = qa('.stiles:not(.tray) .stile', build).find((x) => x.textContent === t && !x.classList.contains('used'));
      if (b) b.click();
    }
    q('.btn.primary', bottom).click();
    return 'build';
  }
  const seal = qa('.seal', document).find((s) => clickable(s) && !s.classList.contains('full'));
  if (seal && !seal._held) {
    seal._held = true;
    seal.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    return 'seal';
  }
  const stiles = qa('.stile[aria-pressed="false"]', screen);
  if (stiles.length && primary && primary.disabled) {
    stiles[0].click();
    return 'tap word';
  }
  if (stiles.length && !primary && q('.ring', screen)) {
    stiles[0].click();
    return 'tap word';
  }
  const input = q('.hzin', screen);
  if (input && !type && primary) {
    input.value = '我很好谢谢你';
    primary.click();
    return 'free type';
  }
  if (primary && primary.textContent !== 'Check') {
    primary.click();
    return 'press ' + primary.textContent;
  }
  const grow = qa('.btn', bottom).filter(clickable);
  if (grow.length && !primary) {
    grow[grow.length - 1].click();
    return 'press ' + grow[grow.length - 1].textContent;
  }
  return '';
}

async function playRound(page, label, wrongRate) {
  let idle = 0,
    steps = 0;
  const seen = [];
  while (await page.evaluate(() => !!RUN)) {
    const did = await page.evaluate(`(${step.toString()})(${wrongRate}, ${rand()})`);
    if (did.startsWith('ERR')) note(label + ': ' + did);
    let fresh = false;
    if (did && did !== 'wait') {
      idle = 0;
      steps++;
      if (!seen.includes(did)) {
        seen.push(did);
        fresh = true;
      }
    } else idle++;
    await page.clock.runFor(did === 'wait' || !did ? 1500 : 700);
    // The hold-to-seal fill is a real animation, which the fake clock does not drive.
    await page.waitForTimeout(did === 'seal' ? 1800 : 15);
    if (SHOTS && process.env.SNAP && curDay === +process.env.SNAP && (fresh || steps === 0) && snaps < 90) await page.screenshot({ animations: 'disabled', path: SHOTS + '/s' + String(snaps + 1).padStart(2, '0') + '-' + label.replace(/\W+/g, '_') + '-' + String(++snaps && 0 || '') + did.replace(/\W+/g, '_').slice(0, 18) + '.png' });
    if (idle > 80) {
      note(label + ': stuck. Screen: ' + (await page.evaluate(() => document.querySelector('#screen').innerText.slice(0, 200).replace(/\n/g, ' | '))) + ' || bottom: ' + (await page.evaluate(() => document.querySelector('#bottom').innerText.replace(/\n/g, ' | '))));
      if (SHOTS) await page.screenshot({ animations: 'disabled', path: SHOTS + '/stuck-' + label.replace(/\W+/g, '_') + '.png' });
      await page.evaluate(() => endRound());
      return false;
    }
    if (steps > 600) {
      note(label + ': never ends');
      await page.evaluate(() => endRound());
      return false;
    }
  }
  console.log('  ' + label + ': ' + steps + ' steps (' + seen.join(', ') + ')');
  return true;
}

async function start(page, key, opts) {
  const r = await page.evaluate(([k, o]) => {
    const rd = ACTIVITY[k].ready(o || {});
    if (rd.ok) startRound(k, o || {});
    return rd;
  }, [key, opts]);
  return r;
}

const main = async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => {
    if (m.type() === 'error') note('console: ' + m.text());
  });
  page.on('pageerror', (e) => note('page error: ' + e.message));
  await page.clock.install({ time: new Date(2026, 11, 22, 9, 0, 0) });
  await page.addInitScript(bridge);
  await page.goto(URL);
  await page.clock.runFor(500);

  const expectBase = { talk: 50, memory: 40, review: 35, shadow: 30, fix: 30, input: 25, predict: 20, mix: 20, culture: 15, selftalk: 15 };
  const order = ['predict', 'review', 'memory', 'shadow', 'input', 'mix', 'culture', 'selftalk', 'fix'];
  for (let day = 1; day <= 9; day++) {
    curDay = day;
    console.log('Day ' + day + '  ' + (await page.evaluate(() => todayKey())));
    const wrong = day % 3 === 0 ? 0.45 : 0.12;
    const played = [];
    for (const key of order) {
      if (key === 'review') await page.clock.runFor(11 * 60 * 1000);
      const rd = await start(page, key);
      if (!rd.ok) {
        console.log('  ' + key + ': closed (' + rd.line + ')');
        continue;
      }
      if (await playRound(page, key, wrong)) played.push(key);
    }
    // second Guess First round as practice, and a Dare from day 3 on
    if (day >= 2) {
      const rd = await start(page, 'predict');
      if (rd.ok) await playRound(page, 'predict (practice)', wrong);
    }
    const dare = await page.evaluate(() => dareToday());
    if (dare && dare.state === 'open') {
      const rd = await start(page, dare.key, { dare: true });
      if (rd.ok) await playRound(page, 'dare ' + dare.key, day % 4 === 0 ? 0.9 : 0.05);
      console.log('  dare ' + dare.key + ' -> ' + (await page.evaluate(() => (dayOf().dare || {}).state)));
    }
    // Real Talk is logged on day 2
    if (day === 2) {
      await page.evaluate(() => openActivity('talk'));
      await page.evaluate(() => document.querySelector('#sheets .chip').click());
      await page.evaluate(() => document.querySelector('#sheets .seal').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));
      await page.waitForTimeout(1800);
      played.push('talk');
    }
    const sc = await page.evaluate(() => ({ sc: Day.score(), done: Object.keys(dayOf().done), streak: Day.streak(), words: studiedCount(), due: dueWords().length, book: state.book.length, life: Day.lifetime(), u: !!dayOf().u }));
    const base = sc.done.reduce((n, k) => n + expectBase[k], 0);
    const want = Math.floor((base * sc.sc.s * sc.sc.u * sc.sc.p + 500) / 1000);
    if (sc.sc.base !== base || sc.sc.total !== want) note('day ' + day + ' score mismatch: ' + JSON.stringify(sc));
    for (const k of played) if (!sc.done.includes(k)) console.log('  (finished but unpaid: ' + k + ')');
    console.log('  => ' + sc.sc.total + ' XP (base ' + sc.sc.base + ' s' + sc.sc.s + ' u' + sc.sc.u + ' p' + sc.sc.p + '), done ' + sc.done.length + '/10, streak ' + sc.streak + ', words ' + sc.words + ', due ' + sc.due + ', book ' + sc.book + ', lifetime ' + sc.life);
    if (SHOTS && (day === 1 || day === 3 || day === 9)) {
      await page.waitForTimeout(50);
      await page.screenshot({ animations: 'disabled', path: SHOTS + '/day' + day + '-home.png' });
    }
    // sleep until 09:00 tomorrow
    await page.clock.runFor(24 * 3600 * 1000 - (await page.evaluate(() => Date.now() - new Date(new Date().setHours(9, 0, 0, 0)).getTime())));
    await page.evaluate(() => render());
  }
  // The saved state survives a reload.
  const before = await page.evaluate(() => JSON.stringify([Day.lifetime(), studiedCount()]));
  await page.evaluate(() => flushLocal());
  await page.reload();
  await page.clock.runFor(500);
  const after = await page.evaluate(() => JSON.stringify([Day.lifetime(), studiedCount()]));
  if (before !== after) note('state changed across reload: ' + before + ' -> ' + after);
  await browser.close();
  console.log(problems.length ? '\n' + problems.length + ' problem(s)' : '\nNo problems found');
  process.exit(problems.length ? 1 : 0);
};
// tools/keep-going-test.js plays with the same hands.
module.exports = { bridge, step };
if (require.main === module) main();
