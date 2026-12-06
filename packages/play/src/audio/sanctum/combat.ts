/** Arcane Sanctum: steel and shields, blows that land, and the rise and fall of life, counters and strength. */
import { Mix, env, glide, hp, lp, mul, noise, osc, perc, type Ctx } from '../dsp';
import type { Recipe, SoundId } from '../catalog';
import { bell, celesta, choir, drum, gloom, harp, horn, hz, inStone, lift, lute, motes, semi, snap, steel, stoneHit, swish, vellum, wood } from './shared';

const stage = (ctx: Ctx, maxDur: number) => new Mix(ctx, maxDur - 0.004);
const notes = (...names: string[]) => names.map(hz);

/** A blow of the given weight (0 light, 1 medium, 2 heavy): the thud of the body, the crack on top and, when heavy, ringing armor. */
function blow(ctx: Ctx, m: Mix, weight: 0 | 1 | 2): void {
  const s = lift(ctx, [0, 2, -2]);
  m.add(stoneHit(ctx, semi([112, 74, 46][weight]!, s), [0.16, 0.32, 0.62][weight]!), { gain: [0.62, 0.82, 1][weight]!, send: 0.18 + weight * 0.08 });
  m.add(snap(ctx, semi([2700, 2100, 1500][weight]!, s), 0.03 + weight * 0.012), { gain: [0.62, 0.62, 0.55][weight]!, send: 0.2 });
  m.add(wood(ctx, semi([300, 220, 150][weight]!, s), 0.07 + weight * 0.03), { gain: 0.36, send: 0.2 });
  if (weight >= 1) m.add(mul(lp(ctx, noise(ctx, 0.2 + weight * 0.12, 'pink'), glide(3600, 400, 0.2 + weight * 0.1)), perc(ctx, 0.001, 0.2 + weight * 0.12)), { gain: 0.5, send: 0.25 });
  if (weight === 2) {
    m.add(drum(ctx, 50, 0.7), { gain: 0.75, send: 0.35 });
    m.add(steel(ctx, semi(235, s), 0.5), { gain: 0.3, send: 0.4 });
    for (let k = 0; k < 6; k++) m.add(wood(ctx, 180 + ctx.rand() * 500, 0.07), { at: 0.04 + ctx.rand() * 0.18, gain: 0.2, pan: ctx.rand() * 1.4 - 0.7, send: 0.3 });
  }
}

