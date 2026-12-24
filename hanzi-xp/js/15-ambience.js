/*
 * Hanzi XP - 15-ambience.js
 * The valley's own sounds, made on the spot with WebAudio: no files, nothing that loops audibly.
 *
 *   wind      filtered noise that swells and falls on two slow, unrelated waves
 *   water     a narrower band of the same noise, lapping; louder at the lakeside (inside a round)
 *   crickets  short trills from three voices at their own pitch and side, at dusk and at night
 *             (not in winter)
 *   birds     a few rising notes now and then, at dawn and by day
 *
 * It follows the clock phase the valley is painted in (World.phase), the season, and where the
 * player is (World.modeName). It is very quiet, starts fading in only after the first touch (a
 * browser will not play sound before one), ducks under speech and under the chord that ends a
 * round, and stops while the page is hidden. Settings has its own switch for it (state.settings.
 * ambience), separate from sound effects.
 *
 *   Ambience.sync()     start, stop or re-mix, from the setting, the page and the world
 *   Ambience.duck(ms)   step back for a moment
 *
 * Under browser automation it stays off unless the page sets window.HX_AMB (like the air in
 * 09-scene.js), so tools/play-test.js runs without an audio graph.
 */
'use strict';

const Ambience = {
  armed: false, // the player has touched the page
  on: false,
  g: null, // the nodes while running
  timer: 0,
  poll: 0,
  duckUntil: 0,
  LEVEL: 0.55, // master; every source below is already small
  get off() {
    return !state.settings.ambience || document.hidden || (navigator.webdriver && !window.HX_AMB);
  },
  init() {
    const arm = () => {
      if (this.armed) return;
      this.armed = true;
      this.sync();
    };
    for (const ev of ['pointerdown', 'keydown', 'touchend']) document.addEventListener(ev, arm, { passive: true, capture: true });
    document.addEventListener('visibilitychange', () => this.sync());
  },
  sync() {
    if (!this.armed) return;
    if (this.off) return this.stop();
    if (!this.on) this.start();
    else this.mix(1.5);
  },
  // What each voice should be doing right now: {wind, water, crickets, birds} as 0..1.
  want() {
    const phase = (typeof World !== 'undefined' && World.phase) || 'day';
    const season = (typeof World !== 'undefined' && World.season) || 'spring';
    const mode = (typeof World !== 'undefined' && World.modeName) || 'home';
    const lake = mode === 'round' || mode === 'result';
    const calm = mode === 'calm';
    const night = phase === 'night',
      dusk = phase === 'dusk';
    const w = {
      wind: (season === 'winter' ? 1 : night ? 0.6 : 0.75) * (calm ? 0.7 : 1),
      water: lake ? 1 : calm ? 0.25 : 0.45,
      crickets: season === 'winter' ? 0 : (night ? 1 : dusk ? 0.6 : 0) * (lake ? 0.6 : 1),
      birds: (phase === 'dawn' ? 1 : phase === 'day' ? 0.5 : 0) * (season === 'winter' ? 0.5 : 1),
    };
    return w;
  },
  start() {
    let c;
    try {
      c = audio._ctx();
    } catch (e) {
      c = null;
    }
    if (!c) return;
    try {
      const t = c.currentTime;
      const master = c.createGain();
      master.gain.setValueAtTime(0.0001, t);
      master.connect(c.destination);
      // six seconds of soft noise, used by both wind and water at different speeds
      const n = Math.floor(c.sampleRate * 6);
      const buf = c.createBuffer(1, n, c.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < n; i++) {
        last = (last + 0.04 * (Math.random() * 2 - 1)) / 1.04; // brown-ish: mostly low
        d[i] = last * 6;
      }
      // fade the ends into each other so the loop point cannot be heard
      const f = Math.floor(c.sampleRate * 0.25);
      for (let i = 0; i < f; i++) {
        const k = i / f;
        d[i] = d[i] * k + d[n - f + i] * (1 - k);
      }
      const src = (rate, at) => {
        const s = c.createBufferSource();
        s.buffer = buf;
        s.loop = true;
        s.loopEnd = (n - f) / c.sampleRate;
        s.playbackRate.value = rate;
        s.start(t, at);
        return s;
      };
      const lfo = (hz, depth, param) => {
        const o = c.createOscillator(),
          g = c.createGain();
        o.frequency.value = hz;
        g.gain.value = depth;
        o.connect(g).connect(param);
        o.start(t);
        return o;
      };
      const srcs = [];
      // wind
      const ws = src(0.9, 0),
        wf = c.createBiquadFilter(),
        wg = c.createGain();
      wf.type = 'lowpass';
      wf.frequency.value = 620;
      wf.Q.value = 0.4;
      wg.gain.value = 0;
      ws.connect(wf).connect(wg).connect(master);
      const wsw = c.createGain(); // the swell rides on top of the set level
      wsw.gain.value = 0;
      wf.connect(wsw).connect(master);
      srcs.push(ws, lfo(0.047, 0.035, wsw.gain), lfo(0.081, 0.02, wsw.gain), lfo(0.031, 180, wf.frequency));
      // water
      const as = src(1.7, 2.3),
        af = c.createBiquadFilter(),
        ag = c.createGain(),
        asw = c.createGain();
      af.type = 'bandpass';
      af.frequency.value = 1100;
      af.Q.value = 0.9;
      ag.gain.value = 0;
      asw.gain.value = 0;
      as.connect(af);
      af.connect(ag).connect(master);
      af.connect(asw).connect(ag);
      srcs.push(as, lfo(0.19, 0.6, asw.gain), lfo(0.31, 0.4, asw.gain));
      this.g = { c, master, wg, wsw, ag, srcs };
      this.on = true;
      master.gain.exponentialRampToValueAtTime(this.LEVEL, t + 5); // fades in, never starts
      this.mix(3);
      this.loop();
      this.poll = setInterval(() => this.watch(), 250);
    } catch (e) {
      this.g = null;
      this.on = false;
    }
  },
  // Move each continuous voice to where want() puts it, over `secs`.
  mix(secs) {
    const g = this.g;
    if (!g) return;
    const w = this.want(),
      t = g.c.currentTime,
      k = (secs || 1.5) / 3;
    try {
      g.wg.gain.setTargetAtTime(0.085 * w.wind, t, k);
      g.ag.gain.setTargetAtTime(0.11 * w.water, t, k);
    } catch (e) {}
  },
  // The living things: one timer that wakes at uneven intervals and lets one of them speak.
  loop() {
    clearTimeout(this.timer);
    if (!this.on) return;
    const w = this.want();
    let wait = 2500;
    try {
      const c = this.g.c,
        t = c.currentTime + 0.05;
      if (w.crickets > 0 && Math.random() < 0.85) {
        const v = this.VOICES[Math.floor(Math.random() * this.VOICES.length)];
        this.trill(t, v[0] * (0.99 + Math.random() * 0.02), v[1], 0.017 * w.crickets * (0.6 + Math.random() * 0.4), 2 + Math.floor(Math.random() * 3));
        wait = (500 + Math.random() * 1900) / (0.5 + w.crickets * 0.5);
      } else if (w.birds > 0) {
        if (Math.random() < 0.7) this.bird(t, 0.024 * (0.6 + Math.random() * 0.4), Math.random() * 1.6 - 0.8);
        wait = (4500 + Math.random() * 11000) / (0.5 + w.birds * 0.5);
      }
    } catch (e) {}
    this.timer = setTimeout(() => this.loop(), wait);
  },
  VOICES: [
    [4150, -0.7],
    [4480, 0.5],
    [3890, 0.15],
  ],
  out(pan) {
    const g = this.g,
      c = g.c;
    if (!c.createStereoPanner) return g.master;
    const p = c.createStereoPanner();
    p.pan.value = pan;
    p.connect(g.master);
    return p;
  },
  // A cricket: `n` quick pulses of one high note.
  trill(t, f, pan, vol, n) {
    const c = this.g.c;
    const o = c.createOscillator(),
      g = c.createGain();
    o.type = 'sine';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    for (let i = 0; i < n; i++) {
      const a = t + i * 0.07;
      g.gain.setValueAtTime(0.0001, a);
      g.gain.linearRampToValueAtTime(vol, a + 0.012);
      g.gain.linearRampToValueAtTime(0.0001, a + 0.045);
    }
    o.connect(g).connect(this.out(pan));
    o.start(t);
    o.stop(t + n * 0.07 + 0.05);
  },
  // A bird: two to five short notes that slide upward, never the same phrase twice.
  bird(t, vol, pan) {
    const c = this.g.c;
    const out = this.out(pan);
    const base = 2300 + Math.random() * 1500;
    const n = 2 + Math.floor(Math.random() * 4);
    let at = t;
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator(),
        g = c.createGain();
      const f0 = base * (0.9 + Math.random() * 0.35),
        len = 0.06 + Math.random() * 0.07;
      o.type = 'sine';
      o.frequency.setValueAtTime(f0, at);
      o.frequency.exponentialRampToValueAtTime(f0 * (1.12 + Math.random() * 0.3), at + len);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(vol, at + 0.015);
      g.gain.linearRampToValueAtTime(0.0001, at + len);
      o.connect(g).connect(out);
      o.start(at);
      o.stop(at + len + 0.02);
      at += len + 0.05 + Math.random() * 0.12;
    }
  },
  // Step back while the voice is speaking, or for a moment after duck().
  watch() {
    const g = this.g;
    if (!g) return;
    const low = audio.speaking || performance.now() < this.duckUntil;
    if (low === this.low) return;
    this.low = low;
    try {
      g.master.gain.cancelScheduledValues(g.c.currentTime);
      g.master.gain.setTargetAtTime(low ? this.LEVEL * 0.25 : this.LEVEL, g.c.currentTime, low ? 0.08 : 0.6);
    } catch (e) {}
  },
  duck(ms) {
    this.duckUntil = performance.now() + (ms || 1500);
    this.watch();
  },
  stop() {
    clearTimeout(this.timer);
    clearInterval(this.poll);
    this.timer = this.poll = 0;
    const g = this.g;
    this.g = null;
    this.on = false;
    this.low = false;
    if (!g) return;
    try {
      const t = g.c.currentTime;
      g.master.gain.cancelScheduledValues(t);
      g.master.gain.setTargetAtTime(0.0001, t, 0.12);
      for (const s of g.srcs) s.stop(t + 0.8);
      setTimeout(() => {
        try {
          g.master.disconnect();
        } catch (e) {}
      }, 1200);
    } catch (e) {}
  },
};
