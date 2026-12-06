/** Arcane Sanctum: cards on the leather of the spell table, passing between zones, changing and being aimed at. */
import { Mix, comb, env, glide, hp, lp, mul, noise, perc, flange, type Ctx } from '../dsp';
import type { Recipe, SoundId } from '../catalog';
import { bell, celesta, choir, drum, fire, glass, gloom, harp, horn, hz, inStone, lift, lute, motes, semi, snap, steel, stoneHit, swell, swish, vellum, wood } from './shared';

const stage = (ctx: Ctx, maxDur: number) => new Mix(ctx, maxDur - 0.004);
const notes = (...names: string[]) => names.map(hz);

export const SANCTUM_CARD_SOUNDS: Partial<Record<SoundId, Recipe>> = {
  'card.draw': (ctx) => {
    const m = stage(ctx, 0.32);
    const s = lift(ctx, [0, 2, -2]);
    m.add(vellum(ctx, 0.15, semi(1700, s), semi(5200, s), 150), { gain: 0.62, send: 0.1 });
    m.add(snap(ctx, semi(2800, s), 0.024), { at: 0.115, gain: 0.46, send: 0.15 });
    m.add(harp(ctx, semi(hz('D5'), s), 0.16), { at: 0.1, gain: 0.2, send: 0.35 });
    return inStone(m, 'nook', 1.35);
  },
  'card.land': (ctx) => {
    const m = stage(ctx, 0.65);
    // The land settles into the table and its ground wakes.
    m.add(snap(ctx, 1700, 0.035), { gain: 0.55, send: 0.15 });
    m.add(stoneHit(ctx, 60, 0.36), { gain: 0.85, send: 0.2 });
    m.add(lute(ctx, hz('D3'), 0.44), { at: 0.02, gain: 0.46, pan: -0.15, send: 0.35 });
    m.add(harp(ctx, hz('A3'), 0.46), { at: 0.085, gain: 0.46, pan: 0.15, send: 0.4 });
    m.add(bell(ctx, hz('D5'), 0.42, 0.3), { at: 0.13, gain: 0.2, send: 0.5 });
    return inStone(m, 'chamber', 1.65);
  },
  'card.enter': (ctx) => {
    const m = stage(ctx, 0.75);
    m.add(snap(ctx, 2100, 0.035), { gain: 0.5, send: 0.15 });
    m.add(stoneHit(ctx, 72, 0.34), { gain: 0.82, send: 0.2 });
    m.add(drum(ctx, 92, 0.3), { gain: 0.45, send: 0.2 });
    ['D4', 'A4', 'D5'].forEach((n, i) => m.add(harp(ctx, hz(n), 0.5, 0.65), { at: 0.03 + i * 0.045, gain: 0.34, pan: (i - 1) * 0.3, send: 0.45 }));
    m.addStereo(motes(ctx, notes('A5', 'D6', 'E6'), 7, 0.28, { grain: 0.1 }), { at: 0.08, gain: 0.14, send: 0.5 });
    return inStone(m, 'chamber', 1.65);
  },
  'card.enterHeavy': (ctx) => {
    const m = stage(ctx, 1.2);
    // Something huge arrives: the floor takes its weight and dust falls from the vault.
    m.add(stoneHit(ctx, 40, 0.85), { gain: 1, send: 0.35 });
    m.add(drum(ctx, 48, 0.85), { gain: 0.85, send: 0.4 });
    m.add(mul(lp(ctx, noise(ctx, 0.8, 'brown'), glide(1400, 160, 0.7)), perc(ctx, 0.002, 0.75, 0.8)), { gain: 0.65, send: 0.35 });
    for (let k = 0; k < 11; k++) m.add(wood(ctx, 110 + ctx.rand() * 330, 0.05 + ctx.rand() * 0.06), { at: 0.05 + ctx.rand() * 0.4, gain: 0.16 + ctx.rand() * 0.14, pan: ctx.rand() * 1.6 - 0.8, send: 0.35 });
    m.add(horn(ctx, hz('D2'), 0.85, { attack: 0.02, bright: 0.35 }), { at: 0.03, gain: 0.3, send: 0.4 });
    m.add(horn(ctx, hz('A2'), 0.8, { attack: 0.03, bright: 0.35 }), { at: 0.05, gain: 0.22, send: 0.4 });
    return inStone(m, 'chamber', 2.5);
  },
  'card.token': (ctx) => {
    const m = stage(ctx, 0.65);
    m.addStereo(motes(ctx, notes('D5', 'F#5', 'A5', 'D6'), 14, 0.26, { rise: true, grain: 0.09 }), { gain: 0.4, send: 0.45 });
    m.add(swish(ctx, 0.28, 700, 3800, { peak: 0.9 }), { gain: 0.26, send: 0.25 });
    m.add(bell(ctx, hz('A5'), 0.36, 0.4), { at: 0.26, gain: 0.44, send: 0.5 });
    m.add(wood(ctx, 260, 0.09), { at: 0.26, gain: 0.42, send: 0.2 });
    m.add(stoneHit(ctx, 104, 0.18), { at: 0.26, gain: 0.4 });
    return inStone(m, 'chamber', 1.4);
  },
  'card.destroy': (ctx) => {
    const m = stage(ctx, 1.05);
    const s = lift(ctx, [0, -2]);
    const hit = 0.32;
    // It strains, cracks like a struck tablet and bursts into shards.
    m.add(mul(comb(ctx, noise(ctx, hit, 'brown'), glide(110, 240, hit), 0.9, 0.35), env(ctx, [[0, 0], [hit * 0.92, 1], [hit, 0]], hit)), { gain: 0.22, send: 0.2 });
    m.add(swell(ctx, semi(hz('D5'), s), hit), { gain: 0.2, send: 0.3 });
    m.add(mul(hp(ctx, noise(ctx, 0.07), 1700), perc(ctx, 0.0004, 0.07, 0.07)), { at: hit, gain: 0.9, send: 0.35 });
    m.add(stoneHit(ctx, semi(54, s), 0.5), { at: hit, gain: 0.95, send: 0.3 });
    for (let k = 0; k < 15; k++) m.add(glass(ctx, semi(900 + ctx.rand() * 3400, s), 0.09 + ctx.rand() * 0.16), { at: hit + 0.01 + ctx.rand() * 0.34, gain: 0.12 + ctx.rand() * 0.12, pan: ctx.rand() * 1.8 - 0.9, send: 0.35 });
    for (let k = 0; k < 8; k++) m.add(wood(ctx, 220 + ctx.rand() * 700, 0.05), { at: hit + ctx.rand() * 0.3, gain: 0.22, pan: ctx.rand() * 1.6 - 0.8, send: 0.3 });
    return inStone(m, 'chamber', 1.9);
  },
  'card.sacrifice': (ctx) => {
    const m = stage(ctx, 0.85);
    const hit = 0.62;
    m.add(mul(gloom(ctx, hz('D2'), hit + 0.2), env(ctx, [[0, 0], [hit, 1], [hit + 0.2, 0]], hit + 0.2)), { gain: 0.5, send: 0.3 });
    m.addStereo(choir(ctx, notes('D3', 'Ab3'), hit + 0.16, { vowel: 'oo', attack: 0.4, release: 0.18 }), { gain: 0.44, send: 0.45 });
    m.add(flange(ctx, swish(ctx, hit, 2800, 240, { peak: 0.75, q: 2.4 }), { rate: 3.2, depth: 0.004, base: 0.0012, feedback: 0.65 }), { gain: 0.4, send: 0.3 });
    m.add(stoneHit(ctx, 38, 0.22), { at: hit, gain: 0.85, send: 0.25 });
    m.add(mul(fire(ctx, 0.2, 80), perc(ctx, 0.003, 0.19, 0.2)), { at: hit, gain: 0.4, send: 0.3 });
    return inStone(m, 'chamber', 1.55);
  },
  'card.exile': (ctx) => {
    const m = stage(ctx, 0.85);
    const hit = 0.5;
    // Light drawn to a point, and a single clear note after it is gone.
    m.add(swell(ctx, hz('A5'), hit), { gain: 0.42, send: 0.4 });
    m.add(swell(ctx, hz('E6'), hit), { gain: 0.2, send: 0.4 });
    m.add(swish(ctx, hit, 400, 6800, { peak: 0.97, q: 1.8 }), { gain: 0.46, send: 0.25 });
    m.add(glass(ctx, hz('A6'), 0.32), { at: hit, gain: 0.52, send: 0.6 });
    m.add(stoneHit(ctx, 100, 0.2), { at: hit, gain: 0.5, send: 0.25 });
    return inStone(m, 'chamber', 1.4);
  },
  'card.bounce': (ctx) => {
    const m = stage(ctx, 0.55);
    const hit = 0.295;
    m.add(vellum(ctx, hit + 0.04, 900, 5200, 90), { gain: 0.5, send: 0.2 });
    ['A4', 'D5', 'A5'].forEach((n, i) => m.add(harp(ctx, hz(n), 0.22), { at: 0.1 + i * 0.07, gain: 0.34 + i * 0.05, pan: -0.3 + i * 0.3, send: 0.4 }));
    m.add(snap(ctx, 2500, 0.03), { at: hit, gain: 0.5, send: 0.2 });
    return inStone(m, 'nook', 1.35);
  },
  'card.toGraveyard': (ctx) => {
    const m = stage(ctx, 0.42);
    m.add(vellum(ctx, 0.32, 3600, 800, 60), { gain: 0.55, send: 0.15 });
    m.add(wood(ctx, 140, 0.08), { at: 0.33, gain: 0.55, send: 0.3 });
    m.add(lute(ctx, hz('D3'), 0.09), { at: 0.33, gain: 0.26, send: 0.35 });
    return inStone(m, 'nook', 1.35);
  },
  'card.toLibrary': (ctx) => {
    const m = stage(ctx, 0.42);
    m.add(vellum(ctx, 0.3, 1300, 3600, 110), { gain: 0.52, send: 0.15 });
    m.add(snap(ctx, 1700, 0.03), { at: 0.335, gain: 0.55, send: 0.2 });
    m.add(wood(ctx, 230, 0.07), { at: 0.34, gain: 0.36, send: 0.25 });
    return inStone(m, 'nook', 1.35);
  },
  'card.tap': (ctx) => {
    const m = stage(ctx, 0.12);
    const s = lift(ctx, [0, 2, -2]);
    m.add(snap(ctx, semi(2300, s), 0.028), { gain: 0.56, send: 0.12 });
    m.add(wood(ctx, semi(330, s), 0.07), { at: 0.012, gain: 0.55, send: 0.18 });
    return inStone(m, 'nook', 1.45);
  },
  'card.untap': (ctx) => {
    const m = stage(ctx, 0.42);
    m.add(vellum(ctx, 0.3, 1100, 3800, 90), { gain: 0.34, send: 0.15 });
    ['D4', 'F#4', 'A4', 'D5'].forEach((n, i) => {
      m.add(wood(ctx, hz(n), 0.07), { at: i * 0.055, gain: 0.34 + i * 0.05, pan: -0.45 + i * 0.3, send: 0.25 });
      m.add(harp(ctx, hz(n) * 2, 0.16), { at: i * 0.055, gain: 0.16, pan: -0.45 + i * 0.3, send: 0.35 });
    });
    return inStone(m, 'nook', 1.35);
  },
  'card.flip': (ctx) => {
    const m = stage(ctx, 0.65);
    m.add(vellum(ctx, 0.18, 1500, 4600, 80), { gain: 0.5, send: 0.2 });
    m.add(snap(ctx, 2400, 0.03), { at: 0.18, gain: 0.55, send: 0.3 });
    m.add(bell(ctx, hz('E5'), 0.42, 0.65), { at: 0.18, gain: 0.46, pan: -0.15, send: 0.5 });
    m.add(bell(ctx, hz('B5'), 0.36, 0.5), { at: 0.21, gain: 0.3, pan: 0.2, send: 0.5 });
    m.add(mul(fire(ctx, 0.2, 90), perc(ctx, 0.003, 0.19, 0.2)), { at: 0.18, gain: 0.26, send: 0.3 });
    return inStone(m, 'chamber', 1.4);
  },
  'card.attach': (ctx) => {
    const m = stage(ctx, 0.42);
    // A buckle drawn tight and sealed.
    m.add(swish(ctx, 0.13, 600, 2400, { peak: 0.9 }), { gain: 0.3 });
    m.add(steel(ctx, 520, 0.24), { at: 0.12, gain: 0.46, send: 0.35 });
    m.add(wood(ctx, 250, 0.08), { at: 0.12, gain: 0.48, send: 0.2 });
    m.add(bell(ctx, hz('D5'), 0.26, 0.35), { at: 0.16, gain: 0.3, send: 0.45 });
    return inStone(m, 'nook', 1.45);
  },
  'card.control': (ctx) => {
    const m = stage(ctx, 0.75);
    m.add(flange(ctx, swish(ctx, 0.48, 400, 3000, { peak: 0.6 }), { rate: 2.6, depth: 0.0045, base: 0.0012, feedback: 0.72 }), { gain: 0.46, send: 0.3 });
    ['D4', 'Ab4', 'A4', 'D5'].forEach((n, i) => m.add(lute(ctx, hz(n), 0.26), { at: 0.08 + i * 0.075, gain: 0.34, pan: -0.6 + i * 0.4, send: 0.4 }));
    m.add(steel(ctx, 430, 0.3), { at: 0.4, gain: 0.3, send: 0.35 });
    m.add(stoneHit(ctx, 82, 0.22), { at: 0.4, gain: 0.5, send: 0.2 });
    return inStone(m, 'chamber', 1.45);
  },
  'card.phase': (ctx) => {
    const m = stage(ctx, 0.65);
    // Flickering out between worlds.
    [0, 0.09, 0.18, 0.29, 0.42].forEach((at, i) => m.add(glass(ctx, hz(['B5', 'A5', 'F#5', 'E5', 'D5'][i]!), 0.17), { at, gain: 0.4 - i * 0.05, pan: i % 2 ? 0.55 : -0.55, send: 0.55 }));
    m.add(flange(ctx, swish(ctx, 0.55, 2600, 700, { peak: 0.35, q: 2 }), { rate: 6, depth: 0.003, base: 0.001, feedback: 0.7 }), { gain: 0.34, send: 0.4 });
    return inStone(m, 'chamber', 1.3);
  },
  'card.reveal': (ctx) => {
    const m = stage(ctx, 0.65);
    m.add(vellum(ctx, 0.16, 1800, 5000, 90), { gain: 0.36, send: 0.2 });
    ['D5', 'A5', 'E6'].forEach((n, i) => m.add(celesta(ctx, hz(n), 0.4), { at: 0.1 + i * 0.07, gain: 0.4, pan: (i - 1) * 0.35, send: 0.5 }));
    m.add(harp(ctx, hz('D4'), 0.4), { at: 0.1, gain: 0.28, send: 0.4 });
    return inStone(m, 'chamber', 1.3);
  },
  'card.search': (ctx) => {
    const m = stage(ctx, 0.85);
    // Leafing quickly through a library until the page is found.
    for (let i = 0; i < 7; i++) m.add(vellum(ctx, 0.08, 2000 + ctx.rand() * 800, 4600 + ctx.rand() * 800, 120), { at: i * 0.075 + ctx.rand() * 0.012, gain: 0.34 + ctx.rand() * 0.14, pan: i % 2 ? 0.35 : -0.35, send: 0.18 });
    m.add(celesta(ctx, hz('A5'), 0.26), { at: 0.55, gain: 0.34, send: 0.45 });
    m.add(bell(ctx, hz('D6'), 0.28, 0.35), { at: 0.62, gain: 0.34, send: 0.5 });
    return inStone(m, 'chamber', 1.35);
  },
  'card.zoom': (ctx) => {
    const m = stage(ctx, 0.16);
    const s = lift(ctx, [0, 3, -2]);
    m.add(vellum(ctx, 0.1, semi(1600, s), semi(4200, s), 60), { gain: 0.36 });
    m.add(celesta(ctx, semi(hz('A5'), s), 0.09), { at: 0.04, gain: 0.4, send: 0.4 });
    return inStone(m, 'nook', 1.2);
  },
  'card.pickup': (ctx) => {
    const m = stage(ctx, 0.13);
    m.add(snap(ctx, 2700, 0.022), { gain: 0.42 });
    m.add(vellum(ctx, 0.08, 1700, 4400, 120), { at: 0.008, gain: 0.46, send: 0.12 });
    m.add(harp(ctx, hz('A4'), 0.09), { at: 0.016, gain: 0.26, send: 0.25 });
    return inStone(m, 'nook', 1.3);
  },
  'card.drop': (ctx) => {
    const m = stage(ctx, 0.2);
    m.add(snap(ctx, 1700, 0.035), { gain: 0.6, send: 0.15 });
    m.add(wood(ctx, 190, 0.1), { at: 0.006, gain: 0.55, send: 0.2 });
    m.add(stoneHit(ctx, 105, 0.12), { gain: 0.36 });
    return inStone(m, 'nook', 1.45);
  },
  'card.target': (ctx) => {
    const m = stage(ctx, 0.26);
    m.add(glass(ctx, hz('D6'), 0.14), { gain: 0.42, pan: -0.15, send: 0.35 });
    m.add(glass(ctx, hz('A6'), 0.17), { at: 0.062, gain: 0.42, pan: 0.15, send: 0.35 });
    m.add(lute(ctx, hz('D4'), 0.14), { at: 0.062, gain: 0.36, send: 0.2 });
    return inStone(m, 'nook', 1.35);
  },
  'card.targeted': (ctx) => {
    const m = stage(ctx, 0.55);
    // A warning: two urgent bells a half step apart over a low string.
    [0, 0.15].forEach((at) => {
      m.add(bell(ctx, hz('Eb5'), 0.2, 0.6), { at, gain: 0.4, pan: -0.2, send: 0.4 });
      m.add(bell(ctx, hz('D5'), 0.2, 0.6), { at: at + 0.062, gain: 0.4, pan: 0.2, send: 0.4 });
    });
    m.add(horn(ctx, hz('D3'), 0.4, { attack: 0.03, bright: 0.3 }), { gain: 0.26, send: 0.3 });
    return inStone(m, 'chamber', 1.4);
  },
};
