/**
 * 16-bit Japanese RPG Menu, Cursor, Window, Text-Box & Deckbuilder Sounds.
 * Bone-dry, snappy, non-fatiguing, and unmistakably distinct from the original sci-fi grid UI.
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

export const ACTION_UI_SOUNDS: Partial<Record<SoundId, Recipe>> = {
  'ui.hover': (ctx) => {
    const m = new ChipMix(ctx, 0.05, 0.038);
    const s = varSemi(ctx, [0, 2, -2]);
    m.add(waveVoice(ctx, { inst: 'tri', dur: 0.034, freq: shiftSemi(noteHz('A5'), s), attack: 0.002, decay: 1.8 }), { gain: 0.6 });
    return m.out({ drive: 1.15, fadeEnd: 0.004 });
  },

  'ui.click': (ctx) => {
    const m = new ChipMix(ctx, 0.09, 0.074);
    const s = varSemi(ctx, [0, 2, -1]);
    // Classic crisp RPG menu cursor tick
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.045, freq: shiftSemi(noteHz('E5'), s), decay: 1.8 }), { gain: 0.56 });
    m.add(waveVoice(ctx, { inst: 'bell', dur: 0.062, freq: shiftSemi(noteHz('B5'), s), decay: 1.9 }), { at: 0.006, gain: 0.44 });
    return m.out({ drive: 1.25, fadeEnd: 0.005 });
  },

  'ui.confirm': (ctx) => {
    const m = new ChipMix(ctx, 0.3, 0.25);
    // Classic 2-note 16-bit RPG fifth confirm ("pi-DING!" C5 -> G5)
    m.add(pulseVoice(ctx, { duty: '25', dur: 0.075, freq: noteHz('C5'), decay: 1.6 }), { gain: 0.48, pan: -0.1 });
    m.add(waveVoice(ctx, { inst: 'bell', dur: 0.075, freq: noteHz('C5'), decay: 1.6 }), { gain: 0.42, pan: -0.1 });
    m.add(pulseVoice(ctx, { duty: '25', dur: 0.16, freq: noteHz('G5'), decay: 1.5 }), { at: 0.068, gain: 0.54, pan: 0.1 });
    m.add(waveVoice(ctx, { inst: 'bell', dur: 0.16, freq: noteHz('G5'), decay: 1.5 }), { at: 0.068, gain: 0.5, pan: 0.1 });
    return m.out({ drive: 1.3 });
  },

  'ui.cancel': (ctx) => {
    const m = new ChipMix(ctx, 0.25, 0.21);
    // Classic 2-note RPG back/cancel ("bo-bum" E4 -> A3 on hollow 50% square)
    m.add(pulseVoice(ctx, { duty: '50', dur: 0.07, freq: noteHz('E4'), decay: 1.6, lpHz: 3400 }), { gain: 0.52, pan: 0.1 });
    m.add(pulseVoice(ctx, { duty: '50', dur: 0.12, freq: noteHz('A3'), decay: 1.5, lpHz: 2800 }), { at: 0.068, gain: 0.58, pan: -0.1 });
    return m.out({ drive: 1.25 });
  },

  'ui.toggleOn': (ctx) => {
    const m = new ChipMix(ctx, 0.14, 0.118);
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.048, freq: noteHz('C5'), decay: 1.7 }), { gain: 0.52 });
    m.add(pulseVoice(ctx, { duty: '25', dur: 0.065, freq: noteHz('F5'), decay: 1.6 }), { at: 0.045, gain: 0.58 });
    return m.out({ drive: 1.25, fadeEnd: 0.005 });
  },

  'ui.toggleOff': (ctx) => {
    const m = new ChipMix(ctx, 0.14, 0.118);
    m.add(pulseVoice(ctx, { duty: '50', dur: 0.048, freq: noteHz('F5'), decay: 1.7, lpHz: 3800 }), { gain: 0.52 });
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.065, freq: noteHz('C5'), decay: 1.7 }), { at: 0.045, gain: 0.58 });
    return m.out({ drive: 1.25, fadeEnd: 0.005 });
  },

  'ui.select': (ctx) => {
    const m = new ChipMix(ctx, 0.11, 0.094);
    m.add(waveVoice(ctx, { inst: 'harp', dur: 0.042, freq: noteHz('D5'), decay: 1.7 }), { gain: 0.5 });
    m.add(waveVoice(ctx, { inst: 'bell', dur: 0.052, freq: noteHz('A5'), decay: 1.7 }), { at: 0.036, gain: 0.58 });
    return m.out({ drive: 1.25, fadeEnd: 0.005 });
  },

  'ui.tick': (ctx) => {
    const m = new ChipMix(ctx, 0.04, 0.031);
    const s = varSemi(ctx, [0, 2]);
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.027, freq: shiftSemi(noteHz('G5'), s), decay: 1.9 }), { gain: 0.65 });
    return m.out({ drive: 1.2, fadeEnd: 0.004 });
  },

  'ui.type': (ctx) => {
    const m = new ChipMix(ctx, 0.035, 0.027);
    // Classic 16-bit RPG dialogue text-box blip!
    const s = varSemi(ctx, [0, 2, 4, -2]);
    m.add(pulseVoice(ctx, { duty: '50', dur: 0.023, freq: shiftSemi(noteHz('C5'), s), decay: 1.9, lpHz: 4200 }), { gain: 0.62 });
    return m.out({ drive: 1.2, fadeEnd: 0.003 });
  },

  'ui.navigate': (ctx) => {
    const m = new ChipMix(ctx, 0.4, 0.34);
    // Brisk 3-note RPG screen/page turn flourish
    m.add(lfsrVoice(ctx, { dur: 0.07, clockHz: [5200, 8400], tickHz: 85, hpHz: 1600, lpHz: 7200 }), { gain: 0.32 });
    m.seqWave(
      'harp',
      [
        { note: 'F4', at: 0.01, dur: 0.11, gain: 0.46, pan: -0.25 },
        { note: 'C5', at: 0.065, dur: 0.12, gain: 0.5, pan: 0 },
        { note: 'F5', at: 0.12, dur: 0.19, gain: 0.56, pan: 0.25 },
      ],
      { decay: 1.6 },
    );
    return m.out({ drive: 1.25 });
  },

  'ui.open': (ctx) => {
    const m = new ChipMix(ctx, 0.32, 0.27);
    // Classic RPG menu-box unfurl (fast 4-step upward arpeggio)
    ['C4', 'G4', 'C5', 'E5'].forEach((n, i) => {
      m.add(waveVoice(ctx, { inst: 'tri', dur: 0.065, freq: noteHz(n), decay: 1.6 }), {
        at: i * 0.042,
        gain: 0.45 + i * 0.04,
      });
    });
    return m.out({ drive: 1.25 });
  },

  'ui.close': (ctx) => {
    const m = new ChipMix(ctx, 0.28, 0.24);
    // Mirror RPG menu-box fold-shut (fast 4-step downward arpeggio)
    ['E5', 'C5', 'G4', 'C4'].forEach((n, i) => {
      m.add(waveVoice(ctx, { inst: 'tri', dur: 0.06, freq: noteHz(n), decay: 1.6 }), {
        at: i * 0.038,
        gain: 0.54 - i * 0.04,
      });
    });
    return m.out({ drive: 1.25 });
  },

  'ui.error': (ctx) => {
    const m = new ChipMix(ctx, 0.4, 0.34);
    // Classic 16-bit RPG "cannot do that!" double low square buzz (Ab2 - Ab2)
    [0, 0.13].forEach((at, k) => {
      m.add(pulseVoice(ctx, { duty: '50', dur: k === 0 ? 0.095 : 0.17, freq: noteHz('Ab2'), holdFrac: 0.4, decay: 1.4, lpHz: 2400 }), {
        at,
        gain: 0.62,
      });
      m.add(oplVoice(ctx, { dur: k === 0 ? 0.09 : 0.16, freq: noteHz('D3'), ratio: 1.41, modIndex: 2.2, decay: 1.5, lpHz: 2600 }), {
        at,
        gain: 0.38,
      });
    });
    return m.out({ drive: 1.45 });
  },

  'ui.notify': (ctx) => {
    const m = new ChipMix(ctx, 0.7, 0.58);
    // Gentle 3-note RPG town/notice chime (G5 -> D6 -> A5)
    m.seqWave(
      'bell',
      [
        { note: 'G5', at: 0, dur: 0.18, gain: 0.48, pan: -0.15 },
        { note: 'D6', at: 0.11, dur: 0.18, gain: 0.52, pan: 0.15 },
        { note: 'A5', at: 0.22, dur: 0.32, gain: 0.54, pan: 0 },
      ],
      { decay: 1.6 },
    );
    return m.out({ echo: { delay: 0.065, gain: 0.2, pingPong: true }, drive: 1.25 });
  },

  'ui.success': (ctx) => {
    const m = new ChipMix(ctx, 0.9, 0.82);
    // Classic RPG "Item / Save Complete!" 4-note heroic brass + bell jingle (C5 - E5 - G5 - C6)
    const notes: readonly [string, number, number][] = [
      ['C5', 0.0, 0.11],
      ['E5', 0.1, 0.11],
      ['G5', 0.2, 0.11],
      ['C6', 0.31, 0.46],
    ];
    for (const [n, at, dur] of notes) {
      m.add(waveVoice(ctx, { inst: 'brass', dur, freq: noteHz(n), holdFrac: 0.25, decay: 1.4 }), { at, gain: 0.48, pan: -0.12 });
      m.add(waveVoice(ctx, { inst: 'bell', dur, freq: noteHz(n), decay: 1.5 }), { at, gain: 0.42, pan: 0.12 });
    }
    m.add(waveVoice(ctx, { inst: 'harp', dur: 0.44, freq: noteHz('E5'), decay: 1.4 }), { at: 0.31, gain: 0.36 });
    return m.out({ drive: 1.35 });
  },

  'ui.delete': (ctx) => {
    const m = new ChipMix(ctx, 0.7, 0.62);
    // Sobering 4-step crumble-wipe (E4 -> C4 -> A3 -> E3 + dry LFSR dust)
    ['E4', 'C4', 'A3', 'E3'].forEach((n, i) => {
      m.add(pulseVoice(ctx, { duty: '50', dur: 0.12, freq: noteHz(n), decay: 1.5, lpHz: 2600 }), {
        at: i * 0.095,
        gain: 0.5 - i * 0.04,
      });
    });
    m.add(lfsrVoice(ctx, { dur: 0.28, clockHz: [3200, 1800, 950], tickHz: 40, lpHz: 3200 }), { at: 0.28, gain: 0.46 });
    return m.out({ drive: 1.35 });
  },

  'deck.add': (ctx) => {
    const m = new ChipMix(ctx, 0.16, 0.135);
    const s = varSemi(ctx, [0, 2]);
    // Crisp card slotting into deck box (rising G4 -> D5)
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.05, freq: shiftSemi(noteHz('G4'), s), decay: 1.8 }), { gain: 0.52 });
    m.add(waveVoice(ctx, { inst: 'harp', dur: 0.08, freq: shiftSemi(noteHz('D5'), s), decay: 1.7 }), { at: 0.045, gain: 0.6 });
    return m.out({ drive: 1.25, fadeEnd: 0.005 });
  },

  'deck.remove': (ctx) => {
    const m = new ChipMix(ctx, 0.16, 0.135);
    // Mirror card sliding out of deck box (falling D5 -> G4)
    m.add(waveVoice(ctx, { inst: 'harp', dur: 0.05, freq: noteHz('D5'), decay: 1.8 }), { gain: 0.52 });
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.08, freq: noteHz('G4'), decay: 1.7 }), { at: 0.045, gain: 0.6 });
    return m.out({ drive: 1.25, fadeEnd: 0.005 });
  },

  'deck.legal': (ctx) => {
    const m = new ChipMix(ctx, 0.9, 0.8);
    // Guild-seal approval: warm 4-note major harp + bell cadence (F4 - A4 - C5 - F5)
    ['F4', 'A4', 'C5', 'F5'].forEach((n, i) => {
      m.add(waveVoice(ctx, { inst: 'harp', dur: 0.34, freq: noteHz(n), decay: 1.5 }), {
        at: i * 0.09,
        gain: 0.48,
        pan: (i - 1.5) * 0.2,
      });
    });
    m.add(waveVoice(ctx, { inst: 'bell', dur: 0.42, freq: noteHz('F5'), decay: 1.5 }), { at: 0.27, gain: 0.44 });
    return m.out({ echo: { delay: 0.065, gain: 0.2, pingPong: true }, drive: 1.3 });
  },

  'deck.illegal': (ctx) => {
    const m = new ChipMix(ctx, 0.7, 0.58);
    // Polite 2-note "deck needs attention" cadence (E4 -> Bb3)
    m.add(waveVoice(ctx, { inst: 'organ', dur: 0.18, freq: noteHz('E4'), decay: 1.5 }), { gain: 0.5, pan: -0.1 });
    m.add(waveVoice(ctx, { inst: 'organ', dur: 0.34, freq: noteHz('Bb3'), decay: 1.5 }), { at: 0.17, gain: 0.56, pan: 0.1 });
    return m.out({ drive: 1.3 });
  },
};
