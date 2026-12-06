/** Arcane Sanctum: the interface and the deck builder. Small, close, tactile: wood, gilt and vellum in a stone niche. */
import { Mix, type Ctx } from '../dsp';
import type { Recipe, SoundId } from '../catalog';
import { bell, celesta, harp, hz, inStone, lift, lute, motes, phrase, semi, snap, stoneHit, swish, vellum, wood } from './shared';

const stage = (ctx: Ctx, maxDur: number) => new Mix(ctx, maxDur - 0.004);

export const SANCTUM_UI_SOUNDS: Partial<Record<SoundId, Recipe>> = {
  'ui.hover': (ctx) => {
    const m = stage(ctx, 0.05);
    m.add(celesta(ctx, semi(hz('A5'), lift(ctx, [0, 2, -2])), 0.04), { gain: 0.6, send: 0.2 });
    return inStone(m, 'nook', 1.1);
  },
  'ui.click': (ctx) => {
    const m = stage(ctx, 0.09);
    const s = lift(ctx, [0, 2, -1]);
    m.add(wood(ctx, semi(hz('E5'), s), 0.05), { gain: 0.62, send: 0.2 });
    m.add(celesta(ctx, semi(hz('B5'), s), 0.06), { at: 0.006, gain: 0.34, send: 0.35 });
    return inStone(m, 'nook', 1.3);
  },
  'ui.confirm': (ctx) => {
    const m = stage(ctx, 0.3);
    m.add(wood(ctx, 320, 0.04), { gain: 0.35 });
    phrase(m, (f, d) => harp(ctx, f, d), [[hz('C5'), 0, 0.16, 0.5, -0.15], [hz('G5'), 0.062, 0.22, 0.58, 0.15]]);
    phrase(m, (f, d) => bell(ctx, f, d, 0.45), [[hz('C6'), 0, 0.14, 0.2, -0.2], [hz('G6'), 0.062, 0.22, 0.26, 0.2]], 0.5);
    return inStone(m, 'nook', 1.4);
  },
  'ui.cancel': (ctx) => {
    const m = stage(ctx, 0.25);
    phrase(m, (f, d) => lute(ctx, f, d), [[hz('E4'), 0, 0.1, 0.58, 0.12], [hz('A3'), 0.068, 0.16, 0.66, -0.12]], 0.25);
    m.add(vellum(ctx, 0.09, 2600, 1200), { gain: 0.16 });
    return inStone(m, 'nook', 1.35);
  },
  'ui.toggleOn': (ctx) => {
    const m = stage(ctx, 0.14);
    m.add(wood(ctx, hz('C5'), 0.05), { gain: 0.55, send: 0.2 });
    m.add(celesta(ctx, hz('F6'), 0.085), { at: 0.042, gain: 0.5, send: 0.3 });
    return inStone(m, 'nook', 1.35);
  },
  'ui.toggleOff': (ctx) => {
    const m = stage(ctx, 0.14);
    m.add(celesta(ctx, hz('F6'), 0.05), { gain: 0.42, send: 0.25 });
    m.add(wood(ctx, hz('C5'), 0.075), { at: 0.044, gain: 0.64, send: 0.25 });
    return inStone(m, 'nook', 1.35);
  },
  'ui.select': (ctx) => {
    const m = stage(ctx, 0.11);
    m.add(harp(ctx, hz('D5'), 0.06, 0.7), { gain: 0.48, send: 0.2 });
    m.add(celesta(ctx, hz('A5'), 0.065), { at: 0.034, gain: 0.55, send: 0.35 });
    return inStone(m, 'nook', 1.35);
  },
  'ui.tick': (ctx) => {
    const m = stage(ctx, 0.04);
    m.add(wood(ctx, semi(hz('G5'), lift(ctx, [0, 2])), 0.03), { gain: 0.7 });
    return inStone(m, null, 1.3);
  },
  'ui.type': (ctx) => {
    const m = stage(ctx, 0.035);
    const s = lift(ctx, [0, 2, 4, -2]);
    // A quill nib on vellum.
    m.add(snap(ctx, semi(3300, s), 0.016), { gain: 0.5 });
    m.add(wood(ctx, semi(hz('C5'), s), 0.025), { gain: 0.36 });
    return inStone(m, null, 1.2);
  },
  'ui.navigate': (ctx) => {
    const m = stage(ctx, 0.4);
    // A grimoire page turning, then three harp notes.
    m.add(vellum(ctx, 0.19, 1300, 5200), { gain: 0.5, send: 0.25 });
    phrase(m, (f, d) => harp(ctx, f, d), [[hz('F4'), 0.02, 0.2, 0.34, -0.3], [hz('C5'), 0.075, 0.22, 0.38, 0], [hz('F5'), 0.13, 0.24, 0.44, 0.3]], 0.45);
    return inStone(m, 'nook', 1.3);
  },
  'ui.open': (ctx) => {
    const m = stage(ctx, 0.32);
    ['C4', 'G4', 'C5', 'E5'].forEach((n, i) => m.add(harp(ctx, hz(n), 0.18), { at: i * 0.038, gain: 0.4 + i * 0.05, pan: (i - 1.5) * 0.2, send: 0.4 }));
    m.add(vellum(ctx, 0.14, 1500, 3800), { gain: 0.2 });
    return inStone(m, 'nook', 1.3);
  },
  'ui.close': (ctx) => {
    const m = stage(ctx, 0.28);
    ['E5', 'C5', 'G4', 'C4'].forEach((n, i) => m.add(harp(ctx, hz(n), 0.14, 0.45), { at: i * 0.034, gain: 0.52 - i * 0.04, pan: (1.5 - i) * 0.2, send: 0.35 }));
    m.add(vellum(ctx, 0.12, 3400, 1300), { at: 0.02, gain: 0.2 });
    m.add(wood(ctx, 210, 0.07), { at: 0.13, gain: 0.3 });
    return inStone(m, 'nook', 1.3);
  },
  'ui.error': (ctx) => {
    const m = stage(ctx, 0.4);
    // Two dull blows on a bound ward, a half step apart.
    for (const [at, f] of [[0, hz('Eb3')], [0.14, hz('D3')]] as const) {
      m.add(lute(ctx, f, 0.16), { at, gain: 0.6, send: 0.2 });
      m.add(lute(ctx, f * 1.414, 0.14), { at, gain: 0.28, send: 0.2 });
      m.add(stoneHit(ctx, 70, 0.12), { at, gain: 0.42 });
    }
    return inStone(m, 'nook', 1.7);
  },
  'ui.notify': (ctx) => {
    const m = stage(ctx, 0.7);
    phrase(m, (f, d) => bell(ctx, f, d, 0.4), [[hz('A5'), 0, 0.42, 0.48, -0.18], [hz('D6'), 0.13, 0.5, 0.44, 0.18]], 0.5);
    m.add(harp(ctx, hz('D4'), 0.4), { gain: 0.28, send: 0.4 });
    return inStone(m, 'chamber', 1.25);
  },
  'ui.success': (ctx) => {
    const m = stage(ctx, 0.9);
    ['D5', 'F#5', 'A5', 'D6'].forEach((n, i) => {
      m.add(harp(ctx, hz(n), 0.34), { at: i * 0.075, gain: 0.46, pan: (i - 1.5) * 0.25, send: 0.4 });
      m.add(bell(ctx, hz(n) * 2, 0.3, 0.35), { at: i * 0.075, gain: 0.14, pan: (i - 1.5) * 0.25, send: 0.5 });
    });
    m.addStereo(motes(ctx, [hz('D6'), hz('F#6'), hz('A6')], 9, 0.3), { at: 0.3, gain: 0.16, send: 0.5 });
    return inStone(m, 'chamber', 1.35);
  },
  'ui.delete': (ctx) => {
    const m = stage(ctx, 0.7);
    // A page torn out and given to the brazier.
    m.add(vellum(ctx, 0.2, 4800, 1400, 160), { gain: 0.62, send: 0.2 });
    m.add(swish(ctx, 0.34, 1800, 240, { peak: 0.3 }), { at: 0.14, gain: 0.5, send: 0.35 });
    m.add(stoneHit(ctx, 58, 0.26), { at: 0.2, gain: 0.5, send: 0.2 });
    return inStone(m, 'chamber', 1.4);
  },
  'deck.add': (ctx) => {
    const m = stage(ctx, 0.16);
    const s = lift(ctx, [0, 2]);
    m.add(vellum(ctx, 0.06, 2200, 5000), { gain: 0.36 });
    m.add(harp(ctx, semi(hz('E5'), s), 0.1, 0.65), { at: 0.03, gain: 0.5, send: 0.3 });
    m.add(snap(ctx, 2400, 0.022), { at: 0.026, gain: 0.34 });
    return inStone(m, 'nook', 1.3);
  },
  'deck.remove': (ctx) => {
    const m = stage(ctx, 0.16);
    m.add(snap(ctx, 1900, 0.022), { gain: 0.34 });
    m.add(vellum(ctx, 0.09, 4200, 1500), { at: 0.012, gain: 0.4 });
    m.add(harp(ctx, hz('A4'), 0.11, 0.4), { at: 0.026, gain: 0.46, send: 0.25 });
    return inStone(m, 'nook', 1.3);
  },
  'deck.legal': (ctx) => {
    const m = stage(ctx, 0.9);
    // A seal pressed, then it rings true.
    m.add(stoneHit(ctx, 92, 0.14), { gain: 0.4 });
    phrase(m, (f, d) => bell(ctx, f, d, 0.42), [[hz('D5'), 0.04, 0.6, 0.42, -0.2], [hz('A5'), 0.15, 0.6, 0.42, 0.2], [hz('D6'), 0.26, 0.55, 0.3, 0]], 0.45);
    return inStone(m, 'chamber', 1.3);
  },
  'deck.illegal': (ctx) => {
    const m = stage(ctx, 0.7);
    phrase(m, (f, d) => bell(ctx, f, d, 0.25), [[hz('A4'), 0, 0.36, 0.46, -0.15], [hz('Ab4'), 0.17, 0.44, 0.46, 0.15]], 0.35);
    m.add(wood(ctx, 180, 0.09), { at: 0.17, gain: 0.32 });
    return inStone(m, 'nook', 1.35);
  },
};
