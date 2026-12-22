/*
 * Hanzi XP - 29-talk.js
 * Real Talk (聊, native conversation, 50): the one thing the app cannot stage.
 * It is logged, never played. To make the conversation easier to start, the sheet offers three
 * lines the player can already say. Logging it also counts as today's uncomfortable thing.
 */
'use strict';

const KIT = window.HX_KIT || [];
function talkKit() {
  const can = KIT.filter((k) => k.need.every((s) => state.items[s]));
  const pool = can.length >= 3 ? can : KIT.slice(0, 6);
  const seen = state.seen.kit;
  return pool
    .map((k, i) => [seen.lastIndexOf(k.zh) * 100 - i, k])
    .sort((a, b) => a[0] - b[0])
    .slice(0, 3)
    .map((x) => x[1]);
}
function kitEl() {
  const lines = talkKit();
  if (!lines.length) return null;
  return h(
    'div',
    { class: 'stack tight' },
    h('div', { class: 'label' }, 'Three lines you can use'),
    lines.map((k) => h('div', { class: 'face' }, h('div', { class: 'row' }, h('div', { class: 'grow' }, h('div', { class: 'hz', lang: 'zh-CN', style: 'font-size:22px' }, k.zh), h('div', { class: 'py' }, k.py), h('div', null, k.en)), speakBtn(k.zh)))),
    h('button', { class: 'link', type: 'button', onclick: (e) => { lines.forEach((k) => remember('kit', k.zh, 40)); const box = e.currentTarget.parentNode; box.replaceWith(kitEl() || ''); } }, 'Show three others'),
  );
}

defineActivity({
  key: 'talk',
  log: {
    intro: 'A real conversation in Chinese with a person: at least a few turns each way. Tutors, friends, family, shop staff and language partners all count.',
    q: 'How did you talk?',
    chips: [
      { v: 'face', label: 'In person' },
      { v: 'call', label: 'Voice or video call' },
      { v: 'text', label: 'Text chat' },
      { v: 'lesson', label: 'A lesson' },
    ],
    note: 'Who with, or what about (optional)',
  },
  ready() {
    return { ok: false, line: 'Talk with a real person, then log it here' };
  },
  open() {
    if (Day.isDone('talk')) return openSheet('Real Talk', h('div', { class: 'stack' }, h('p', null, 'Logged for today. That was the hard one.'), kitEl(), h('button', { class: 'link', type: 'button', onclick: () => undoLogged('talk') }, 'Undo today’s log')));
    openLog('talk', kitEl());
  },
});
