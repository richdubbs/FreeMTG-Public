/**
 * 16-bit Tactical RPG Combat: Battle Horn, Iron Shield Block, Blade Swings, Critical Hits, Healing Sparkle, Buffs & Ricochet.
 */
import type { Recipe, SoundId } from '../catalog';
import {
  ChipMix,
  lfsrVoice,
  noteHz,
  oplVoice,
  pulseVoice,
  shiftSemi,
  stepSlide,
  varSemi,
  waveVoice,
} from './shared';

export const ACTION_COMBAT_SOUNDS: Partial<Record<SoundId, Recipe>> = {
  'combat.attack': (ctx) => {
    const m = new ChipMix(ctx, 1.1, 1.02);
    // Crisp 3-stroke marching snare ruff into heroic 16-bit brass battle-horn fanfare (G3 -> C4 -> D4 -> G4)
    [0.0, 0.045, 0.09].forEach((at, k) => {
      m.add(lfsrVoice(ctx, { dur: 0.04, clockHz: 5600 + k * 800, hpHz: 600, lpHz: 5800 }), { at, gain: 0.38 + k * 0.08 });
    });
    const call: readonly [string, number, number][] = [
      ['G3', 0.12, 0.14],
      ['C4', 0.25, 0.14],
      ['D4', 0.38, 0.14],
      ['G4', 0.51, 0.44],
    ];
    for (const [n, at, dur] of call) {
      m.add(waveVoice(ctx, { inst: 'brass', dur, freq: noteHz(n), holdFrac: 0.35, decay: 1.2 }), { at, gain: 0.56, pan: -0.12 });
      m.add(pulseVoice(ctx, { duty: '25', dur, freq: noteHz(n), vibSemi: dur > 0.3 ? 0.22 : 0, vibRate: 7, holdFrac: 0.3, decay: 1.3 }), {
        at,
        gain: 0.38,
        pan: 0.12,
      });
    }
    // Fifth harmony on the held horn note + drum accent
    m.add(waveVoice(ctx, { inst: 'brass', dur: 0.42, freq: noteHz('D4'), holdFrac: 0.3, decay: 1.2 }), { at: 0.51, gain: 0.4 });
    m.add(waveVoice(ctx, { inst: 'tri', dur: 0.24, freq: stepSlide(noteHz('G3'), noteHz('G1'), 8), decay: 1.5 }), { at: 0.51, gain: 0.55 });
    return m.out({ drive: 1.5 });
  },

  'combat.block': (ctx) => {
    const m = new ChipMix(ctx, 0.8, 0.72);
    // Sharp 7-bit iron shield KLANG + OPL steel ring + grounded brass fifth brace
    m.add(lfsrVoice(ctx, { dur: 0.14, mode: '7bit', clockHz: [12000, 7200, 4800], tickHz: 85, hpHz: 900 }), { gain: 0.72 });
    m.add(oplVoice(ctx, { dur: 0.38, freq: noteHz('C5'), ratio: 2.41, modIndex: 3.0, decay: 1.6 }), { gain: 0.6 });
    m.add(oplVoice(ctx, { dur: 0.34, freq: noteHz('G5'), ratio: 3.41, modIndex: 2.4, decay: 1.7 }), { at: 0.015, gain: 0.42 });
    m.add(waveVoice(ctx, { inst: 'brass', dur: 0.36, freq: noteHz('F3'), decay: 1.4 }), { at: 0.03, gain: 0.52, pan: -0.2 });
    m.add(waveVoice(ctx, { inst: 'brass', dur: 0.36, freq: noteHz('C4'), decay: 1.4 }), { at: 0.03, gain: 0.48, pan: 0.2 });
    return m.out({ drive: 1.5 });
  },

  'combat.arm': (ctx) => {
    const m = new ChipMix(ctx, 0.16, 0.14);
    // Crisp blade-draw metallic zip
    m.add(lfsrVoice(ctx, { dur: 0.075, mode: '7bit', clockHz: [6400, 11000, 14500], tickHz: 120, hpHz: 1600 }), { gain: 0.58 });
    m.add(oplVoice(ctx, { dur: 0.11, freq: [noteHz('G5'), noteHz('D6')], tickHz: 90, ratio: 2.5, modIndex: 2.0, decay: 1.7 }), {
      at: 0.02,
      gain: 0.56,
    });
    return m.out({ drive: 1.3 });
  },

  'combat.assign': (ctx) => {
    const m = new ChipMix(ctx, 0.16, 0.14);
    // Defensive buckler lock-in click
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.06, freq: noteHz('F4'), decay: 1.8 }), { gain: 0.62 });
    m.add(oplVoice(ctx, { dur: 0.095, freq: noteHz('C5'), ratio: 2.0, modIndex: 1.8, decay: 1.7 }), { at: 0.04, gain: 0.55 });
    return m.out({ drive: 1.3 });
  },

  'combat.swing': (ctx) => {
    const m = new ChipMix(ctx, 0.5, 0.44);
    const s = varSemi(ctx, [0, 2, -2]);
    // Crisp blade-slash wind-up peaking right on contact (accent = 0.28 s)
    m.add(
      lfsrVoice(ctx, {
        dur: 0.24,
        clockHz: [1800, 2800, 4600, 7800],
        tickHz: 60,
        attack: 0.05,
        sustain: 0.7,
        decay: 1.1,
        hpHz: 700,
      }),
      { at: 0.05, gain: 0.45 },
    );
    m.add(
      lfsrVoice(ctx, {
        dur: 0.15,
        mode: '7bit',
        clockHz: [13500, 8800, 4800],
        tickHz: 90,
        hpHz: 1300,
      }),
      { at: 0.265, gain: 0.68 },
    );
    m.add(
      pulseVoice(ctx, {
        duty: '12',
        dur: 0.13,
        freq: stepSlide(shiftSemi(noteHz('A5'), s), shiftSemi(noteHz('A3'), s), 7),
        tickHz: 95,
        decay: 1.6,
      }),
      { at: 0.27, gain: 0.46 },
    );
    return m.out({ drive: 1.4 });
  },

  // ---- combat hits (light < medium < heavy, plus direct player hit) ---------------------------------------------------------------
  'hit.light': (ctx) => {
    const m = new ChipMix(ctx, 0.5, 0.34);
    const s = varSemi(ctx, [0, 2, -1]);
    m.add(lfsrVoice(ctx, { dur: 0.075, mode: '7bit', clockHz: [11000, 5800], tickHz: 100, hpHz: 1100 }), { gain: 0.62 });
    m.add(
      waveVoice(ctx, {
        inst: 'tri',
        dur: 0.2,
        freq: stepSlide(shiftSemi(210, s), 68, 7),
        tickHz: 85,
        decay: 1.5,
      }),
      { gain: 0.72 },
    );
    m.add(pulseVoice(ctx, { duty: '25', dur: 0.11, freq: stepSlide(shiftSemi(noteHz('E4'), s), noteHz('E2'), 6), decay: 1.6 }), {
      gain: 0.42,
    });
    return m.out({ drive: 1.45 });
  },

  'hit.medium': (ctx) => {
    const m = new ChipMix(ctx, 0.65, 0.52);
    const s = varSemi(ctx, [0, -2]);
    // Meaty RPG sword-slash + armor crunch
    m.add(lfsrVoice(ctx, { dur: 0.11, mode: '7bit', clockHz: [12500, 6400, 3600], tickHz: 90, hpHz: 900 }), { gain: 0.68 });
    m.add(lfsrVoice(ctx, { dur: 0.26, clockHz: [4600, 2400, 1200], tickHz: 55, lpHz: 4800 }), { gain: 0.64 });
    m.add(
      waveVoice(ctx, {
        inst: 'tri',
        dur: 0.32,
        freq: stepSlide(shiftSemi(240, s), 52, 9),
        tickHz: 75,
        decay: 1.4,
      }),
      { gain: 0.82 },
    );
    m.add(oplVoice(ctx, { dur: 0.2, freq: stepSlide(noteHz('G3'), noteHz('G1'), 7), ratio: 1.5, modIndex: 2.6, decay: 1.6 }), {
      gain: 0.52,
    });
    return m.out({ drive: 1.6 });
  },

  'hit.heavy': (ctx) => {
    const m = new ChipMix(ctx, 1.0, 0.86);
    const s = varSemi(ctx, [0, -2]);
    // 16-bit Critical Hit! Sharp double-strike ("shhk-KRAK!") + sustained heavy crunch body
    m.add(lfsrVoice(ctx, { dur: 0.06, mode: '7bit', clockHz: [15000, 8800], tickHz: 110, hpHz: 1200 }), { gain: 0.7 });
    m.add(oplVoice(ctx, { dur: 0.07, freq: noteHz('D5'), ratio: 2.41, modIndex: 3.2, decay: 1.5 }), { gain: 0.56 });
    // Second main critical slam 60 ms later
    m.add(
      waveVoice(ctx, {
        inst: 'tri',
        dur: 0.52,
        freq: stepSlide(shiftSemi(270, s), 42, 12),
        tickHz: 60,
        holdFrac: 0.22,
        decay: 1.35,
      }),
      { at: 0.06, gain: 0.92 },
    );
    m.add(
      lfsrVoice(ctx, {
        dur: 0.58,
        clockHz: [5800, 3400, 1900, 1050, 620],
        tickHz: 35,
        holdFrac: 0.18,
        decay: 1.4,
        lpHz: 5400,
      }),
      { at: 0.06, gain: 0.84 },
    );
    m.add(
      pulseVoice(ctx, {
        duty: '25',
        dur: 0.34,
        freq: stepSlide(noteHz('A3'), noteHz('D1'), 10),
        tickHz: 55,
        holdFrac: 0.2,
        decay: 1.4,
        lpHz: 3400,
      }),
      { at: 0.06, gain: 0.58 },
    );
    return m.out({ drive: 1.85 });
  },

  'hit.player': (ctx) => {
    const m = new ChipMix(ctx, 0.85, 0.74);
    const s = varSemi(ctx, [0, -1]);
    // Heavy direct blow + classic 2-note RPG party-damage stagger (F4 -> B3 tritone!)
    m.add(waveVoice(ctx, { inst: 'tri', dur: 0.42, freq: stepSlide(250, 46, 10), tickHz: 65, holdFrac: 0.15, decay: 1.4 }), {
      gain: 0.86,
    });
    m.add(lfsrVoice(ctx, { dur: 0.38, clockHz: [4800, 2400, 1100], tickHz: 45, lpHz: 4600 }), { gain: 0.68 });
    m.add(
      pulseVoice(ctx, {
        duty: '50',
        dur: 0.12,
        freq: shiftSemi(noteHz('F4'), s),
        decay: 1.4,
        lpHz: 3800,
      }),
      { at: 0.03, gain: 0.48, pan: -0.2 },
    );
    m.add(
      pulseVoice(ctx, {
        duty: '50',
        dur: 0.26,
        freq: shiftSemi(noteHz('B3'), s),
        vibSemi: 0.35,
        vibRate: 11,
        decay: 1.4,
        lpHz: 3400,
      }),
      { at: 0.14, gain: 0.52, pan: 0.2 },
    );
    return m.out({ drive: 1.65 });
  },

  // ---- life, counters, stats, damage prevention -----------------------------------------------------------------------------------
  'life.gain': (ctx) => {
    const m = new ChipMix(ctx, 1.0, 0.9);
    // Classic 16-bit RPG Cure / potion 6-note rising harp & crystal bell cascade
    const notes = ['C5', 'D5', 'E5', 'G5', 'A5', 'C6'];
    notes.forEach((n, i) => {
      m.add(waveVoice(ctx, { inst: 'harp', dur: 0.26, freq: noteHz(n), decay: 1.5 }), {
        at: i * 0.068,
        gain: 0.42 + i * 0.03,
        pan: (i - 2.5) * 0.16,
      });
      if (i >= 2) {
        m.add(waveVoice(ctx, { inst: 'bell', dur: 0.32, freq: noteHz(n) * 2, decay: 1.6 }), {
          at: i * 0.068 + 0.015,
          gain: 0.28,
          pan: (2.5 - i) * 0.15,
        });
      }
    });
    return m.out({ echo: { delay: 0.066, gain: 0.26, pingPong: true }, drive: 1.3 });
  },

  'life.loss': (ctx) => {
    const m = new ChipMix(ctx, 0.9, 0.8);
    // Life-drain siphon: 4 descending dark hollow-pulse notes + low breath
    const notes = ['E4', 'Eb4', 'C4', 'A3', 'F#3'];
    notes.forEach((n, i) => {
      m.add(pulseVoice(ctx, { duty: '50', dur: 0.2, freq: noteHz(n), decay: 1.5, lpHz: 2400 }), {
        at: i * 0.095,
        gain: 0.48,
        pan: (2 - i) * 0.15,
      });
    });
    m.add(lfsrVoice(ctx, { dur: 0.55, clockHz: [2400, 1400, 800], tickHz: 30, lpHz: 1800 }), { at: 0.04, gain: 0.36 });
    return m.out({ drive: 1.35 });
  },

  'counter.up': (ctx) => {
    const m = new ChipMix(ctx, 0.42, 0.36);
    // Crisp 3-step RPG power-pellet climb (G4 -> B4 -> D5)
    m.seqPulse(
      [
        { note: 'G4', at: 0, dur: 0.08, gain: 0.46 },
        { note: 'B4', at: 0.07, dur: 0.08, gain: 0.5 },
        { note: 'D5', at: 0.14, dur: 0.18, gain: 0.58 },
      ],
      { duty: '25', decay: 1.6 },
    );
    m.add(waveVoice(ctx, { inst: 'bell', dur: 0.18, freq: noteHz('G5'), decay: 1.6 }), { at: 0.14, gain: 0.38 });
    return m.out({ drive: 1.3 });
  },

  'counter.down': (ctx) => {
    const m = new ChipMix(ctx, 0.42, 0.36);
    // Crisp 3-step downward debuff drop (D5 -> Bb4 -> G4)
    m.seqPulse(
      [
        { note: 'D5', at: 0, dur: 0.08, gain: 0.48 },
        { note: 'Bb4', at: 0.075, dur: 0.08, gain: 0.5 },
        { note: 'F#4', at: 0.15, dur: 0.18, gain: 0.56 },
      ],
      { duty: '50', decay: 1.6, lpHz: 3200 },
    );
    return m.out({ drive: 1.3 });
  },

  'stat.up': (ctx) => {
    const m = new ChipMix(ctx, 0.42, 0.37);
    // Fast 5-step heroic buff flex (C4-E4-G4-C5-E5)
    ['C4', 'E4', 'G4', 'C5', 'E5'].forEach((n, i) => {
      m.add(waveVoice(ctx, { inst: 'brass', dur: i === 4 ? 0.16 : 0.065, freq: noteHz(n), decay: 1.5 }), {
        at: i * 0.045,
        gain: 0.42 + i * 0.05,
      });
    });
    return m.out({ drive: 1.35 });
  },

  'stat.down': (ctx) => {
    const m = new ChipMix(ctx, 0.42, 0.37);
    // Stepped power-sag downward slide
    m.add(
      pulseVoice(ctx, {
        duty: '50',
        dur: 0.34,
        freq: [noteHz('C5'), noteHz('A4'), noteHz('F#4'), noteHz('Eb4'), noteHz('C4'), noteHz('A3')],
        tickHz: 26,
        decay: 1.4,
        lpHz: 2800,
      }),
      { gain: 0.62 },
    );
    return m.out({ drive: 1.3 });
  },

  'damage.prevented': (ctx) => {
    const m = new ChipMix(ctx, 0.65, 0.56);
    // Crisp steel shield ricochet "TING-zing!" (zero heavy damage thud!)
    m.add(lfsrVoice(ctx, { dur: 0.07, mode: '7bit', clockHz: [14000, 9600], tickHz: 110, hpHz: 1800 }), { gain: 0.62 });
    m.add(oplVoice(ctx, { dur: 0.24, freq: noteHz('A5'), ratio: 2.41, modIndex: 2.8, decay: 1.7 }), { gain: 0.6 });
    m.add(
      oplVoice(ctx, {
        dur: 0.32,
        freq: [noteHz('E6'), noteHz('A6'), noteHz('B6')],
        tickHz: 45,
        ratio: 2.0,
        modIndex: 1.6,
        decay: 1.6,
      }),
      { at: 0.06, gain: 0.54, pan: 0.3 },
    );
    return m.out({ echo: { delay: 0.055, gain: 0.22, pingPong: true }, drive: 1.3 });
  },
};
