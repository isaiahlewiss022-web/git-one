/*
 * Hanzi XP - 06-ui.js
 * The shell around every screen: the three regions of the page (#top, #screen, #bottom),
 * moving between screens, the theme, sheets, the toast, and a few small controls used everywhere.
 */
'use strict';

const topEl = $('#top'),
  screenEl = $('#screen'),
  bottomEl = $('#bottom'),
  sheetsEl = $('#sheets'),
  toastEl = $('#toast');

function setKids(el, ...kids) {
  el.replaceChildren(...kids.flat(Infinity).filter((k) => k != null && k !== false).map((k) => (k.nodeType ? k : document.createTextNode(String(k)))));
}

// ---- screens ----
// A screen is a function that fills #top, #screen and #bottom. Rendering is idempotent: calling
// render() again rebuilds the current screen from the saved state. A round in progress is not a
// screen in this sense: it owns the page until it ends (see 07-run.js).
const SCREENS = {};
let screenName = 'home',
  screenParams = null;
function go(name, params) {
  screenName = name;
  screenParams = params || null;
  render();
  enterScreen();
}
// A new screen arrives with a short motion instead of snapping into place.
function enterScreen() {
  for (const el of [topEl, screenEl, bottomEl]) {
    el.classList.remove('enter');
    void el.offsetWidth;
    el.classList.add('enter');
  }
}
function render() {
  if (typeof RUN !== 'undefined' && RUN) return; // a round is on screen
  audio.stop();
  const fn = SCREENS[screenName] || SCREENS.home;
  const p = screenParams;
  screenParams = null; // one-shot parameters (a celebration plays once)
  screenEl.classList.remove('mapscreen');
  document.body.classList.remove('mapopen');
  fn(p || {});
  if (typeof afterRender === 'function') afterRender(); // 99-main.js: the table keeps itself true
  if (typeof World !== 'undefined') World.bars();
}

// ---- theme ----
// The setting is 'auto', 'light' or 'dark'. 'auto' follows the phone (inside the Android app the
// page cannot see the system setting on its own, so the app tells it).
function systemDark() {
  try {
    if (window.AndroidApp) return !!window.AndroidApp.systemDark();
  } catch (e) {}
  return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
}
function isDark() {
  const t = state.settings.theme;
  return t === 'dark' || (t !== 'light' && systemDark());
}
function applyTheme() {
  const dark = isDark();
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  // the valley is painted in the theme's colours, and the phone's bars follow it (World.bars)
  if (typeof World !== 'undefined') {
    World.paint();
    World.bars();
  }
}
const THEME_NAME = { auto: 'Auto', light: 'Light', dark: 'Dark' };

// ---- toast ----
let toastT;
// toast('Saved')  or  toast('Logged', {action: 'Undo', onAction: fn, ms: 8000})
function toast(msg, opts) {
  opts = opts || {};
  clearTimeout(toastT);
  toastEl.className = 'show' + (opts.action ? ' hasaction' : ''); // not 'act': that is a home row
  setKids(toastEl, msg, opts.action ? h('button', { type: 'button', onclick: () => { toastEl.className = ''; opts.onAction(); } }, opts.action) : null);
  toastT = setTimeout(() => (toastEl.className = ''), opts.ms || (opts.action ? 6000 : 2400));
}

// ---- sheets ----
// openSheet('Title', contentElement, {onClose}) slides a panel up over the page like a sheet of
// paper. One at a time is visible; opening another stacks it. closeSheet() closes the top one:
// the last sheet slides back down before it is taken away (it is out of the stack, and deaf to
// touches, from the moment it starts to go).
const sheetStack = [];
let sheetOpenedAt = 0; // a double tap on what opened a sheet must not close it again
function dropClosing() {
  for (const el of [...sheetsEl.querySelectorAll('.sheet.closing')]) el.remove();
  sheetsEl.classList.remove('closing');
}
function openSheet(title, content, opts) {
  opts = opts || {};
  dropClosing();
  const sheet = h(
    'div',
    { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'sheethead' }, h('h2', null, title), h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Close', html: ICON.close, onclick: () => closeSheet() })),
    content,
  );
  sheetStack.push({ sheet, onClose: opts.onClose });
  sheetOpenedAt = performance.now();
  sheetsEl.prepend(sheet);
  sheet.scrollTop = 0;
  return sheet;
}
function closeSheet() {
  const top = sheetStack.pop();
  if (!top) return false;
  audio.stop();
  if (sheetStack.length || reducedMotion()) top.sheet.remove();
  else {
    top.sheet.classList.add('closing');
    sheetsEl.classList.add('closing');
    setTimeout(() => {
      if (!top.sheet.isConnected) return;
      top.sheet.remove();
      if (!sheetStack.length) sheetsEl.classList.remove('closing');
    }, 220);
  }
  if (top.onClose) top.onClose();
  // the day may have turned, or words come due, while the sheet lay over the table
  if (!sheetStack.length && typeof freshenHome === 'function') freshenHome();
  return true;
}
function closeAllSheets() {
  while (closeSheet());
}
sheetsEl.addEventListener('click', (e) => {
  if (e.target === sheetsEl && performance.now() - sheetOpenedAt > 350) closeSheet();
});

