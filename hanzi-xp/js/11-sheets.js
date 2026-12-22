/*
 * Hanzi XP - 11-sheets.js
 * The three sheets that slide up over the table: the ledger (how today's number is made),
 * logging something done away from the app, and settings.
 */
'use strict';

// ---------- the ledger ----------
function openLedger() {
  const key = todayKey();
  const sc = Day.score();
  const d = dayOf();
  const rows = [];
  for (const a of XP.ACTS) {
    const e = d.done[a.key];
    rows.push(h('tr', { class: e ? '' : 'off' }, h('td', null, h('div', { class: 'lrow' }, h('span', { class: 'lant' + (e ? ' lit' : ''), lang: 'zh-CN', 'aria-hidden': 'true' }, a.tag), h('div', null, a.name, h('div', { class: 'muted small' }, a.rule + (e && e.via === 'log' ? ' · logged' : ''))))), h('td', null, e ? String(a.xp) : '–')));
  }
  rows.push(h('tr', { class: 'sum' }, h('td', null, 'Base'), h('td', null, String(sc.base))));
  const mult = (label, why, tenths) => h('tr', { class: tenths === 10 ? 'off' : '' }, h('td', null, label, h('div', { class: 'muted small' }, why)), h('td', null, XP.fmtMult(tenths)));
  const sShown = sc.keys.length ? sc.s : XP.streakTenths(Day.streak() + 1);
  const streakWhy = sc.streak ? plural(sc.streak, 'day') + ' in a row. ×1.1 after 7 days, up to ×1.5 after 35.' : 'Grows by ×0.1 for every 7 days in a row, up to ×1.5.';
  const dareWhy = d.u ? (d.u.via === 'talk' ? 'You talked with a real person today.' : 'You won today’s Dare.') : 'Did something uncomfortable: win the Dare or log Real Talk.';
  const passiveWhy = sc.p < 10 ? 'Only listening so far today. Any active task lifts this.' : 'Applies only when Listen & Read is all you did.';
  const past = XP.ledger(state.days)
    .filter((r) => r.key !== key)
    .slice(-14)
    .reverse();
  const body = h(
    'div',
    { class: 'stack loose' },
    h('table', { class: 'ledger' }, h('tbody', null, rows, mult('Streak', streakWhy, sShown), mult('Uncomfortable', dareWhy, sc.u), mult('Passive only', passiveWhy, sc.p), h('tr', { class: 'sum' }, h('td', null, 'Today'), h('td', null, sc.total + ' XP')))),
    h('p', { class: 'muted small' }, 'Each activity pays once a day. Extra rounds are practice. The day turns over at 4 in the morning. The most a day can be worth is ' + XP.BASE_MAX + ' base, or ' + Math.floor((XP.BASE_MAX * 15 * 15 + 50) / 100) + ' with both bonuses at their ceiling.'),
    past.length
      ? h(
          'div',
          null,
          h('div', { class: 'label' }, 'Earlier days'),
          h(
            'table',
            { class: 'ledger' },
            h(
              'tbody',
              null,
              past.map((r) =>
                h(
                  'tr',
                  null,
                  h('td', null, fmtDay(r.key), h('div', { class: 'muted small', lang: 'zh-CN' }, r.keys.map((k) => XP.ACT[k].tag).join(' '), h('span', { lang: 'en' }, '  ' + r.base + (r.s > 10 ? ' ' + XP.fmtMult(r.s) : '') + (r.u > 10 ? ' ' + XP.fmtMult(r.u) : '') + (r.p < 10 ? ' ' + XP.fmtMult(r.p) : '')))),
                  h('td', null, String(r.total)),
                ),
              ),
            ),
          ),
        )
      : null,
    h('p', { class: 'muted small' }, Day.lifetime().toLocaleString('en') + ' XP in all.'),
  );
  openSheet('Today’s ledger', body);
}

