/**
 * Real-time procedural Web Audio soundtrack for the Arcane Sanctum ("Sanctum of the Five Planes"):
 * An original 16-bar dark-fantasy composition in D Dorian / D minor (64 BPM) synthesized live with zero external audio files:
 *  - Lush 3.8s algorithmic stereo cathedral convolution reverb & warm ping-pong arcane delay
 *  - Deep detuned obsidian cello / cathedral pedal strings through a breathing low-pass filter
 *  - Ethereal dual-formant sanctum choir pad ("Ah"/"Ooh" vowel resonances)
 *  - Plucked medieval harp / lute playing flowing arpeggiated figures
 *  - Crystalline 2-operator FM celesta / mana bells echoing across the stone vault
 *  - Expressive bowed viola / arcane horn lead playing a composed 16-bar dark-fantasy melody
 *  - Soft ritual frame-drum pulse that enters as the sanctum awakens and portals tear open
 *
 * Syncs dynamically with the Arcane Sanctum background's multi-state cycle (Calm -> Awakening -> Surging -> Portal Open -> Subsiding),
 * routes through SoundEngine's master bus (automatically honoring Master, Sound on/off, and the master limiter),
 * pauses cleanly when the browser tab is hidden, and persists its own mute preference in localStorage.
 */
import { useSyncExternalStore } from 'react';
import { soundEngine } from './sfx';

export const SANCTUM_TEMPO_BPM = 64;
/** Duration of one quarter-note beat in seconds (60 / 64 = 0.9375s). */
export const SANCTUM_BEAT_S = 60 / SANCTUM_TEMPO_BPM;
/** Duration of one 8th-note step in seconds (0.46875s). */
export const SANCTUM_STEP_S = SANCTUM_BEAT_S / 2;
/** Total 8th-note steps in the 16-bar A+B composition (16 bars * 8 eighth-notes = 128 steps = 60.0s). */
export const SANCTUM_TOTAL_STEPS = 128;

export const SANCTUM_MUSIC_STORAGE_KEY = 'openmtg.sanctumMusic.v1';

/** Converts MIDI note number (e.g. D4 = 62, A4 = 69) to Hz. */
export function midiHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

export interface SanctumChord {
  readonly name: string;
  /** Low cello/pedal bass MIDI notes (root + fifth). */
  readonly bass: readonly [number, number];
  /** Warm choir/string voicing MIDI notes. */
  readonly pad: readonly number[];
  /** 8-step harp arpeggio pattern (MIDI notes, 0 = rest). */
  readonly arp: readonly number[];
  /** High crystalline bell notes suited to this harmony. */
  readonly bells: readonly number[];
}

/**
 * 16-bar harmonic cycle (8 chords, 2 bars / 16 eighth-notes per chord) across Section A (Ancient Sanctum) and Section B (Planar Convergence).
 * Key: D Dorian / D Aeolian (D2=38, F2=41, G2=43, A2=45, Bb2=46, C3=48, D3=50, E3=52, F3=53, G3=55, A3=57, Bb3=58, C4=60, D4=62, E4=64, F4=65, G4=67, A4=69).
 */
