// Synthesised cinema soundtrack — no audio files, everything is generated with
// the Web Audio API. Browsers only allow audio after a user gesture, so
// `unlock()` must be called from a click/keypress handler.
//
// Tune the mix here. All values are linear gain, applied before the master
// compressor. Ambient layers are deliberately quiet; only the impact is loud.
const LEVELS = {
  master: 0.85,
  ambient: 0.9,
  drone: 0.11,
  room: 0.012,
  pad: 0.03,
  riser: 0.3,
  tick: 0.07,
  impact: 0.6,
  shing: 0.08,
  whoosh: 0.13,
  // Film score (plays under the projects theatre): Zimmer-style strings + phonk drums
  score: 0.9,        // whole-score bus
  scoreArp: 0.04,    // rolling arpeggio (one note per beat)
  scoreStrings: 0.011, // per-oscillator, six saws per chord
  scoreBass: 0.03,   // soft sub under each chord (the 808 does the heavy lifting)
  scoreChoir: 0.014,
  scoreBrass: 0.026,
  scoreTimp: 0.2,    // the single big drop at the top of each loop
  score808: 0.2,     // sliding 808 bass
  scoreCowbell: 0.045, // Memphis cowbell
  scoreHat: 0.03,    // trap hi-hats
  scoreClap: 0.075,  // half-time clap
  scoreAmbientDuck: 0.3, // ambient bed level while the score plays
};

// Score tempo: phonk pulse in sixteenths, 16 per bar, 4 bars per chord
const SCORE_BPM = 132;
const STEP = 60 / SCORE_BPM / 4;
const CHORD_STEPS = 64;
const SCORE_ARP = [0, 1, 2, 3, 4, 3, 2, 1];
// Semitones of each chord root relative to A, for pitching the cowbell
const CHORD_SEMI = [0, -4, 3, -2];
// Memphis cowbell: one bar of (step, semitone offset, velocity)
const COWBELL: [number, number, number][] = [
  [0, 0, 1], [3, 0, 0.7], [6, -2, 0.85], [8, 0, 0.8], [11, 3, 0.75], [14, 0, 0.7],
];

// Slow cinematic progression: Am – F – C – G
const CHORDS: number[][] = [
  [110, 164.81, 220, 261.63, 329.63],
  [87.31, 130.81, 174.61, 220, 261.63],
  [130.81, 196, 261.63, 329.63, 392],
  [98, 146.83, 196, 246.94, 293.66],
];

// The theatre plays this song if the file exists (drop it in public/audio/);
// otherwise the synthesised score below plays instead.
const TRACK_URL = '/audio/luz.mp3';
const TRACK_LEVEL = 0.9;

// Beat grid of HDN - LUZ, measured from the audio: a steady 110 BPM, beats at
// BEAT_ORIGIN + n * BEAT_S seconds, bars (4 beats) starting where n is a multiple of 4
// (the big drop at ~70.1 s sits exactly on a bar line).
export const BEAT_S = 60 / 110;
export const BAR_S = BEAT_S * 4;
const BEAT_ORIGIN = 0.28;
const TRACK_START = BEAT_ORIGIN + 33 * BEAT_S;   // ≈18.28 s — "from the 18th second"
const TRACK_LOOP_END = BEAT_ORIGIN + 157 * BEAT_S; // ≈85.93 s — whole bars after the start, so the groove never slips

const CHORD_EVERY_MS = 9000;
const CHORD_LENGTH_S = 11;

class CinemaAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private fxBus!: GainNode;
  private ambBus!: GainNode;
  private reverbIn!: GainNode;
  private noiseBuf: AudioBuffer | null = null;
  private enabled = false;
  private ambientOn = false;
  private padTimer: number | null = null;
  private chordIdx = 0;

  // score state
  private scoreWanted = false;
  private scoreOn = false;
  private scoreBus: GainNode | null = null;
  private scoreTimer: number | null = null;
  private scoreNext = 0;
  private scoreStep = 0;
  private scoreInt = 0.5;   // 0..1, how big the cue plays
  private scoreMult = 1;    // 1 normal, <1 when the viewer pauses
  private trackBuffer: AudioBuffer | null = null;
  private trackSrc: AudioBufferSourceNode | null = null;
  private trackBus: GainNode | null = null;
  private trackGen = 0;            // bumps whenever a start is cancelled
  private trackPending = false;    // waiting to learn whether the song loads
  private trackActive = false;     // the song is the score (synth stays silent)
  private trackPaused = false;
  private trackStartCtx = 0;       // ctx time the current source began…
  private trackStartPos = 0;       // …and the song position it began at
  private trackPausedPos = TRACK_START;
  private scorePaused = false;

  /** True once an AudioContext exists (i.e. a user gesture has unlocked audio). */
  isUnlocked() {
    return this.ctx !== null;
  }

  /** Create / resume the audio context. Call from inside a user-gesture handler. */
  unlock() {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const Ctor =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      const ctx = new Ctor();
      this.ctx = ctx;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 5;
      comp.attack.value = 0.005;
      comp.release.value = 0.25;

      this.master = ctx.createGain();
      this.master.gain.value = this.enabled ? LEVELS.master : 0;
      comp.connect(this.master);
      this.master.connect(ctx.destination);

      this.fxBus = ctx.createGain();
      this.fxBus.connect(comp);
      this.ambBus = ctx.createGain();
      this.ambBus.gain.value = LEVELS.ambient;
      this.ambBus.connect(comp);

      // Hall reverb from a generated impulse response
      const conv = ctx.createConvolver();
      conv.buffer = this.makeImpulse(ctx, 3.2, 2.4);
      this.reverbIn = ctx.createGain();
      this.reverbIn.connect(conv);
      const wet = ctx.createGain();
      wet.gain.value = 0.7;
      conv.connect(wet);
      wet.connect(comp);

      // Don't burn CPU / pile up scheduled notes while the tab is hidden
      document.addEventListener('visibilitychange', () => {
        if (!this.ctx) return;
        if (document.hidden) void this.ctx.suspend();
        else if (this.enabled) void this.ctx.resume();
      });
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    if (!this.ctx) return;
    this.master.gain.setTargetAtTime(on ? LEVELS.master : 0, this.ctx.currentTime, 0.12);
    if (on && this.ctx.state === 'suspended') void this.ctx.resume();
    if (on && this.scoreWanted) this.beginScore(); // sound switched on mid-film
  }

  /** Low drone + room tone + slow evolving pad. Idempotent. */
  startAmbient() {
    const ctx = this.ctx;
    if (!ctx || this.ambientOn) return;
    this.ambientOn = true;
    const t = ctx.currentTime;

    // Sub drone with a slowly breathing low-pass
    const droneGain = ctx.createGain();
    droneGain.gain.setValueAtTime(0.0001, t);
    droneGain.gain.exponentialRampToValueAtTime(LEVELS.drone, t + 6);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 220;
    lp.Q.value = 0.7;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 70;
    lfo.connect(lfoGain);
    lfoGain.connect(lp.frequency);
    lfo.start(t);

    const voices: [number, OscillatorType, number][] = [
      [55, 'sine', 1],
      [55.35, 'sawtooth', 0.25],
      [110.2, 'sine', 0.35],
      [82.4, 'sine', 0.4],
    ];
    voices.forEach(([f, type, amp]) => {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = amp;
      o.connect(g);
      g.connect(lp);
      o.start(t);
    });
    lp.connect(droneGain);
    droneGain.connect(this.ambBus);
    this.send(droneGain, 0.25);

    // Faint room tone
    const room = this.noiseSource(true);
    const roomLp = ctx.createBiquadFilter();
    roomLp.type = 'lowpass';
    roomLp.frequency.value = 500;
    const roomGain = ctx.createGain();
    roomGain.gain.value = LEVELS.room;
    room.connect(roomLp);
    roomLp.connect(roomGain);
    roomGain.connect(this.ambBus);
    room.start(t);

    // Pad: first chord almost immediately, then one every few seconds
    window.setTimeout(() => this.playChord(), 500);
    this.padTimer = window.setInterval(() => this.playChord(), CHORD_EVERY_MS);
  }

  /** Rising tension swell. */
  riser(seconds: number) {
    const ctx = this.live();
    if (!ctx) return;
    const t = ctx.currentTime;
    const end = t + seconds;

    const noise = this.noiseSource(true);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.2;
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(6500, end);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(LEVELS.riser, end - 0.05);
    ng.gain.linearRampToValueAtTime(0.0001, end + 0.04);
    noise.connect(bp);
    bp.connect(ng);
    ng.connect(this.fxBus);
    this.send(ng, 0.3);
    noise.start(t);
    noise.stop(end + 0.1);

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(70, t);
    osc.frequency.exponentialRampToValueAtTime(420, end);
    const olp = ctx.createBiquadFilter();
    olp.type = 'lowpass';
    olp.frequency.setValueAtTime(200, t);
    olp.frequency.exponentialRampToValueAtTime(2400, end);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.0001, t);
    og.gain.exponentialRampToValueAtTime(LEVELS.riser * 0.55, end - 0.05);
    og.gain.linearRampToValueAtTime(0.0001, end + 0.04);
    osc.connect(olp);
    olp.connect(og);
    og.connect(this.fxBus);
    osc.start(t);
    osc.stop(end + 0.1);
  }

  /** Short projector-style click for the cut montage; pitch climbs with `step`. */
  tick(step: number) {
    const ctx = this.live();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = 520 + step * 38;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 300;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(LEVELS.tick, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    osc.connect(hp);
    hp.connect(g);
    g.connect(this.fxBus);
    osc.start(t);
    osc.stop(t + 0.06);

    const click = this.noiseSource(false);
    const chp = ctx.createBiquadFilter();
    chp.type = 'highpass';
    chp.frequency.value = 3000;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(LEVELS.tick * 0.6, t);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.02);
    click.connect(chp);
    chp.connect(cg);
    cg.connect(this.fxBus);
    click.start(t);
    click.stop(t + 0.03);
  }

  /** The big one: sub boom + body + noise crack, with a long reverb tail. */
  impact() {
    const ctx = this.live();
    if (!ctx) return;
    const t = ctx.currentTime;

    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(120, t);
    sub.frequency.exponentialRampToValueAtTime(34, t + 0.7);
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.0001, t);
    sg.gain.exponentialRampToValueAtTime(LEVELS.impact, t + 0.008);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
    sub.connect(sg);
    sg.connect(this.fxBus);
    this.send(sg, 0.5);
    sub.start(t);
    sub.stop(t + 3);

    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(240, t);
    body.frequency.exponentialRampToValueAtTime(60, t + 0.35);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.exponentialRampToValueAtTime(LEVELS.impact * 0.5, t + 0.006);
    bg.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
    body.connect(bg);
    bg.connect(this.fxBus);
    body.start(t);
    body.stop(t + 1.3);

    const crack = this.noiseSource(false);
    const clp = ctx.createBiquadFilter();
    clp.type = 'lowpass';
    clp.frequency.setValueAtTime(7000, t);
    clp.frequency.exponentialRampToValueAtTime(250, t + 1.1);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, t);
    cg.gain.exponentialRampToValueAtTime(LEVELS.impact * 0.8, t + 0.004);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
    crack.connect(clp);
    clp.connect(cg);
    cg.connect(this.fxBus);
    this.send(cg, 0.8);
    crack.start(t);
    crack.stop(t + 1.4);
  }

  /** Metallic glint that rides over the name after the hit. */
  shing() {
    const ctx = this.live();
    if (!ctx) return;
    const t = ctx.currentTime;

    const noise = this.noiseSource(false);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 4000;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 3;
    bp.frequency.setValueAtTime(3000, t);
    bp.frequency.exponentialRampToValueAtTime(9000, t + 0.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(LEVELS.shing, t + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1);
    noise.connect(hp);
    hp.connect(bp);
    bp.connect(g);
    g.connect(this.fxBus);
    this.send(g, 0.6);
    noise.start(t);
    noise.stop(t + 1.1);

    [1760, 2637, 3520].forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      const og = ctx.createGain();
      og.gain.setValueAtTime(0.0001, t + i * 0.05);
      og.gain.exponentialRampToValueAtTime(LEVELS.shing * 0.25, t + i * 0.05 + 0.01);
      og.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.05 + 0.7);
      o.connect(og);
      og.connect(this.fxBus);
      this.send(og, 0.7);
      o.start(t + i * 0.05);
      o.stop(t + i * 0.05 + 0.8);
    });
  }

  /** Air-rush used when the letterbox bars open. */
  whoosh() {
    const ctx = this.live();
    if (!ctx) return;
    const t = ctx.currentTime;
    const noise = this.noiseSource(false);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 0.9;
    bp.frequency.setValueAtTime(400, t);
    bp.frequency.exponentialRampToValueAtTime(2200, t + 0.9);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(LEVELS.whoosh, t + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1);
    noise.connect(bp);
    bp.connect(g);
    g.connect(this.fxBus);
    this.send(g, 0.4);
    noise.start(t);
    noise.stop(t + 1.1);
  }

  // ── Film score ──────────────────────────────────────────────────────────

  /** Start the score (fades in). Safe to call before audio is unlocked / enabled. */
  startScore() {
    this.scoreWanted = true;
    this.beginScore();
  }

  /** Fade the score out and restore the ambient bed. `immediate` cuts it dead (within ~100 ms). */
  stopScore(immediate = false) {
    this.scoreWanted = false;
    this.scorePaused = false;
    this.endScore(immediate);
  }

  /** 0..1 — how full the cue plays (arpeggio level, string brightness, timpani weight). */
  scoreIntensity(x: number) {
    this.scoreInt = Math.max(0, Math.min(1, x));
  }

  /** Score level multiplier, e.g. 0.3 while the film is paused. */
  scoreLevel(mult: number) {
    this.scoreMult = mult;
    if (this.ctx && this.scoreBus) {
      this.scoreBus.gain.cancelScheduledValues(this.ctx.currentTime);
      this.scoreBus.gain.setTargetAtTime(LEVELS.score * mult, this.ctx.currentTime, 0.4);
    }
    if (this.ctx && this.trackBus) {
      this.trackBus.gain.cancelScheduledValues(this.ctx.currentTime);
      this.trackBus.gain.setTargetAtTime(TRACK_LEVEL * mult, this.ctx.currentTime, 0.4);
    }
  }

  /** Brief swell — used on title cards and the finale. */
  scoreSwell(amount = 1.45) {
    if (!this.ctx || !this.scoreBus || this.trackActive || this.scorePaused) return; // the song needs no swells
    const g = this.scoreBus.gain;
    const now = this.ctx.currentTime;
    const base = LEVELS.score * this.scoreMult;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(base * amount, now, 0.25);
    g.setTargetAtTime(base, now + 1.4, 0.9);
  }

  /** Quickly silence one-shot effects (used when the viewer skips the intro). */
  duck() {
    const ctx = this.ctx;
    if (!ctx) return;
    this.fxBus.gain.cancelScheduledValues(ctx.currentTime);
    this.fxBus.gain.setTargetAtTime(0, ctx.currentTime, 0.06);
    window.setTimeout(() => {
      if (this.ctx) this.fxBus.gain.setTargetAtTime(1, this.ctx.currentTime, 0.05);
    }, 1200);
  }

  // ── internals ───────────────────────────────────────────────────────────

  /** The context, only if effects should actually sound right now. */
  private live(): AudioContext | null {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  private send(node: AudioNode, amount: number) {
    const ctx = this.ctx!;
    const s = ctx.createGain();
    s.gain.value = amount;
    node.connect(s);
    s.connect(this.reverbIn);
  }

  private noiseSource(loop: boolean): AudioBufferSourceNode {
    const ctx = this.ctx!;
    if (!this.noiseBuf) {
      const len = ctx.sampleRate * 2;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = loop;
    return src;
  }

  private makeImpulse(ctx: AudioContext, seconds: number, decay: number) {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  private beginScore() {
    const ctx = this.ctx;
    if (!ctx || this.scoreOn) return;
    this.scoreOn = true;
    const now = ctx.currentTime;

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, now);
    bus.gain.linearRampToValueAtTime(LEVELS.score * this.scoreMult, now + 4);
    bus.connect(this.fxBus);
    const wet = ctx.createGain();
    wet.gain.value = 0.5;
    bus.connect(wet);
    wet.connect(this.reverbIn);
    this.scoreBus = bus;

    // Let the score lead: tuck the drone/pad bed underneath it
    this.ambBus.gain.setTargetAtTime(LEVELS.ambient * LEVELS.scoreAmbientDuck, now, 1.2);

    this.scoreStep = 0;
    this.scoreNext = now + 0.4;
    this.scoreTimer = window.setInterval(() => this.scheduleScore(), 200);
    this.startTrack();
  }

  /** Try to play the song; if the file is missing or blocked, the synth score takes over. */
  private startTrack() {
    const ctx = this.ctx;
    if (!ctx || typeof fetch === 'undefined' || this.trackBus) return;
    const gen = ++this.trackGen;
    this.trackPending = true;
    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, ctx.currentTime);
    bus.connect(this.fxBus);
    this.trackBus = bus;

    const load = this.trackBuffer
      ? Promise.resolve(this.trackBuffer)
      : fetch(TRACK_URL).then(r => { if (!r.ok) throw new Error('no track'); return r.arrayBuffer(); })
          .then(ab => ctx.decodeAudioData(ab));
    load.then(buf => {
      if (gen !== this.trackGen) return;
      this.trackBuffer = buf;
      this.trackPending = false;
      this.trackActive = true;
      if (this.scorePaused) { this.trackPaused = true; this.trackPausedPos = TRACK_START; return; }
      this.playTrackFrom(TRACK_START);
      const now = ctx.currentTime;
      bus.gain.cancelScheduledValues(now);
      bus.gain.setValueAtTime(0.0001, now);
      bus.gain.linearRampToValueAtTime(TRACK_LEVEL * this.scoreMult, now + 3);
    }).catch(() => {
      if (gen !== this.trackGen) return;
      this.trackPending = false;
      this.trackActive = false;
      try { bus.disconnect(); } catch { /* gone */ }
      this.trackBus = null;
    });
  }

  private playTrackFrom(pos: number) {
    const ctx = this.ctx;
    if (!ctx || !this.trackBuffer || !this.trackBus) return;
    const src = ctx.createBufferSource();
    src.buffer = this.trackBuffer;
    src.loop = true;
    src.loopStart = TRACK_START;
    src.loopEnd = TRACK_LOOP_END;
    src.connect(this.trackBus);
    const at = ctx.currentTime + 0.02;
    src.start(at, pos);
    this.trackSrc = src;
    this.trackStartCtx = at;
    this.trackStartPos = pos;
    this.trackPaused = false;
  }

  /** Where the song is right now (seconds into the file), or null if it isn't playing. */
  private trackPosition(): number | null {
    const ctx = this.ctx;
    if (!ctx || !this.trackActive || this.trackPaused || !this.trackSrc) return null;
    let p = this.trackStartPos + Math.max(0, ctx.currentTime - this.trackStartCtx);
    if (p >= TRACK_LOOP_END) p = TRACK_START + ((p - TRACK_START) % (TRACK_LOOP_END - TRACK_START));
    return p;
  }

  /** True when the song (not the synth fallback) is the score. */
  hasTrack() {
    return this.trackActive;
  }

  /** True while we're still finding out whether the song file loads. */
  trackLoading() {
    return this.trackPending;
  }

  /**
   * Seconds since the last bar line of the song as it is *heard* right now
   * (output latency removed), or null when the song isn't playing.
   */
  barPhase(): number | null {
    const ctx = this.ctx;
    const p = this.trackPosition();
    if (!ctx || p === null) return null;
    const latency = (ctx.outputLatency || 0) + (ctx.baseLatency || 0);
    const heard = p - latency;
    return (((heard - BEAT_ORIGIN) % BAR_S) + BAR_S) % BAR_S;
  }

  /** Pause or resume the score (song or synth). Pausing is silent — the music really stops. */
  pauseScore(paused: boolean) {
    this.scorePaused = paused;
    const ctx = this.ctx;
    if (!ctx) return;
    const now = ctx.currentTime;
    if (paused) {
      if (this.scoreBus) { this.scoreBus.gain.cancelScheduledValues(now); this.scoreBus.gain.setTargetAtTime(0, now, 0.05); }
      if (this.trackBus) { this.trackBus.gain.cancelScheduledValues(now); this.trackBus.gain.setTargetAtTime(0, now, 0.04); }
      if (this.trackSrc && !this.trackPaused) {
        this.trackPausedPos = this.trackPosition() ?? TRACK_START;
        const src = this.trackSrc;
        try { src.stop(now + 0.2); } catch { /* already stopped */ }
        this.trackSrc = null;
        this.trackPaused = true;
      }
    } else {
      if (this.trackActive && this.trackPaused && this.trackBus) {
        this.playTrackFrom(this.trackPausedPos);
        this.trackBus.gain.cancelScheduledValues(now);
        this.trackBus.gain.setTargetAtTime(TRACK_LEVEL * this.scoreMult, now, 0.06);
      }
      if (this.scoreBus) { this.scoreBus.gain.cancelScheduledValues(now); this.scoreBus.gain.setTargetAtTime(LEVELS.score * this.scoreMult, now, 0.2); }
      this.scoreNext = now + 0.05;
    }
  }

  private endScore(fast = false) {
    const ctx = this.ctx;
    if (this.scoreTimer !== null) clearInterval(this.scoreTimer);
    this.scoreTimer = null;
    if (!ctx || !this.scoreOn) { this.scoreOn = false; return; }
    this.scoreOn = false;
    const bus = this.scoreBus;
    this.scoreBus = null;
    if (bus) {
      bus.gain.cancelScheduledValues(ctx.currentTime);
      bus.gain.setTargetAtTime(0, ctx.currentTime, fast ? 0.012 : 0.7);
      window.setTimeout(() => { try { bus.disconnect(); } catch { /* already gone */ } }, fast ? 160 : 4500);
    }
    this.ambBus.gain.setTargetAtTime(LEVELS.ambient, ctx.currentTime, 1.5);
    this.endTrack(fast);
  }

  private endTrack(fast = false) {
    const ctx = this.ctx;
    const src = this.trackSrc;
    const bus = this.trackBus;
    this.trackGen++;
    this.trackSrc = null;
    this.trackBus = null;
    this.trackPending = false;
    this.trackActive = false;
    this.trackPaused = false;
    this.trackPausedPos = TRACK_START;
    if (!ctx) return;
    if (bus) {
      bus.gain.cancelScheduledValues(ctx.currentTime);
      bus.gain.setTargetAtTime(0, ctx.currentTime, fast ? 0.012 : 0.6);
    }
    if (fast) { try { src?.stop(ctx.currentTime + 0.1); } catch { /* already stopped */ } }
    window.setTimeout(() => {
      try { src?.stop(); } catch { /* already stopped */ }
      try { bus?.disconnect(); } catch { /* gone */ }
    }, fast ? 200 : 3500);
  }

  /** Look-ahead scheduler: keeps ~1s of the score queued on the audio clock. */
  private scheduleScore() {
    const ctx = this.ctx;
    if (!ctx || !this.scoreOn || ctx.state !== 'running') return;
    if (this.scorePaused || this.trackPending || this.trackActive) { this.scoreNext = Math.max(this.scoreNext, ctx.currentTime); return; }
    if (!this.enabled) { this.scoreNext = Math.max(this.scoreNext, ctx.currentTime); return; } // muted: don't queue
    if (this.scoreNext < ctx.currentTime - 0.5) this.scoreNext = ctx.currentTime + 0.05;
    while (this.scoreNext < ctx.currentTime + 1.0) {
      this.scoreNote(this.scoreStep, this.scoreNext);
      this.scoreNext += STEP;
      this.scoreStep++;
    }
  }

  private scoreNote(step: number, t: number) {
    const ctx = this.ctx;
    const bus = this.scoreBus;
    if (!ctx || !bus) return;
    const inBar = step % 16;
    const bar = Math.floor(step / 16);
    const chordStep = step % CHORD_STEPS;
    const chordNo = Math.floor(step / CHORD_STEPS);
    const ci = chordNo % CHORDS.length;
    const chord = CHORDS[ci];
    const lvl = 0.45 + 0.55 * this.scoreInt;

    if (chordStep === 0) {
      this.scoreChord(chord, t, ci === 0, lvl);
      if (ci === 0) this.scoreTimp(t, 1, lvl); // the one big drop per loop
    }

    // Rolling arpeggio — one note a beat; the Zimmer pulse that carries the cue
    if (inBar % 4 === 0) {
      const f = chord[SCORE_ARP[(step / 4) % SCORE_ARP.length]];
      const peak = LEVELS.scoreArp * (inBar === 0 ? 1.3 : 0.85) * lvl;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1500 + 1800 * lvl;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
      lp.connect(g);
      g.connect(bus);
      ([['sine', f, 1], ['triangle', f * 2, 0.3]] as [OscillatorType, number, number][]).forEach(([type, freq, amp]) => {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = freq;
        const og = ctx.createGain();
        og.gain.value = amp;
        o.connect(og);
        og.connect(lp);
        o.start(t);
        o.stop(t + 1.4);
      });
    }

    // The first bar is just strings + arp; then the phonk groove drops in
    if (bar < 1) return;

    // 808 with slides
    const root = chord[0];
    if (inBar === 0) this.score808(t, root, root, 0.62, 1, lvl);
    else if (inBar === 7) this.score808(t, root, root, 0.2, 0.7, lvl);
    else if (inBar === 10) this.score808(t, root, root * 1.1892, 0.5, 0.9, lvl); // slide up a minor third
    else if (inBar === 14 && bar % 2 === 1) this.score808(t, root * 1.5, root, 0.3, 0.75, lvl); // slide back down

    // Cowbell
    const semi = CHORD_SEMI[ci];
    COWBELL.forEach(([cs, off, vel]) => {
      if (cs === inBar && !(bar % 4 === 3 && cs === 14)) this.scoreCowbell(t, semi + off, vel * (0.55 + 0.45 * lvl));
    });

    // Hi-hats: steady sixteenths, accents on the beat, a roll at the end of every fourth bar
    const hatVel = inBar % 4 === 0 ? 1 : inBar % 2 === 0 ? 0.6 : 0.35;
    this.scoreHat(t, hatVel * (0.5 + 0.5 * lvl), inBar % 4 === 2 ? 0.07 : 0.04);
    if (bar % 4 === 3 && inBar >= 12) this.scoreHat(t + STEP / 2, 0.6 * lvl, 0.03);

    // Half-time clap on the 3rd beat
    if (inBar === 8) this.scoreClap(t, 0.6 + 0.4 * lvl);
  }

  /** Swelling strings + sub bass + choir-like tones for one chord (two bars). */
  private scoreChord(chord: number[], t: number, loopStart: boolean, lvl: number) {
    const ctx = this.ctx!;
    const bus = this.scoreBus!;
    const dur = CHORD_STEPS * STEP;
    const atk = 2.8;
    const end = t + dur + 1.6;

    // Strings: detuned saws that bloom open with the filter
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.Q.value = 0.6;
    lp.frequency.setValueAtTime(380, t);
    lp.frequency.exponentialRampToValueAtTime(420 + 1300 * lvl, t + atk + 0.8);
    lp.frequency.exponentialRampToValueAtTime(450, end);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(LEVELS.scoreStrings * 6 * (0.6 + 0.4 * lvl), t + atk);
    env.gain.setValueAtTime(LEVELS.scoreStrings * 6 * (0.6 + 0.4 * lvl), t + dur - 0.6);
    env.gain.linearRampToValueAtTime(0.0001, end);
    lp.connect(env);
    env.connect(bus);
    [0, 1, 2].forEach(i => {
      [-8, 8].forEach(det => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = chord[i];
        o.detune.value = det;
        const og = ctx.createGain();
        og.gain.value = 1 / 6;
        o.connect(og);
        og.connect(lp);
        o.start(t);
        o.stop(end + 0.1);
      });
    });

    // Sub bass under the root
    const bass = ctx.createOscillator();
    bass.type = 'sine';
    bass.frequency.value = chord[0] / 2;
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.0001, t);
    bg.gain.linearRampToValueAtTime(LEVELS.scoreBass * (0.6 + 0.4 * lvl), t + 0.8);
    bg.gain.setValueAtTime(LEVELS.scoreBass * (0.6 + 0.4 * lvl), t + dur - 0.5);
    bg.gain.linearRampToValueAtTime(0.0001, end - 0.2);
    bass.connect(bg);
    bg.connect(bus);
    bass.start(t);
    bass.stop(end);

    // Choir-like "ahh": high sines with vibrato through a vowel-ish band-pass
    const vow = ctx.createBiquadFilter();
    vow.type = 'bandpass';
    vow.frequency.value = 900;
    vow.Q.value = 0.8;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, t);
    cg.gain.linearRampToValueAtTime(LEVELS.scoreChoir * 4 * lvl, t + 3.2);
    cg.gain.setValueAtTime(LEVELS.scoreChoir * 4 * lvl, t + dur - 0.8);
    cg.gain.linearRampToValueAtTime(0.0001, end);
    vow.connect(cg);
    cg.connect(bus);
    const vib = ctx.createOscillator();
    vib.frequency.value = 5.3;
    const vibAmt = ctx.createGain();
    vibAmt.gain.value = 4;
    vib.connect(vibAmt);
    vib.start(t);
    vib.stop(end + 0.1);
    [chord[2] * 2, chord[4] * 2, chord[0] * 4].forEach(f => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      vibAmt.connect(o.frequency);
      const og = ctx.createGain();
      og.gain.value = 0.33;
      o.connect(og);
      og.connect(vow);
      o.start(t);
      o.stop(end + 0.1);
    });

    // Low brass entry on the first chord of every loop
    if (loopStart) {
      const blp = ctx.createBiquadFilter();
      blp.type = 'lowpass';
      blp.frequency.setValueAtTime(180, t);
      blp.frequency.exponentialRampToValueAtTime(1000, t + 2.6);
      blp.frequency.exponentialRampToValueAtTime(260, t + 7);
      const bgn = ctx.createGain();
      bgn.gain.setValueAtTime(0.0001, t);
      bgn.gain.linearRampToValueAtTime(LEVELS.scoreBrass * (0.5 + 0.5 * lvl), t + 1.9);
      bgn.gain.linearRampToValueAtTime(0.0001, t + 7);
      blp.connect(bgn);
      bgn.connect(bus);
      [chord[0], chord[0], chord[0] / 2].forEach((f, i) => {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = f;
        o.detune.value = i === 1 ? 9 : i === 0 ? -9 : 0;
        o.connect(blp);
        o.start(t);
        o.stop(t + 7.2);
      });
    }
  }

  /** Distorted 808: a pitched sine with a click, a slide and a long decay. */
  private score808(t: number, from: number, to: number, len: number, vel: number, lvl: number) {
    const ctx = this.ctx!;
    const bus = this.scoreBus!;
    const peak = LEVELS.score808 * vel * (0.6 + 0.4 * lvl);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(from * 2.2, t);
    o.frequency.exponentialRampToValueAtTime(from, t + 0.045);
    if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + Math.min(len, 0.26));
    const ws = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) curve[i] = Math.tanh(((i / 255) * 2 - 1) * 2.6);
    ws.curve = curve;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.006);
    g.gain.setTargetAtTime(0.0001, t + 0.03, len / 3.2);
    o.connect(ws);
    ws.connect(g);
    g.connect(bus);
    o.start(t);
    o.stop(t + len * 1.6 + 0.2);
  }

  /** Memphis cowbell: two detuned squares through a band-pass, short and woody. */
  private scoreCowbell(t: number, semi: number, vel: number) {
    const ctx = this.ctx!;
    const bus = this.scoreBus!;
    const k = Math.pow(2, semi / 12);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1050 * k;
    bp.Q.value = 1.1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(LEVELS.scoreCowbell * vel, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    bp.connect(g);
    g.connect(bus);
    [540, 800].forEach(f => {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = f * k;
      o.connect(bp);
      o.start(t);
      o.stop(t + 0.45);
    });
  }

  /** Trap hi-hat: a tick of high-passed noise. */
  private scoreHat(t: number, vel: number, len: number) {
    const ctx = this.ctx!;
    const bus = this.scoreBus!;
    const n = this.noiseSource(false);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(LEVELS.scoreHat * vel, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    n.connect(hp);
    hp.connect(g);
    g.connect(bus);
    n.start(t);
    n.stop(t + len + 0.02);
  }

  /** Clap: three quick noise bursts and a tail. */
  private scoreClap(t: number, vel: number) {
    const ctx = this.ctx!;
    const bus = this.scoreBus!;
    const n = this.noiseSource(false);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1700;
    bp.Q.value = 0.9;
    const g = ctx.createGain();
    const peak = LEVELS.scoreClap * vel;
    g.gain.setValueAtTime(0.0001, t);
    [0, 0.011, 0.024].forEach(d => {
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(peak, t + d + 0.002);
      g.gain.exponentialRampToValueAtTime(peak * 0.25, t + d + 0.01);
    });
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    n.connect(bp);
    bp.connect(g);
    g.connect(bus);
    n.start(t);
    n.stop(t + 0.3);
  }

  /** Deep orchestral drum hit. */
  private scoreTimp(t: number, vel: number, lvl: number) {
    const ctx = this.ctx!;
    const bus = this.scoreBus!;
    const peak = LEVELS.scoreTimp * vel * (0.55 + 0.45 * lvl);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(118, t);
    o.frequency.exponentialRampToValueAtTime(52, t + 0.3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
    o.connect(g);
    g.connect(bus);
    o.start(t);
    o.stop(t + 1.8);

    const th = this.noiseSource(false);
    const tlp = ctx.createBiquadFilter();
    tlp.type = 'lowpass';
    tlp.frequency.value = 420;
    const tg = ctx.createGain();
    tg.gain.setValueAtTime(0.0001, t);
    tg.gain.exponentialRampToValueAtTime(peak * 0.9, t + 0.004);
    tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    th.connect(tlp);
    tlp.connect(tg);
    tg.connect(bus);
    th.start(t);
    th.stop(t + 0.15);
  }

  private playChord() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return; // never stack chords while suspended
    const t = ctx.currentTime + 0.05;
    const chord = CHORDS[this.chordIdx++ % CHORDS.length];

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1400;
    lp.connect(this.ambBus);
    this.send(lp, 0.55);

    chord.forEach((f, i) => {
      (['sine', 'triangle'] as OscillatorType[]).forEach((type, j) => {
        const peak = LEVELS.pad * (j ? 0.5 : 1);
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = f;
        o.detune.value = (i % 2 ? 1 : -1) * (5 + j * 3);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + 3.2);
        g.gain.setValueAtTime(peak, t + CHORD_LENGTH_S - 4.5);
        g.gain.linearRampToValueAtTime(0.0001, t + CHORD_LENGTH_S);
        o.connect(g);
        g.connect(lp);
        o.start(t);
        o.stop(t + CHORD_LENGTH_S + 0.2);
      });
    });
  }
}

export const cinema = new CinemaAudio();
