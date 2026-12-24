/*
 * Hanzi XP - 11-sheets.js
 * The three sheets that slide up over the table: the ledger (how today's number is made),
 * logging something done away from the app, and settings (lighting first, then sound, voice,
 * backup).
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
    h('p', { class: 'muted small' }, 'Each activity pays once a day. Extra rounds (Keep going) are practice: no XP, but they teach words and move you along the road. The day turns over at 4 in the morning. The most a day can be worth is ' + XP.BASE_MAX + ' base, or ' + Math.floor((XP.BASE_MAX * 15 * 15 + 50) / 100) + ' with both bonuses at their ceiling.'),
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
// A thumbnail of the valley in one lighting: the same hills by day on paper, or at night.
function lightThumb(kind) {
  const pic = (dark, clip) =>
    '<g' + (clip ? ' clip-path="url(#lt' + clip + ')"' : '') + '>' +
    '<rect width="96" height="60" fill="' + (dark ? '#101848' : '#f3e9d6') + '"/>' +
    '<rect width="96" height="34" fill="' + (dark ? '#0a0e2c' : '#f6ecd8') + '"/>' +
    (dark ? '<g fill="#fff"><circle cx="12" cy="8" r=".8"/><circle cx="30" cy="14" r=".6"/><circle cx="47" cy="6" r=".7"/><circle cx="60" cy="17" r=".5"/><circle cx="85" cy="9" r=".7"/><circle cx="22" cy="20" r=".5"/></g>' : '') +
    '<circle cx="72" cy="17" r="6.5" fill="' + (dark ? '#f6f1dc' : '#d9432f') + '"/>' +
    '<path d="M0,40 C8,40 12,24 20,24 C28,24 30,38 40,36 C50,34 52,20 62,20 C72,20 76,36 96,32 V60 H0 Z" fill="' + (dark ? '#26326c' : '#a9bcc4') + '"/>' +
    '<path d="M0,48 C16,42 30,46 46,44 C62,42 76,48 96,43 V60 H0 Z" fill="' + (dark ? '#0d1538' : '#4d6a80') + '"/>' +
    '<path d="M0,10 Q48,20 96,10" fill="none" stroke="' + (dark ? '#c9d3ea' : '#2b3b4d') + '" stroke-width=".6" opacity=".7"/>' +
    [18, 38, 58, 78].map((x, i) => '<rect x="' + (x - 3) + '" y="' + (13.5 + (i === 1 || i === 2 ? 2.6 : 0.6)) + '" width="6" height="7.5" rx="2.6" fill="' + (i < 2 ? '#e3342b' : dark ? '#dcdae2' : '#fff') + '" stroke="' + (i < 2 ? '#7a1714' : '#6d7790') + '" stroke-width=".5"/>').join('') +
    (dark ? '<circle cx="18" cy="18" r="7" fill="#ff9a3c" opacity=".28"/><circle cx="38" cy="20" r="7" fill="#ff9a3c" opacity=".28"/>' : '') +
    '</g>';
  const defs = '<defs><clipPath id="ltA"><path d="M0,0 H62 L34,60 H0 Z"/></clipPath><clipPath id="ltB"><path d="M62,0 H96 V60 H34 Z"/></clipPath></defs>';
  return '<svg viewBox="0 0 96 60" preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + (kind === 'auto' ? defs + pic(false, 'A') + pic(true, 'B') + '<path d="M62,0 L34,60" stroke="#c8962e" stroke-width="1.2"/>' : pic(kind === 'dark')) + '</svg>';
}
function openSettings() {
  const row = (title, sub, control) => h('div', { class: 'setrow' }, h('div', null, h('div', null, h('b', null, title)), sub ? h('div', { class: 'muted small' }, sub) : null), control);

  // lighting: three pictures of the valley; choosing one relights the game behind this sheet at once
  const lightNote = h('div', { class: 'muted small', role: 'status' });
  const lightPick = h('div', { class: 'lightpick', role: 'group', 'aria-label': 'Lighting' });
  const paintLight = () => {
    const t = state.settings.theme;
    [...lightPick.children].forEach((b) => b.setAttribute('aria-pressed', String(b._v === t)));
    lightNote.textContent = t === 'auto' ? 'Auto follows your phone: it is ' + (isDark() ? 'dark' : 'light') + ' right now.' : t === 'dark' ? 'Lantern night: indigo sky, warm light.' : 'Ink on rice paper: the same valley by day.';
  };
  for (const v of ['auto', 'light', 'dark']) {
    const b = h('button', { class: 'lightopt', type: 'button' }, h('span', { class: 'pic', html: lightThumb(v) }), h('span', { class: 'nm' }, THEME_NAME[v]));
    b._v = v;
    b.addEventListener('click', () => {
      setSetting('theme', v);
      applyTheme();
      paintLight();
    });
    lightPick.append(b);
  }
  paintLight();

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
        Ambience.sync();
        Journey.seen = Journey.homeSeen = Journey.snap();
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
    h('div', { class: 'setrow light' }, h('div', null, h('div', null, h('b', null, 'Lighting')), lightNote), lightPick),
    row('Ambience', 'The valley’s own sounds: wind, water, crickets at night, birds by day. Very quiet.', onOff(state.settings.ambience, (v) => { setSetting('ambience', v); Ambience.sync(); })),
    row('Speech speed', null, chips([{ v: 'slow', label: 'Slow' }, { v: 'normal', label: 'Normal' }], state.settings.rate, (v) => setSetting('rate', v))),
    h('div', { class: 'setrow' }, h('div', null, h('div', null, h('b', null, 'Voice')), voiceLine), h('div', { class: 'row' }, test, voiceSet)),
    voicePick,
    row('Sounds and vibration', 'Clicks and chimes. Speech and ambience are separate.', onOff(state.settings.sfx, (v) => setSetting('sfx', v))),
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
      h('button', { class: 'btn sm danger', type: 'button', onclick: () => setKids(resetBox, h('p', null, 'This erases every word, score and streak on this device.'), holdSeal('Hold to erase everything', () => { resetAll(); Journey.seen = Journey.homeSeen = Journey.snap(); closeAllSheets(); go('home'); toast('Started over'); }, { ms: 2500 }), h('button', { class: 'link', type: 'button', onclick: armReset }, 'Keep my progress')) }, 'Erase all progress'),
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