// ---------- logging real-life practice ----------
// An activity can declare  log: {intro, chips: [{v, label, pay: false?}], note: 'placeholder' | false}.
// Logging is on the player's honour: one choice of what was done, a hold to seal it, undo the same day.
function openLog(key, extra) {
  const a = XP.ACT[key];
  const def = ACTIVITY[key];
  const spec = def && def.log;
  if (!spec) return;
  if (Day.isDone(key)) return toast(a.name + ' is already done today.');
  let choice = null;
  const note = spec.note === false ? null : h('input', { type: 'text', maxlength: '80', placeholder: spec.note || 'A few words about it (optional)', 'aria-label': 'Note' });
  const warn = h('p', { class: 'muted small', role: 'status' });
  const gain = XP.gainIf(state.days, todayKey(), key);
  const seal = holdSeal('Hold to log · ' + plus(gain), () => {
    const before = Day.score();
    const info = { via: 'log' };
    const text = [choice.short || choice.label, note ? note.value.trim() : ''].filter(Boolean).join(', ');
    if (text) info.note = text.slice(0, 120);
    Day.complete(key, info);
    if (key === 'talk') Day.uncomfortable('talk');
    const after = Day.score();
    closeAllSheets();
    go('home', { celebrate: { key, before, after } });
    toast(a.name + ' logged', { action: 'Undo', onAction: () => undoLogged(key) });
  });
  seal.disabled = true;
  const pick = chips(
    spec.chips.map((c) => ({ v: c.v, label: c.label })),
    null,
    (v) => {
      choice = spec.chips.find((c) => c.v === v);
      const pays = choice.pay !== false;
      seal.disabled = !pays;
      warn.textContent = pays ? '' : choice.why || 'That does not count yet.';
    },
  );
  const body = h(
    'div',
    { class: 'stack' },
    h('p', null, spec.intro),
    extra || null,
    h('div', { class: 'field' }, h('span', { class: 'label' }, spec.q || 'What did you do?'), pick),
    note ? h('div', { class: 'field' }, h('span', { class: 'label' }, 'Note'), note) : null,
    warn,
    seal,
    h('p', { class: 'honest' }, 'The game cannot check this. It trusts you, once a day. Until the day ends you can take it back with Undo on its row.'),
  );
  openSheet('Log ' + a.name, body);
}

