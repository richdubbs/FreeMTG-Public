/**
 * Standalone 16-bit Fantasy Card-RPG synthesis chip for the `'action'` sound pack.
 *
 * Built completely from scratch without `palette.ts` or room reverb (`reverb` is never used):
 *  - Duty-cycle PolyBLEP pulse channels ('12', '25', '50', '75') with 60-120 Hz frame-stepped pitch ticks & 16-level stepped envelopes
 *  - 32-step cyclic 8-bit wavetable instruments ('harp', 'brass', 'bell', 'organ', 'wood', 'tri') with 24 kHz console DAC hold
 *  - Hardware 15-bit noise LFSR (fire, card riffles, rumbles) and 7-bit metallic LFSR (sword slashes, shield clangs, lightning buzz, coins)
 *  - 2-operator OPL-style stepped FM metallic/percussion voices
 *  - Dry stereo tracker mixer with optional discrete 2-tap note echo (SNES SPC-style discrete repeats, zero room wash)
 */
import type { Ctx, Stereo } from '../dsp';

const TAU = Math.PI * 2;

export type Duty = '12' | '25' | '50' | '75';
export type WaveInst = 'harp' | 'brass' | 'bell' | 'organ' | 'wood' | 'tri';

const DUTY_MAP: Record<Duty, number> = {
  '12': 0.125,
  '25': 0.25,
  '50': 0.5,
  '75': 0.75,
};

const NOTE_SEMI: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