export const SANCTUM_CHORDS: readonly SanctumChord[] = [
  // Section A — Contemplative Obsidian Chamber (bars 1..8)
  {
    name: 'Dm9',
    bass: [38, 45], // D2, A2
    pad: [50, 53, 57, 60, 64], // D3, F3, A3, C4, E4
    arp: [50, 57, 62, 64, 65, 64, 62, 57],
    bells: [74, 76, 81, 84], // D5, E5, A5, C6
  },
  {
    name: 'Cadd9',
    bass: [36, 43], // C2, G2
    pad: [48, 52, 55, 62, 64], // C3, E3, G3, D4, E4
    arp: [48, 55, 60, 62, 64, 62, 60, 55],
    bells: [72, 74, 79, 84], // C5, D5, G5, C6
  },
  {
    name: 'Bbmaj7#11',
    bass: [34, 41], // Bb1, F2
    pad: [46, 50, 53, 57, 64], // Bb2, D3, F3, A3, E4
    arp: [46, 53, 57, 62, 64, 62, 57, 53],
    bells: [74, 77, 81, 86], // D5, F5, A5, D6
  },
  {
    name: 'Asus4',
    bass: [33, 40], // A1, E2
    pad: [45, 50, 52, 57, 62], // A2, D3, E3, A3, D4
    arp: [45, 52, 57, 60, 62, 60, 57, 52],
    bells: [76, 79, 81, 86], // E5, G5, A5, D6
  },
  // Section B — Planar Convergence Lift (bars 9..16)
  {
    name: 'Dm(add9)',
    bass: [38, 45], // D2, A2
    pad: [50, 53, 57, 62, 64], // D3, F3, A3, D4, E4
    arp: [50, 57, 65, 64, 62, 57, 60, 57],
    bells: [74, 77, 81, 86],
  },
  {
    name: 'Fmaj7',
    bass: [41, 48], // F2, C3
    pad: [53, 57, 60, 64, 67], // F3, A3, C4, E4, G4
    arp: [53, 60, 64, 67, 69, 67, 64, 60],
    bells: [77, 81, 84, 88], // F5, A5, C6, E6
  },
  {
    name: 'Gadd9',
    bass: [43, 50], // G2, D3
    pad: [55, 59, 62, 67, 69], // G3, B3, D4, G4, A4
    arp: [55, 62, 67, 69, 71, 69, 67, 62],
    bells: [79, 81, 86, 91], // G5, A5, D6, G6
  },
  {
    name: 'Cadd9->Asus',
    bass: [36, 45], // C2 -> A2
    pad: [48, 55, 60, 62, 64], // C3, G3, C4, D4, E4
    arp: [48, 55, 62, 64, 45, 52, 62, 64], // open C rising into an A sus that leads home
    bells: [76, 79, 84, 86],
  },
];

export interface MelodyNote {
  /** Start 8th-note step in [0 .. 127]. */
  readonly step: number;
  /** MIDI pitch. */
  readonly midi: number;
  /** Duration in 8th-note steps. */
  readonly steps: number;
  /** Relative expression velocity (0..1). */
  readonly vel: number;
}

/**
 * Composed 16-bar dark-fantasy lead theme (bowed viola / arcane horn).
 * Sparsely breathes in Calm (quiet echoes) and blooms fully as the sanctum powers up and portals open.
 */
export const SANCTUM_MELODY: readonly MelodyNote[] = [
  // Bars 1–2 (Dm9): quiet opening call that turns upward
  { step: 2, midi: 69, steps: 6, vel: 0.78 }, // A4
  { step: 8, midi: 67, steps: 2, vel: 0.68 }, // G4
  { step: 10, midi: 65, steps: 4, vel: 0.75 }, // F4
  { step: 14, midi: 67, steps: 2, vel: 0.65 }, // G4
  // Bars 3–4 (Cadd9): a dip into an open lift
  { step: 16, midi: 62, steps: 6, vel: 0.80 }, // D4
  { step: 24, midi: 60, steps: 2, vel: 0.64 }, // C4
  { step: 26, midi: 62, steps: 2, vel: 0.68 }, // D4
  { step: 28, midi: 64, steps: 4, vel: 0.74 }, // E4
  // Bars 5–6 (Bbmaj7#11): soaring planar arch
  { step: 34, midi: 65, steps: 2, vel: 0.76 }, // F4
  { step: 36, midi: 67, steps: 2, vel: 0.80 }, // G4
  { step: 38, midi: 69, steps: 6, vel: 0.90 }, // A4
  { step: 44, midi: 72, steps: 4, vel: 0.86 }, // C5
  // Bars 7–8 (Asus4): ancient liturgical suspension
  { step: 48, midi: 71, steps: 4, vel: 0.82 }, // B4
  { step: 52, midi: 69, steps: 4, vel: 0.78 }, // A4
  { step: 56, midi: 67, steps: 3, vel: 0.70 }, // G4
  { step: 59, midi: 69, steps: 5, vel: 0.74 }, // A4
  // Bars 9–10 (Dm add9): soaring octave answer
  { step: 66, midi: 74, steps: 6, vel: 0.94 }, // D5
  { step: 72, midi: 72, steps: 2, vel: 0.82 }, // C5
  { step: 74, midi: 69, steps: 4, vel: 0.85 }, // A4
  { step: 78, midi: 67, steps: 2, vel: 0.74 }, // G4
  // Bars 11–12 (Fmaj7): sunlit golden crest
  { step: 80, midi: 69, steps: 4, vel: 0.84 }, // A4
  { step: 84, midi: 72, steps: 4, vel: 0.90 }, // C5
  { step: 88, midi: 76, steps: 4, vel: 0.96 }, // E5
  { step: 92, midi: 74, steps: 4, vel: 0.88 }, // D5
  // Bars 13–14 (Gadd9): sunlit Dorian turn
  { step: 96, midi: 71, steps: 6, vel: 0.86 }, // B4
  { step: 102, midi: 74, steps: 2, vel: 0.78 }, // D5
  { step: 104, midi: 71, steps: 4, vel: 0.80 }, // B4
  { step: 108, midi: 69, steps: 4, vel: 0.76 }, // A4
  // Bars 15–16 (Cadd9 -> Asus): hopeful return
  { step: 112, midi: 67, steps: 4, vel: 0.80 }, // G4
  { step: 116, midi: 69, steps: 4, vel: 0.86 }, // A4
  { step: 120, midi: 76, steps: 6, vel: 0.78 }, // E5
];