// ---------- settings ----------
function copyOut(text) {
  try {
    if (window.AndroidApp && window.AndroidApp.copyText) {
      window.AndroidApp.copyText(text);
      return Promise.resolve(true);
    }
  } catch (e) {}
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).then(() => true, () => false);
  return Promise.resolve(false);
}
function openSettings() {
  const row = (title, sub, control) => h('div', { class: 'setrow' }, h('div', null, h('div', null, h('b', null, title)), sub ? h('div', { class: 'muted small' }, sub) : null), control);

  // voice
  const voiceLine = h('div', { class: 'muted small' });
  const paintVoice = () => {
    voiceLine.textContent = audio.recorded ? 'Recorded voice: ' + audio.pack.voice + (audio.ttsAvailable ? '. Lines without a recording use this device’s voice.' : '.') : audio.available ? 'A Chinese voice is ready.' : audio.native ? 'No Chinese voice on this phone yet. Install one in the phone’s voice settings.' : 'This browser has no Chinese voice. Listening tasks stay closed here.';
  };
  paintVoice();
  audio.listeners.add(paintVoice);
  const test = h('button', { class: 'btn sm', type: 'button', onclick: () => (audio.available ? audio.speak('你好，我在学中文。') : toast('No Chinese voice found.')) }, 'Test voice');
  const voiceSet = audio.native
    ? h(
        'button',
        {
          class: 'btn sm',
          type: 'button',
          onclick: () => {
            try {
              window.AndroidApp.openVoiceSettings();
            } catch (e) {}
          },
        },
        'Voice settings',
      )
    : null;

  const voicePick = audio.pack
    ? row(
        'Which voice',
        'The recorded voice, or the one built into this device.',
        chips(
          [
            { v: 'recorded', label: audio.pack.voice },
            { v: 'phone', label: 'Device' },
          ],
          state.settings.voice === 'phone' ? 'phone' : 'recorded',
          (v) => {
            setSetting('voice', v);
            paintVoice();
          },
        ),
      )
    : null;

  // backup
  const area = h('textarea', { 'aria-label': 'Backup text', placeholder: 'Paste a backup text here (Hanzi XP or Hanzi Flow)', spellcheck: 'false' });
  const backupMsg = h('p', { class: 'muted small', role: 'status' });
  const doCopy = () => {
    const text = exportText();
    copyOut(text).then((ok) => {
      if (ok) backupMsg.textContent = 'Backup copied. Paste it somewhere safe, such as a note or an email to yourself.';
      else {
        area.value = text;
        area.select();
        backupMsg.textContent = 'Copy the text in the box and keep it somewhere safe.';
      }
    });
  };
  const doPaste = () => {
    try {
      if (window.AndroidApp && window.AndroidApp.pasteText) {
        area.value = window.AndroidApp.pasteText() || '';
        return;
      }
    } catch (e) {}
    if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then((t) => (area.value = t), () => area.focus());
    else area.focus();
  };
  const restoreBox = h('div');
  const doRestore = () => {
    const res = importText(area.value, false);
    if (!res.ok) return (backupMsg.textContent = res.why);
    const what = res.kind === 'Hanzi XP' ? 'This replaces everything here with the backup: ' + plural(res.words, 'word') + ' and ' + plural(res.days, 'day') + ' of scores.' : 'This adds ' + plural(res.words, 'word') + ' from Hanzi Flow, with their review dates. Old XP is not carried over: it was scored by different rules.';
    setKids(
      restoreBox,
      h('p', null, what),
      holdSeal('Hold to restore', () => {
        importText(area.value, true);
        applyTheme();
        closeAllSheets();
        go('home');
        toast('Backup restored');
      }),
    );
    backupMsg.textContent = '';
  };

  const resetBox = h('div');
  const body = h(
    'div',
    { class: 'stack' },
    row('Theme', 'Auto follows your phone.', chips([{ v: 'auto', label: 'Auto' }, { v: 'light', label: 'Light' }, { v: 'dark', label: 'Dark' }], state.settings.theme, (v) => { setSetting('theme', v); applyTheme(); })),
    row('Speech speed', null, chips([{ v: 'slow', label: 'Slow' }, { v: 'normal', label: 'Normal' }], state.settings.rate, (v) => setSetting('rate', v))),
    h('div', { class: 'setrow' }, h('div', null, h('div', null, h('b', null, 'Voice')), voiceLine), h('div', { class: 'row' }, test, voiceSet)),
    voicePick,
    row('Sounds and vibration', 'Clicks and chimes. Speech is separate.', onOff(state.settings.sfx, (v) => setSetting('sfx', v))),
    row('Answer with tiles', 'For when you have no Chinese keyboard. Typing teaches more.', onOff(state.settings.tiles, (v) => setSetting('tiles', v))),
    h('div', { class: 'label', style: 'margin-top:10px' }, 'Backup'),
    h('p', { class: 'muted small' }, 'Your progress lives only on this device. A backup is a piece of text you can keep anywhere.'),
    h('div', { class: 'row wrap' }, h('button', { class: 'btn sm', type: 'button', onclick: doCopy }, 'Copy backup'), h('button', { class: 'btn sm', type: 'button', onclick: doPaste }, 'Paste'), h('button', { class: 'btn sm', type: 'button', onclick: doRestore }, 'Restore from text')),
    h('div', { class: 'field' }, area),
    backupMsg,
    restoreBox,
    h('div', { class: 'label', style: 'margin-top:10px' }, 'Start over'),
    resetBox,
    h('div', { class: 'label', style: 'margin-top:10px' }, 'Credits'),
    h(
      'p',
      { class: 'muted small' },
      'Words: complete-hsk-vocabulary (MIT) with CC-CEDICT definitions (CC BY-SA 4.0). Characters and strokes: Make Me a Hanzi (LGPL-3.0 and Arphic Public License). Sentences: iam-nazmul/chinese (MIT) and Tatoeba through hsk-annotated-corpus (CC BY 2.0 FR). Writing: Hanzi Writer (MIT). Numerals: Barlow Condensed (OFL). Recorded voice made with ElevenLabs. ' + (audio.native ? 'App build ' + appVersion() + '.' : ''),
    ),
  );
  const armReset = () =>
    setKids(
      resetBox,
      h('button', { class: 'btn sm danger', type: 'button', onclick: () => setKids(resetBox, h('p', null, 'This erases every word, score and streak on this device.'), holdSeal('Hold to erase everything', () => { resetAll(); closeAllSheets(); go('home'); toast('Started over'); }, { ms: 2500 }), h('button', { class: 'link', type: 'button', onclick: armReset }, 'Keep my progress')) }, 'Erase all progress'),
    );
  armReset();
  openSheet('Settings', body, { onClose: () => { audio.listeners.delete(paintVoice); audio._changed(); } });
}
function appVersion() {
  try {
    return String(window.AndroidApp.version());
  } catch (e) {
    return '';
  }
}