export const SANCTUM_COMBAT_SOUNDS: Partial<Record<SoundId, Recipe>> = {
  'combat.attack': (ctx) => {
    const m = stage(ctx, 1.1);
    // War drums, blades drawn together and the horn that sends them forward.
    [0, 0.14, 0.28].forEach((at, i) => m.add(drum(ctx, 68 + i * 4, 0.42), { at, gain: 0.55 + i * 0.12, send: 0.28 }));
    m.add(swish(ctx, 0.3, 900, 5200, { peak: 0.85, q: 2 }), { at: 0.02, gain: 0.3, send: 0.25 });
    m.add(steel(ctx, 880, 0.55), { at: 0.28, gain: 0.34, pan: -0.25, send: 0.4 });
    m.add(horn(ctx, hz('D4'), 0.5, { attack: 0.03, bright: 0.8 }), { at: 0.28, gain: 0.34, pan: -0.1, send: 0.4 });
    m.add(horn(ctx, hz('A4'), 0.5, { attack: 0.035, bright: 0.8 }), { at: 0.28, gain: 0.28, pan: 0.15, send: 0.4 });
    m.add(horn(ctx, hz('D3'), 0.55, { attack: 0.03, bright: 0.35 }), { at: 0.28, gain: 0.24, send: 0.3 });
    return inStone(m, 'chamber', 1.7);
  },
  'combat.block': (ctx) => {
    const m = stage(ctx, 0.8);
    // Shields locking: a deep boss struck, iron rims closing.
    m.add(stoneHit(ctx, 64, 0.4), { gain: 0.8, send: 0.25 });
    m.add(steel(ctx, 196, 0.5), { gain: 0.55, send: 0.35 });
    m.add(steel(ctx, 294, 0.36), { at: 0.055, gain: 0.34, pan: 0.3, send: 0.35 });
    m.add(wood(ctx, 168, 0.14), { gain: 0.6, send: 0.2 });
    m.add(wood(ctx, 214, 0.12), { at: 0.055, gain: 0.36, pan: -0.3, send: 0.2 });
    return inStone(m, 'chamber', 1.65);
  },
  'combat.arm': (ctx) => {
    const m = stage(ctx, 0.16);
    m.add(swish(ctx, 0.07, 2200, 6800, { peak: 0.8, q: 2 }), { gain: 0.44 });
    m.add(steel(ctx, hz('A5'), 0.1), { at: 0.04, gain: 0.42, send: 0.25 });
    return inStone(m, 'nook', 1.45);
  },
  'combat.assign': (ctx) => {
    const m = stage(ctx, 0.16);
    m.add(wood(ctx, hz('D4'), 0.08), { gain: 0.62, send: 0.2 });
    m.add(steel(ctx, hz('D5'), 0.1), { at: 0.034, gain: 0.3, send: 0.25 });
    return inStone(m, 'nook', 1.45);
  },
  'combat.swing': (ctx) => {
    const m = stage(ctx, 0.5);
    const s = lift(ctx, [0, 3, -3]);
    m.add(swish(ctx, 0.36, semi(300, s), semi(2600, s), { peak: 0.74, q: 1.6 }), { gain: 0.8, send: 0.2 });
    m.add(vellum(ctx, 0.3, semi(1200, s), semi(3600, s), 40), { at: 0.04, gain: 0.2 });
    m.add(steel(ctx, semi(1240, s), 0.14), { at: 0.27, gain: 0.14, send: 0.3 });
    return inStone(m, 'nook', 1.35);
  },
  'hit.light': (ctx) => {
    const m = stage(ctx, 0.5);
    blow(ctx, m, 0);
    return inStone(m, 'chamber', 1.9);
  },
  'hit.medium': (ctx) => {
    const m = stage(ctx, 0.65);
    blow(ctx, m, 1);
    return inStone(m, 'chamber', 2.1);
  },
  'hit.heavy': (ctx) => {
    const m = stage(ctx, 1.0);
    blow(ctx, m, 2);
    return inStone(m, 'chamber', 2.5);
  },
  'hit.player': (ctx) => {
    const m = stage(ctx, 0.85);
    blow(ctx, m, 1);
    const s = lift(ctx, [0, -1]);
    // The warlock's own ward takes it: a low gong and a pained choir note.
    m.add(bell(ctx, semi(hz('D3'), s), 0.6, 0.55), { at: 0.015, gain: 0.46, send: 0.45 });
    m.addStereo(choir(ctx, [semi(hz('A2'), s), semi(hz('Eb3'), s)], 0.46, { vowel: 'oh', attack: 0.01, release: 0.34 }), { at: 0.02, gain: 0.34, send: 0.4 });
    return inStone(m, 'chamber', 2.1);
  },
  'life.gain': (ctx) => {
    const m = stage(ctx, 1.0);
    ['D5', 'F#5', 'A5', 'B5', 'D6', 'F#6'].forEach((n, i) => m.add(harp(ctx, hz(n), 0.5), { at: i * 0.062, gain: 0.32 + i * 0.025, pan: -0.45 + i * 0.18, send: 0.45 }));
    m.addStereo(choir(ctx, notes('D4', 'A4'), 0.85, { vowel: 'ah', attack: 0.3 }), { at: 0.05, gain: 0.3, send: 0.55 });
    m.addStereo(motes(ctx, notes('A5', 'D6', 'F#6', 'A6'), 14, 0.5, { rise: true, grain: 0.12 }), { at: 0.2, gain: 0.18, send: 0.5 });
    return inStone(m, 'chamber', 1.3);
  },
  'life.loss': (ctx) => {
    const m = stage(ctx, 0.9);
    ['D5', 'Bb4', 'F4', 'D4'].forEach((n, i) => m.add(lute(ctx, hz(n), 0.4), { at: i * 0.09, gain: 0.4, pan: 0.4 - i * 0.26, send: 0.4 }));
    m.add(mul(gloom(ctx, hz('D2'), 0.7), env(ctx, [[0, 0], [0.2, 1], [0.7, 0]], 0.7)), { at: 0.05, gain: 0.45, send: 0.3 });
    m.add(swish(ctx, 0.6, 2200, 260, { peak: 0.3, q: 2 }), { gain: 0.26, send: 0.4 });
    return inStone(m, 'chamber', 1.5);
  },
  'counter.up': (ctx) => {
    const m = stage(ctx, 0.42);
    ['G4', 'B4', 'D5', 'G5'].forEach((n, i) => m.add(celesta(ctx, hz(n) * 2, 0.2), { at: i * 0.052, gain: 0.34 + i * 0.05, pan: (i - 1.5) * 0.2, send: 0.4 }));
    m.add(wood(ctx, hz('G4'), 0.07), { gain: 0.34, send: 0.2 });
    m.add(harp(ctx, hz('G4'), 0.26), { at: 0.15, gain: 0.36, send: 0.4 });
    return inStone(m, 'nook', 1.35);
  },
  'counter.down': (ctx) => {
    const m = stage(ctx, 0.42);
    ['Eb5', 'C5', 'A4', 'Eb4'].forEach((n, i) => m.add(lute(ctx, hz(n), 0.2), { at: i * 0.052, gain: 0.46, pan: (1.5 - i) * 0.2, send: 0.35 }));
    m.add(wood(ctx, 150, 0.1), { at: 0.15, gain: 0.42, send: 0.25 });
    return inStone(m, 'nook', 1.4);
  },
  'stat.up': (ctx) => {
    const m = stage(ctx, 0.42);
    m.add(horn(ctx, hz('D4'), 0.14, { attack: 0.015, bright: 0.6 }), { gain: 0.36, send: 0.3 });
    m.add(horn(ctx, hz('A4'), 0.26, { attack: 0.015, bright: 0.75 }), { at: 0.1, gain: 0.42, send: 0.35 });
    m.add(bell(ctx, hz('D6'), 0.28, 0.4), { at: 0.11, gain: 0.26, send: 0.45 });
    m.add(swish(ctx, 0.2, 500, 3000, { peak: 0.85 }), { gain: 0.22 });
    return inStone(m, 'nook', 1.45);
  },
  'stat.down': (ctx) => {
    const m = stage(ctx, 0.42);
    m.add(horn(ctx, hz('Ab3'), 0.14, { attack: 0.018, bright: 0.25 }), { gain: 0.42, send: 0.3 });
    m.add(horn(ctx, hz('D3'), 0.28, { attack: 0.018, bright: 0.15 }), { at: 0.1, gain: 0.5, send: 0.35 });
    m.add(swish(ctx, 0.28, 2000, 320, { peak: 0.25 }), { gain: 0.22 });
    return inStone(m, 'nook', 1.45);
  },
  'damage.prevented': (ctx) => {
    const m = stage(ctx, 0.65);
    // The blow glances off a ward and rings away.
    m.add(steel(ctx, 1180, 0.34), { gain: 0.5, pan: -0.2, send: 0.4 });
    m.add(mul(osc(ctx, 'sine', glide(2100, 3900, 0.2), 0.34), perc(ctx, 0.002, 0.32, 0.34)), { at: 0.02, gain: 0.18, pan: 0.45, send: 0.5 });
    m.add(bell(ctx, hz('A5'), 0.48, 0.55), { at: 0.015, gain: 0.46, pan: 0.15, send: 0.5 });
    m.add(mul(hp(ctx, noise(ctx, 0.05), 3200), perc(ctx, 0.0004, 0.05, 0.05)), { gain: 0.5, send: 0.3 });
    m.add(stoneHit(ctx, 96, 0.16), { gain: 0.45, send: 0.15 });
    return inStone(m, 'chamber', 1.5);
  },
};