export interface SanctumIntensity {
  /** 0..1 overall arcane power-up intensity (0 = Calm, 1 = Full power). */
  energy: number;
  /** 0..1 surge/resonance intensity. */
  surge: number;
  /** 0..1 planar portal open progress. */
  portal: number;
}

export interface SanctumMusicSnapshot {
  /** Whether the user has Arcane Sanctum music enabled (persisted in localStorage). */
  enabled: boolean;
  /** True while the Web Audio soundtrack is actively scheduling notes. */
  playing: boolean;
  /** True when held & enabled, waiting for the user's first click/key gesture to unlock Web Audio. */
  awaitingGesture: boolean;
}

/** Deterministic PRNG for generating an identical lush stereo cathedral reverb impulse response. */
function seeded(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

/** Generates a warm 3.8-second stereo stone-cathedral reverb impulse response with early reflections and HF damping. */
export function buildCathedralImpulse(ctx: AudioContext, durationSec = 3.8): AudioBuffer {
  const sr = ctx.sampleRate || 48000;
  const length = Math.max(1, Math.round(sr * durationSec));
  const buf = ctx.createBuffer(2, length, sr);
  const rand = seeded(20261126);

  // Early basalt vault reflections (timeSec, gainL, gainR)
  const early: readonly [number, number, number][] = [
    [0.019, 0.55, 0.25],
    [0.031, 0.22, 0.52],
    [0.047, 0.44, 0.34],
    [0.068, 0.28, 0.42],
    [0.093, 0.35, 0.24],
    [0.124, 0.20, 0.30],
  ];

  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch);
    // One-pole low-pass state so the cathedral tail darkens naturally like carved stone
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const t = i / sr;
      const decay = Math.exp(-t * 1.45) * (1 - Math.exp(-t * 28));
      const white = rand() * 2 - 1;
      const coeff = 0.24 * Math.exp(-t * 0.45) + 0.05;
      lp += coeff * (white - lp);
      out[i] = lp * decay * 0.42;
    }
    for (const [et, gl, gr] of early) {
      const idx = Math.round(et * sr);
      if (idx < length) out[idx] = (out[idx] ?? 0) + (ch === 0 ? gl : gr) * 0.35;
    }
  }
  return buf;
}

function browserStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadSanctumMusicEnabled(storage: Storage | null = browserStorage()): boolean {
  try {
    const v = storage?.getItem(SANCTUM_MUSIC_STORAGE_KEY);
    if (v === 'off' || v === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function saveSanctumMusicEnabled(enabled: boolean, storage: Storage | null = browserStorage()): void {
  try {
    storage?.setItem(SANCTUM_MUSIC_STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    /* ignore blocked storage */
  }
}

interface MusicGraph {
  ctx: AudioContext;
  out: GainNode;
  dry: GainNode;
  reverbSend: GainNode;
  delaySend: GainNode;
  nodes: AudioNode[];
}

const MELODY_BY_STEP = new Map<number, MelodyNote>(SANCTUM_MELODY.map((n) => [n.step, n]));

const LOOKAHEAD_MS = 80;
const SCHEDULE_AHEAD_S = 0.24;

export interface SanctumMusicDeps {
  getBus: () => { ctx: AudioContext; destination: AudioNode } | null;
  unlock: () => void;
  onUnlock: (fn: () => void) => () => void;
  storage?: Storage | null;
}

export class SanctumMusicPlayer {
  private enabled: boolean;
  private holds = 0;
  private playing = false;
  private graph: MusicGraph | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextStep = 0;
  private nextTime = 0;
  private intensity: SanctumIntensity = { energy: 0, surge: 0, portal: 0 };
  private readonly listeners = new Set<() => void>();
  private snapshot: SanctumMusicSnapshot;
  private unsubUnlock: (() => void) | null = null;
  private visHandler: (() => void) | null = null;

  constructor(private readonly deps: SanctumMusicDeps) {
    this.enabled = loadSanctumMusicEnabled(deps.storage);
    this.snapshot = this.makeSnapshot();
    this.unsubUnlock = deps.onUnlock(() => {
      if (this.wantsToPlay() && !this.playing) this.start();
    });
    if (typeof document !== 'undefined') {
      this.visHandler = () => {
        if (document.visibilityState === 'hidden') this.stop(0.35);
        else if (this.wantsToPlay() && !this.playing) this.start();
      };
      document.addEventListener('visibilitychange', this.visHandler);
    }
  }

  private makeSnapshot(): SanctumMusicSnapshot {
    const hidden = typeof document !== 'undefined' && document.visibilityState === 'hidden';
    const awaitingGesture = this.holds > 0 && this.enabled && !this.playing && !hidden;
    return { enabled: this.enabled, playing: this.playing, awaitingGesture };
  }

  private emit(): void {
    const next = this.makeSnapshot();
    if (next.enabled === this.snapshot.enabled && next.playing === this.snapshot.playing && next.awaitingGesture === this.snapshot.awaitingGesture) return;
    this.snapshot = next;
    for (const l of [...this.listeners]) l();
  }

  readonly getSnapshot = (): SanctumMusicSnapshot => this.snapshot;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private wantsToPlay(): boolean {
    if (!this.enabled || this.holds <= 0) return false;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false;
    return true;
  }

  /** Keeps the Arcane Sanctum music active while at least one screen holds it. Auto-starts immediately when audio is allowed. */
  hold(): () => void {
    this.holds++;
    if (this.wantsToPlay() && !this.playing) {
      this.deps.unlock();
      if (!this.playing) this.start();
    }
    this.emit();
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this.holds = Math.max(0, this.holds - 1);
      if (this.holds === 0) this.stop(1.1);
      this.emit();
    };
  }

  /** Updates live musical intensity (0..1) to match the Arcane Sanctum visual state (Calm -> Awakening -> Surging -> Portal Open). */
  setIntensity(energy: number, surge: number, portal: number): void {
    this.intensity.energy = Math.max(0, Math.min(1, energy));
    this.intensity.surge = Math.max(0, Math.min(1, surge));
    this.intensity.portal = Math.max(0, Math.min(1, portal));
  }

  /** Enables or mutes Arcane Sanctum music (persisted). Calling with `true` from a user click also unlocks Web Audio. */
  setEnabled(on: boolean): void {
    this.enabled = on;
    saveSanctumMusicEnabled(on, this.deps.storage);
    if (on) {
      this.deps.unlock();
      if (this.wantsToPlay() && !this.playing) this.start();
    } else {
      this.stop(0.6);
    }
    this.emit();
  }

  /** Toggle button handler: if awaiting first gesture, unlocks & starts; otherwise flips enabled. */
  toggle(): void {
    if (this.snapshot.awaitingGesture) {
      this.deps.unlock();
      if (this.wantsToPlay() && !this.playing) this.start();
      this.emit();
      return;
    }
    this.setEnabled(!this.enabled);
  }

  private ensureGraph(ctx: AudioContext, destination: AudioNode): MusicGraph {
    if (this.graph && this.graph.ctx === ctx) return this.graph;
    this.teardownGraph();

    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(destination);

    const dry = ctx.createGain();
    dry.gain.value = 0.62;
    dry.connect(out);

    // Algorithmic cathedral reverb
    const reverbSend = ctx.createGain();
    reverbSend.gain.value = 0.72;
    const nodes: AudioNode[] = [out, dry, reverbSend];

    if (typeof ctx.createConvolver === 'function') {
      const convolver = ctx.createConvolver();
      convolver.buffer = buildCathedralImpulse(ctx, 3.8);
      const revHp = ctx.createBiquadFilter();
      revHp.type = 'highpass';
      revHp.frequency.value = 110;
      const revLp = ctx.createBiquadFilter();
      revLp.type = 'lowpass';
      revLp.frequency.value = 4200;
      reverbSend.connect(convolver).connect(revHp).connect(revLp).connect(out);
      nodes.push(convolver, revHp, revLp);
    } else {
      reverbSend.connect(out);
    }

    // Warm stereo ping-pong arcane delay (dotted eighth)
    const delaySend = ctx.createGain();
    delaySend.gain.value = 0.34;
    nodes.push(delaySend);
    if (typeof ctx.createDelay === 'function' && typeof ctx.createChannelMerger === 'function') {
      const dL = ctx.createDelay(2.0);
      const dR = ctx.createDelay(2.0);
      dL.delayTime.value = SANCTUM_BEAT_S * 0.75;
      dR.delayTime.value = SANCTUM_BEAT_S * 0.77;
      const fbL = ctx.createGain();
      const fbR = ctx.createGain();
      fbL.gain.value = 0.28;
      fbR.gain.value = 0.28;
      const damp = ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = 2100;
      const merge = ctx.createChannelMerger(2);
      const delayOut = ctx.createGain();
      delayOut.gain.value = 0.55;

      delaySend.connect(damp);
      damp.connect(dL);
      dL.connect(fbL).connect(dR);
      dR.connect(fbR).connect(dL);
      dL.connect(merge, 0, 0);
      dR.connect(merge, 0, 1);
      merge.connect(delayOut).connect(out);
      nodes.push(dL, dR, fbL, fbR, damp, merge, delayOut);
    }

    this.graph = { ctx, out, dry, reverbSend, delaySend, nodes };
    return this.graph;
  }

  private teardownGraph(): void {
    const g = this.graph;
    this.graph = null;
    if (!g) return;
    for (const n of g.nodes) {
      try {
        n.disconnect();
      } catch {
        /* ignore */
      }
    }
  }

  private start(): void {
    const bus = this.deps.getBus();
    if (!bus || bus.ctx.state !== 'running') return;
    const g = this.ensureGraph(bus.ctx, bus.destination);
    const now = g.ctx.currentTime;
    g.out.gain.cancelScheduledValues(now);
    g.out.gain.setValueAtTime(Math.max(0.0001, g.out.gain.value), now);
    // Gentle lush fade-in so music blooms like entering an ancient stone hall
    g.out.gain.linearRampToValueAtTime(0.36, now + 1.8);

    this.playing = true;
    this.nextTime = now + 0.08;
    this.scheduleWindow();
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = setInterval(() => this.scheduleWindow(), LOOKAHEAD_MS);
    this.emit();
  }

  private stop(fadeSec = 0.8): void {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    const wasPlaying = this.playing;
    this.playing = false;
    const g = this.graph;
    if (g && g.ctx.state === 'running') {
      const now = g.ctx.currentTime;
      g.out.gain.cancelScheduledValues(now);
      g.out.gain.setValueAtTime(g.out.gain.value, now);
      g.out.gain.linearRampToValueAtTime(0, now + Math.max(0.05, fadeSec));
    }
    if (wasPlaying) this.emit();
  }

  /** Schedules all upcoming 8th-note steps within the lookahead window. */
  scheduleWindow(): void {
    const g = this.graph;
    if (!this.playing || !g) return;
    if (g.ctx.state !== 'running') {
      this.stop(0.1);
      return;
    }
    const now = g.ctx.currentTime;
    // Catch up cleanly if the browser throttled timers
    if (this.nextTime < now - 0.5) this.nextTime = now + 0.05;
    while (this.nextTime < now + SCHEDULE_AHEAD_S) {
      this.triggerStep(g, this.nextStep, this.nextTime);
      this.nextTime += SANCTUM_STEP_S;
      this.nextStep = (this.nextStep + 1) % SANCTUM_TOTAL_STEPS;
    }
  }

  private triggerStep(g: MusicGraph, step: number, time: number): void {
    const chordIdx = Math.floor(step / 16) % SANCTUM_CHORDS.length;
    const chord = SANCTUM_CHORDS[chordIdx]!;
    const stepInChord = step % 16;
    const stepInBar = step % 8;
    const { energy, surge, portal } = this.intensity;

    // 1. Deep Obsidian Cello Drone + Cathedral Choir Pad (on every 2-bar chord change)
    if (stepInChord === 0) {
      const chordDur = SANCTUM_STEP_S * 16;
      this.playCelloDrone(g, chord.bass[0], time, chordDur, 0.26 + energy * 0.08 + portal * 0.08, -0.18);
      this.playCelloDrone(g, chord.bass[1], time, chordDur, 0.16 + energy * 0.08 + portal * 0.07, 0.18);

      // Ethereal choir / warm string pad swells softly in Calm and blooms wide through Awakening & Portal Open
      const padLevel = 0.055 + energy * 0.075 + portal * 0.085;
      chord.pad.forEach((midi, idx) => {
        if (idx >= 3 && energy < 0.18 && portal < 0.1) return; // keep upper extensions sparse in Calm
        const pan = ((idx / Math.max(1, chord.pad.length - 1)) * 2 - 1) * 0.55;
        this.playChoirVoice(g, midi, time + idx * 0.04, chordDur, padLevel, pan, 420 + energy * 380 + portal * 520);
      });
    }

    // 2. Ancient Plucked Harp / Lute Arpeggio
    // Sparse contemplative plucks in Calm (steps 0, 3, 5); full flowing medieval pattern as sanctum awakens!
    const arpNote = chord.arp[stepInBar] ?? 0;
    const harpActive =
      arpNote > 0 &&
      (energy > 0.22 || portal > 0.15 || stepInBar === 0 || stepInBar === 3 || (stepInChord >= 8 && stepInBar === 5));
    if (harpActive) {
      const accent = stepInBar === 0 ? 1.0 : stepInBar === 4 ? 0.85 : 0.72;
      const vel = (0.14 + energy * 0.09 + portal * 0.06) * accent;
      const pan = Math.sin(step * 0.85) * 0.48;
      this.playHarpPluck(g, arpNote, time, vel, pan);
      // Octave shimmer doubling on main beats when Portals are Open
      if (portal > 0.35 && (stepInBar === 0 || stepInBar === 4)) {
        this.playHarpPluck(g, arpNote + 12, time + 0.015, vel * 0.45 * portal, -pan * 0.7);
      }
    }

    // 3. Crystalline FM Celesta / Mana Bell sparkles
    const bellTrigger =
      stepInChord === 6 ||
      stepInChord === 14 ||
      (energy > 0.4 && stepInChord === 10) ||
      (portal > 0.25 && (stepInBar === 2 || stepInBar === 6));
    if (bellTrigger) {
      const bellMidi = chord.bells[(step + chordIdx) % chord.bells.length]!;
      const bellVel = 0.055 + energy * 0.045 + portal * 0.07;
      const pan = ((step % 5) - 2) * 0.32;
      this.playManaBell(g, bellMidi, time, bellVel, pan);
    }

    // 4. Expressive Bowed Viola / Arcane Horn Melody
    // In Calm: quiet haunting fragments on Section A; blooms fully across all 16 bars during Awakening, Surge & Portal Open!
    const mel = MELODY_BY_STEP.get(step);
    if (mel) {
      const melPresence = 0.24 + energy * 0.52 + portal * 0.45;
      const dur = mel.steps * SANCTUM_STEP_S;
      this.playMelodyVoice(g, mel.midi, time, dur, mel.vel * 0.19 * melPresence, 0.08);
      // Warm octave string harmony during Portal Open climax!
      if (portal > 0.45 && mel.vel >= 0.8) {
        this.playMelodyVoice(g, mel.midi + 12, time + 0.03, dur, mel.vel * 0.075 * portal, -0.22);
      }
    }

    // 5. Ritual Frame-Drum Pulse (silent in Calm; awakens during Awakening, pulses through Surge & Portal Open)
    const drumIntensity = Math.max(energy * 0.65, surge, portal * 0.9);
    if (drumIntensity > 0.18) {
      if (stepInBar === 0) {
        this.playRitualDrum(g, time, 0.20 * drumIntensity, true);
      } else if (stepInBar === 5 && drumIntensity > 0.4) {
        this.playRitualDrum(g, time, 0.11 * drumIntensity, false);
      } else if (stepInBar === 6 && surge > 0.55) {
        this.playRitualDrum(g, time, 0.085 * surge, false);
      }
    }
  }

  private routePanned(g: MusicGraph, node: AudioNode, pan: number, dryGain: number, revGain: number, delayGain = 0): () => void {
    const temp: AudioNode[] = [];
    let tail: AudioNode = node;
    if (pan !== 0 && typeof g.ctx.createStereoPanner === 'function') {
      const panner = g.ctx.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      node.connect(panner);
      temp.push(panner);
      tail = panner;
    }
    if (dryGain > 0) {
      const dg = g.ctx.createGain();
      dg.gain.value = dryGain;
      tail.connect(dg).connect(g.dry);
      temp.push(dg);
    }
    if (revGain > 0) {
      const rg = g.ctx.createGain();
      rg.gain.value = revGain;
      tail.connect(rg).connect(g.reverbSend);
      temp.push(rg);
    }
    if (delayGain > 0) {
      const lg = g.ctx.createGain();
      lg.gain.value = delayGain;
      tail.connect(lg).connect(g.delaySend);
      temp.push(lg);
    }
    return () => {
      try {
        node.disconnect();
      } catch {
        /* ignore */
      }
      for (const n of temp) {
        try {
          n.disconnect();
        } catch {
          /* ignore */
        }
      }
    };
  }

  private playCelloDrone(g: MusicGraph, midi: number, time: number, dur: number, gain: number, pan: number): void {
    const ctx = g.ctx;
    const freq = midiHz(midi);
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 1.003, time);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const baseCut = 210 + this.intensity.energy * 260 + this.intensity.portal * 240;
    filter.frequency.setValueAtTime(baseCut * 0.72, time);
    filter.frequency.linearRampToValueAtTime(baseCut, time + dur * 0.45);
    filter.frequency.linearRampToValueAtTime(baseCut * 0.78, time + dur);
    filter.Q.value = 1.2;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gain, time + Math.min(1.6, dur * 0.25));
    env.gain.setValueAtTime(gain * 0.92, time + dur - 1.4);
    env.gain.linearRampToValueAtTime(0.0001, time + dur + 0.65);

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(env);
    const cleanup = this.routePanned(g, env, pan, 0.75, 0.55);
    osc1.onended = cleanup;

    osc1.start(time);
    osc2.start(time);
    const end = time + dur + 0.75;
    osc1.stop(end);
    osc2.stop(end);
  }

  private playChoirVoice(g: MusicGraph, midi: number, time: number, dur: number, gain: number, pan: number, brightHz: number): void {
    const ctx = g.ctx;
    const freq = midiHz(midi);
    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o2.type = 'triangle';
    o1.frequency.setValueAtTime(freq * 0.996, time);
    o2.frequency.setValueAtTime(freq * 1.004, time);

    // Dual vowel formant bandpass ("Ooh" -> "Ah" cathedral swell)
    const f1 = ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.frequency.setValueAtTime(360, time);
    f1.frequency.linearRampToValueAtTime(Math.min(680, brightHz * 0.65), time + dur * 0.55);
    f1.Q.value = 2.4;

    const f2 = ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.frequency.setValueAtTime(840, time);
    f2.frequency.linearRampToValueAtTime(Math.min(1550, brightHz * 1.4), time + dur * 0.55);
    f2.Q.value = 3.0;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gain, time + Math.min(2.2, dur * 0.35));
    env.gain.setValueAtTime(gain * 0.9, time + dur - 1.6);
    env.gain.linearRampToValueAtTime(0.0001, time + dur + 0.9);

    o1.connect(f1);
    o2.connect(f1);
    o1.connect(f2);
    o2.connect(f2);
    f1.connect(env);
    f2.connect(env);
    const cleanup = this.routePanned(g, env, pan, 0.35, 1.0);
    o1.onended = cleanup;

    o1.start(time);
    o2.start(time);
    const end = time + dur + 1.0;
    o1.stop(end);
    o2.stop(end);
  }

  private playHarpPluck(g: MusicGraph, midi: number, time: number, gain: number, pan: number): void {
    const ctx = g.ctx;
    const freq = midiHz(midi);
    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    osc.type = 'triangle';
    sub.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);
    sub.frequency.setValueAtTime(freq, time);

    const subGain = ctx.createGain();
    subGain.gain.value = 0.22;

    // Pluck-tracking low-pass: bright transient decaying into warm harp body
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(4600, freq * 6.5), time);
    filter.frequency.exponentialRampToValueAtTime(Math.max(380, freq * 1.5), time + 0.55);
    filter.Q.value = 0.8;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gain, time + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0005, time + 1.65);

    osc.connect(filter);
    sub.connect(subGain).connect(filter);
    filter.connect(env);
    const cleanup = this.routePanned(g, env, pan, 0.72, 0.65, 0.42);
    osc.onended = cleanup;

    osc.start(time);
    sub.start(time);
    osc.stop(time + 1.75);
    sub.stop(time + 1.75);
  }

  private playManaBell(g: MusicGraph, midi: number, time: number, gain: number, pan: number): void {
    const ctx = g.ctx;
    const freq = midiHz(midi);
    const car = ctx.createOscillator();
    const mod = ctx.createOscillator();
    const modGain = ctx.createGain();

    car.type = 'sine';
    mod.type = 'sine';
    car.frequency.setValueAtTime(freq, time);
    mod.frequency.setValueAtTime(freq * 3.0, time);
    // Crystalline chime attack settling into pure glassy tone
    modGain.gain.setValueAtTime(freq * 1.15, time);
    modGain.gain.exponentialRampToValueAtTime(0.5, time + 0.32);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gain, time + 0.005);
    env.gain.exponentialRampToValueAtTime(0.0004, time + 2.4);

    mod.connect(modGain).connect(car.frequency);
    car.connect(env);
    const cleanup = this.routePanned(g, env, pan, 0.42, 0.95, 0.58);
    car.onended = cleanup;

    car.start(time);
    mod.start(time);
    car.stop(time + 2.5);
    mod.stop(time + 2.5);
  }

  private playMelodyVoice(g: MusicGraph, midi: number, time: number, dur: number, gain: number, pan: number): void {
    const ctx = g.ctx;
    const freq = midiHz(midi);
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);
    osc2.frequency.setValueAtTime(freq * 1.0025, time);

    // Gentle expressive vibrato fading in after note onset
    const vib = ctx.createOscillator();
    const vibGain = ctx.createGain();
    vib.frequency.setValueAtTime(5.1, time);
    vibGain.gain.setValueAtTime(0, time);
    vibGain.gain.linearRampToValueAtTime(freq * 0.0055, time + Math.min(0.65, dur * 0.5));
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);
    vibGain.connect(osc2.frequency);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const peakCut = 1150 + this.intensity.energy * 650 + this.intensity.portal * 700;
    filter.frequency.setValueAtTime(520, time);
    filter.frequency.linearRampToValueAtTime(peakCut, time + Math.min(0.45, dur * 0.35));
    filter.frequency.linearRampToValueAtTime(640, time + dur + 0.4);
    filter.Q.value = 1.6;

    const env = ctx.createGain();
    const atk = Math.min(0.28, dur * 0.25);
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gain, time + atk);
    env.gain.setValueAtTime(gain * 0.85, time + Math.max(atk, dur - 0.2));
    env.gain.linearRampToValueAtTime(0.0001, time + dur + 0.65);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(env);
    const cleanup = this.routePanned(g, env, pan, 0.58, 0.92, 0.32);
    osc.onended = cleanup;

    osc.start(time);
    osc2.start(time);
    vib.start(time);
    const end = time + dur + 0.75;
    osc.stop(end);
    osc2.stop(end);
    vib.stop(end);
  }

  private playRitualDrum(g: MusicGraph, time: number, gain: number, deep: boolean): void {
    const ctx = g.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const hi = deep ? 96 : 128;
    const lo = deep ? 44 : 62;
    osc.frequency.setValueAtTime(hi, time);
    osc.frequency.exponentialRampToValueAtTime(lo, time + 0.14);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(deep ? 240 : 340, time);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, time);
    env.gain.linearRampToValueAtTime(gain, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0004, time + (deep ? 0.55 : 0.32));

    osc.connect(filter).connect(env);
    const cleanup = this.routePanned(g, env, deep ? 0 : 0.12, 0.72, 0.48);
    osc.onended = cleanup;

    osc.start(time);
    osc.stop(time + 0.62);
  }

  dispose(): void {
    this.stop(0.05);
    this.teardownGraph();
    this.unsubUnlock?.();
    this.unsubUnlock = null;
    if (this.visHandler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visHandler);
      this.visHandler = null;
    }
    this.listeners.clear();
  }
}

let shared: SanctumMusicPlayer | null = null;

export function sanctumMusic(): SanctumMusicPlayer {
  if (!shared) {
    shared = new SanctumMusicPlayer({
      getBus: () => soundEngine().musicBus(),
      unlock: () => soundEngine().unlock(),
      onUnlock: (fn) => soundEngine().onUnlock(fn),
    });
  }
  return shared;
}

/** Tests only: replace or clear the shared Arcane Sanctum music player. */
export function resetSanctumMusicForTests(player: SanctumMusicPlayer | null = null): void {
  shared?.dispose();
  shared = player;
}

export function useSanctumMusicState(player: SanctumMusicPlayer = sanctumMusic()): SanctumMusicSnapshot {
  return useSyncExternalStore(player.subscribe, player.getSnapshot, player.getSnapshot);
}
