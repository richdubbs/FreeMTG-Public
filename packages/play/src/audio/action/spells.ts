/**
 * 16-bit Fantasy RPG Elemental Spells (`cast.<style>` accent at 0.44 s, `impact.<style>`).
 * Built from stepped pulse channels, cyclic wavetable instruments, OPL metallic voices, and hardware LFSR noise.
 */
import type { Recipe, SoundId } from '../catalog';
import {
  arpTable,
  ChipMix,
  lfsrVoice,
  noteHz,
  oplVoice,
  pulseVoice,
  stepSlide,
  waveVoice,
} from './shared';

export const ACTION_SPELL_SOUNDS: Partial<Record<SoundId, Recipe>> = {
  // ---- fire (SNES Firaga torch-roar + Phrygian flame-trill) ------------------------------------------------------------------------
  'cast.fire': (ctx) => {
    const m = new ChipMix(ctx, 0.9, 0.85);
    // Stepped LFSR flame ignition building into the 0.44 s launch flare
    [0.02, 0.13, 0.24, 0.34].forEach((at, i) => {
      m.add(
        lfsrVoice(ctx, {
          dur: 0.12,
          clockHz: [900 + i * 550, 1500 + i * 700, 1100 + i * 500],
          tickHz: 60,
          attack: 0.008,
          decay: 1.1,
          lpHz: 3800 + i * 700,
        }),
        { at, gain: 0.28 + i * 0.1, pan: (i - 1.5) * 0.2 },
      );
    });
    // Flickering Phrygian flame-tongue pulse trill
    m.add(
      pulseVoice(ctx, {
        duty: '25',
        dur: 0.42,
        freq: arpTable(['E4', 'F4', 'G#4', 'B4', 'E5', 'F5'], 24),
        tickHz: 65,
        attack: 0.02,
        decay: 0.9,
        sustain: 0.65,
        lpHz: 4800,
      }),
      { at: 0.03, gain: 0.32 },
    );
    // Main 0.44 s fireball launch burst + ember pops
    m.add(
      lfsrVoice(ctx, {
        dur: 0.38,
        clockHz: [4800, 3200, 2100, 1300, 850],
        tickHz: 45,
        decay: 1.5,
        lpHz: 5200,
      }),
      { at: 0.43, gain: 0.72 },
    );
    m.add(
      waveVoice(ctx, {
        inst: 'tri',
        dur: 0.28,
        freq: stepSlide(noteHz('E3'), noteHz('E1'), 9),
        tickHz: 55,
        decay: 1.6,
      }),
      { at: 0.435, gain: 0.65 },
    );
    [0.48, 0.54, 0.61, 0.68, 0.75].forEach((at, k) => {
      m.add(lfsrVoice(ctx, { dur: 0.028, clockHz: 7500 + k * 900, lpHz: 7500, hpHz: 1800 }), {
        at,
        gain: 0.26 - k * 0.03,
        pan: k % 2 ? 0.45 : -0.45,
      });
    });
    return m.out({ drive: 1.5 });
  },

  'impact.fire': (ctx) => {
    const m = new ChipMix(ctx, 1.0, 0.92);
    // Explosive 16-bit bomb punch + roaring LFSR fireball
    m.add(
      waveVoice(ctx, {
        inst: 'tri',
        dur: 0.38,
        freq: stepSlide(210, 44, 12),
        tickHz: 60,
        decay: 1.4,
      }),
      { gain: 0.85 },
    );
    m.add(
      lfsrVoice(ctx, {
        dur: 0.68,
        clockHz: [6200, 3800, 2400, 1500, 950, 620],
        tickHz: 35,
        decay: 1.35,
        lpHz: 5600,
      }),
      { gain: 0.82 },
    );
    m.add(
      pulseVoice(ctx, {
        duty: '25',
        dur: 0.24,
        freq: stepSlide(noteHz('G#4'), noteHz('E2'), 10),
        tickHz: 65,
        decay: 1.7,
        lpHz: 3600,
      }),
      { gain: 0.44 },
    );
    // Scattering dry ember snaps
    [0.08, 0.15, 0.23, 0.33, 0.44, 0.56, 0.69].forEach((at, k) => {
      m.add(lfsrVoice(ctx, { dur: 0.03, clockHz: 6800 + (k % 3) * 1800, lpHz: 8000, hpHz: 1600 }), {
        at,
        gain: 0.32 - k * 0.03,
        pan: ((k % 4) - 1.5) * 0.35,
      });
    });
    return m.out({ drive: 1.65 });
  },

  // ---- lightning (7-bit metallic buzz + rapid octave-jumping 12.5% pulse zaps) ----------------------------------------------------
  'cast.lightning': (ctx) => {
    const m = new ChipMix(ctx, 0.9, 0.82);
    // Fast 12.5%-duty high-voltage octave zapper climbing toward 0.44 s
    m.add(
      pulseVoice(ctx, {
        duty: '12',
        dur: 0.43,
        freq: arpTable(['C5', 'G5', 'C6', 'E6', 'G6', 'C7'], 32),
        tickHz: 95,
        attack: 0.01,
        decay: 0.8,
        sustain: 0.75,
      }),
      { at: 0.02, gain: 0.42 },
    );
    [0.1, 0.22, 0.33].forEach((at, k) => {
      m.add(lfsrVoice(ctx, { dur: 0.045, mode: '7bit', clockHz: [9600, 4800], tickHz: 90, hpHz: 1200 }), {
        at,
        gain: 0.32 + k * 0.08,
        pan: k % 2 ? 0.4 : -0.4,
      });
    });
    // Main 0.44 s arc-whip discharge
    m.add(
      pulseVoice(ctx, {
        duty: '12',
        dur: 0.22,
        freq: [noteHz('C7'), noteHz('G6'), noteHz('E6'), noteHz('C6'), noteHz('G5'), noteHz('C5'), noteHz('G4')],
        tickHz: 85,
        decay: 1.5,
      }),
      { at: 0.435, gain: 0.72 },
    );
    m.add(lfsrVoice(ctx, { dur: 0.24, mode: '7bit', clockHz: [14000, 8200, 4600, 2400], tickHz: 60, hpHz: 900 }), {
      at: 0.435,
      gain: 0.65,
    });
    return m.out({ echo: { delay: 0.055, gain: 0.22, pingPong: true }, drive: 1.45 });
  },

  'impact.lightning': (ctx) => {
    const m = new ChipMix(ctx, 1.0, 0.9);
    // Immediate 7-bit metallic thunderbolt crack + 4 jagged bolt strikes + low thunder rumble
    m.add(lfsrVoice(ctx, { dur: 0.14, mode: '7bit', clockHz: [16000, 9200, 5400], tickHz: 90, hpHz: 1100 }), { gain: 0.78 });
    [0, 0.065, 0.135, 0.21].forEach((at, k) => {
      m.add(
        pulseVoice(ctx, {
          duty: '12',
          dur: 0.09,
          freq: stepSlide(noteHz(k % 2 ? 'E7' : 'C7'), noteHz('G4'), 7),
          tickHz: 110,
          decay: 1.4,
        }),
        { at, gain: 0.64 - k * 0.1, pan: (k % 2 ? 1 : -1) * 0.35 },
      );
    });
    m.add(
      waveVoice(ctx, {
        inst: 'tri',
        dur: 0.36,
        freq: stepSlide(240, 48, 10),
        tickHz: 65,
        decay: 1.5,
      }),
      { gain: 0.76 },
    );
    m.add(
      lfsrVoice(ctx, {
        dur: 0.68,
        clockHz: [2800, 1400, 820, 520],
        tickHz: 30,
        decay: 1.45,
        lpHz: 2400,
      }),
      { at: 0.05, gain: 0.58 },
    );
    return m.out({ drive: 1.6 });
  },

  // ---- arcane (whole-tone crystal bell spiral + SPC ping-pong echo) ---------------------------------------------------------------
  'cast.arcane': (ctx) => {
    const m = new ChipMix(ctx, 0.9, 0.86);
    const notes = ['C5', 'D5', 'E5', 'F#5', 'G#5', 'A#5', 'C6'];
    notes.forEach((n, i) => {
      m.add(waveVoice(ctx, { inst: 'bell', dur: 0.16, freq: noteHz(n), decay: 1.7 }), {
        at: i * 0.06,
        gain: 0.34 + i * 0.04,
        pan: -0.45 + i * 0.15,
      });
    });
    // Shimmering 0.44 s prism lock
    ['E5', 'B5', 'F#6'].forEach((n, k) => {
      m.add(oplVoice(ctx, { dur: 0.36, freq: noteHz(n), ratio: 2.5, modIndex: 2.2, decay: 1.6 }), {
        at: 0.435 + k * 0.015,
        gain: 0.42,
        pan: (k - 1) * 0.35,
      });
    });
    return m.out({ echo: { delay: 0.068, gain: 0.28, pingPong: true }, drive: 1.3 });
  },

  'impact.arcane': (ctx) => {
    const m = new ChipMix(ctx, 1.0, 0.92);
    m.add(oplVoice(ctx, { dur: 0.26, freq: stepSlide(noteHz('F#6'), noteHz('F#4'), 8), ratio: 3.5, modIndex: 3.2, decay: 1.6 }), {
      gain: 0.68,
    });
    ['C6', 'E6', 'G#6', 'B5', 'D#6'].forEach((n, k) => {
      m.add(waveVoice(ctx, { inst: 'bell', dur: 0.34 - k * 0.03, freq: noteHz(n), decay: 1.6 }), {
        at: k * 0.045,
        gain: 0.48 - k * 0.05,
        pan: ((k % 3) - 1) * 0.4,
      });
    });
    m.add(waveVoice(ctx, { inst: 'tri', dur: 0.24, freq: stepSlide(noteHz('C4'), noteHz('F#2'), 7), decay: 1.6 }), { gain: 0.55 });
    return m.out({ echo: { delay: 0.064, gain: 0.3, pingPong: true }, drive: 1.35 });
  },

  // ---- shadow (creepy chromatic hollow-square curse + dark venomous bite) ---------------------------------------------------------
  'cast.shadow': (ctx) => {
    const m = new ChipMix(ctx, 0.9, 0.86);
    // Chromatic creeping 50%-duty hollow pulse curse
    m.add(
      pulseVoice(ctx, {
        duty: '50',
        dur: 0.43,
        freq: arpTable(['E3', 'Eb3', 'D3', 'Db3', 'C3', 'B2'], 18),
        tickHz: 42,
        attack: 0.02,
        sustain: 0.7,
        lpHz: 2200,
      }),
      { at: 0.01, gain: 0.48 },
    );
    // 0.44 s venomous hex strike
    m.add(
      pulseVoice(ctx, {
        duty: '50',
        dur: 0.36,
        freq: stepSlide(noteHz('F#4'), noteHz('G2'), 12),
        tickHz: 55,
        decay: 1.5,
        lpHz: 2600,
      }),
      { at: 0.435, gain: 0.65 },
    );
    m.add(lfsrVoice(ctx, { dur: 0.34, clockHz: [1800, 1100, 680], tickHz: 35, lpHz: 1800 }), { at: 0.44, gain: 0.48 });
    return m.out({ echo: { delay: 0.075, gain: 0.22, pingPong: true }, drive: 1.4 });
  },

  'impact.shadow': (ctx) => {
    const m = new ChipMix(ctx, 1.0, 0.88);
    // Dark hex bite: dissonant tritone OPL + downward hollow-square plunge + low miasma rumble
    m.add(oplVoice(ctx, { dur: 0.42, freq: stepSlide(noteHz('Eb4'), noteHz('A1'), 11), ratio: 1.41, modIndex: 3.4, decay: 1.5, lpHz: 3200 }), {
      gain: 0.7,
    });
    m.add(
      pulseVoice(ctx, {
        duty: '50',
        dur: 0.48,
        freq: [noteHz('Bb3'), noteHz('A3'), noteHz('F#3'), noteHz('Eb3'), noteHz('C3'), noteHz('F#2')],
        tickHz: 28,
        decay: 1.4,
        lpHz: 2100,
      }),
      { at: 0.02, gain: 0.58 },
    );
    m.add(lfsrVoice(ctx, { dur: 0.52, clockHz: [2200, 1200, 620], tickHz: 30, lpHz: 1900 }), { gain: 0.52 });
    return m.out({ drive: 1.5 });
  },

  // ---- nature (plucked lute/harp vine-climb + woody trunk slam & pan-flute grace notes) -------------------------------------------
  'cast.nature': (ctx) => {
    const m = new ChipMix(ctx, 0.9, 0.86);
    const vine = ['G3', 'A3', 'C4', 'D4', 'E4', 'G4', 'A4'];
    vine.forEach((n, i) => {
      m.add(waveVoice(ctx, { inst: 'harp', dur: 0.22, freq: noteHz(n), decay: 1.6 }), {
        at: i * 0.06,
        gain: 0.4 + i * 0.03,
        pan: (i - 3) * 0.14,
      });
    });
    // 0.44 s open forest chord bloom (harp + flute triangle)
    ['G4', 'D5', 'A5'].forEach((n, k) => {
      m.add(waveVoice(ctx, { inst: k === 2 ? 'tri' : 'harp', dur: 0.38, freq: noteHz(n), decay: 1.4 }), {
        at: 0.435 + k * 0.018,
        gain: 0.46,
        pan: (k - 1) * 0.3,
      });
    });
    return m.out({ echo: { delay: 0.062, gain: 0.2, pingPong: true }, drive: 1.35 });
  },

  'impact.nature': (ctx) => {
    const m = new ChipMix(ctx, 1.0, 0.86);
    // Snappy vine-whip crack + heavy wooden trunk knock + lute fifth
    m.add(lfsrVoice(ctx, { dur: 0.065, clockHz: [9500, 4200], tickHz: 90, hpHz: 1100, lpHz: 6800 }), { gain: 0.66 });
    m.add(waveVoice(ctx, { inst: 'wood', dur: 0.28, freq: stepSlide(noteHz('G3'), noteHz('G1'), 7), decay: 1.5 }), { gain: 0.82 });
    m.add(waveVoice(ctx, { inst: 'harp', dur: 0.46, freq: noteHz('G3'), decay: 1.5 }), { at: 0.03, gain: 0.5, pan: -0.25 });
    m.add(waveVoice(ctx, { inst: 'harp', dur: 0.44, freq: noteHz('D4'), decay: 1.5 }), { at: 0.055, gain: 0.46, pan: 0.25 });
    // Rustling leaf-burst ticks
    [0.09, 0.15, 0.22, 0.3].forEach((at, k) => {
      m.add(lfsrVoice(ctx, { dur: 0.045, clockHz: 5200 - k * 500, hpHz: 1400, lpHz: 5400 }), {
        at,
        gain: 0.25 - k * 0.04,
        pan: k % 2 ? 0.35 : -0.35,
      });
    });
    return m.out({ drive: 1.45 });
  },

  // ---- radiant (sanctuary pipe-organ chord + twinkling Cure/Holy bell cascade) ----------------------------------------------------
  'cast.radiant': (ctx) => {
    const m = new ChipMix(ctx, 0.9, 0.86);
    // Swelling sanctuary organ triad leading to 0.44 s sunlit burst
    ['F4', 'A4', 'C5'].forEach((n, k) => {
      m.add(waveVoice(ctx, { inst: 'organ', dur: 0.44, freq: noteHz(n), attack: 0.08, sustain: 0.75, decay: 0.9 }), {
        at: 0.02,
        gain: 0.3,
        pan: (k - 1) * 0.25,
      });
    });
    ['F5', 'A5', 'C6', 'E6'].forEach((n, k) => {
      m.add(waveVoice(ctx, { inst: 'bell', dur: 0.36 - k * 0.03, freq: noteHz(n), decay: 1.5 }), {
        at: 0.435 + k * 0.032,
        gain: 0.44,
        pan: (k - 1.5) * 0.28,
      });
    });
    return m.out({ echo: { delay: 0.07, gain: 0.26, pingPong: true }, drive: 1.3 });
  },

  'impact.radiant': (ctx) => {
    const m = new ChipMix(ctx, 1.0, 0.92);
    // Bright holy bell-chord flash + warm organ foundation
    ['F4', 'C5', 'A5', 'E6'].forEach((n, k) => {
      m.add(waveVoice(ctx, { inst: k < 2 ? 'organ' : 'bell', dur: 0.55 - k * 0.05, freq: noteHz(n), decay: 1.45 }), {
        at: k * 0.018,
        gain: 0.48 - k * 0.03,
        pan: (k - 1.5) * 0.26,
      });
    });
    m.add(oplVoice(ctx, { dur: 0.38, freq: noteHz('C6'), ratio: 2.0, modIndex: 1.8, decay: 1.7 }), { gain: 0.42 });
    return m.out({ echo: { delay: 0.068, gain: 0.26, pingPong: true }, drive: 1.35 });
  },

  // ---- force (martial ki power-pulses + dry kinetic shockwave punch) --------------------------------------------------------------
  'cast.force': (ctx) => {
    const m = new ChipMix(ctx, 0.9, 0.82);
    // 5 accelerating stepped power-pulses locking into 0.44 s kinetic launch
    const beats: readonly [number, string][] = [
      [0.03, 'C3'],
      [0.14, 'F3'],
      [0.23, 'G3'],
      [0.31, 'C4'],
      [0.38, 'F4'],
    ];
    beats.forEach(([at, n], i) => {
      m.add(pulseVoice(ctx, { duty: '25', dur: 0.07, freq: [noteHz(n), noteHz(n) * 1.5], tickHz: 80, decay: 1.5 }), {
        at,
        gain: 0.34 + i * 0.06,
      });
    });
    m.add(waveVoice(ctx, { inst: 'tri', dur: 0.3, freq: stepSlide(noteHz('C5'), noteHz('C2'), 10), tickHz: 70, decay: 1.5 }), {
      at: 0.435,
      gain: 0.78,
    });
    m.add(lfsrVoice(ctx, { dur: 0.14, clockHz: [8000, 3200], tickHz: 75, lpHz: 5200 }), { at: 0.435, gain: 0.52 });
    return m.out({ drive: 1.5 });
  },

  'impact.force': (ctx) => {
    const m = new ChipMix(ctx, 1.0, 0.78);
    // Pure dry martial shockwave slam
    m.add(waveVoice(ctx, { inst: 'tri', dur: 0.36, freq: stepSlide(260, 46, 10), tickHz: 75, decay: 1.35 }), { gain: 0.88 });
    m.add(oplVoice(ctx, { dur: 0.24, freq: stepSlide(noteHz('C4'), noteHz('C2'), 8), ratio: 1.5, modIndex: 3.0, decay: 1.6 }), {
      gain: 0.66,
    });
    m.add(lfsrVoice(ctx, { dur: 0.11, clockHz: [9000, 3600], tickHz: 80, lpHz: 5800 }), { gain: 0.62 });
    m.add(lfsrVoice(ctx, { dur: 0.14, clockHz: [3400, 1400], tickHz: 60, lpHz: 3200 }), { at: 0.065, gain: 0.42 });
    return m.out({ drive: 1.65 });
  },
};
