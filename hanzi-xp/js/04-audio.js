/*
 * Hanzi XP - 04-audio.js
 * Speech and sound.
 *
 * Speech has two engines behind one interface:
 *   - inside the Android app: the phone's own text-to-speech, reached through window.AndroidApp.
 *     It plays at the phone's media volume, like any other app sound.
 *   - in a browser: the Web Speech API with the browser's Mandarin voice.
 * In front of both sits the recorded voice pack (voice/): when a clip exists for the text, the
 * recording is played, and the engines above are only the fallback. See tools/make-voice.js.
 * All of them report when an utterance ends, and a timer backs that up, so anything that waits for
 * speech (shadowing above all) can never hang.
 *
 *   audio.speak(text, {rate, onstart, onend})   say it now, replacing whatever was being said
 *   audio.say(text, {rate})                     the same as a Promise of {ms, ok}; never rejects
 *   audio.stop()
 *   audio.available                             is there a Chinese voice?
 *   audio.sfx(kind)                             'tap' | 'good' | 'bad' | 'clack' | 'stamp' | 'tick' | 'win' | 'low' | 'chord' | 'light'
 *   audio.pluck(n)                              a right answer: a plucked note that climbs with n in a row
 *   audio.haptic(kind)                          'tap' | 'tick' | 'good' | 'bad' | 'heavy' (Android only)
 */
'use strict';

