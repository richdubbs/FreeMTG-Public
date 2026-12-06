/**
 * 16-bit Card-RPG Match Start Fanfare, Deck Riffle Shuffle, Mulligan/Keep, Turn Banners, Priority Cues, Coin Flip & Dice Roll.
 */
import type { Recipe, SoundId } from '../catalog';
import {
  ChipMix,
  lfsrVoice,
  noteHz,
  oplVoice,
  pulseVoice,
  shiftSemi,
  varSemi,
  waveVoice,
} from './shared';

export const ACTION_FLOW_SOUNDS: Partial<Record<SoundId, Recipe>> = {
  'game.start': (ctx) => {
    const m = new ChipMix(ctx, 3.2, 2.95);
    // Snappy snare pickup + rising harp run into a 3-chord 16-bit RPG Duel-Start Fanfare!
    [0.0, 0.07, 0.14].forEach((at, k) => {
      m.add(lfsrVoice(ctx, { dur: 0.05, clockHz: 5800 + k * 700, hpHz: 700, lpHz: 6000 }), { at, gain: 0.36 + k * 0.06 });
    });
    ['C4', 'E4', 'G4', 'B4', 'C5', 'E5'].forEach((n, i) => {
      m.add(waveVoice(ctx, { inst: 'harp', dur: 0.22, freq: noteHz(n), decay: 1.5 }), {
        at: 0.18 + i * 0.065,
        gain: 0.42,
        pan: (i - 2.5) * 0.16,
      });
    });
    // Three heroic brass chords: F major (0.60s) -> G major (0.92s) -> C major arrival (1.26s..2.85s)
    const chords: readonly [readonly string[], string, number, number][] = [
      [['F4', 'A4', 'C5'], 'F2', 0.6, 0.28],
      [['G4', 'B4', 'D5'], 'G2', 0.92, 0.3],
      [['C4', 'G4', 'C5', 'E5'], 'C2', 1.26, 1.55],
    ];
    for (const [voices, bass, at, dur] of chords) {
      voices.forEach((n, k) => {
        m.add(waveVoice(ctx, { inst: 'brass', dur, freq: noteHz(n), holdFrac: 0.35, decay: 1.3 }), {
          at,
          gain: 0.42,
          pan: (k - (voices.length - 1) / 2) * 0.22,
        });
      });
      m.add(pulseVoice(ctx, { duty: '25', dur, freq: noteHz(voices[voices.length - 1]!), vibSemi: dur > 0.6 ? 0.2 : 0, holdFrac: 0.3, decay: 1.35 }), {
        at,
        gain: 0.34,
      });
      m.add(waveVoice(ctx, { inst: 'tri', dur: Math.min(0.9, dur), freq: noteHz(bass), holdFrac: 0.25, decay: 1.4 }), {
        at,
        gain: 0.56,
      });
      m.add(lfsrVoice(ctx, { dur: 0.09, clockHz: [5400, 2600], tickHz: 70, lpHz: 5200 }), { at, gain: 0.38 });
    }
    return m.out({ echo: { delay: 0.075, gain: 0.2, pingPong: true }, drive: 1.65 });
  },

  'game.mulligan': (ctx) => {
    const m = new ChipMix(ctx, 0.9, 0.82);
    // Sweeping hand back into deck (6 downward harp notes) + quick 4-tick reshuffle
    ['C5', 'A4', 'G4', 'E4', 'D4', 'C4'].forEach((n, i) => {
      m.add(waveVoice(ctx, { inst: 'harp', dur: 0.11, freq: noteHz(n), decay: 1.7 }), {
        at: i * 0.058,
        gain: 0.46,
        pan: 0.35 - i * 0.14,
      });
    });
    for (let k = 0; k < 5; k++) {
      m.add(lfsrVoice(ctx, { dur: 0.032, clockHz: 6500 + k * 700, hpHz: 1600, lpHz: 7500 }), {
        at: 0.42 + k * 0.055,
        gain: 0.42,
        pan: (k % 2 ? 1 : -1) * 0.25,
      });
    }
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.08, freq: noteHz('G4'), decay: 1.7 }), { at: 0.7, gain: 0.56 });
    return m.out({ drive: 1.35 });
  },

  'game.keep': (ctx) => {
    const m = new ChipMix(ctx, 0.8, 0.72);
    // Confident "Hand Kept / Ready!" tabletop tap + 2-step heroic brass fifth lock
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.07, freq: noteHz('C4'), decay: 1.8 }), { gain: 0.52 });
    m.add(waveVoice(ctx, { inst: 'brass', dur: 0.16, freq: noteHz('G4'), decay: 1.5 }), { at: 0.06, gain: 0.5, pan: -0.15 });
    m.add(waveVoice(ctx, { inst: 'brass', dur: 0.42, freq: noteHz('C5'), holdFrac: 0.25, decay: 1.4 }), { at: 0.2, gain: 0.58, pan: 0.15 });
    m.add(waveVoice(ctx, { inst: 'harp', dur: 0.42, freq: noteHz('E5'), decay: 1.5 }), { at: 0.2, gain: 0.46, pan: -0.15 });
    return m.out({ drive: 1.35 });
  },

  'game.shuffle': (ctx) => {
    const m = new ChipMix(ctx, 0.9, 0.82);
    // 14-card alternating L/R crisp riffle bridge + 2 neat tabletop deck-square taps!
    for (let i = 0; i < 14; i++) {
      const at = i * 0.036 + (i % 2) * 0.004;
      const pan = (i % 2 ? 1 : -1) * 0.35;
      m.add(lfsrVoice(ctx, { dur: 0.024, clockHz: 5800 + i * 380, hpHz: 1700, lpHz: 8200 }), {
        at,
        gain: 0.42 + (i < 7 ? i * 0.02 : (14 - i) * 0.02),
        pan,
      });
      m.add(waveVoice(ctx, { inst: 'wood', dur: 0.026, freq: shiftSemi(noteHz('C4'), i * 0.8), decay: 2.0 }), {
        at,
        gain: 0.34,
        pan,
      });
    }
    // Two crisp deck-squaring taps on the table
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.065, freq: noteHz('F3'), decay: 1.8 }), { at: 0.58, gain: 0.58, pan: -0.1 });
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.085, freq: noteHz('C4'), decay: 1.7 }), { at: 0.67, gain: 0.68, pan: 0.1 });
    return m.out({ drive: 1.35 });
  },

  'turn.mine': (ctx) => {
    const m = new ChipMix(ctx, 1.5, 1.35);
    // Warm, welcoming 4-note 16-bit RPG "Your Turn!" banner chime (C4 -> G4 -> A4 -> E5)
    const melody: readonly [string, number, number][] = [
      ['C4', 0.0, 0.22],
      ['G4', 0.14, 0.22],
      ['A4', 0.28, 0.22],
      ['E5', 0.44, 0.78],
    ];
    for (const [n, at, dur] of melody) {
      m.add(waveVoice(ctx, { inst: 'harp', dur, freq: noteHz(n), decay: 1.45 }), { at, gain: 0.52, pan: -0.15 });
      m.add(waveVoice(ctx, { inst: 'bell', dur, freq: noteHz(n), decay: 1.55 }), { at, gain: 0.4, pan: 0.15 });
    }
    m.add(waveVoice(ctx, { inst: 'brass', dur: 0.72, freq: noteHz('C4'), attack: 0.03, holdFrac: 0.25, decay: 1.4 }), {
      at: 0.44,
      gain: 0.38,
    });
    return m.out({ echo: { delay: 0.072, gain: 0.22, pingPong: true }, drive: 1.4 });
  },

  'turn.theirs': (ctx) => {
    const m = new ChipMix(ctx, 1.3, 1.12);
    // Calm, lower 3-note rival-turn woodwind cue (E4 -> B3 -> A3)
    const cue: readonly [string, number, number][] = [
      ['E4', 0.0, 0.2],
      ['B3', 0.18, 0.2],
      ['A3', 0.36, 0.65],
    ];
    for (const [n, at, dur] of cue) {
      m.add(pulseVoice(ctx, { duty: '50', dur, freq: noteHz(n), holdFrac: 0.2, decay: 1.45, lpHz: 2600 }), {
        at,
        gain: 0.5,
        pan: (at - 0.18) * 0.6,
      });
      m.add(waveVoice(ctx, { inst: 'tri', dur, freq: noteHz(n) * 0.5, decay: 1.5 }), { at, gain: 0.42 });
    }
    return m.out({ drive: 1.35 });
  },

  'turn.step': (ctx) => {
    const m = new ChipMix(ctx, 0.12, 0.088);
    const s = varSemi(ctx, [0, 2]);
    // Quiet pocket-watch / phase-clock wooden tick
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.065, freq: shiftSemi(noteHz('D5'), s), decay: 1.9 }), { gain: 0.62 });
    return m.out({ drive: 1.15, fadeEnd: 0.005 });
  },

  'priority.mine': (ctx) => {
    const m = new ChipMix(ctx, 0.45, 0.38);
    // Friendly 2-note RPG "your move" chime (G4 -> D5)
    m.add(waveVoice(ctx, { inst: 'harp', dur: 0.14, freq: noteHz('G4'), decay: 1.6 }), { gain: 0.5, pan: -0.12 });
    m.add(waveVoice(ctx, { inst: 'bell', dur: 0.24, freq: noteHz('D5'), decay: 1.55 }), { at: 0.09, gain: 0.58, pan: 0.12 });
    return m.out({ drive: 1.25 });
  },

  'priority.pass': (ctx) => {
    const m = new ChipMix(ctx, 0.16, 0.13);
    const s = varSemi(ctx, [0, -2]);
    // Soft dry "pass / moving on" nod (E4 -> B3)
    m.add(waveVoice(ctx, { inst: 'tri', dur: 0.055, freq: shiftSemi(noteHz('E4'), s), decay: 1.7 }), { gain: 0.5 });
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.068, freq: shiftSemi(noteHz('B3'), s), decay: 1.8 }), { at: 0.05, gain: 0.56 });
    return m.out({ drive: 1.2, fadeEnd: 0.005 });
  },

  'game.handoff': (ctx) => {
    const m = new ChipMix(ctx, 0.9, 0.78);
    // Hot-seat screen cover closing: 4 neat descending organ + wood notes
    ['C5', 'G4', 'E4', 'C4'].forEach((n, i) => {
      m.add(waveVoice(ctx, { inst: 'organ', dur: 0.18, freq: noteHz(n), decay: 1.5 }), {
        at: i * 0.12,
        gain: 0.48,
        pan: (1.5 - i) * 0.18,
      });
    });
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.12, freq: noteHz('C3'), decay: 1.7 }), { at: 0.52, gain: 0.55 });
    return m.out({ drive: 1.3 });
  },

  'game.coin': (ctx) => {
    const m = new ChipMix(ctx, 1.1, 0.98);
    // Crisp metallic thumb-flick "PING!" + 7 accelerating spin glints + flat tabletop settle!
    m.add(lfsrVoice(ctx, { dur: 0.04, mode: '7bit', clockHz: 14500, hpHz: 2200 }), { gain: 0.55 });
    m.add(oplVoice(ctx, { dur: 0.42, freq: noteHz('E6'), ratio: 2.41, modIndex: 2.4, decay: 1.6 }), { gain: 0.62 });
    const spins = [0.18, 0.31, 0.42, 0.51, 0.59, 0.66, 0.72];
    spins.forEach((at, k) => {
      m.add(oplVoice(ctx, { dur: 0.065, freq: noteHz(k % 2 ? 'B6' : 'E6'), ratio: 2.41, modIndex: 1.6, decay: 1.9 }), {
        at,
        gain: 0.38 - k * 0.03,
        pan: (k % 2 ? 1 : -1) * 0.25,
      });
    });
    // Flat tabletop catch/settle
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.12, freq: noteHz('G4'), decay: 1.8 }), { at: 0.8, gain: 0.58 });
    m.add(oplVoice(ctx, { dur: 0.12, freq: noteHz('B5'), ratio: 2.0, modIndex: 1.4, decay: 1.8 }), { at: 0.8, gain: 0.44 });
    return m.out({ drive: 1.35 });
  },

  'game.dice': (ctx) => {
    const m = new ChipMix(ctx, 1.1, 0.98);
    // Wooden die tumbling across the table in 7 decelerating corner-clacks!
    const bounces: readonly [number, string, number][] = [
      [0.0, 'C4', -0.45],
      [0.09, 'F4', -0.25],
      [0.2, 'D4', 0.05],
      [0.33, 'A4', 0.3],
      [0.48, 'E4', -0.15],
      [0.65, 'G4', 0.2],
      [0.83, 'C5', 0.05],
    ];
    bounces.forEach(([at, n, pan], k) => {
      m.add(waveVoice(ctx, { inst: 'wood', dur: 0.075, freq: noteHz(n), decay: 1.8 }), {
        at,
        gain: k === 6 ? 0.64 : 0.56 - k * 0.04,
        pan,
      });
      m.add(lfsrVoice(ctx, { dur: 0.025, clockHz: 7500 + k * 400, hpHz: 1600, lpHz: 7200 }), {
        at,
        gain: 0.36 - k * 0.03,
        pan,
      });
    });
    return m.out({ drive: 1.35 });
  },
};
