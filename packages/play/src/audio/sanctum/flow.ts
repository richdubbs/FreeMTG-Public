/** Arcane Sanctum: the game's flow, its great moments and the online notices. */
import { Mix, glide, mul, osc, perc, env, type Ctx } from '../dsp';
import type { Recipe, SoundId } from '../catalog';
import { bell, celesta, choir, drum, fire, glass, greatBell, harp, horn, hz, inStone, lift, lute, motes, phrase, semi, snap, steel, stoneHit, strings, swish, vellum, wood } from './shared';

const stage = (ctx: Ctx, maxDur: number) => new Mix(ctx, maxDur - 0.004);
const chordOf = (names: readonly string[]) => names.map(hz);

export const SANCTUM_FLOW_SOUNDS: Partial<Record<SoundId, Recipe>> = {
  'game.start': (ctx) => {
    const m = stage(ctx, 3.2);
    // The braziers catch, a harp run climbs and three horn chords open the duel: C, D, then a bright D major.
    m.add(drum(ctx, 70, 0.7), { gain: 0.7, send: 0.3 });
    m.add(mul(fire(ctx, 0.7, 40), env(ctx, [[0, 0], [0.5, 1], [0.7, 0]], 0.7)), { gain: 0.22, send: 0.3 });
    ['D4', 'F#4', 'A4', 'B4', 'D5', 'F#5', 'A5'].forEach((n, i) => m.add(harp(ctx, hz(n), 0.5), { at: 0.06 + i * 0.072, gain: 0.3 + i * 0.03, pan: -0.5 + i * 0.16, send: 0.45 }));
    const chords: [string[], string, number, number][] = [
      [['G4', 'B4', 'D5'], 'G2', 0.62, 0.3],
      [['A4', 'C#5', 'E5'], 'A2', 0.94, 0.32],
      [['D4', 'A4', 'D5', 'F#5'], 'D2', 1.28, 1.7],
    ];
    for (const [notes, bass, at, d] of chords) {
      notes.forEach((n, i) => m.add(horn(ctx, hz(n), d, { bright: 0.55 }), { at, gain: 0.2, pan: -0.4 + i * 0.26, send: 0.45 }));
      m.add(horn(ctx, hz(bass), d, { bright: 0.2 }), { at, gain: 0.26, send: 0.25 });
      m.add(drum(ctx, 74, 0.55), { at, gain: 0.52, send: 0.3 });
    }
    m.addStereo(choir(ctx, chordOf(['D4', 'F#4', 'A4']), 1.75, { vowel: 'ah', attack: 0.25 }), { at: 1.3, gain: 0.34, send: 0.6 });
    m.add(greatBell(ctx, hz('D4'), 1.6), { at: 1.28, gain: 0.24, send: 0.5 });
    m.addStereo(motes(ctx, chordOf(['D6', 'F#6', 'A6']), 20, 1.0), { at: 1.4, gain: 0.12, send: 0.5 });
    return inStone(m, 'cathedral', 1.5);
  },
  'game.mulligan': (ctx) => {
    const m = stage(ctx, 0.9);
    ['C5', 'A4', 'G4', 'E4', 'D4', 'C4'].forEach((n, i) => m.add(harp(ctx, hz(n), 0.26), { at: i * 0.055, gain: 0.4, pan: 0.5 - i * 0.2, send: 0.35 }));
    m.add(vellum(ctx, 0.4, 4600, 1100, 90), { gain: 0.38, send: 0.2 });
    for (let k = 0; k < 4; k++) m.add(snap(ctx, 2100 + k * 260, 0.026), { at: 0.44 + k * 0.055, gain: 0.4, pan: k % 2 ? 0.3 : -0.3 });
    m.add(wood(ctx, hz('G4'), 0.11), { at: 0.7, gain: 0.5, send: 0.3 });
    return inStone(m, 'chamber', 1.4);
  },
  'game.keep': (ctx) => {
    const m = stage(ctx, 0.8);
    m.add(drum(ctx, 96, 0.28), { gain: 0.5, send: 0.2 });
    m.add(horn(ctx, hz('G4'), 0.18), { at: 0.05, gain: 0.34, pan: -0.15, send: 0.35 });
    m.add(horn(ctx, hz('C5'), 0.46), { at: 0.19, gain: 0.4, pan: 0.15, send: 0.4 });
    m.add(harp(ctx, hz('E5'), 0.46), { at: 0.19, gain: 0.34, pan: -0.15, send: 0.45 });
    m.add(bell(ctx, hz('G6'), 0.4, 0.35), { at: 0.2, gain: 0.14, send: 0.5 });
    return inStone(m, 'chamber', 1.4);
  },
  'game.shuffle': (ctx) => {
    const m = stage(ctx, 0.9);
    // Card stock riffling from two halves, then squared on the table.
    for (let i = 0; i < 24; i++) m.add(snap(ctx, 2300 + ctx.rand() * 1600, 0.014 + ctx.rand() * 0.012), { at: 0.02 + i * 0.019 + ctx.rand() * 0.006, gain: 0.26 + ctx.rand() * 0.2, pan: (i % 2 ? 1 : -1) * 0.35, send: 0.14 });
    m.add(vellum(ctx, 0.5, 2400, 3400, 130), { gain: 0.34, send: 0.12 });
    for (const [at, f, g] of [[0.58, 150, 0.5], [0.68, 190, 0.62]] as const) {
      m.add(wood(ctx, f, 0.09), { at, gain: g, send: 0.18 });
      m.add(snap(ctx, 1500, 0.03), { at, gain: 0.36 });
    }
    return inStone(m, 'nook', 1.4);
  },
  'turn.mine': (ctx) => {
    const m = stage(ctx, 1.5);
    // A rising call on harp and bronze over a warm horn: C, G, A, E.
    const call: [string, number, number][] = [['C5', 0, 0.5], ['G5', 0.1, 0.55], ['A5', 0.2, 0.6], ['E6', 0.31, 0.85]];
    call.forEach(([n, at, d], i) => {
      m.add(harp(ctx, hz(n), d, 0.6), { at, gain: 0.46, pan: -0.3 + i * 0.2, send: 0.4 });
      m.add(bell(ctx, hz(n), d, 0.4), { at, gain: 0.24 + i * 0.03, pan: -0.2 + i * 0.14, send: 0.5 });
    });
    m.add(horn(ctx, hz('C4'), 0.85, { attack: 0.07, bright: 0.3 }), { gain: 0.28, send: 0.4 });
    m.add(horn(ctx, hz('G3'), 0.85, { attack: 0.07, bright: 0.2 }), { gain: 0.2, send: 0.3 });
    m.add(drum(ctx, 88, 0.4), { gain: 0.3, send: 0.25 });
    return inStone(m, 'chamber', 1.35);
  },
  'turn.theirs': (ctx) => {
    const m = stage(ctx, 1.3);
    const call: [string, number, number][] = [['E4', 0, 0.4], ['B3', 0.14, 0.45], ['A3', 0.29, 0.75]];
    call.forEach(([n, at, d], i) => {
      m.add(lute(ctx, hz(n), d), { at, gain: 0.42, pan: 0.25 - i * 0.2, send: 0.35 });
      m.add(horn(ctx, hz(n), d, { attack: 0.05, bright: 0.12 }), { at, gain: 0.22, pan: 0.15 - i * 0.12, send: 0.45 });
    });
    m.add(drum(ctx, 62, 0.55), { gain: 0.42, send: 0.3 });
    return inStone(m, 'chamber', 1.35);
  },
  'turn.step': (ctx) => {
    const m = stage(ctx, 0.12);
    const s = lift(ctx, [0, 2]);
    m.add(wood(ctx, semi(hz('D5'), s), 0.07), { gain: 0.6, send: 0.25 });
    m.add(celesta(ctx, semi(hz('A6'), s), 0.04), { gain: 0.14, send: 0.3 });
    return inStone(m, 'nook', 1.25);
  },
  'priority.mine': (ctx) => {
    const m = stage(ctx, 0.45);
    m.add(harp(ctx, hz('G4'), 0.24), { gain: 0.46, pan: -0.12, send: 0.35 });
    m.add(harp(ctx, hz('D5'), 0.3), { at: 0.09, gain: 0.5, pan: 0.12, send: 0.4 });
    m.add(bell(ctx, hz('D6'), 0.32, 0.4), { at: 0.09, gain: 0.3, send: 0.5 });
    return inStone(m, 'nook', 1.3);
  },
  'priority.pass': (ctx) => {
    const m = stage(ctx, 0.16);
    const s = lift(ctx, [0, -1]);
    m.add(lute(ctx, semi(hz('E4'), s), 0.08), { gain: 0.46, send: 0.2 });
    m.add(wood(ctx, semi(hz('B3'), s), 0.09), { at: 0.05, gain: 0.55, send: 0.2 });
    return inStone(m, 'nook', 1.3);
  },
  'game.handoff': (ctx) => {
    const m = stage(ctx, 0.9);
    m.add(vellum(ctx, 0.5, 3400, 700, 40), { gain: 0.3, send: 0.2 });
    ['C5', 'G4', 'E4', 'C4'].forEach((n, i) => m.add(bell(ctx, hz(n), 0.36, 0.28), { at: i * 0.11, gain: 0.36, pan: 0.35 - i * 0.22, send: 0.45 }));
    m.add(stoneHit(ctx, 55, 0.34), { at: 0.48, gain: 0.55, send: 0.3 });
    m.add(wood(ctx, hz('C3'), 0.14), { at: 0.5, gain: 0.42, send: 0.25 });
    return inStone(m, 'chamber', 1.35);
  },
  'game.finalBlow': (ctx) => {
    const m = stage(ctx, 1.6);
    // A ward shatters, the floor takes the weight and the tower bell tolls it.
    m.add(stoneHit(ctx, 44, 0.9), { gain: 1, send: 0.35 });
    m.add(drum(ctx, 52, 0.9), { gain: 0.85, send: 0.4 });
    m.add(steel(ctx, 210, 0.7), { gain: 0.42, send: 0.45 });
    for (let k = 0; k < 14; k++) m.add(glass(ctx, 1500 + ctx.rand() * 3800, 0.16 + ctx.rand() * 0.2), { at: 0.015 + ctx.rand() * 0.28, gain: 0.12 + ctx.rand() * 0.1, pan: ctx.rand() * 1.7 - 0.85, send: 0.4 });
    m.add(mul(fire(ctx, 1.1, 50), perc(ctx, 0.004, 1.0, 1.1)), { gain: 0.5, send: 0.3 });
    ['D2', 'A2', 'D3', 'F3', 'A3'].forEach((n, k) => m.add(horn(ctx, hz(n), 1.2, { attack: 0.02, bright: 0.45 }), { at: 0.05, gain: 0.17, pan: -0.4 + k * 0.2, send: 0.4 }));
    m.add(greatBell(ctx, hz('D3'), 1.4), { at: 0.09, gain: 0.32, send: 0.45 });
    return inStone(m, 'cathedral', 2.4);
  },
  'game.victory': (ctx) => {
    const m = stage(ctx, 4.2);
    // The heroic fanfare: a quick pickup, a climbing cadence and a long, bright D major under bells and choir.
    const lead: [string, number, number][] = [['A4', 0, 0.16], ['A4', 0.15, 0.14], ['A4', 0.29, 0.14], ['D5', 0.43, 0.42], ['C5', 0.86, 0.3], ['D5', 1.18, 0.24], ['E5', 1.43, 0.4], ['F#5', 1.85, 2.0]];
    lead.forEach(([n, at, d]) => {
      m.add(horn(ctx, hz(n), d, { attack: 0.02, bright: 0.75 }), { at, gain: 0.34, pan: 0.1, send: 0.45 });
      m.add(horn(ctx, hz(n) / 2, d, { attack: 0.025, bright: 0.4 }), { at, gain: 0.2, pan: -0.2, send: 0.4 });
    });
    const bed: [string[], string, number, number][] = [[['D4', 'F#4', 'A4'], 'D2', 0.43, 0.43], [['C4', 'E4', 'G4'], 'C2', 0.86, 0.57], [['G3', 'B3', 'D4'], 'G2', 1.43, 0.42], [['D4', 'F#4', 'A4', 'D5'], 'D2', 1.85, 2.1]];
    for (const [notes, bass, at, d] of bed) {
      m.addStereo(strings(ctx, chordOf(notes), d, { attack: 0.03, cutoff: 3200 }), { at, gain: 0.34, send: 0.35 });
      m.add(horn(ctx, hz(bass), d, { bright: 0.15 }), { at, gain: 0.26, send: 0.2 });
      m.add(drum(ctx, 72, 0.6), { at, gain: 0.5, send: 0.3 });
    }
    m.addStereo(choir(ctx, chordOf(['D4', 'F#4', 'A4', 'D5']), 2.2, { vowel: 'ah', attack: 0.18 }), { at: 1.85, gain: 0.46, send: 0.6 });
    ['D5', 'F#5', 'A5', 'D6', 'F#6', 'A6'].forEach((n, i) => m.add(harp(ctx, hz(n), 0.9), { at: 1.9 + i * 0.085, gain: 0.26, pan: -0.5 + i * 0.2, send: 0.5 }));
    m.add(greatBell(ctx, hz('D4'), 2.2), { at: 1.85, gain: 0.26, send: 0.5 });
    m.addStereo(motes(ctx, chordOf(['D6', 'F#6', 'A6']), 34, 1.9), { at: 2.0, gain: 0.11, send: 0.5 });
    return inStone(m, 'cathedral', 1.5);
  },
  'game.defeat': (ctx) => {
    const m = stage(ctx, 4.2);
    // The braziers gutter: a slow falling line on lute and low voices, ending on an open fifth.
    const line: [string, number, number][] = [['E5', 0, 0.7], ['D5', 0.62, 0.7], ['C5', 1.24, 0.75], ['A4', 1.95, 1.9]];
    line.forEach(([n, at, d]) => {
      m.add(lute(ctx, hz(n), d), { at, gain: 0.34, pan: 0.15, send: 0.5 });
      m.add(horn(ctx, hz(n) / 2, d, { attack: 0.12, bright: 0.1 }), { at, gain: 0.24, pan: -0.15, send: 0.5 });
    });
    m.addStereo(strings(ctx, chordOf(['A2', 'E3', 'C4']), 1.9, { attack: 0.3, cutoff: 1300 }), { gain: 0.4, send: 0.45 });
    m.addStereo(strings(ctx, chordOf(['A2', 'E3', 'A3']), 2.1, { attack: 0.4, cutoff: 1100 }), { at: 1.85, gain: 0.4, send: 0.5 });
    m.addStereo(choir(ctx, chordOf(['A3', 'E4']), 2.2, { vowel: 'oo', attack: 0.5 }), { at: 1.8, gain: 0.26, send: 0.65 });
    m.add(greatBell(ctx, hz('A2'), 2.2), { at: 1.95, gain: 0.34, send: 0.5 });
    m.add(drum(ctx, 48, 1.0), { gain: 0.5, send: 0.4 });
    return inStone(m, 'cathedral', 1.35);
  },
  'game.drawn': (ctx) => {
    const m = stage(ctx, 3.2);
    const bed: [string[], string, number, number][] = [[['C4', 'F4', 'G4'], 'C2', 0, 0.75], [['D4', 'G4', 'A4'], 'F2', 0.7, 0.75], [['C4', 'G4', 'D5'], 'G2', 1.4, 1.55]];
    for (const [notes, bass, at, d] of bed) {
      notes.forEach((n, i) => m.add(harp(ctx, hz(n), d), { at: at + i * 0.028, gain: 0.38, pan: -0.3 + i * 0.3, send: 0.5 }));
      m.addStereo(strings(ctx, chordOf(notes), d, { attack: 0.12, cutoff: 1900 }), { at, gain: 0.26, send: 0.45 });
      m.add(horn(ctx, hz(bass), d, { bright: 0.12 }), { at, gain: 0.24, send: 0.3 });
    }
    m.add(bell(ctx, hz('D5'), 1.3, 0.3), { at: 1.45, gain: 0.24, send: 0.55 });
    return inStone(m, 'cathedral', 1.35);
  },
  'game.coin': (ctx) => {
    const m = stage(ctx, 1.1);
    // A gold coin flicked, spinning faster as it falls, then slapped flat.
    m.add(bell(ctx, hz('E6'), 0.45, 0.85), { gain: 0.5, send: 0.3 });
    let at = 0.1;
    for (let i = 0; i < 8; i++) {
      m.add(glass(ctx, hz(i % 2 ? 'B6' : 'E6'), 0.07), { at, gain: 0.26 + i * 0.012, pan: Math.sin(i * 1.7) * 0.5, send: 0.25 });
      at += 0.1 - i * 0.007;
    }
    m.add(wood(ctx, hz('G4'), 0.12), { at: 0.8, gain: 0.52, send: 0.25 });
    m.add(bell(ctx, hz('B5'), 0.2, 0.6), { at: 0.8, gain: 0.34, send: 0.35 });
    return inStone(m, 'nook', 1.35);
  },
  'game.dice': (ctx) => {
    const m = stage(ctx, 1.1);
    // A carved bone die tumbling, each knock further apart.
    let at = 0.02;
    for (let i = 0; i < 8; i++) {
      m.add(wood(ctx, 520 + ctx.rand() * 620, 0.05), { at, gain: 0.66 - i * 0.035, pan: -0.5 + i * 0.14, send: 0.2 });
      m.add(snap(ctx, 3200, 0.014), { at, gain: 0.26 });
      at += 0.055 + i * 0.015;
    }
    m.add(bell(ctx, hz('D6'), 0.26, 0.35), { at: Math.min(0.82, at), gain: 0.24, send: 0.4 });
    return inStone(m, 'nook', 1.4);
  },
  'world.day': (ctx) => {
    const m = stage(ctx, 1.8);
    ['F4', 'A4', 'C5', 'E5', 'G5', 'C6'].forEach((n, i) => m.add(harp(ctx, hz(n), 0.9), { at: i * 0.1, gain: 0.34, pan: -0.5 + i * 0.2, send: 0.5 }));
    m.addStereo(choir(ctx, chordOf(['F4', 'A4', 'E5']), 1.4, { vowel: 'ah', attack: 0.45 }), { at: 0.25, gain: 0.34, send: 0.6 });
    m.add(bell(ctx, hz('A6'), 1.0, 0.35), { at: 0.55, gain: 0.18, send: 0.55 });
    m.addStereo(motes(ctx, chordOf(['C6', 'E6', 'G6']), 12, 0.7, { rise: true }), { at: 0.5, gain: 0.12, send: 0.5 });
    return inStone(m, 'cathedral', 1.3);
  },
  'world.night': (ctx) => {
    const m = stage(ctx, 1.8);
    ['E6', 'B5', 'G5', 'E5', 'B4'].forEach((n, i) => m.add(celesta(ctx, hz(n), 0.7), { at: i * 0.13, gain: 0.34, pan: 0.5 - i * 0.24, send: 0.55 }));
    m.addStereo(choir(ctx, chordOf(['E3', 'B3']), 1.45, { vowel: 'oo', attack: 0.4 }), { at: 0.28, gain: 0.46, send: 0.55 });
    m.add(swish(ctx, 1.3, 900, 220, { peak: 0.4, q: 0.8 }), { at: 0.1, gain: 0.26, send: 0.4 });
    return inStone(m, 'cathedral', 1.3);
  },
  'world.crown': (ctx) => {
    const m = stage(ctx, 1.3);
    phrase(m, (f, d) => horn(ctx, f, d, { bright: 0.8 }), [[hz('C4'), 0, 0.16, 0.34, -0.2], [hz('G4'), 0.15, 0.2, 0.36, 0.2], [hz('C5'), 0.33, 0.74, 0.42, 0]], 0.45);
    m.add(horn(ctx, hz('E4'), 0.74, { bright: 0.5 }), { at: 0.33, gain: 0.24, pan: -0.25, send: 0.45 });
    m.add(drum(ctx, 84, 0.45), { at: 0.33, gain: 0.5, send: 0.35 });
    m.add(bell(ctx, hz('G5'), 0.8, 0.4), { at: 0.35, gain: 0.2, pan: 0.2, send: 0.55 });
    return inStone(m, 'chamber', 1.4);
  },
  'net.connected': (ctx) => {
    const m = stage(ctx, 1.0);
    phrase(m, (f, d) => harp(ctx, f, d), [[hz('C5'), 0, 0.24, 0.44, -0.2], [hz('G5'), 0.1, 0.26, 0.46, 0], [hz('C6'), 0.2, 0.5, 0.5, 0.2]], 0.45);
    m.add(bell(ctx, hz('C6'), 0.55, 0.35), { at: 0.2, gain: 0.26, send: 0.5 });
    return inStone(m, 'chamber', 1.3);
  },
  'net.joined': (ctx) => {
    const m = stage(ctx, 1.3);
    m.add(drum(ctx, 78, 0.45), { gain: 0.55, send: 0.3 });
    ['G4', 'C5', 'E5', 'G5'].forEach((n, i) => {
      m.add(horn(ctx, hz(n), i === 3 ? 0.6 : 0.18, { bright: 0.6 }), { at: i * 0.12, gain: 0.34, pan: -0.3 + i * 0.2, send: 0.45 });
      m.add(bell(ctx, hz(n) * 2, 0.4, 0.35), { at: i * 0.12, gain: 0.14, send: 0.5 });
    });
    m.add(drum(ctx, 96, 0.35), { at: 0.36, gain: 0.45, send: 0.3 });
    return inStone(m, 'chamber', 1.4);
  },
  'net.lost': (ctx) => {
    const m = stage(ctx, 1.1);
    ['E5', 'Bb4', 'E4'].forEach((n, i) => m.add(bell(ctx, hz(n), 0.46, 0.5), { at: i * 0.17, gain: 0.42, pan: 0.35 - i * 0.35, send: 0.45 }));
    m.add(swish(ctx, 0.6, 2400, 200, { peak: 0.2 }), { at: 0.3, gain: 0.34, send: 0.3 });
    m.add(mul(osc(ctx, 'sine', glide(hz('E3'), hz('D3'), 0.6), 0.6), perc(ctx, 0.03, 0.6, 0.6)), { at: 0.34, gain: 0.4, send: 0.2 });
    return inStone(m, 'chamber', 1.35);
  },
  'net.restored': (ctx) => {
    const m = stage(ctx, 1.0);
    ['C5', 'D5', 'G5', 'C6'].forEach((n, i) => m.add(harp(ctx, hz(n), 0.4), { at: i * 0.075, gain: 0.44, pan: -0.35 + i * 0.23, send: 0.45 }));
    m.add(bell(ctx, hz('G6'), 0.5, 0.35), { at: 0.26, gain: 0.22, send: 0.55 });
    return inStone(m, 'chamber', 1.3);
  },
  'net.chat': (ctx) => {
    const m = stage(ctx, 0.55);
    m.add(wood(ctx, hz('A5'), 0.07), { gain: 0.46, pan: -0.1, send: 0.25 });
    m.add(bell(ctx, hz('E6'), 0.36, 0.38), { at: 0.065, gain: 0.46, pan: 0.1, send: 0.45 });
    return inStone(m, 'nook', 1.3);
  },
  'net.waiting': (ctx) => {
    const m = stage(ctx, 0.9);
    m.add(bell(ctx, hz('G5'), 0.7, 0.28), { gain: 0.55, send: 0.6 });
    m.add(harp(ctx, hz('D4'), 0.5), { gain: 0.2, send: 0.5 });
    return inStone(m, 'chamber', 1.2);
  },
};
