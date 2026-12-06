/**
 * 16-bit Card-RPG Card Handling & Permanents: Crisp Card Draws, Land Lute Chords, Creature Summons, Boss Stomps, Monster Defeat, Exile Warp & Taps.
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

export const ACTION_CARD_SOUNDS: Partial<Record<SoundId, Recipe>> = {
  'card.draw': (ctx) => {
    const m = new ChipMix(ctx, 0.32, 0.2);
    const s = varSemi(ctx, [0, 2, 4]);
    // Crisp dry GBA card-RPG paper flick + nimble 2-step flute/triangle blip
    m.add(lfsrVoice(ctx, { dur: 0.045, clockHz: [5400, 9600, 12800], tickHz: 140, hpHz: 1800, lpHz: 8500 }), { gain: 0.58 });
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.045, freq: shiftSemi(noteHz('A4'), s), decay: 1.9 }), { gain: 0.5 });
    m.add(
      waveVoice(ctx, {
        inst: 'tri',
        dur: 0.11,
        freq: [shiftSemi(noteHz('E5'), s), shiftSemi(noteHz('A5'), s)],
        tickHz: 65,
        decay: 1.7,
      }),
      { at: 0.03, gain: 0.56, pan: 0.15 },
    );
    return m.out({ drive: 1.25 });
  },

  'card.land': (ctx) => {
    const m = new ChipMix(ctx, 0.65, 0.58);
    // Solid earthy tabletop settle + warm 3-note pastoral lute chord (F3 - C4 - A4)
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.14, freq: stepSlide(noteHz('F3'), noteHz('F1'), 6), decay: 1.6 }), { gain: 0.72 });
    m.add(lfsrVoice(ctx, { dur: 0.055, clockHz: [4200, 2200], tickHz: 90, hpHz: 500, lpHz: 4200 }), { gain: 0.42 });
    m.seqWave(
      'harp',
      [
        { note: 'F3', at: 0.04, dur: 0.42, gain: 0.52, pan: -0.25 },
        { note: 'C4', at: 0.09, dur: 0.4, gain: 0.52, pan: 0 },
        { note: 'A4', at: 0.14, dur: 0.4, gain: 0.56, pan: 0.25 },
      ],
      { decay: 1.45 },
    );
    return m.out({ drive: 1.35 });
  },

  'card.enter': (ctx) => {
    const m = new ChipMix(ctx, 0.75, 0.68);
    // Classic RPG creature summon: 4-step materialize arpeggio landing on a solid brass + bass fifth!
    ['C4', 'F4', 'G4', 'C5'].forEach((n, i) => {
      m.add(pulseVoice(ctx, { duty: '25', dur: 0.075, freq: noteHz(n), decay: 1.6 }), {
        at: i * 0.042,
        gain: 0.4 + i * 0.04,
      });
    });
    m.add(waveVoice(ctx, { inst: 'tri', dur: 0.26, freq: stepSlide(noteHz('C4'), noteHz('C2'), 8), decay: 1.5 }), {
      at: 0.17,
      gain: 0.72,
    });
    m.add(waveVoice(ctx, { inst: 'brass', dur: 0.42, freq: noteHz('C3'), decay: 1.4 }), { at: 0.17, gain: 0.52, pan: -0.2 });
    m.add(waveVoice(ctx, { inst: 'brass', dur: 0.42, freq: noteHz('G3'), decay: 1.4 }), { at: 0.17, gain: 0.5, pan: 0.2 });
    return m.out({ drive: 1.45 });
  },

  'card.enterHeavy': (ctx) => {
    const m = new ChipMix(ctx, 1.2, 1.1);
    // Boss monster double-stomp ground shake + commanding low 16-bit brass roar!
    [0.0, 0.19].forEach((at, k) => {
      m.add(
        waveVoice(ctx, {
          inst: 'tri',
          dur: 0.32,
          freq: stepSlide(k === 0 ? 190 : 230, 38, 10),
          tickHz: 65,
          holdFrac: 0.15,
          decay: 1.4,
        }),
        { at, gain: 0.78 + k * 0.12 },
      );
      m.add(lfsrVoice(ctx, { dur: 0.22, clockHz: [3600, 1800, 900], tickHz: 45, lpHz: 3200 }), {
        at,
        gain: 0.52 + k * 0.14,
      });
    });
    // Commanding low brass fifth chord (C2 - G2 - C3 - E3)
    const chord: readonly [string, number][] = [
      ['C2', -0.25],
      ['G2', 0.25],
      ['C3', -0.15],
      ['G3', 0.15],
    ];
    for (const [n, pan] of chord) {
      m.add(waveVoice(ctx, { inst: 'brass', dur: 0.74, freq: noteHz(n), attack: 0.02, holdFrac: 0.3, decay: 1.3 }), {
        at: 0.22,
        gain: 0.45,
        pan,
      });
    }
    return m.out({ drive: 1.7 });
  },

  'card.token': (ctx) => {
    const m = new ChipMix(ctx, 0.65, 0.56);
    // Twinkling 5-note music-box / sprite pop-in (lighter & higher than a full creature card)
    ['C5', 'E5', 'G5', 'C6', 'E6'].forEach((n, i) => {
      m.add(waveVoice(ctx, { inst: i < 3 ? 'harp' : 'bell', dur: 0.18, freq: noteHz(n), decay: 1.7 }), {
        at: i * 0.052,
        gain: 0.44 + i * 0.03,
        pan: (i - 2) * 0.18,
      });
    });
    return m.out({ echo: { delay: 0.055, gain: 0.22, pingPong: true }, drive: 1.25 });
  },

  'card.destroy': (ctx) => {
    const m = new ChipMix(ctx, 1.05, 0.96);
    const s = varSemi(ctx, [0, -2]);
    // Pre-shatter crackle (0..0.31 s), then classic 16-bit RPG monster defeat rip & 4 dry crumble bursts at accent = 0.32 s!
    m.add(
      pulseVoice(ctx, {
        duty: '12',
        dur: 0.3,
        freq: [noteHz('C5'), noteHz('Db5'), noteHz('G4'), noteHz('Ab4'), noteHz('Eb5'), noteHz('E5')],
        tickHz: 45,
        attack: 0.03,
        sustain: 0.7,
        decay: 1.0,
      }),
      { at: 0.02, gain: 0.36 },
    );
    // 0.32 s shatter blow + stepped downward monster-vanish rip
    m.add(lfsrVoice(ctx, { dur: 0.16, mode: '7bit', clockHz: [11000, 6200, 3400], tickHz: 80, hpHz: 800 }), { at: 0.315, gain: 0.68 });
    m.add(
      pulseVoice(ctx, {
        duty: '50',
        dur: 0.42,
        freq: stepSlide(shiftSemi(noteHz('F#4'), s), 48, 16),
        tickHz: 55,
        decay: 1.35,
        lpHz: 3800,
      }),
      { at: 0.32, gain: 0.68 },
    );
    // 4 cascading 15-bit LFSR crumble bursts (classic SNES boss/enemy dissolve!)
    [0.32, 0.44, 0.57, 0.71].forEach((at, k) => {
      m.add(
        lfsrVoice(ctx, {
          dur: 0.14,
          clockHz: [3600 - k * 650, 1800 - k * 300],
          tickHz: 45,
          decay: 1.5,
          lpHz: 4200 - k * 600,
        }),
        { at, gain: 0.62 - k * 0.11, pan: (k % 2 ? 1 : -1) * 0.3 },
      );
    });
    return m.out({ drive: 1.65 });
  },

  'card.sacrifice': (ctx) => {
    const m = new ChipMix(ctx, 0.85, 0.8);
    // Dark altar ritual: 3 solemn descending minor organ dyads sinking into a dark vanish at accent = 0.62 s
    const steps: readonly [string, string, number][] = [
      ['E4', 'G4', 0.02],
      ['Eb4', 'Gb4', 0.22],
      ['B3', 'D4', 0.42],
    ];
    for (const [n1, n2, at] of steps) {
      m.add(waveVoice(ctx, { inst: 'organ', dur: 0.2, freq: noteHz(n1), decay: 1.3 }), { at, gain: 0.44, pan: -0.2 });
      m.add(waveVoice(ctx, { inst: 'organ', dur: 0.2, freq: noteHz(n2), decay: 1.3 }), { at, gain: 0.4, pan: 0.2 });
    }
    // 0.62 s dark altar consumption
    m.add(waveVoice(ctx, { inst: 'tri', dur: 0.17, freq: stepSlide(noteHz('E3'), noteHz('E1'), 8), decay: 1.5 }), {
      at: 0.61,
      gain: 0.72,
    });
    m.add(lfsrVoice(ctx, { dur: 0.16, clockHz: [2600, 1200, 650], tickHz: 55, lpHz: 2200 }), { at: 0.61, gain: 0.56 });
    return m.out({ drive: 1.45 });
  },

  'card.exile': (ctx) => {
    const m = new ChipMix(ctx, 0.85, 0.76);
    // Dimensional warp-out: 10 accelerating whole-tone steps spiraling upward and winking out at accent = 0.50 s!
    const warp = ['F4', 'G4', 'A4', 'B4', 'C#5', 'D#5', 'F5', 'G5', 'A5', 'B5'];
    warp.forEach((n, i) => {
      m.add(pulseVoice(ctx, { duty: '12', dur: 0.065, freq: noteHz(n), decay: 1.6 }), {
        at: i * 0.048,
        gain: 0.34 + i * 0.028,
        pan: Math.sin(i * 1.1) * 0.4,
      });
    });
    // Crisp high dimensional wink at 0.50 s
    m.add(oplVoice(ctx, { dur: 0.22, freq: [noteHz('F6'), noteHz('C7')], tickHz: 60, ratio: 2.5, modIndex: 2.2, decay: 1.8 }), {
      at: 0.495,
      gain: 0.68,
    });
    return m.out({ echo: { delay: 0.05, gain: 0.2, pingPong: true }, drive: 1.35 });
  },

  'card.bounce': (ctx) => {
    const m = new ChipMix(ctx, 0.55, 0.48);
    // Springy RPG boomerang recall peaking right at accent = 0.295 s!
    m.add(
      waveVoice(ctx, {
        inst: 'tri',
        dur: 0.12,
        freq: stepSlide(noteHz('G4'), noteHz('C4'), 5),
        tickHz: 75,
        decay: 1.3,
      }),
      { at: 0.02, gain: 0.46 },
    );
    m.add(
      pulseVoice(ctx, {
        duty: '25',
        dur: 0.3,
        freq: [noteHz('C4'), noteHz('E4'), noteHz('G4'), noteHz('A4'), noteHz('C5'), noteHz('E5'), noteHz('G5')],
        tickHz: 42,
        decay: 1.4,
      }),
      { at: 0.13, gain: 0.62 },
    );
    return m.out({ drive: 1.3 });
  },

  'card.toGraveyard': (ctx) => {
    const m = new ChipMix(ctx, 0.42, 0.39);
    // Soft downward card-brush settling onto graveyard pile at accent = 0.34 s
    m.add(lfsrVoice(ctx, { dur: 0.28, clockHz: [5200, 3600, 2200], tickHz: 35, attack: 0.03, decay: 1.3, hpHz: 900, lpHz: 4400 }), {
      at: 0.04,
      gain: 0.38,
    });
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.065, freq: [noteHz('D4'), noteHz('A3')], tickHz: 90, decay: 1.8 }), {
      at: 0.315,
      gain: 0.65,
    });
    return m.out({ drive: 1.3 });
  },

  'card.toLibrary': (ctx) => {
    const m = new ChipMix(ctx, 0.42, 0.39);
    // Card sliding neatly back into the deck with a crisp two-tap settle at accent = 0.34 s
    m.add(lfsrVoice(ctx, { dur: 0.24, clockHz: [3800, 5600, 7200], tickHz: 40, attack: 0.03, decay: 1.3, hpHz: 1200, lpHz: 6200 }), {
      at: 0.05,
      gain: 0.36,
    });
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.045, freq: noteHz('C4'), decay: 1.9 }), { at: 0.285, gain: 0.48, pan: -0.15 });
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.055, freq: noteHz('G4'), decay: 1.8 }), { at: 0.33, gain: 0.64, pan: 0.15 });
    return m.out({ drive: 1.3 });
  },

  'card.tap': (ctx) => {
    const m = new ChipMix(ctx, 0.12, 0.095);
    const s = varSemi(ctx, [0, 2, -2]);
    // Bone-dry crisp tabletop card-turn clack
    m.add(lfsrVoice(ctx, { dur: 0.032, clockHz: 7800, hpHz: 1600, lpHz: 6800 }), { gain: 0.46 });
    m.add(
      waveVoice(ctx, {
        inst: 'wood',
        dur: 0.075,
        freq: [shiftSemi(noteHz('G4'), s), shiftSemi(noteHz('D4'), s)],
        tickHz: 95,
        decay: 1.8,
      }),
      { gain: 0.68 },
    );
    return m.out({ drive: 1.25, fadeEnd: 0.005 });
  },

  'card.untap': (ctx) => {
    const m = new ChipMix(ctx, 0.42, 0.36);
    // Brisk 4-step upward ratchet-ripple as all tapped cards snap upright!
    ['C4', 'E4', 'G4', 'C5'].forEach((n, i) => {
      m.add(waveVoice(ctx, { inst: 'wood', dur: 0.08, freq: noteHz(n), decay: 1.7 }), {
        at: i * 0.058,
        gain: 0.46 + i * 0.05,
        pan: (i - 1.5) * 0.22,
      });
      m.add(lfsrVoice(ctx, { dur: 0.025, clockHz: 6800 + i * 900, hpHz: 1800, lpHz: 7500 }), {
        at: i * 0.058,
        gain: 0.28,
        pan: (i - 1.5) * 0.22,
      });
    });
    return m.out({ drive: 1.3 });
  },
};
