/**
 * 16-bit Card-RPG Transformations, Equipment Clasp, Mind-Control Steal, Phasing, Library Search, Pickup/Drop & Target Locks.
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

export const ACTION_ZONE_SOUNDS: Partial<Record<SoundId, Recipe>> = {
  'card.flip': (ctx) => {
    const m = new ChipMix(ctx, 0.65, 0.58);
    // Quick card-flip spin (0..0.17 s), snapping open at accent = 0.18 s into a 3-note RPG morph chord!
    m.add(lfsrVoice(ctx, { dur: 0.14, clockHz: [4200, 7800, 11000], tickHz: 80, hpHz: 1400 }), { at: 0.03, gain: 0.44 });
    m.seqPulse(
      [
        { note: 'A4', at: 0.175, dur: 0.11, gain: 0.5, pan: -0.2 },
        { note: 'D5', at: 0.245, dur: 0.11, gain: 0.52, pan: 0 },
        { note: 'F#5', at: 0.315, dur: 0.22, gain: 0.58, pan: 0.2 },
      ],
      { duty: '25', decay: 1.5 },
    );
    m.add(waveVoice(ctx, { inst: 'bell', dur: 0.24, freq: noteHz('A5'), decay: 1.6 }), { at: 0.315, gain: 0.4 });
    return m.out({ drive: 1.35 });
  },

  'card.attach': (ctx) => {
    const m = new ChipMix(ctx, 0.42, 0.36);
    // Equipment / Aura iron buckle clasp ("clink-LOCK!")
    m.add(lfsrVoice(ctx, { dur: 0.05, mode: '7bit', clockHz: 10500, hpHz: 1500 }), { gain: 0.52 });
    m.add(oplVoice(ctx, { dur: 0.12, freq: noteHz('D5'), ratio: 2.41, modIndex: 2.2, decay: 1.7 }), { at: 0.015, gain: 0.52, pan: -0.15 });
    m.add(oplVoice(ctx, { dur: 0.2, freq: noteHz('A5'), ratio: 2.0, modIndex: 1.8, decay: 1.6 }), { at: 0.11, gain: 0.62, pan: 0.15 });
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.09, freq: noteHz('D4'), decay: 1.7 }), { at: 0.11, gain: 0.46 });
    return m.out({ drive: 1.3 });
  },

  'card.control': (ctx) => {
    const m = new ChipMix(ctx, 0.75, 0.68);
    // Hypnotic RPG mind-control spell pulling across stereo (-0.5 -> +0.5) and locking onto the new side!
    const steps: readonly [string, number][] = [
      ['E4', -0.5],
      ['Bb4', -0.32],
      ['F4', -0.14],
      ['B4', 0.06],
      ['F#4', 0.26],
      ['C5', 0.45],
    ];
    steps.forEach(([n, pan], i) => {
      m.add(pulseVoice(ctx, { duty: '50', dur: 0.085, freq: noteHz(n), decay: 1.5, lpHz: 3600 }), {
        at: i * 0.072,
        gain: 0.46,
        pan,
      });
    });
    m.add(waveVoice(ctx, { inst: 'bell', dur: 0.22, freq: noteHz('E5'), decay: 1.6 }), { at: 0.44, gain: 0.56, pan: 0.45 });
    return m.out({ drive: 1.35 });
  },

  'card.phase': (ctx) => {
    const m = new ChipMix(ctx, 0.65, 0.58);
    // Ghostly blink-out: 6 rapid alternating octave notes fading away into thin air
    ['B5', 'B4', 'F#5', 'F#4', 'D5', 'D4'].forEach((n, i) => {
      m.add(waveVoice(ctx, { inst: 'tri', dur: 0.095, freq: noteHz(n), decay: 1.6 }), {
        at: i * 0.075,
        gain: 0.56 - i * 0.08,
        pan: (i % 2 ? 1 : -1) * 0.35,
      });
    });
    return m.out({ echo: { delay: 0.055, gain: 0.24, pingPong: true }, drive: 1.25 });
  },

  'card.reveal': (ctx) => {
    const m = new ChipMix(ctx, 0.65, 0.58);
    // Classic RPG "clue / secret uncovered" 4-note harp + crystal bell flourish
    ['F4', 'A4', 'C5', 'G5'].forEach((n, i) => {
      m.add(waveVoice(ctx, { inst: i < 2 ? 'harp' : 'bell', dur: 0.22, freq: noteHz(n), decay: 1.6 }), {
        at: i * 0.075,
        gain: 0.46 + i * 0.04,
        pan: (i - 1.5) * 0.2,
      });
    });
    return m.out({ echo: { delay: 0.06, gain: 0.2, pingPong: true }, drive: 1.25 });
  },

  'card.search': (ctx) => {
    const m = new ChipMix(ctx, 0.85, 0.78);
    // Rapidly thumbing through 7 cards in the deck, ending on a crisp "found it!" chime!
    for (let i = 0; i < 7; i++) {
      const at = i * 0.068;
      m.add(lfsrVoice(ctx, { dur: 0.028, clockHz: 6500 + i * 550, hpHz: 1700, lpHz: 7500 }), {
        at,
        gain: 0.34,
        pan: (i - 3) * 0.16,
      });
      m.add(waveVoice(ctx, { inst: 'wood', dur: 0.04, freq: shiftSemi(noteHz('C4'), i * 1.5), decay: 1.9 }), {
        at,
        gain: 0.36,
        pan: (i - 3) * 0.16,
      });
    }
    m.add(waveVoice(ctx, { inst: 'bell', dur: 0.24, freq: noteHz('C6'), decay: 1.6 }), { at: 0.5, gain: 0.58, pan: 0.2 });
    return m.out({ drive: 1.3 });
  },

  'card.zoom': (ctx) => {
    const m = new ChipMix(ctx, 0.16, 0.13);
    const s = varSemi(ctx, [0, 2, -2]);
    // Feather-light 2-step flute triangle peek
    m.add(
      waveVoice(ctx, {
        inst: 'tri',
        dur: 0.11,
        freq: [shiftSemi(noteHz('C5'), s), shiftSemi(noteHz('G5'), s)],
        tickHz: 60,
        attack: 0.004,
        decay: 1.7,
      }),
      { gain: 0.55 },
    );
    return m.out({ drive: 1.15, fadeEnd: 0.006 });
  },

  'card.pickup': (ctx) => {
    const m = new ChipMix(ctx, 0.13, 0.105);
    // Crisp upward card-lift off the hand
    m.add(lfsrVoice(ctx, { dur: 0.03, clockHz: 7200, hpHz: 1800, lpHz: 7500 }), { gain: 0.4 });
    m.add(waveVoice(ctx, { inst: 'tri', dur: 0.09, freq: [noteHz('D4'), noteHz('A4')], tickHz: 75, decay: 1.7 }), { gain: 0.64 });
    return m.out({ drive: 1.25, fadeEnd: 0.005 });
  },

  'card.drop': (ctx) => {
    const m = new ChipMix(ctx, 0.2, 0.17);
    // Confident tabletop card-commit ("clack-thrum")
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.07, freq: noteHz('A4'), decay: 1.8 }), { gain: 0.56 });
    m.add(waveVoice(ctx, { inst: 'harp', dur: 0.12, freq: noteHz('D4'), decay: 1.6 }), { at: 0.04, gain: 0.62 });
    return m.out({ drive: 1.3 });
  },

  'card.target': (ctx) => {
    const m = new ChipMix(ctx, 0.26, 0.22);
    // Crisp tactical-RPG crosshair lock ("pip-PING!")
    m.add(pulseVoice(ctx, { duty: '25', dur: 0.06, freq: noteHz('G5'), decay: 1.7 }), { gain: 0.5, pan: -0.15 });
    m.add(oplVoice(ctx, { dur: 0.14, freq: noteHz('D6'), ratio: 2.0, modIndex: 1.6, decay: 1.7 }), { at: 0.065, gain: 0.62, pan: 0.15 });
    return m.out({ drive: 1.3 });
  },

  'card.targeted': (ctx) => {
    const m = new ChipMix(ctx, 0.55, 0.48);
    // Tactical-RPG rival lock-on alert ("beware: enemy targeting you!")
    m.seqPulse(
      [
        { note: 'Bb4', at: 0, dur: 0.1, gain: 0.5, pan: -0.2 },
        { note: 'E4', at: 0.1, dur: 0.1, gain: 0.48, pan: 0.2 },
        { note: 'Bb4', at: 0.2, dur: 0.22, gain: 0.56, pan: 0 },
      ],
      { duty: '50', decay: 1.5, lpHz: 3800 },
    );
    m.add(oplVoice(ctx, { dur: 0.2, freq: noteHz('Bb5'), ratio: 2.41, modIndex: 1.8, decay: 1.7 }), { at: 0.2, gain: 0.35 });
    return m.out({ drive: 1.35 });
  },
};