const audio = {
  voices: [],
  voice: null,
  ctx: null,
  seq: 0, // id of the latest utterance
  cur: null, // {id, onstart, onend, timer, t0, started}
  listeners: new Set(), // called when voice availability changes

  get native() {
    return typeof window.AndroidApp !== 'undefined' && window.AndroidApp !== null;
  },
  init() {
    window.onAndroidSpeech = (id, what) => this._event(id, what);
    // The app reports its speech engine every time it restarts it (each return to the app);
    // only a real change is news, or the table would be redrawn on every return.
    const avail = () => this.available + '|' + this.ttsAvailable;
    let last = avail();
    window.onAndroidVoice = () => {
      const now = avail();
      if (now === last) return;
      last = now;
      this._changed();
    };
    if (this.native || !('speechSynthesis' in window)) return;
    const load = () => {
      try {
        this.voices = speechSynthesis.getVoices().filter((v) => /^zh|^cmn|chinese|mandarin/i.test(v.lang + ' ' + v.name));
      } catch (e) {
        this.voices = [];
      }
      const had = !!this.voice;
      this.voice =
        this.voices.find((v) => /zh[-_]CN|cmn[-_]Hans|cmn[-_]CN/i.test(v.lang)) ||
        this.voices.find((v) => /zh[-_]TW|cmn[-_]Hant/i.test(v.lang)) ||
        this.voices.find((v) => !/HK|yue/i.test(v.lang)) ||
        this.voices[0] ||
        null;
      if (had !== !!this.voice) this._changed();
    };
    load();
    try {
      speechSynthesis.addEventListener('voiceschanged', load);
    } catch (e) {}
  },
  _changed() {
    for (const fn of [...this.listeners]) {
      try {
        fn(this.available);
      } catch (e) {}
    }
  },
  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  },
  // ---- the recorded voice pack ----
  packs: new Map(), // pack number -> Promise of its bytes
  get pack() {
    const v = window.HX_VOICE;
    return v && v.clips ? v : null;
  },
  get recorded() {
    if (this._ogg == null) {
      // Browsers that cannot play the pack's format go straight to their own voice.
      try {
        this._ogg = !!new Audio().canPlayType('audio/ogg; codecs=opus');
      } catch (e) {
        this._ogg = false;
      }
    }
    return this._ogg && !!this.pack && state.settings.voice !== 'phone';
  },
  // Can this particular line be spoken, by a recording or by the device?
  can(text) {
    return !!this._clip(text) || this.ttsAvailable;
  },
  _clip(text) {
    return this.recorded ? this.pack.clips[voiceKey(text)] || null : null;
  },
  _packBytes(n) {
    let p = this.packs.get(n);
    if (!p) {
      p = fetch('voice/p' + n + '.bin').then((r) => {
        if (!r.ok) throw new Error('pack ' + n);
        return r.arrayBuffer();
      });
      p.catch(() => this.packs.delete(n));
      this.packs.set(n, p);
      // Keep the few packs in use; each is about a megabyte and a half.
      if (this.packs.size > 4) this.packs.delete(this.packs.keys().next().value);
    } else {
      // most recently used goes to the back of the queue
      this.packs.delete(n);
      this.packs.set(n, p);
    }
    return p;
  },
  _playClip(clip, c, text, rate) {
    // Anything going wrong with a recording falls back to the device's own voice.
    const arm = () => {
      clearTimeout(c.timer);
      c.timer = setTimeout(() => this._event(c.id, 'timeout'), speechMs(text, rate) * 2 + 2500);
    };
    let fell = false;
    const fallback = () => {
      if (fell || this.cur !== c) return;
      fell = true;
      this._dropClip(c);
      if (this.ttsAvailable) {
        arm();
        this._tts(text, rate, c);
      } else this._event(c.id, 'error');
    };
    // Loading the pack gets its own patience; the utterance clock starts when the bytes are in.
    clearTimeout(c.timer);
    c.timer = setTimeout(fallback, 8000);
    this._packBytes(clip[0]).then((buf) => {
      if (fell || this.cur !== c) return;
      arm();
      try {
        c.url = URL.createObjectURL(new Blob([buf.slice(clip[1], clip[1] + clip[2])], { type: this.pack.type || 'audio/ogg' }));
        const el = (c.el = new Audio());
        el.preload = 'auto';
        el.src = c.url;
        el.defaultPlaybackRate = rate;
        el.playbackRate = rate;
        el.onplaying = () => this._event(c.id, 'start');
        el.onended = () => this._event(c.id, 'done');
        el.onerror = fallback;
        const p = el.play();
        if (p && p.catch) p.catch(fallback);
      } catch (e) {
        fallback();
      }
    }, fallback);
  },
  _dropClip(c) {
    if (c.el) {
      c.el.onplaying = c.el.onended = c.el.onerror = null;
      try {
        c.el.pause();
      } catch (e) {}
      c.el = null;
    }
    if (c.url) {
      try {
        URL.revokeObjectURL(c.url);
      } catch (e) {}
      c.url = null;
    }
  },

  get available() {
    return this.recorded || this.ttsAvailable;
  },
  // Is there a Chinese voice on the device itself?
  get ttsAvailable() {
    if (this.native) {
      try {
        return !!window.AndroidApp.voiceReady();
      } catch (e) {
        return false;
      }
    }
    return !!this.voice;
  },
  rate(mult) {
    return (state.settings.rate === 'slow' ? 0.75 : 1) * (mult || 1);
  },
  // One event from either engine. Ends are delivered exactly once per utterance.
  _event(id, what) {
    const c = this.cur;
    if (!c || c.id !== id) return;
    if (what === 'start') {
      if (!c.started) {
        c.started = performance.now();
        if (c.onstart) c.onstart();
      }
      return;
    }
    this.cur = null;
    clearTimeout(c.timer);
    this._dropClip(c);
    const ok = what === 'done';
    const ms = Math.round(performance.now() - (c.started || c.t0));
    if (c.onend) c.onend({ ok, ms, why: what });
  },
  speak(text, opts) {
    opts = opts || {};
    text = String(text == null ? '' : text);
    this.stop();
    const id = ++this.seq;
    const rate = clamp(opts.rate || this.rate(), 0.4, 1.6);
    const c = { id, onstart: opts.onstart, onend: opts.onend, t0: performance.now(), started: 0, timer: null };
    const clip = text ? this._clip(text) : null;
    if (!text || (!clip && !this.ttsAvailable)) {
      // No voice: report the end on the next tick so callers follow one code path.
      this.cur = c;
      c.timer = setTimeout(() => this._event(id, 'error'), 0);
      return false;
    }
    if (document.hidden) {
      // The app is in the background: nothing is spoken out of a closed game.
      this.cur = c;
      c.timer = setTimeout(() => this._event(id, 'stop'), 0);
      return false;
    }
    this.cur = c;
    // If the engine never reports back, end the utterance ourselves, generously late.
    c.timer = setTimeout(() => this._event(id, 'timeout'), speechMs(text, rate) * 2 + 2500);
    if (clip) {
      this._playClip(clip, c, text, rate);
      return true;
    }
    return this._tts(text, rate, c);
  },
  _tts(text, rate, c) {
    const id = c.id;
    try {
      if (this.native) window.AndroidApp.speak(text, rate, id);
      else {
        const u = new SpeechSynthesisUtterance(text);
        u.voice = this.voice;
        u.lang = (this.voice && this.voice.lang) || 'zh-CN';
        u.rate = rate;
        u.pitch = 1;
        u.onstart = () => this._event(id, 'start');
        u.onend = () => this._event(id, 'done');
        u.onerror = () => this._event(id, 'error');
        c.u = u; // keep a reference: some browsers drop the events of collected utterances
        speechSynthesis.speak(u);
      }
      return true;
    } catch (e) {
      this._event(id, 'error');
      return false;
    }
  },
  say(text, opts) {
    return new Promise((res) => {
      this.speak(text, Object.assign({}, opts, { onend: res }));
    });
  },
  stop() {
    const c = this.cur;
    try {
      if (c && c.el) {
        // a recording is playing: nothing to tell the speech engines
      } else if (this.native) window.AndroidApp.stop();
      else if ('speechSynthesis' in window) speechSynthesis.cancel();
    } catch (e) {}
    if (c) this._event(c.id, 'stop');
  },
  get speaking() {
    return !!this.cur;
  },

  // ---- sound effects: a few synthesized knocks, no files ----
  _ctx() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = this.ctx || new AC();
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  },
  _tone(c, t, f, dur, type, vol, slideTo) {
    const o = c.createOscillator(),
      g = c.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.08, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  },
  _noise(c, t, dur, vol, freq) {
    const n = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = c.createBufferSource();
    src.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq || 1800;
    f.Q.value = 0.9;
    const g = c.createGain();
    g.gain.value = vol || 0.12;
    src.connect(f).connect(g).connect(c.destination);
    src.start(t);
  },
  sfx(kind) {
    if (!state.settings.sfx) return;
    try {
      const c = this._ctx();
      if (!c) return;
      const t = c.currentTime + 0.005;
      if (kind === 'tap') this._noise(c, t, 0.025, 0.08, 2600);
      else if (kind === 'tick') this._tone(c, t, 1250, 0.05, 'sine', 0.035);
      else if (kind === 'good') {
        this._tone(c, t, 660, 0.11, 'sine', 0.07);
        this._tone(c, t + 0.08, 990, 0.16, 'sine', 0.07);
      } else if (kind === 'bad') this._tone(c, t, 170, 0.2, 'triangle', 0.11, 110);
      else if (kind === 'clack') {
        // a tile set down on the table: a sharp click over a short wooden knock
        this._noise(c, t, 0.03, 0.2, 3200);
        this._tone(c, t, 300, 0.1, 'triangle', 0.14, 140);
      } else if (kind === 'stamp') {
        this._noise(c, t, 0.06, 0.16, 500);
        this._tone(c, t, 120, 0.18, 'sine', 0.2, 60);
      } else if (kind === 'win') {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._tone(c, t + i * 0.09, f, 0.22, 'sine', 0.06));
      } else if (kind === 'low') {
        // a miss: one soft low string
        this._pluck(c, t, 146.83, 0.1, 0.7);
      } else if (kind === 'chord') {
        // a round finished: a rolled chord up the pentatonic scale
        [293.66, 392, 440, 587.33, 783.99, 880, 1174.66].forEach((f, i) => this._pluck(c, t + i * 0.085, f, 0.075, 1.3));
      } else if (kind === 'light') {
        // a lantern lighting
        this._pluck(c, t, 1174.66, 0.035, 0.5);
        this._pluck(c, t + 0.07, 1760, 0.03, 0.6);
      }
    } catch (e) {}
  },
  // A right answer plucks one note of a pentatonic scale; `n` (1, 2, 3...) is how many right in a
  // row, so a run of right answers climbs the scale.
  pluck(n) {
    if (!state.settings.sfx) return;
    try {
      const c = this._ctx();
      if (!c) return;
      const i = clamp((n || 1) - 1, 0, this.SCALE.length - 1);
      const t = c.currentTime + 0.005;
      this._pluck(c, t, this.SCALE[i], 0.11, 0.9);
      if (i >= 2) this._pluck(c, t + 0.06, this.SCALE[i - 2], 0.045, 0.7); // a second string joins in
    } catch (e) {}
  },
  SCALE: [293.66, 329.63, 392, 440, 493.88, 587.33, 659.25, 783.99, 880, 987.77, 1174.66], // D E G A B, a guzheng tuning
  // One plucked string, guzheng-like: a bright attack that dulls quickly, a slight downward bend.
  _pluck(c, t, f, vol, dur) {
    const lp = c.createBiquadFilter(),
      g = c.createGain();
    lp.type = 'lowpass';
    lp.Q.value = 1.2;
    lp.frequency.setValueAtTime(Math.min(9000, f * 9), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(300, f * 1.6), t + dur * 0.5);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(vol * 0.3, t + dur * 0.22);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    for (const [type, mult, det] of [['sawtooth', 1, 0], ['triangle', 2, 4]]) {
      const o = c.createOscillator();
      o.type = type;
      o.frequency.setValueAtTime(f * mult * 1.012, t);
      o.frequency.exponentialRampToValueAtTime(f * mult, t + 0.07);
      o.detune.value = det;
      o.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.03);
    }
    lp.connect(g).connect(c.destination);
    this._noise(c, t, 0.012, vol * 0.5, 3800); // the nail on the string
  },
  // Keep the phone's screen on while the player speaks without touching it (Android only).
  keepAwake(on) {
    try {
      if (this.native) window.AndroidApp.keepAwake(!!on);
    } catch (e) {}
  },
  haptic(kind) {
    if (!state.settings.sfx) return;
    try {
      if (this.native) window.AndroidApp.haptic(kind || 'tap');
      else if (navigator.vibrate) navigator.vibrate(kind === 'heavy' ? 30 : kind === 'bad' ? [12, 40, 12] : 8);
    } catch (e) {}
  },
};
