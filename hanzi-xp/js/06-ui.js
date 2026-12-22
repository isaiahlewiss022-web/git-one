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
  fn(p || {});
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
  const bg = cssVar('--table');
  const meta = $('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', bg);
  try {
    if (window.AndroidApp) window.AndroidApp.setBars(bg, dark);
  } catch (e) {}
  if (typeof World !== 'undefined') World.paint(); // the valley is painted in the theme's colours
}
const THEME_NEXT = { auto: 'light', light: 'dark', dark: 'auto' };
const THEME_ICON = { auto: 'auto', light: 'sun', dark: 'moon' };
const THEME_NAME = { auto: 'Auto', light: 'Light', dark: 'Dark' };
function themeButton() {
  const b = h('button', { class: 'iconbtn', type: 'button' });
  const paint = () => {
    const t = state.settings.theme;
    b.innerHTML = ICON[THEME_ICON[t]];
    b.setAttribute('aria-label', 'Theme: ' + THEME_NAME[t] + '. Tap to change.');
    b.title = 'Theme: ' + THEME_NAME[t];
  };
  b.addEventListener('click', () => {
    setSetting('theme', THEME_NEXT[state.settings.theme]);
    applyTheme();
    paint();
    toast('Theme: ' + THEME_NAME[state.settings.theme]);
  });
  paint();
  return b;
}

// ---- toast ----
let toastT;
// toast('Saved')  or  toast('Logged', {action: 'Undo', onAction: fn, ms: 8000})
function toast(msg, opts) {
  opts = opts || {};
  clearTimeout(toastT);
  toastEl.className = 'show' + (opts.action ? ' act' : '');
  setKids(toastEl, msg, opts.action ? h('button', { type: 'button', onclick: () => { toastEl.className = ''; opts.onAction(); } }, opts.action) : null);
  toastT = setTimeout(() => (toastEl.className = ''), opts.ms || (opts.action ? 8000 : 2400));
}

// ---- sheets ----
// openSheet('Title', contentElement, {onClose}) slides a panel up over the page. One at a time is
// visible; opening another stacks it. closeSheet() closes the top one.
const sheetStack = [];
function openSheet(title, content, opts) {
  opts = opts || {};
  const sheet = h(
    'div',
    { class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div', { class: 'sheethead' }, h('h2', null, title), h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Close', html: ICON.close, onclick: () => closeSheet() })),
    content,
  );
  sheetStack.push({ sheet, onClose: opts.onClose });
  sheetsEl.prepend(sheet);
  sheet.scrollTop = 0;
  return sheet;
}
function closeSheet() {
  const top = sheetStack.pop();
  if (!top) return false;
  audio.stop();
  top.sheet.remove();
  if (top.onClose) top.onClose();
  return true;
}
function closeAllSheets() {
  while (closeSheet());
}
sheetsEl.addEventListener('click', (e) => {
  if (e.target === sheetsEl) closeSheet();
});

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
