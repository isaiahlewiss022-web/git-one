/*
 * Hanzi XP - 99-main.js
 * Start-up, and the few things that belong to the whole app: the Android back button, the theme
 * following the phone, saving when the app goes to the background, and the day turning over.
 */
'use strict';

loadLocal();
audio.init();
applyTheme();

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

let shownDay = todayKey();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    flushLocal();
    audio.stop();
    return;
  }
  // Coming back after 4 in the morning: a new day is on the table.
  if (todayKey() !== shownDay) {
    shownDay = todayKey();
    if (!RUN && !sheetStack.length) render();
  }
});
window.addEventListener('pagehide', flushLocal);
// The game open in two tabs: the idle tab adopts what the other one saved instead of later
// writing its stale copy over it.
window.addEventListener('storage', (e) => {
  if (e.key !== LS_KEY || !e.newValue || RUN) return;
  clearTimeout(saveT);
  saveT = null;
  loadLocal();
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
