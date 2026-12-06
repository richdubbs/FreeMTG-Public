/** Arcane Sanctum: casting and striking in the seven styles of magic, the six mana, and what spells and abilities do. */
import { Mix, comb, env, glide, hp, lp, mul, noise, osc, perc, flange, type Ctx } from '../dsp';
import type { Recipe, SoundId } from '../catalog';
import { arcing, bell, celesta, choir, drum, fire, glass, gloom, greatBell, harp, horn, hz, inStone, lift, lute, motes, semi, steel, stoneHit, swell, swish, vellum, wood } from './shared';

const stage = (ctx: Ctx, maxDur: number) => new Mix(ctx, maxDur - 0.004);
const notes = (...names: string[]) => names.map(hz);

/** Every cast gathers for 0.44 s and releases on that beat (the card reaching the stack). */
const RELEASE = 0.44;

export const SANCTUM_SPELL_SOUNDS: Partial<Record<SoundId, Recipe>> = {
  // ---- casting -------------------------------------------------------------------------------------------------------------------------
  'cast.fire': (ctx) => {
    const m = stage(ctx, 0.9);
    m.add(mul(fire(ctx, RELEASE + 0.02, 60), env(ctx, [[0, 0.05], [RELEASE, 1], [RELEASE + 0.02, 0]], RELEASE + 0.02)), { gain: 0.5, send: 0.2 });
    m.add(swish(ctx, RELEASE, 260, 2200, { peak: 0.96 }), { gain: 0.5, send: 0.2 });
    m.add(mul(fire(ctx, 0.4, 70), perc(ctx, 0.004, 0.38, 0.4)), { at: RELEASE, gain: 0.8, send: 0.35 });
    m.add(drum(ctx, 74, 0.34), { at: RELEASE, gain: 0.62, send: 0.25 });
    m.add(horn(ctx, hz('D4'), 0.3, { bright: 0.8 }), { at: RELEASE, gain: 0.18, send: 0.4 });
    return inStone(m, 'chamber', 1.6);
  },
  'cast.lightning': (ctx) => {
    const m = stage(ctx, 0.9);
    m.add(mul(arcing(ctx, RELEASE, 70), env(ctx, [[0, 0.04], [RELEASE * 0.8, 0.5], [RELEASE, 1]], RELEASE)), { gain: 0.42, send: 0.2 });
    m.add(mul(osc(ctx, 'sine', glide(300, 1900, RELEASE), RELEASE), env(ctx, [[0, 0], [RELEASE, 0.8]], RELEASE)), { gain: 0.2, send: 0.35 });
    m.add(mul(hp(ctx, noise(ctx, 0.07), 1800), perc(ctx, 0.0005, 0.07, 0.07)), { at: RELEASE, gain: 0.9, send: 0.4 });
    m.add(mul(arcing(ctx, 0.34, 130), perc(ctx, 0.002, 0.34, 0.34)), { at: RELEASE, gain: 0.55, send: 0.3 });
    m.add(drum(ctx, 66, 0.35), { at: RELEASE + 0.01, gain: 0.45, send: 0.3 });
    return inStone(m, 'chamber', 1.7);
  },
  'cast.arcane': (ctx) => {
    const m = stage(ctx, 0.9);
    m.add(swell(ctx, hz('D5'), RELEASE), { gain: 0.46, send: 0.4 });
    m.addStereo(motes(ctx, notes('D5', 'E5', 'A5', 'B5', 'D6'), 14, RELEASE - 0.04, { rise: true, grain: 0.1 }), { gain: 0.3, send: 0.45 });
    m.add(flange(ctx, swish(ctx, RELEASE + 0.1, 500, 3600, { peak: 0.82 }), { rate: 1.6, depth: 0.003, base: 0.0012, feedback: 0.6 }), { gain: 0.3, send: 0.3 });
    m.add(bell(ctx, hz('A5'), 0.42, 0.6), { at: RELEASE, gain: 0.55, pan: -0.15, send: 0.55 });
    m.add(bell(ctx, hz('E6'), 0.4, 0.5), { at: RELEASE + 0.025, gain: 0.34, pan: 0.2, send: 0.55 });
    m.add(drum(ctx, 108, 0.2), { at: RELEASE, gain: 0.3 });
    return inStone(m, 'chamber', 1.4);
  },
  'cast.shadow': (ctx) => {
    const m = stage(ctx, 0.9);
    m.add(mul(gloom(ctx, hz('D2'), RELEASE + 0.3), env(ctx, [[0, 0], [RELEASE, 1], [RELEASE + 0.3, 0]], RELEASE + 0.3)), { gain: 0.55, send: 0.3 });
    m.add(swish(ctx, RELEASE, 2800, 300, { peak: 0.9, q: 2.2 }), { gain: 0.34, send: 0.45 });
    m.addStereo(choir(ctx, notes('D3', 'Ab3'), 0.78, { vowel: 'oo', attack: 0.34, release: 0.3 }), { at: 0.08, gain: 0.5, send: 0.45 });
    m.add(stoneHit(ctx, 40, 0.4), { at: RELEASE, gain: 0.75, send: 0.3 });
    return inStone(m, 'chamber', 1.6);
  },
  'cast.nature': (ctx) => {
    const m = stage(ctx, 0.9);
    // Roots creaking awake and leaves on the wind.
    m.add(mul(comb(ctx, noise(ctx, RELEASE, 'brown'), glide(70, 190, RELEASE), 0.93, 0.4), env(ctx, [[0, 0], [RELEASE * 0.9, 1], [RELEASE, 0]], RELEASE)), { gain: 0.3, send: 0.2 });
    m.add(vellum(ctx, RELEASE + 0.2, 2600, 6200, 110), { gain: 0.4, send: 0.3 });
    ['D4', 'G4', 'B4'].forEach((n, i) => m.add(harp(ctx, hz(n), 0.4), { at: 0.1 + i * 0.1, gain: 0.34, pan: -0.3 + i * 0.3, send: 0.4 }));
    m.add(wood(ctx, 150, 0.16), { at: RELEASE, gain: 0.7, send: 0.35 });
    m.add(harp(ctx, hz('D5'), 0.42, 0.7), { at: RELEASE, gain: 0.48, send: 0.45 });
    m.add(drum(ctx, 82, 0.34), { at: RELEASE, gain: 0.42, send: 0.3 });
    return inStone(m, 'chamber', 1.5);
  },
  'cast.radiant': (ctx) => {
    const m = stage(ctx, 0.9);
    m.addStereo(choir(ctx, notes('D4', 'A4', 'F#5'), 0.86, { vowel: 'ah', attack: RELEASE * 0.9, release: 0.36 }), { gain: 0.5, send: 0.55 });
    m.add(swell(ctx, hz('A5'), RELEASE), { gain: 0.3, send: 0.45 });
    m.add(bell(ctx, hz('D6'), 0.45, 0.55), { at: RELEASE, gain: 0.5, pan: -0.15, send: 0.6 });
    m.add(bell(ctx, hz('F#6'), 0.4, 0.4), { at: RELEASE + 0.03, gain: 0.3, pan: 0.2, send: 0.6 });
    m.addStereo(motes(ctx, notes('D6', 'F#6', 'A6'), 10, 0.3, { grain: 0.1 }), { at: RELEASE, gain: 0.18, send: 0.5 });
    return inStone(m, 'chamber', 1.35);
  },
  'cast.force': (ctx) => {
    const m = stage(ctx, 0.9);
    // Gears and weight: an artifact winding up and slamming home.
    let at = 0;
    for (let i = 0; i < 8; i++) {
      m.add(steel(ctx, 420 + i * 55, 0.06), { at, gain: 0.16 + i * 0.022, pan: i % 2 ? 0.25 : -0.25, send: 0.2 });
      at += 0.085 - i * 0.0075;
    }
    m.add(swish(ctx, RELEASE, 140, 900, { peak: 0.95 }), { gain: 0.42, send: 0.15 });
    m.add(stoneHit(ctx, 52, 0.4), { at: RELEASE, gain: 0.85, send: 0.3 });
    m.add(steel(ctx, 260, 0.42), { at: RELEASE, gain: 0.42, send: 0.4 });
    return inStone(m, 'chamber', 1.7);
  },

  // ---- impacts -------------------------------------------------------------------------------------------------------------------------
  'impact.fire': (ctx) => {
    const m = stage(ctx, 1.0);
    m.add(stoneHit(ctx, 50, 0.5), { gain: 0.9, send: 0.3 });
    m.add(mul(fire(ctx, 0.78, 75), perc(ctx, 0.003, 0.74, 0.78)), { gain: 0.9, send: 0.35 });
    m.add(mul(lp(ctx, noise(ctx, 0.22), glide(5200, 500, 0.2)), perc(ctx, 0.001, 0.22, 0.22)), { gain: 0.6, send: 0.25 });
    return inStone(m, 'chamber', 2.0);
  },
  'impact.lightning': (ctx) => {
    const m = stage(ctx, 1.0);
    m.add(mul(hp(ctx, noise(ctx, 0.05), 2400), perc(ctx, 0.0003, 0.05, 0.05)), { gain: 1, send: 0.4 });
    m.add(mul(arcing(ctx, 0.36, 150), perc(ctx, 0.001, 0.36, 0.36)), { at: 0.015, gain: 0.7, send: 0.3 });
    // The thunder rolls round the hall behind it.
    m.add(mul(lp(ctx, noise(ctx, 0.75, 'brown'), glide(900, 130, 0.7)), env(ctx, [[0, 0], [0.04, 1], [0.2, 0.45], [0.3, 0.7], [0.75, 0]], 0.75)), { at: 0.03, gain: 0.85, send: 0.4 });
    m.add(stoneHit(ctx, 46, 0.4), { gain: 0.6, send: 0.25 });
    return inStone(m, 'chamber', 2.0);
  },
  'impact.arcane': (ctx) => {
    const m = stage(ctx, 1.0);
    m.add(stoneHit(ctx, 76, 0.28), { gain: 0.62, send: 0.25 });
    for (const [f, g, p] of [[hz('D5'), 0.5, -0.2], [hz('A5'), 0.38, 0.25], [hz('B5'), 0.24, 0]] as const) m.add(bell(ctx, f, 0.6, 0.65), { gain: g, pan: p, send: 0.55 });
    m.add(flange(ctx, swish(ctx, 0.5, 5200, 700, { peak: 0.1 }), { rate: 2.4, depth: 0.003, base: 0.001, feedback: 0.65 }), { gain: 0.46, send: 0.35 });
    m.addStereo(motes(ctx, notes('D6', 'E6', 'A6', 'B6'), 14, 0.4, { fall: true, grain: 0.1 }), { at: 0.04, gain: 0.2, send: 0.5 });
    return inStone(m, 'chamber', 1.6);
  },
  'impact.shadow': (ctx) => {
    const m = stage(ctx, 1.0);
    m.add(stoneHit(ctx, 36, 0.6), { gain: 0.95, send: 0.35 });
    m.add(mul(gloom(ctx, hz('Bb1'), 0.7), perc(ctx, 0.006, 0.66, 0.7)), { gain: 0.6, send: 0.35 });
    m.add(swish(ctx, 0.5, 1900, 150, { peak: 0.14, q: 2.6 }), { gain: 0.55, send: 0.45 });
    m.addStereo(choir(ctx, notes('Bb2', 'E3'), 0.66, { vowel: 'oh', attack: 0.02, release: 0.45 }), { gain: 0.4, send: 0.45 });
    return inStone(m, 'chamber', 1.8);
  },
  'impact.nature': (ctx) => {
    const m = stage(ctx, 1.0);
    m.add(drum(ctx, 54, 0.55), { gain: 0.9, send: 0.3 });
    // Timber splintering and thorns lashing.
    for (let k = 0; k < 9; k++) m.add(wood(ctx, 130 + ctx.rand() * 520, 0.05 + ctx.rand() * 0.07), { at: ctx.rand() * 0.16, gain: 0.3 + ctx.rand() * 0.3, pan: ctx.rand() * 1.2 - 0.6, send: 0.3 });
    m.add(vellum(ctx, 0.5, 5400, 1500, 140), { at: 0.02, gain: 0.5, send: 0.3 });
    m.add(harp(ctx, hz('D3'), 0.6, 0.8), { gain: 0.4, send: 0.4 });
    return inStone(m, 'chamber', 1.8);
  },
  'impact.radiant': (ctx) => {
    const m = stage(ctx, 1.0);
    m.add(stoneHit(ctx, 70, 0.3), { gain: 0.7, send: 0.25 });
    m.add(greatBell(ctx, hz('D5'), 0.8), { gain: 0.45, send: 0.55 });
    m.add(bell(ctx, hz('A5'), 0.6, 0.6), { at: 0.012, gain: 0.34, pan: -0.25, send: 0.6 });
    m.add(bell(ctx, hz('F#6'), 0.5, 0.45), { at: 0.024, gain: 0.24, pan: 0.25, send: 0.6 });
    m.addStereo(choir(ctx, notes('D4', 'F#4', 'A4'), 0.66, { vowel: 'ah', attack: 0.015, release: 0.5 }), { gain: 0.4, send: 0.55 });
    m.add(mul(hp(ctx, noise(ctx, 0.16), 3400), perc(ctx, 0.001, 0.16, 0.16)), { gain: 0.35, send: 0.4 });
    return inStone(m, 'chamber', 1.6);
  },
  'impact.force': (ctx) => {
    const m = stage(ctx, 1.0);
    m.add(stoneHit(ctx, 42, 0.65), { gain: 1, send: 0.35 });
    m.add(steel(ctx, 170, 0.55), { gain: 0.5, send: 0.4 });
    m.add(steel(ctx, 515, 0.3), { at: 0.012, gain: 0.25, pan: 0.2, send: 0.35 });
    m.add(mul(lp(ctx, noise(ctx, 0.3, 'pink'), 2400), perc(ctx, 0.001, 0.3, 0.3)), { gain: 0.65, send: 0.25 });
    return inStone(m, 'chamber', 2.1);
  },

  // ---- mana ----------------------------------------------------------------------------------------------------------------------------
  'mana.W': (ctx) => {
    const m = stage(ctx, 0.4);
    const s = lift(ctx, [0, 2]);
    m.add(bell(ctx, semi(hz('F5'), s), 0.2, 0.4), { gain: 0.48, pan: -0.15, send: 0.45 });
    m.add(bell(ctx, semi(hz('C6'), s), 0.3, 0.4), { at: 0.062, gain: 0.55, pan: 0.15, send: 0.5 });
    return inStone(m, 'nook', 1.3);
  },
  'mana.U': (ctx) => {
    const m = stage(ctx, 0.4);
    const s = lift(ctx, [0, 3]);
    // Three drops into a still pool.
    ['A4', 'E5', 'B5'].forEach((n, i) => {
      const f = semi(hz(n), s);
      m.add(mul(osc(ctx, 'sine', glide(f * 0.78, f, 0.035), 0.16), perc(ctx, 0.003, 0.16, 0.16)), { at: i * 0.056, gain: 0.46 + i * 0.05, pan: (i - 1) * 0.28, send: 0.45 });
      m.add(celesta(ctx, f * 2, 0.1), { at: i * 0.056 + 0.01, gain: 0.12, send: 0.55 });
    });
    return inStone(m, 'nook', 1.25);
  },
  'mana.B': (ctx) => {
    const m = stage(ctx, 0.4);
    const s = lift(ctx, [0, -2]);
    m.addStereo(choir(ctx, [semi(hz('E3'), s)], 0.2, { vowel: 'oo', attack: 0.015, release: 0.1 }), { gain: 0.55, send: 0.4 });
    m.addStereo(choir(ctx, [semi(hz('B2'), s)], 0.28, { vowel: 'oh', attack: 0.015, release: 0.16 }), { at: 0.075, gain: 0.62, send: 0.4 });
    m.add(lute(ctx, semi(hz('E2'), s), 0.26), { gain: 0.4, send: 0.3 });
    return inStone(m, 'nook', 1.4);
  },
  'mana.R': (ctx) => {
    const m = stage(ctx, 0.4);
    const s = lift(ctx, [0, 2]);
    m.add(mul(fire(ctx, 0.16, 90), perc(ctx, 0.002, 0.15, 0.16)), { gain: 0.5, send: 0.2 });
    m.add(horn(ctx, semi(hz('A4'), s), 0.13, { attack: 0.012, bright: 0.8 }), { at: 0.012, gain: 0.36, send: 0.35 });
    m.add(horn(ctx, semi(hz('D5'), s), 0.24, { attack: 0.012, bright: 0.8 }), { at: 0.074, gain: 0.42, send: 0.4 });
    return inStone(m, 'nook', 1.45);
  },
  'mana.G': (ctx) => {
    const m = stage(ctx, 0.4);
    const s = lift(ctx, [0, 2]);
    m.add(lute(ctx, semi(hz('G3'), s), 0.24), { gain: 0.55, pan: -0.15, send: 0.35 });
    m.add(harp(ctx, semi(hz('D4'), s), 0.3), { at: 0.068, gain: 0.62, pan: 0.15, send: 0.45 });
    m.add(wood(ctx, semi(hz('G4'), s), 0.06), { gain: 0.24 });
    return inStone(m, 'nook', 1.35);
  },
  'mana.C': (ctx) => {
    const m = stage(ctx, 0.4);
    const s = lift(ctx, [0, 5]);
    m.add(glass(ctx, semi(hz('D5'), s), 0.2), { gain: 0.5, pan: -0.15, send: 0.4 });
    m.add(glass(ctx, semi(hz('A5'), s), 0.28), { at: 0.066, gain: 0.55, pan: 0.15, send: 0.45 });
    return inStone(m, 'nook', 1.3);
  },

  // ---- spells on their way ------------------------------------------------------------------------------------------------------------
  'spell.resolve': (ctx) => {
    const m = stage(ctx, 0.55);
    ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => {
      m.add(harp(ctx, hz(n), 0.3, 0.65), { at: i * 0.052, gain: 0.4 + i * 0.04, pan: (i - 1.5) * 0.22, send: 0.4 });
      m.add(celesta(ctx, hz(n) * 2, 0.2), { at: i * 0.052, gain: 0.12, send: 0.5 });
    });
    m.add(bell(ctx, hz('G5'), 0.34, 0.4), { at: 0.16, gain: 0.34, send: 0.5 });
    return inStone(m, 'nook', 1.3);
  },
  'spell.bolt': (ctx) => {
    const m = stage(ctx, 0.55);
    const s = lift(ctx, [0, 3]);
    m.add(swish(ctx, 0.46, semi(500, s), semi(3800, s), { peak: 0.66 }), { gain: 0.6, send: 0.25 });
    m.add(swell(ctx, semi(hz('D6'), s), 0.3), { gain: 0.24, send: 0.4 });
    m.add(mul(fire(ctx, 0.2, 90), perc(ctx, 0.01, 0.19, 0.2)), { at: 0.27, gain: 0.34, send: 0.25 });
    m.add(celesta(ctx, semi(hz('A6'), s), 0.18), { at: 0.3, gain: 0.26, send: 0.45 });
    return inStone(m, 'nook', 1.35);
  },
  'spell.touch': (ctx) => {
    const m = stage(ctx, 0.6);
    ([['F4', 0, 0.3, -0.2], ['C5', 0.06, 0.32, 0], ['A5', 0.12, 0.42, 0.2]] as const).forEach(([n, at, d, pan]) => m.add(harp(ctx, hz(n), d), { at, gain: 0.44, pan, send: 0.45 }));
    m.add(bell(ctx, hz('F5'), 0.4, 0.35), { at: 0.14, gain: 0.3, send: 0.55 });
    return inStone(m, 'nook', 1.3);
  },
  'spell.countered': (ctx) => {
    const m = stage(ctx, 1.0);
    // A mirror ward rings, refuses and breaks.
    m.add(steel(ctx, 640, 0.55), { gain: 0.66, send: 0.4 });
    m.add(horn(ctx, hz('Ab3'), 0.34, { attack: 0.008, bright: 0.65 }), { at: 0.03, gain: 0.26, pan: -0.2, send: 0.3 });
    m.add(horn(ctx, hz('D3'), 0.36, { attack: 0.008, bright: 0.65 }), { at: 0.03, gain: 0.28, pan: 0.2, send: 0.3 });
    for (let k = 0; k < 11; k++) m.add(glass(ctx, 4600 - k * 290 + ctx.rand() * 300, 0.12 + ctx.rand() * 0.12), { at: 0.1 + k * 0.052 + ctx.rand() * 0.02, gain: 0.24 - k * 0.012, pan: ctx.rand() * 1.6 - 0.8, send: 0.4 });
    m.add(stoneHit(ctx, 55, 0.34), { gain: 0.65, send: 0.25 });
    return inStone(m, 'chamber', 1.7);
  },
  'spell.copied': (ctx) => {
    const m = stage(ctx, 0.8);
    // One phrase, then its reflection answering from the other side.
    for (const [offset, gain, pan] of [[0, 0.5, -0.5], [0.19, 0.36, 0.5]] as const)
      ['D5', 'A5', 'E6'].forEach((n, i) => {
        m.add(celesta(ctx, hz(n), 0.3), { at: offset + i * 0.055, gain, pan, send: 0.45 });
        m.add(harp(ctx, hz(n) / 2, 0.24), { at: offset + i * 0.055, gain: gain * 0.6, pan, send: 0.35 });
      });
    m.add(flange(ctx, swish(ctx, 0.5, 900, 3200), { rate: 3, depth: 0.0025, base: 0.001, feedback: 0.6 }), { gain: 0.2, send: 0.35 });
    return inStone(m, 'chamber', 1.35);
  },
  'ability.activated': (ctx) => {
    const m = stage(ctx, 0.45);
    m.add(swish(ctx, 0.2, 600, 2600, { peak: 0.8 }), { gain: 0.36, send: 0.2 });
    m.add(glass(ctx, hz('A5'), 0.24), { at: 0.1, gain: 0.46, pan: -0.15, send: 0.45 });
    m.add(glass(ctx, hz('D6'), 0.26), { at: 0.15, gain: 0.38, pan: 0.15, send: 0.45 });
    m.add(harp(ctx, hz('D4'), 0.26), { at: 0.1, gain: 0.34, send: 0.35 });
    return inStone(m, 'nook', 1.3);
  },
  'ability.triggered': (ctx) => {
    const m = stage(ctx, 0.55);
    // A gilt sigil waking on its own: three bright bells.
    ['E5', 'B5', 'G#6'].forEach((n, i) => m.add(bell(ctx, hz(n), 0.34, 0.5), { at: i * 0.062, gain: 0.44 - i * 0.06, pan: (i - 1) * 0.3, send: 0.5 }));
    m.add(harp(ctx, hz('E4'), 0.3), { gain: 0.34, send: 0.35 });
    return inStone(m, 'nook', 1.3);
  },
};