// ---- the sticky bar: a second tap must not press what replaced the button ----
// A double tap on Check would also press the Continue that appears in its place. For a moment
// after the bar's contents change, taps on it do nothing.
let barSwappedAt = 0;
new MutationObserver(() => (barSwappedAt = performance.now())).observe(bottomEl, { childList: true });
bottomEl.addEventListener(
  'click',
  (e) => {
    // e.detail is 0 for a click made by the keyboard or by code (Enter in a round)
    if (e.detail > 0 && performance.now() - barSwappedAt < 350) {
      e.stopPropagation();
      e.preventDefault();
    }
  },
  true,
);

// ---- small controls ----
// A round speaker button that says `text` (a string, or a function returning one).
function speakBtn(text, opts) {
  opts = opts || {};
  const b = h('button', { class: 'spk' + (opts.big ? ' big' : ''), type: 'button', 'aria-label': opts.label || 'Play', html: ICON.speaker });
  b.addEventListener('click', (e) => {
    e.stopPropagation();
    const t = typeof text === 'function' ? text() : text;
    if (!audio.can(t)) return toast('No Chinese voice on this device. See Settings.');
    b.classList.add('on');
    audio.speak(t, { rate: opts.rate, onend: () => b.classList.remove('on') });
  });
  return b;
}
// One choice among a few: chips([{v, label}], current, onChange). Returns the element; el.value reads it.
function chips(options, value, onChange) {
  const el = h('div', { class: 'chips', role: 'group' });
  el.value = value;
  options.forEach((o) => {
    const b = h('button', { class: 'chip', type: 'button', 'aria-pressed': String(o.v === value) }, o.label);
    b.addEventListener('click', () => {
      el.value = o.v;
      [...el.children].forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
      if (onChange) onChange(o.v);
    });
    el.append(b);
  });
  return el;
}
// Press and hold to confirm: the seal fills with red over `ms`, then onDone() runs once.
// Letting go early empties it. Used wherever the player vouches for something the app cannot check.
function holdSeal(label, onDone, opts) {
  opts = opts || {};
  const ms = opts.ms || 1500;
  const fill = h('i');
  const b = h('button', { class: 'seal', type: 'button' }, fill, h('span', null, label));
  let anim = null,
    done = false;
  const cancel = () => {
    if (done || !anim) return;
    anim.cancel();
    anim = null;
  };
  const start = (e) => {
    if (done || b.disabled || anim) return;
    if (e.pointerId != null) {
      try {
        b.setPointerCapture(e.pointerId);
      } catch (err) {}
    }
    anim = fill.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: ms, fill: 'forwards', easing: 'linear' });
    anim.onfinish = () => {
      done = true;
      b.classList.add('full');
      audio.sfx('stamp');
      audio.haptic('heavy');
      onDone();
    };
  };
  b.addEventListener('pointerdown', start);
  b.addEventListener('pointerup', cancel);
  b.addEventListener('pointercancel', cancel);
  b.addEventListener('pointerleave', cancel);
  b.addEventListener('contextmenu', (e) => e.preventDefault());
  // Keyboard: hold Space or Enter.
  b.addEventListener('keydown', (e) => {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
      e.preventDefault();
      start(e);
    }
  });
  b.addEventListener('keyup', (e) => {
    if (e.key === ' ' || e.key === 'Enter') cancel();
  });
  return b;
}
// An on/off switch as a pair of chips.
function onOff(value, onChange) {
  return chips(
    [
      { v: true, label: 'On' },
      { v: false, label: 'Off' },
    ],
    !!value,
    onChange,
  );
}
// The small carved tile that stands for an activity.
function tagTile(a) {
  return h('span', { class: 'tile tag', lang: 'zh-CN', 'aria-hidden': 'true' }, a.tag);
}
// "+33" with its sign, for gains.
function plus(n) {
  return (n >= 0 ? '+' : '') + n;
}
