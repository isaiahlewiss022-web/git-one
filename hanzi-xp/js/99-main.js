/*
 * Hanzi XP - 99-main.js
 * Start-up, and the few things that belong to the whole app: the Android back button, the theme
 * following the phone, saving when the app goes to the background, and the day turning over.
 */
'use strict';

loadLocal();
audio.init();
Ambience.init();
applyTheme();
// What the road looked like when the game was opened: the map and the strip play what changes.
Journey.seen = Journey.homeSeen = Journey.snap();

try {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
} catch (e) {}
window.onAndroidTheme = () => applyTheme();
// The phone's back button. Returns true when the page handled it (false lets the app close).
window.onAndroidBack = () => {
  if (RUN) {
    if (sheetStack.length) closeSheet();
    else RUN.quit();
    return true;
  }
  if (closeSheet()) return true;
  if (screenName !== 'home') {
    go('home');
    return true;
  }
  return false;
};
document.addEventListener('keydown', (e) => {
  // Escape also cancels a Chinese keyboard's candidate list; that must not leave the round.
  if (e.key === 'Escape' && !e.isComposing && e.keyCode !== 229) window.onAndroidBack();
});

// The table shows what is true now. It is redrawn when the day turns (4 in the morning) or a word
// comes due: by a timer while the game is open, and on coming back to it or closing a sheet.
let shownDay = todayKey(),
  staleAt = Infinity,
  staleT = null;
function afterRender() {
  shownDay = todayKey();
  clearTimeout(staleT);
  staleAt = Math.min(nextDueAt() || Infinity, XP.dayEnd(Date.now()), restUntil() || Infinity); // a rest can end after the day turns
  const ms = staleAt - Date.now();
  // (a timer cannot be set further ahead than about 24 days; the day turns long before that)
  if (screenName === 'home' && ms < 2e9) staleT = setTimeout(freshenHome, Math.max(1000, ms + 500));
}
function freshenHome() {
  if (RUN || sheetStack.length) return;
  const newDay = todayKey() !== shownDay;
  if (!newDay && !(screenName === 'home' && Date.now() >= staleAt)) return;
  // the same day: the list stays where the player was reading it
  const y = screenEl.scrollTop;
  render();
  if (!newDay) screenEl.scrollTop = y;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    flushLocal();
    audio.stop();
    // the sound effects' engine rests with the app (audio._ctx() wakes it at the next sound)
    try {
      if (audio.ctx && audio.ctx.state === 'running') audio.ctx.suspend().catch(() => {});
    } catch (e) {}
    return;
  }
  freshenHome();
});
window.addEventListener('pagehide', flushLocal);
// The game open in two tabs: the idle tab adopts what the other one saved instead of later
// writing its stale copy over it.
window.addEventListener('storage', (e) => {
  if (e.key !== LS_KEY || !e.newValue || RUN) return;
  clearTimeout(saveT);
  saveT = null;
  loadLocal();
  Ambience.sync();
  if (!sheetStack.length) render();
});

// A voice arriving late (browsers load them after the page) can open listening activities.
audio.listeners.add(() => {
  if (!RUN && !sheetStack.length && screenName === 'home') render();
});

window.addEventListener('error', (e) => {
  console.error(e.error || e.message);
  if (RUN) {
    try {
      endRound();
    } catch (err) {}
    toast('Something went wrong in that round. Nothing was lost.');
  }
});

go('home');
