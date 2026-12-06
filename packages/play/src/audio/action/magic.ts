/**
 * 16-bit Fantasy RPG Mana Pickups, Spell Resolution, Counterspell Shatter, Copy Mirror, and Card Abilities.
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

export const ACTION_MAGIC_SOUNDS: Partial<Record<SoundId, Recipe>> = {
  // ---- six distinct RPG mana pickups (maxDur: 0.4, variants: 2) -------------------------------------------------------------------
  'mana.W': (ctx) => {
    const m = new ChipMix(ctx, 0.4, 0.34);
    const s = varSemi(ctx, [0, 2]);
    m.add(waveVoice(ctx, { inst: 'bell', dur: 0.14, freq: shiftSemi(noteHz('F5'), s), decay: 1.7 }), { gain: 0.52, pan: -0.15 });
    m.add(waveVoice(ctx, { inst: 'bell', dur: 0.22, freq: shiftSemi(noteHz('C6'), s), decay: 1.6 }), { at: 0.065, gain: 0.62, pan: 0.15 });
    return m.out({ drive: 1.25 });
  },

  'mana.U': (ctx) => {
    const m = new ChipMix(ctx, 0.4, 0.34);
    const s = varSemi(ctx, [0, 3]);
    // Bubbly 3-note water-drop triangle arpeggio
    ['A4', 'E5', 'B5'].forEach((n, i) => {
      m.add(
        waveVoice(ctx, {
          inst: 'tri',
          dur: 0.12,
          freq: [shiftSemi(noteHz(n) * 0.88, s), shiftSemi(noteHz(n), s)],
          tickHz: 90,
          decay: 1.6,
        }),
        { at: i * 0.055, gain: 0.5 + i * 0.06, pan: (i - 1) * 0.2 },
      );
    });
    return m.out({ drive: 1.25 });
  },

  'mana.B': (ctx) => {
    const m = new ChipMix(ctx, 0.4, 0.35);
    const s = varSemi(ctx, [0, -2]);
    // Hollow dark 50%-square + low triangle fifth drop
    m.add(pulseVoice(ctx, { duty: '50', dur: 0.14, freq: shiftSemi(noteHz('E3'), s), decay: 1.5, lpHz: 1900 }), { gain: 0.56 });
    m.add(pulseVoice(ctx, { duty: '50', dur: 0.2, freq: shiftSemi(noteHz('B2'), s), decay: 1.5, lpHz: 1700 }), { at: 0.08, gain: 0.62 });
    return m.out({ drive: 1.3 });
  },

  'mana.R': (ctx) => {
    const m = new ChipMix(ctx, 0.4, 0.32);
    const s = varSemi(ctx, [0, 2]);
    // Crisp ember spark + bright brass fourth
    m.add(lfsrVoice(ctx, { dur: 0.045, clockHz: [8500, 4200], tickHz: 95, hpHz: 1400 }), { gain: 0.44 });
    m.add(waveVoice(ctx, { inst: 'brass', dur: 0.12, freq: shiftSemi(noteHz('A4'), s), decay: 1.6 }), { at: 0.015, gain: 0.52 });
    m.add(waveVoice(ctx, { inst: 'brass', dur: 0.18, freq: shiftSemi(noteHz('D5'), s), decay: 1.6 }), { at: 0.075, gain: 0.6 });
    return m.out({ drive: 1.35 });
  },

  'mana.G': (ctx) => {
    const m = new ChipMix(ctx, 0.4, 0.36);
    const s = varSemi(ctx, [0, 2]);
    // Plucked wooden lute fifth
    m.add(waveVoice(ctx, { inst: 'harp', dur: 0.18, freq: shiftSemi(noteHz('G3'), s), decay: 1.6 }), { gain: 0.58, pan: -0.15 });
    m.add(waveVoice(ctx, { inst: 'harp', dur: 0.24, freq: shiftSemi(noteHz('D4'), s), decay: 1.5 }), { at: 0.07, gain: 0.62, pan: 0.15 });
    return m.out({ drive: 1.3 });
  },

  'mana.C': (ctx) => {
    const m = new ChipMix(ctx, 0.4, 0.34);
    const s = varSemi(ctx, [0, 5]);
    // Geometric OPL crystal prism ping
    m.add(oplVoice(ctx, { dur: 0.14, freq: shiftSemi(noteHz('D5'), s), ratio: 2.41, modIndex: 1.9, decay: 1.7 }), { gain: 0.52 });
    m.add(oplVoice(ctx, { dur: 0.21, freq: shiftSemi(noteHz('A5'), s), ratio: 2.41, modIndex: 1.6, decay: 1.7 }), { at: 0.07, gain: 0.58 });
    return m.out({ drive: 1.25 });
  },

  // ---- spell resolution, flight, touch, counterspell, copy, abilities -------------------------------------------------------------
  'spell.resolve': (ctx) => {
    const m = new ChipMix(ctx, 0.55, 0.5);
    ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => {
      m.add(pulseVoice(ctx, { duty: '25', dur: 0.14, freq: noteHz(n), decay: 1.6, lpHz: 6200 }), {
        at: i * 0.055,
        gain: 0.42 + i * 0.05,
        pan: (i - 1.5) * 0.2,
      });
    });
    m.add(waveVoice(ctx, { inst: 'bell', dur: 0.28, freq: noteHz('G5'), decay: 1.6 }), { at: 0.165, gain: 0.48 });
    return m.out({ echo: { delay: 0.055, gain: 0.2, pingPong: true }, drive: 1.3 });
  },

  'spell.bolt': (ctx) => {
    const m = new ChipMix(ctx, 0.55, 0.5);
    const s = varSemi(ctx, [0, 3]);
    // Fast projectile streak peaking at accent = 0.30 s
    m.add(
      pulseVoice(ctx, {
        duty: '12',
        dur: 0.32,
        freq: stepSlide(shiftSemi(noteHz('G4'), s), shiftSemi(noteHz('D6'), s), 14),
        tickHz: 85,
        attack: 0.02,
        sustain: 0.7,
        decay: 1.2,
      }),
      { gain: 0.48 },
    );
    m.add(
      lfsrVoice(ctx, {
        dur: 0.22,
        mode: '7bit',
        clockHz: [5200, 9600, 6400, 3200],
        tickHz: 75,
        hpHz: 1100,
      }),
      { at: 0.24, gain: 0.56 },
    );
    return m.out({ drive: 1.35 });
  },

  'spell.touch': (ctx) => {
    const m = new ChipMix(ctx, 0.6, 0.54);
    // Enchantment / effect locking onto target card
    m.seqWave('harp', [
      { note: 'F4', at: 0, dur: 0.22, gain: 0.48, pan: -0.2 },
      { note: 'C5', at: 0.06, dur: 0.24, gain: 0.52, pan: 0 },
      { note: 'A5', at: 0.12, dur: 0.34, gain: 0.58, pan: 0.2 },
    ]);
    m.add(waveVoice(ctx, { inst: 'bell', dur: 0.32, freq: noteHz('F5'), decay: 1.6 }), { at: 0.14, gain: 0.42 });
    return m.out({ echo: { delay: 0.06, gain: 0.2, pingPong: true }, drive: 1.3 });
  },

  'spell.countered': (ctx) => {
    const m = new ChipMix(ctx, 1.0, 0.92);
    // Mirror-shield CLANG + stern tritone cancel buzz + 6 scattering glass shards tumbling down!
    m.add(lfsrVoice(ctx, { dur: 0.12, mode: '7bit', clockHz: [14000, 7800, 4400], tickHz: 90, hpHz: 1200 }), { gain: 0.74 });
    m.add(oplVoice(ctx, { dur: 0.28, freq: noteHz('C6'), ratio: 3.41, modIndex: 3.5, decay: 1.7 }), { gain: 0.62 });
    // Stern downward "denied" pulse drop
    m.add(
      pulseVoice(ctx, {
        duty: '50',
        dur: 0.34,
        freq: [noteHz('G4'), noteHz('Db4'), noteHz('G3'), noteHz('Db3')],
        tickHz: 24,
        decay: 1.4,
        lpHz: 3200,
      }),
      { at: 0.04, gain: 0.58 },
    );
    // Scattering crystal shards
    ['E6', 'Bb5', 'F#5', 'C6', 'EB5'.replace('B', 'b'), 'A4'].forEach((n, k) => {
      m.add(waveVoice(ctx, { inst: 'bell', dur: 0.16, freq: noteHz(n), decay: 1.8 }), {
        at: 0.12 + k * 0.095,
        gain: 0.44 - k * 0.05,
        pan: (k % 2 ? 1 : -1) * (0.25 + k * 0.05),
      });
    });
    return m.out({ drive: 1.5 });
  },

  'spell.copied': (ctx) => {
    const m = new ChipMix(ctx, 0.8, 0.74);
    // Original 3-note motif on the left, immediately mirrored a fifth higher on the right!
    m.seqPulse(
      [
        { note: 'C5', at: 0.0, dur: 0.12, gain: 0.48, pan: -0.45 },
        { note: 'E5', at: 0.08, dur: 0.12, gain: 0.5, pan: -0.4 },
        { note: 'A5', at: 0.16, dur: 0.18, gain: 0.54, pan: -0.35 },
      ],
      { duty: '25', decay: 1.6 },
    );
    m.seqWave(
      'bell',
      [
        { note: 'G5', at: 0.28, dur: 0.13, gain: 0.5, pan: 0.45 },
        { note: 'B5', at: 0.36, dur: 0.13, gain: 0.52, pan: 0.4 },
        { note: 'E6', at: 0.44, dur: 0.24, gain: 0.58, pan: 0.35 },
      ],
      { decay: 1.6 },
    );
    return m.out({ drive: 1.3 });
  },

  'ability.activated': (ctx) => {
    const m = new ChipMix(ctx, 0.45, 0.4);
    // Crisp dry mechanical latch + 3-step upward pulse charge
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.045, freq: [noteHz('C5'), noteHz('G5')], tickHz: 110 }), { gain: 0.52 });
    m.seqPulse(
      [
        { note: 'F4', at: 0.04, dur: 0.09, gain: 0.44 },
        { note: 'A4', at: 0.11, dur: 0.09, gain: 0.48 },
        { note: 'C5', at: 0.18, dur: 0.18, gain: 0.56 },
      ],
      { duty: '25', decay: 1.6, lpHz: 5600 },
    );
    return m.out({ drive: 1.3 });
  },

  'ability.triggered': (ctx) => {
    const m = new ChipMix(ctx, 0.55, 0.48);
    // Classic RPG golden "!" alert chime (two crisp bright bell/OPL strikes)
    m.add(oplVoice(ctx, { dur: 0.14, freq: noteHz('E5'), ratio: 2.0, modIndex: 1.8, decay: 1.7 }), { gain: 0.52, pan: -0.15 });
    m.add(waveVoice(ctx, { inst: 'bell', dur: 0.14, freq: noteHz('E5'), decay: 1.7 }), { gain: 0.48, pan: -0.15 });
    m.add(oplVoice(ctx, { dur: 0.28, freq: noteHz('C#6'), ratio: 2.0, modIndex: 1.6, decay: 1.6 }), { at: 0.095, gain: 0.62, pan: 0.15 });
    m.add(waveVoice(ctx, { inst: 'bell', dur: 0.28, freq: noteHz('C#6'), decay: 1.6 }), { at: 0.095, gain: 0.54, pan: 0.15 });
    return m.out({ drive: 1.3 });
  },
};