/** Note name (e.g. 'C4', 'F#5', 'Bb3') to Hz at standard A4 = 440 Hz. */
export function noteHz(note: string): number {
  const m = /^([A-G](?:#|b)?)(-?\d+)$/.exec(note);
  if (!m) return 440;
  const semi = NOTE_SEMI[m[1]!] ?? 0;
  const oct = Number(m[2]!);
  const midi = (oct + 1) * 12 + semi;
  return 440 * 2 ** ((midi - 69) / 12);
}

/** Shift a base frequency by `semitones` (may be fractional for slight variant shifts). */
export function shiftSemi(hz: number, semitones: number): number {
  return hz * 2 ** (semitones / 12);
}

function samples(ctx: Ctx, secs: number): number {
  return Math.max(1, Math.round(secs * ctx.sr));
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Quantize amplitude to `levels` discrete hardware volume steps (e.g. 16 = 4-bit envelope, 32 = 5-bit). */
function quantizeEnv(v: number, levels = 16): number {
  return Math.round(clamp(v, 0, 1) * levels) / levels;
}

/** Quantize waveform sample to `bits`-bit signed DAC with `hold`-sample decimation (2 = 24 kHz at 48 kHz). */
export function dacCrush(x: Float32Array, bits = 8, hold = 2): Float32Array {
  const out = new Float32Array(x.length);
  const scale = 2 ** (bits - 1) - 1;
  let held = 0;
  for (let i = 0; i < x.length; i++) {
    if (i % hold === 0) {
      held = Math.round(clamp(x[i]!, -1, 1) * scale) / scale;
    }
    out[i] = held;
  }
  return out;
}

/** Simple 1-pole low-pass + optional 1-pole high-pass to shape harshness or sub rumble cleanly. */
export function toneFilter(ctx: Ctx, x: Float32Array, lowPassHz?: number, highPassHz?: number): Float32Array {
  let cur = x;
  if (lowPassHz !== undefined && lowPassHz > 0) {
    const out = new Float32Array(cur.length);
    const a = 1 - Math.exp((-TAU * clamp(lowPassHz, 40, ctx.sr * 0.46)) / ctx.sr);
    let y = 0;
    for (let i = 0; i < cur.length; i++) {
      y += a * (cur[i]! - y);
      if (y < 1e-20 && y > -1e-20) y = 0;
      out[i] = y;
    }
    cur = out;
  }
  if (highPassHz !== undefined && highPassHz > 0) {
    const out = new Float32Array(cur.length);
    const a = Math.exp((-TAU * clamp(highPassHz, 10, ctx.sr * 0.45)) / ctx.sr);
    let x1 = 0;
    let y1 = 0;
    for (let i = 0; i < cur.length; i++) {
      const x0 = cur[i]!;
      let y = a * (y1 + x0 - x1);
      if (y < 1e-20 && y > -1e-20) y = 0;
      x1 = x0;
      y1 = y;
      out[i] = y;
    }
    cur = out;
  }
  return cur;
}

/** Click-free micro-gate at note boundaries (1.2 ms attack, 2 ms release) over a stepped chip envelope. */
function applyChipGate(ctx: Ctx, x: Float32Array, attack = 0.0015, decayPower = 1.4, sustain = 0, holdFrac = 0): Float32Array {
  const n = x.length;
  const attN = Math.min(n, Math.max(1, Math.round(attack * ctx.sr)));
  const relN = Math.min(n, Math.max(1, Math.round(0.0025 * ctx.sr)));
  const holdN = Math.floor(clamp(holdFrac, 0, 0.95) * n);
  const frameSamples = Math.max(1, Math.round(ctx.sr / 180));
  let envStep = 1;
  for (let i = 0; i < n; i++) {
    if (i % frameSamples === 0) {
      if (i <= holdN) {
        envStep = 1;
      } else {
        const rem = Math.max(1, n - holdN);
        const u = (i - holdN) / rem;
        const raw = sustain + (1 - sustain) * Math.max(0, 1 - u) ** decayPower;
        envStep = quantizeEnv(raw, 24);
      }
    }
    let smooth = 1;
    if (i < attN) smooth = i / attN;
    if (i > n - relN) smooth = Math.min(smooth, (n - 1 - i) / relN);
    x[i] = x[i]! * envStep * smooth;
  }
  return x;
}

function polyBlep(t: number, dt: number): number {
  if (t < dt) {
    const u = t / dt;
    return u + u - u * u - 1;
  }
  if (t > 1 - dt) {
    const u = (t - 1) / dt;
    return u * u + u + u + 1;
  }
  return 0;
}

export interface PulseOpts {
  duty?: Duty;
  dur: number;
  /** Starting Hz, or array of Hz values stepped across the note at `tickHz` frames/sec! */
  freq: number | readonly number[];
  /** Hardware pitch-update frame rate (default 75 Hz -> ~13.3 ms classic console sound-driver ticks). */
  tickHz?: number;
  /** Optional vibrato depth in semitones, stepped on ticks. */
  vibSemi?: number;
  vibRate?: number;
  attack?: number;
  decay?: number;
  sustain?: number;
  holdFrac?: number;
  /** Sample-and-hold decimation (default 2 = 24 kHz DAC). */
  hold?: number;
  lpHz?: number;
}

/** Duty-cycle pulse voice with frame-stepped pitch table and 8-bit console DAC grit. */
export function pulseVoice(ctx: Ctx, o: PulseOpts): Float32Array {
  const n = samples(ctx, o.dur);
  const out = new Float32Array(n);
  const duty = DUTY_MAP[o.duty ?? '25'];
  const tickSamples = Math.max(1, Math.round(ctx.sr / (o.tickHz ?? 75)));
  const freqs = typeof o.freq === 'number' ? [o.freq] : o.freq;
  let ph = ctx.rand() * 0.2;
  let curHz = freqs[0] ?? 440;
  for (let i = 0; i < n; i++) {
    if (i % tickSamples === 0) {
      const tickIdx = Math.floor(i / tickSamples);
      const base =
        freqs.length === 1
          ? freqs[0]!
          : freqs[Math.min(freqs.length - 1, Math.floor((i / n) * freqs.length))]!;
      const vib = o.vibSemi ? o.vibSemi * Math.sin((TAU * (o.vibRate ?? 8) * (tickIdx * tickSamples)) / ctx.sr) : 0;
      curHz = clamp(shiftSemi(base, vib), 28, ctx.sr * 0.42);
    }
    const dt = curHz / ctx.sr;
    ph += dt;
    if (ph >= 1) ph -= 1;
    let v = ph < duty ? 1 : -1;
    v += polyBlep(ph, dt);
    v -= polyBlep((ph - duty + 1) % 1, dt);
    out[i] = v * 0.65;
  }
  const crushed = dacCrush(out, 8, o.hold ?? 2);
  applyChipGate(ctx, crushed, o.attack ?? 0.0015, o.decay ?? 1.4, o.sustain ?? 0, o.holdFrac ?? 0.08);
  return o.lpHz ? toneFilter(ctx, crushed, o.lpHz, 25) : toneFilter(ctx, crushed, 9500, 25);
}

// ---- 32-step cyclic 8-bit wavetables (Game Boy Wave RAM / SNES BRR single-cycle instruments) ------------------------------------

function buildWavetable(harmonics: readonly [number, number, number?][], quantLevels = 32): Float32Array {
  const tbl = new Float32Array(64);
  let peak = 1e-9;
  for (let i = 0; i < 64; i++) {
    const ph = (TAU * i) / 64;
    let s = 0;
    for (const [h, amp, phaseOff] of harmonics) {
      s += amp * Math.sin(h * ph + (phaseOff ?? 0));
    }
    tbl[i] = s;
    peak = Math.max(peak, Math.abs(s));
  }
  let mean = 0;
  for (let i = 0; i < 64; i++) {
    const q = Math.round((tbl[i]! / peak) * (quantLevels / 2)) / (quantLevels / 2);
    tbl[i] = q;
    mean += q;
  }
  mean /= 64;
  for (let i = 0; i < 64; i++) tbl[i] = tbl[i]! - mean;
  return tbl;
}

const WAVETABLES: Record<WaveInst, Float32Array> = {
  // Plucked fantasy harp / lute: rich 1st..6th harmonics
  harp: buildWavetable([[1, 1.0], [2, 0.68, 0.4], [3, 0.46, 1.1], [4, 0.28, 0.2], [5, 0.18, 1.7], [6, 0.11]], 32),
  // Heroic 16-bit horn / brass: strong 2nd, 3rd, 4th formant harmonics
  brass: buildWavetable([[1, 0.72], [2, 1.0, 0.2], [3, 0.82, 0.5], [4, 0.52, 1.0], [5, 0.3, 1.4], [6, 0.16], [7, 0.09]], 32),
  // Crystal / magic bell: bright odd + clangorous upper partials
  bell: buildWavetable([[1, 1.0], [2, 0.2], [3, 0.72, 0.6], [5, 0.48, 1.2], [7, 0.32, 0.3], [9, 0.16]], 32),
  // Sanctuary pipe organ / choir: octaves + fifths (1, 2, 3, 4, 6, 8)
  organ: buildWavetable([[1, 1.0], [2, 0.75], [3, 0.38], [4, 0.55], [6, 0.24], [8, 0.15]], 32),
  // Dry wooden marimba / tabletop piece: fundamental + strong 4th partial
  wood: buildWavetable([[1, 1.0], [3, 0.28, 0.8], [4, 0.58, 0.3], [7, 0.14]], 24),
  // Classic 4-bit 16-step console triangle (punchy bass, flute, martial kicks)
  tri: (() => {
    const t = new Float32Array(32);
    for (let i = 0; i < 32; i++) {
      const step = i < 16 ? i : 31 - i; // 0..15..0
      t[i] = (step / 7.5) - 1;
    }
    return t;
  })(),
};

export interface WaveVoiceOpts {
  inst: WaveInst;
  dur: number;
  freq: number | readonly number[];
  tickHz?: number;
  attack?: number;
  decay?: number;
  sustain?: number;
  holdFrac?: number;
  hold?: number;
  lpHz?: number;
}

/** 32/64-step cyclic wavetable voice with stepped pitch frames and console DAC crunch. */
export function waveVoice(ctx: Ctx, o: WaveVoiceOpts): Float32Array {
  const n = samples(ctx, o.dur);
  const out = new Float32Array(n);
  const tbl = WAVETABLES[o.inst];
  const tblLen = tbl.length;
  const tickSamples = Math.max(1, Math.round(ctx.sr / (o.tickHz ?? 80)));
  const freqs = typeof o.freq === 'number' ? [o.freq] : o.freq;
  let ph = 0;
  let curHz = freqs[0] ?? 440;
  for (let i = 0; i < n; i++) {
    if (i % tickSamples === 0) {
      curHz =
        freqs.length === 1
          ? freqs[0]!
          : freqs[Math.min(freqs.length - 1, Math.floor((i / n) * freqs.length))]!;
      curHz = clamp(curHz, 24, ctx.sr * 0.35);
    }
    ph += curHz / ctx.sr;
    if (ph >= 1) ph -= Math.floor(ph);
    // Nearest-step table lookup (authentic stepped wave RAM character!)
    const idx = Math.floor(ph * tblLen) % tblLen;
    out[i] = tbl[idx]! * 0.8;
  }
  const crushed = dacCrush(out, o.inst === 'tri' ? 6 : 8, o.hold ?? 2);
  applyChipGate(ctx, crushed, o.attack ?? 0.0015, o.decay ?? 1.5, o.sustain ?? 0, o.holdFrac ?? 0.06);
  // Plucked harp & wood mellow slightly across their note; triangle & bell stay crisp
  const defaultLp = o.inst === 'harp' ? 5800 : o.inst === 'wood' ? 4600 : o.inst === 'tri' ? 6200 : 8800;
  return toneFilter(ctx, crushed, o.lpHz ?? defaultLp, 22);
}

// ---- Hardware Shift-Register LFSR Noise (15-bit crunchy & 7-bit metallic) -------------------------------------------------------

export interface LfsrOpts {
  dur: number;
  /** Shift clock in Hz (500 = low rumble, 2500 = crunchy flame/hit, 8000+ = crisp snap/slash), or stepped array! */
  clockHz: number | readonly number[];
  /** '15bit' = full crunchy noise; '7bit' = periodic metallic sword/shield/lightning/coin ring! */
  mode?: '15bit' | '7bit';
  tickHz?: number;
  attack?: number;
  decay?: number;
  sustain?: number;
  holdFrac?: number;
  lpHz?: number;
  hpHz?: number;
}

/** Hardware LFSR shift-register noise channel with stepped divider clocks. */
export function lfsrVoice(ctx: Ctx, o: LfsrOpts): Float32Array {
  const n = samples(ctx, o.dur);
  const out = new Float32Array(n);
  const clocks = typeof o.clockHz === 'number' ? [o.clockHz] : o.clockHz;
  const tickSamples = Math.max(1, Math.round(ctx.sr / (o.tickHz ?? 75)));
  const tapBit = o.mode === '7bit' ? 6 : 1;
  // Deterministic non-zero initial 15-bit LFSR state seeded from ctx.rand()
  let reg = (Math.floor(ctx.rand() * 0x7ffe) + 1) & 0x7fff;
  let phase = 0;
  let curClock = clocks[0] ?? 4000;
  let curOut = 1;
  for (let i = 0; i < n; i++) {
    if (i % tickSamples === 0) {
      curClock =
        clocks.length === 1
          ? clocks[0]!
          : clocks[Math.min(clocks.length - 1, Math.floor((i / n) * clocks.length))]!;
      curClock = clamp(curClock, 120, ctx.sr * 2);
    }
    phase += curClock / ctx.sr;
    while (phase >= 1) {
      phase -= 1;
      const fb = ((reg & 1) ^ ((reg >> tapBit) & 1)) & 1;
      reg = (reg >> 1) | (fb << 14);
      if (reg === 0) reg = 0x4321;
      curOut = reg & 1 ? 0.75 : -0.75;
    }
    out[i] = curOut;
  }
  applyChipGate(ctx, out, o.attack ?? 0.0012, o.decay ?? 1.6, o.sustain ?? 0, o.holdFrac ?? 0.04);
  return toneFilter(ctx, out, o.lpHz ?? 9000, o.hpHz ?? 40);
}

// ---- 2-Operator OPL/OPN-style Stepped FM Voice (steel clangs, coins, arcane chimes, punchy kicks) -------------------------------

export interface OplVoiceOpts {
  dur: number;
  freq: number | readonly number[];
  /** Modulator-to-carrier ratio (e.g. 1.41, 2.5, 3.5 for steel/bells; 1.0 or 2.0 for punchy synth brass/bass). */
  ratio: number;
  /** Peak modulation index (decays faster than carrier, like YM2612/OPL2). */
  modIndex: number;
  modDecay?: number;
  feedback?: number;
  tickHz?: number;
  attack?: number;
  decay?: number;
  sustain?: number;
  holdFrac?: number;
  lpHz?: number;
}

export function oplVoice(ctx: Ctx, o: OplVoiceOpts): Float32Array {
  const n = samples(ctx, o.dur);
  const out = new Float32Array(n);
  const freqs = typeof o.freq === 'number' ? [o.freq] : o.freq;
  const tickSamples = Math.max(1, Math.round(ctx.sr / (o.tickHz ?? 80)));
  let cPh = 0;
  let mPh = 0;
  let lastMod = 0;
  let curHz = freqs[0] ?? 440;
  let modEnv = 1;
  const fb = o.feedback ?? 0.15;
  for (let i = 0; i < n; i++) {
    if (i % tickSamples === 0) {
      curHz =
        freqs.length === 1
          ? freqs[0]!
          : freqs[Math.min(freqs.length - 1, Math.floor((i / n) * freqs.length))]!;
      curHz = clamp(curHz, 24, ctx.sr * 0.35);
      modEnv = quantizeEnv(Math.max(0, 1 - i / n) ** (o.modDecay ?? 2.2), 32);
    }
    mPh += (curHz * o.ratio) / ctx.sr;
    if (mPh >= 1) mPh -= Math.floor(mPh);
    const modVal = Math.sin(TAU * mPh + fb * lastMod);
    lastMod = modVal;
    cPh += curHz / ctx.sr;
    if (cPh >= 1) cPh -= Math.floor(cPh);
    out[i] = Math.sin(TAU * cPh + o.modIndex * modEnv * modVal) * 0.78;
  }
  const crushed = dacCrush(out, 9, 2);
  applyChipGate(ctx, crushed, o.attack ?? 0.0012, o.decay ?? 1.6, o.sustain ?? 0, o.holdFrac ?? 0.04);
  return toneFilter(ctx, crushed, o.lpHz ?? 9200, 25);
}

// ---- Tracker Sequencer Helpers --------------------------------------------------------------------------------------------------

export interface NoteStep {
  /** Note name ('C5', 'G4') or raw Hz. */
  note: string | number;
  /** Start time in seconds. */
  at: number;
  /** Duration in seconds. */
  dur: number;
  gain?: number;
  pan?: number;
}

/** Build a stepped frequency array from `fromHz` to `toHz` in `steps` discrete intervals (classic 8/16-bit pitch slide!). */
export function stepSlide(fromHz: number, toHz: number, steps: number, curve = 1): number[] {
  const count = Math.max(2, steps);
  const arr: number[] = [];
  for (let i = 0; i < count; i++) {
    const u = (i / (count - 1)) ** curve;
    // Exponential (musical semitone-proportional) pitch interpolation
    arr.push(fromHz * (toHz / fromHz) ** u);
  }
  return arr;
}

/** Alternate rapidly between two or more notes/frequencies for `steps` frames (classic 16-bit tracker chord/zap trill!). */
export function arpTable(notes: readonly (string | number)[], steps: number): number[] {
  const hzList = notes.map((n) => (typeof n === 'number' ? n : noteHz(n)));
  const out: number[] = [];
  for (let i = 0; i < Math.max(1, steps); i++) {
    out.push(hzList[i % hzList.length]!);
  }
  return out;
}

// ---- Dry Stereo Chip Mixer + Optional Discrete SPC Tracker Echo -----------------------------------------------------------------

export interface AddVoiceOpts {
  at?: number;
  gain?: number;
  pan?: number;
}

export interface EchoTapOpts {
  /** Delay of first discrete repeat in seconds (e.g. 0.065). */
  delay: number;
  /** Gain of first repeat (e.g. 0.26); second repeat automatically lands at 2*delay with gain^2. */
  gain: number;
  /** Swap stereo channels on first repeat for classic SNES ping-pong tracker echo. */
  pingPong?: boolean;
}

export class ChipMix {
  private readonly l: Float32Array;
  private readonly r: Float32Array;

  constructor(
    public readonly ctx: Ctx,
    public readonly maxDur: number,
    dur?: number,
  ) {
    // Always stay safely inside catalog maxDur (accounting for master's +2ms end padding).
    const safeDur = Math.max(0.015, Math.min(dur ?? maxDur - 0.005, maxDur - 0.005));
    const n = samples(ctx, safeDur);
    this.l = new Float32Array(n);
    this.r = new Float32Array(n);
  }

  add(voice: Float32Array, opts: AddVoiceOpts = {}): this {
    const start = Math.max(0, Math.round((opts.at ?? 0) * this.ctx.sr));
    if (start >= this.l.length) return this;
    const g = opts.gain ?? 1;
    const p = clamp(opts.pan ?? 0, -1, 1);
    const ang = ((p + 1) * Math.PI) / 4;
    const gl = Math.cos(ang) * g;
    const gr = Math.sin(ang) * g;
    const end = Math.min(this.l.length, start + voice.length);
    for (let i = start; i < end; i++) {
      const s = voice[i - start]!;
      this.l[i] = this.l[i]! + s * gl;
      this.r[i] = this.r[i]! + s * gr;
    }
    return this;
  }

  /** Render pulse tracker sequence onto this mix. */
  seqPulse(steps: readonly NoteStep[], base: Omit<PulseOpts, 'dur' | 'freq'> = {}): this {
    for (const s of steps) {
      const hz = typeof s.note === 'number' ? s.note : noteHz(s.note);
      this.add(pulseVoice(this.ctx, { ...base, dur: s.dur, freq: hz }), {
        at: s.at,
        gain: s.gain ?? 0.5,
        pan: s.pan ?? 0,
      });
    }
    return this;
  }

  /** Render wavetable tracker sequence onto this mix. */
  seqWave(inst: WaveInst, steps: readonly NoteStep[], base: Omit<WaveVoiceOpts, 'inst' | 'dur' | 'freq'> = {}): this {
    for (const s of steps) {
      const hz = typeof s.note === 'number' ? s.note : noteHz(s.note);
      this.add(waveVoice(this.ctx, { ...base, inst, dur: s.dur, freq: hz }), {
        at: s.at,
        gain: s.gain ?? 0.55,
        pan: s.pan ?? 0,
      });
    }
    return this;
  }

  /** Finalize stereo buffer: optional discrete 2-tap SPC tracker echo (never room wash!), console bus soft-clip, clean edges. */
  out(opts: { echo?: EchoTapOpts; drive?: number; fadeEnd?: number } = {}): Stereo {
    const n = this.l.length;
    let l = this.l;
    let r = this.r;

    if (opts.echo) {
      const d1 = Math.max(1, Math.round(opts.echo.delay * this.ctx.sr));
      const d2 = d1 * 2;
      const g1 = opts.echo.gain;
      const g2 = g1 * g1 * 0.85;
      const outL = l.slice();
      const outR = r.slice();
      for (let i = d1; i < n; i++) {
        outL[i] = outL[i]! + (opts.echo.pingPong ? r[i - d1]! : l[i - d1]!) * g1;
        outR[i] = outR[i]! + (opts.echo.pingPong ? l[i - d1]! : r[i - d1]!) * g1;
      }
      for (let i = d2; i < n; i++) {
        outL[i] = outL[i]! + l[i - d2]! * g2;
        outR[i] = outR[i]! + r[i - d2]! * g2;
      }
      l = outL;
      r = outR;
    }

    // Gentle console bus saturation keeps crest factor compact so every sound hits its catalog LUFS cleanly without clipping.
    const drv = opts.drive ?? 1.35;
    const norm = 1 / Math.tanh(drv);
    for (let i = 0; i < n; i++) {
      l[i] = Math.tanh(l[i]! * drv) * norm;
      r[i] = Math.tanh(r[i]! * drv) * norm;
    }

    // Crisp click-free micro-edges
    const fi = Math.min(n, Math.max(2, Math.round(0.0012 * this.ctx.sr)));
    const fo = Math.min(n, Math.max(4, Math.round((opts.fadeEnd ?? 0.008) * this.ctx.sr)));
    for (let i = 0; i < fi; i++) {
      const g = i / fi;
      l[i] = l[i]! * g;
      r[i] = r[i]! * g;
    }
    for (let i = 0; i < fo; i++) {
      const g = 0.5 - 0.5 * Math.cos((Math.PI * i) / fo);
      l[n - 1 - i] = l[n - 1 - i]! * g;
      r[n - 1 - i] = r[n - 1 - i]! * g;
    }
    return { l, r };
  }
}

/** Small deterministic variant semitone shift so repeated very-frequent sounds never sound identical. */
export function varSemi(ctx: Ctx, choices: readonly number[] = [0, 2, -2, 4]): number {
  return choices[ctx.variant % choices.length]!;
}
