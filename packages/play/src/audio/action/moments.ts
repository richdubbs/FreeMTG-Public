/**
 * 16-bit Fantasy RPG Big Moments: Boss-Defeat Final Blow, Victory & Defeat Fanfares, Day/Night/Monarch Cues & Online Guild Chimes.
 */
import type { Recipe, SoundId } from '../catalog';
import {
  ChipMix,
  lfsrVoice,
  noteHz,
  oplVoice,
  pulseVoice,
  stepSlide,
  waveVoice,
} from './shared';

export const ACTION_MOMENT_SOUNDS: Partial<Record<SoundId, Recipe>> = {
  'game.finalBlow': (ctx) => {
    const m = new ChipMix(ctx, 1.6, 1.48);
    // Massive 16-bit RPG Final-Boss Knockout! Double-crack armor shatter + roaring explosion + dramatic low brass/organ strike!
    m.add(lfsrVoice(ctx, { dur: 0.08, mode: '7bit', clockHz: [15000, 8200], tickHz: 100, hpHz: 1000 }), { gain: 0.72 });
    m.add(
      waveVoice(ctx, {
        inst: 'tri',
        dur: 0.85,
        freq: stepSlide(260, 38, 16),
        tickHz: 50,
        holdFrac: 0.35,
        decay: 1.3,
      }),
      { at: 0.05, gain: 0.95 },
    );
    m.add(
      lfsrVoice(ctx, {
        dur: 1.05,
        clockHz: [6200, 3800, 2200, 1400, 850, 520],
        tickHz: 25,
        holdFrac: 0.28,
        decay: 1.35,
        lpHz: 5600,
      }),
      { at: 0.05, gain: 0.88 },
    );
    // Dramatic C-minor / diminished knockout chord on brass + pulse
    ['C2', 'G2', 'C3', 'Eb3', 'G3'].forEach((n, k) => {
      m.add(waveVoice(ctx, { inst: 'brass', dur: 1.15, freq: noteHz(n), holdFrac: 0.35, decay: 1.3 }), {
        at: 0.06,
        gain: 0.48,
        pan: (k - 2) * 0.2,
      });
    });
    return m.out({ drive: 2.15 });
  },

  'game.victory': (ctx) => {
    const m = new ChipMix(ctx, 4.2, 3.95);
    // Original 3-voice 16-bit Heroic RPG Victory Fanfare!
    // Snappy triplet brass pickup -> soaring adventure cadence -> triumphant held C-major arrival!
    const lead: readonly [string, number, number][] = [
      ['G4', 0.0, 0.11],
      ['G4', 0.13, 0.11],
      ['G4', 0.26, 0.11],
      ['C5', 0.4, 0.36],
      ['A4', 0.8, 0.32],
      ['B4', 1.16, 0.32],
      ['D5', 1.52, 0.15],
      ['B4', 1.7, 0.15],
      ['C5', 1.9, 1.9],
    ];
    for (const [n, at, dur] of lead) {
      m.add(waveVoice(ctx, { inst: 'brass', dur, freq: noteHz(n), holdFrac: 0.4, decay: 1.25 }), { at, gain: 0.56, pan: -0.15 });
      m.add(pulseVoice(ctx, { duty: '25', dur, freq: noteHz(n), vibSemi: dur > 0.8 ? 0.22 : 0, vibRate: 7, holdFrac: 0.35, decay: 1.3 }), {
        at,
        gain: 0.42,
        pan: 0.15,
      });
    }
    // Harmony brass + bassline + marching snare accents
    const chords: readonly [string, string, number, number][] = [
      ['E4', 'C2', 0.4, 0.36],
      ['F4', 'F2', 0.8, 0.32],
      ['G4', 'G2', 1.16, 0.68],
      ['E4', 'C2', 1.9, 1.9],
    ];
    for (const [h, b, at, dur] of chords) {
      m.add(waveVoice(ctx, { inst: 'brass', dur, freq: noteHz(h), holdFrac: 0.35, decay: 1.3 }), { at, gain: 0.44, pan: 0.25 });
      m.add(waveVoice(ctx, { inst: 'tri', dur: Math.min(1.3, dur), freq: noteHz(b), holdFrac: 0.3, decay: 1.35 }), { at, gain: 0.58 });
      m.add(lfsrVoice(ctx, { dur: 0.075, clockHz: [5800, 2800], tickHz: 75, lpHz: 5800 }), { at, gain: 0.38 });
    }
    // Sparkling harp arpeggio over the held final chord
    ['C5', 'E5', 'G5', 'C6', 'E6', 'G6'].forEach((n, i) => {
      m.add(waveVoice(ctx, { inst: 'harp', dur: 0.45, freq: noteHz(n), decay: 1.5 }), {
        at: 1.95 + i * 0.11,
        gain: 0.36,
        pan: (i - 2.5) * 0.18,
      });
    });
    return m.out({ echo: { delay: 0.075, gain: 0.2, pingPong: true }, drive: 1.8 });
  },

  'game.defeat': (ctx) => {
    const m = new ChipMix(ctx, 4.2, 3.85);
    // Dignified 16-bit RPG "Fallen in Battle" minor organ + lute elegy (A minor)
    const melody: readonly [string, string, number, number][] = [
      ['E4', 'A2', 0.0, 0.55],
      ['D4', 'F2', 0.6, 0.55],
      ['C4', 'D2', 1.2, 0.55],
      ['B3', 'E2', 1.8, 0.55],
      ['A3', 'A1', 2.4, 1.35],
    ];
    for (const [top, bass, at, dur] of melody) {
      m.add(waveVoice(ctx, { inst: 'organ', dur, freq: noteHz(top), holdFrac: 0.35, decay: 1.3 }), { at, gain: 0.52, pan: -0.18 });
      m.add(waveVoice(ctx, { inst: 'harp', dur, freq: noteHz(top) * 2, decay: 1.5 }), { at: at + 0.03, gain: 0.34, pan: 0.18 });
      m.add(waveVoice(ctx, { inst: 'tri', dur, freq: noteHz(bass), holdFrac: 0.25, decay: 1.4 }), { at, gain: 0.54 });
    }
    m.add(waveVoice(ctx, { inst: 'organ', dur: 1.35, freq: noteHz('E3'), holdFrac: 0.3, decay: 1.3 }), { at: 2.4, gain: 0.44 });
    return m.out({ echo: { delay: 0.08, gain: 0.2, pingPong: true }, drive: 1.65 });
  },

  'game.drawn': (ctx) => {
    const m = new ChipMix(ctx, 3.2, 2.85);
    // Unresolved suspended RPG stalemate cadence (Csus4 -> Fsus2 -> C5-G5 open fifth)
    const steps: readonly [readonly string[], string, number, number][] = [
      [['C4', 'F4', 'G4'], 'C2', 0.0, 0.65],
      [['D4', 'G4', 'A4'], 'F2', 0.72, 0.65],
      [['C4', 'G4', 'D5'], 'G2', 1.44, 1.3],
    ];
    for (const [notes, bass, at, dur] of steps) {
      notes.forEach((n, k) => {
        m.add(waveVoice(ctx, { inst: 'organ', dur, freq: noteHz(n), holdFrac: 0.3, decay: 1.35 }), {
          at,
          gain: 0.44,
          pan: (k - 1) * 0.22,
        });
      });
      m.add(waveVoice(ctx, { inst: 'tri', dur, freq: noteHz(bass), decay: 1.4 }), { at, gain: 0.5 });
    }
    return m.out({ drive: 1.55 });
  },

  'world.day': (ctx) => {
    const m = new ChipMix(ctx, 1.8, 1.65);
    // RPG Inn / Sunrise cue: warm rising harp & flute major-9th dawn arpeggio!
    ['F4', 'A4', 'C5', 'E5', 'G5', 'C6'].forEach((n, i) => {
      m.add(waveVoice(ctx, { inst: i < 4 ? 'harp' : 'bell', dur: 0.55, freq: noteHz(n), decay: 1.45 }), {
        at: i * 0.13,
        gain: 0.44 + i * 0.02,
        pan: (i - 2.5) * 0.18,
      });
    });
    m.add(waveVoice(ctx, { inst: 'tri', dur: 0.78, freq: noteHz('A5'), attack: 0.06, holdFrac: 0.25, decay: 1.4 }), {
      at: 0.72,
      gain: 0.42,
    });
    return m.out({ echo: { delay: 0.072, gain: 0.24, pingPong: true }, drive: 1.3 });
  },

  'world.night': (ctx) => {
    const m = new ChipMix(ctx, 1.8, 1.65);
    // Twilight dusk: descending crystal stars + calm low woodwind fifth
    ['E6', 'B5', 'G5', 'E5', 'B4'].forEach((n, i) => {
      m.add(waveVoice(ctx, { inst: 'bell', dur: 0.42, freq: noteHz(n), decay: 1.55 }), {
        at: i * 0.16,
        gain: 0.42 - i * 0.03,
        pan: (2 - i) * 0.18,
      });
    });
    m.add(pulseVoice(ctx, { duty: '50', dur: 0.85, freq: noteHz('E3'), attack: 0.06, holdFrac: 0.25, decay: 1.4, lpHz: 2000 }), {
      at: 0.65,
      gain: 0.48,
    });
    return m.out({ echo: { delay: 0.075, gain: 0.24, pingPong: true }, drive: 1.3 });
  },

  'world.crown': (ctx) => {
    const m = new ChipMix(ctx, 1.3, 1.18);
    // Regal Throne / Monarch coronation trumpet call (C4 -> G4 -> C5)
    const call: readonly [string, number, number][] = [
      ['C4', 0.0, 0.16],
      ['G4', 0.16, 0.16],
      ['C5', 0.33, 0.76],
    ];
    for (const [n, at, dur] of call) {
      m.add(waveVoice(ctx, { inst: 'brass', dur, freq: noteHz(n), holdFrac: 0.35, decay: 1.3 }), { at, gain: 0.56, pan: -0.15 });
      m.add(waveVoice(ctx, { inst: 'bell', dur, freq: noteHz(n) * 2, decay: 1.55 }), { at, gain: 0.34, pan: 0.15 });
    }
    m.add(waveVoice(ctx, { inst: 'brass', dur: 0.74, freq: noteHz('E4'), holdFrac: 0.3, decay: 1.35 }), { at: 0.33, gain: 0.42 });
    return m.out({ echo: { delay: 0.065, gain: 0.2, pingPong: true }, drive: 1.4 });
  },

  // ---- online guild / lobby chimes ------------------------------------------------------------------------------------------------
  'net.connected': (ctx) => {
    const m = new ChipMix(ctx, 1.0, 0.68);
    m.seqWave(
      'bell',
      [
        { note: 'C5', at: 0.0, dur: 0.16, gain: 0.48, pan: -0.2 },
        { note: 'G5', at: 0.1, dur: 0.16, gain: 0.5, pan: 0 },
        { note: 'C6', at: 0.2, dur: 0.38, gain: 0.56, pan: 0.2 },
      ],
      { decay: 1.6 },
    );
    return m.out({ drive: 1.25 });
  },

  'net.joined': (ctx) => {
    const m = new ChipMix(ctx, 1.3, 1.05);
    // Challenger arrived! Crisp 4-note brass + bell guild call (G4 - C5 - E5 - G5)
    ['G4', 'C5', 'E5', 'G5'].forEach((n, i) => {
      m.add(waveVoice(ctx, { inst: 'brass', dur: i === 3 ? 0.5 : 0.13, freq: noteHz(n), holdFrac: 0.25, decay: 1.4 }), {
        at: i * 0.11,
        gain: 0.48 + i * 0.03,
        pan: (i - 1.5) * 0.16,
      });
      m.add(waveVoice(ctx, { inst: 'bell', dur: i === 3 ? 0.48 : 0.14, freq: noteHz(n), decay: 1.55 }), {
        at: i * 0.11,
        gain: 0.38,
      });
    });
    return m.out({ drive: 1.35 });
  },

  'net.lost': (ctx) => {
    const m = new ChipMix(ctx, 1.1, 0.88);
    // Worried 3-step downward link-dropped motif (E5 -> Bb4 -> E4)
    ['E5', 'Bb4', 'E4'].forEach((n, i) => {
      m.add(pulseVoice(ctx, { duty: '50', dur: 0.22, freq: noteHz(n), decay: 1.5, lpHz: 3200 }), {
        at: i * 0.18,
        gain: 0.52,
        pan: (1 - i) * 0.2,
      });
    });
    return m.out({ drive: 1.35 });
  },

  'net.restored': (ctx) => {
    const m = new ChipMix(ctx, 1.0, 0.82);
    // Relieved 4-note rising harp + bell link-back chime (C5 - D5 - G5 - C6)
    ['C5', 'D5', 'G5', 'C6'].forEach((n, i) => {
      m.add(waveVoice(ctx, { inst: i < 2 ? 'harp' : 'bell', dur: 0.26, freq: noteHz(n), decay: 1.55 }), {
        at: i * 0.1,
        gain: 0.48 + i * 0.03,
        pan: (i - 1.5) * 0.18,
      });
    });
    return m.out({ drive: 1.3 });
  },

  'net.chat': (ctx) => {
    const m = new ChipMix(ctx, 0.55, 0.38);
    // Friendly two-note tavern messenger pop (A5 -> E6)
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.07, freq: noteHz('A5'), decay: 1.8 }), { gain: 0.5, pan: -0.1 });
    m.add(waveVoice(ctx, { inst: 'bell', dur: 0.22, freq: noteHz('E6'), decay: 1.65 }), { at: 0.065, gain: 0.56, pan: 0.1 });
    return m.out({ drive: 1.25 });
  },

  'net.waiting': (ctx) => {
    const m = new ChipMix(ctx, 0.9, 0.72);
    // Calm repeating lantern-bell ping on G5
    m.add(oplVoice(ctx, { dur: 0.58, freq: noteHz('G5'), ratio: 2.0, modIndex: 1.1, decay: 1.7 }), { gain: 0.52 });
    return m.out({ echo: { delay: 0.09, gain: 0.22, pingPong: true }, drive: 1.2 });
  },
};
