/**
 * The instruments of the Arcane Sanctum sound set (`'sanctum'`): gut-string harp and lute, bronze handbells and celesta, a stone-hall choir, horns and
 * low strings, frame drums, carved wood and stone, vellum and card stock, tempered steel and spellfire, all heard in three stone rooms. Everything is
 * synthesized from the building blocks of dsp.ts; nothing is recorded. The key is D (Dorian for the bright cues), as in the Sanctum music.
 */
import { addInto, bp, clamp, env, glide, hp, len, lp, Mix, modes, mul, noise, osc, perc, pluck, reverse, type Ctx, type SpaceOpts, type Stereo } from '../dsp';
import { hz } from '../palette';

export { hz };

/** A carved stone niche (interface), the casting chamber (the table) and the great hall (the big moments). */
export const STONE: Record<'nook' | 'chamber' | 'cathedral', SpaceOpts> = {
  nook: { decay: 0.36, size: 0.42, damp: 5600, predelay: 0.004, lowCut: 280, diffusion: 0.72 },
  chamber: { decay: 1.15, size: 0.95, damp: 5000, predelay: 0.014, lowCut: 160, diffusion: 0.75 },
  cathedral: { decay: 2.8, size: 1.7, damp: 4400, predelay: 0.028, lowCut: 115, diffusion: 0.78 },
};

/** A frequency moved by semitones. */
export const semi = (f: number, s: number): number => f * 2 ** (s / 12);

/** The small pitch change of a variant, so a sound heard often does not repeat exactly. */
export function lift(ctx: Ctx, choices: readonly number[] = [0, 2, -2, 3]): number {
  return choices[ctx.variant % choices.length]!;
}

function sum2(a: Float32Array, b: Float32Array, g = 1): Float32Array {
  addInto(a, b, 0, g);
  return a;
}

// ---- struck metal and crystal ---------------------------------------------------------------------------------------------------

/** A bronze handbell: warm partials with a slow beat between two of them, and the tap of the clapper. */
export function bell(ctx: Ctx, f: number, dur: number, bright = 0.6): Float32Array {
  const s = modes(
    ctx,
    f,
    dur,
    [1, 1.0035, 2.0, 2.76, 4.07, 5.4, 6.8],
    [dur, dur * 0.85, dur * 0.62, dur * 0.45, dur * 0.28, dur * 0.18, dur * 0.12],
    [0.82, 0.32, 0.34 * bright + 0.08, 0.34 * bright, 0.2 * bright, 0.13 * bright, 0.07 * bright],
  );
  const tap = mul(bp(ctx, noise(ctx, 0.006), Math.min(12000, f * 5.5), 1.4), perc(ctx, 0.0004, 0.006, 0.006));
  return sum2(s, tap, 0.22 * bright);
}

/** A great tower bell, with its hum an octave below. */
export function greatBell(ctx: Ctx, f: number, dur: number): Float32Array {
  return modes(
    ctx,
    f,
    dur,
    [0.5, 1, 1.004, 1.5, 2, 2.51, 3.01, 4.17],
    [dur, dur * 0.92, dur * 0.8, dur * 0.55, dur * 0.5, dur * 0.3, dur * 0.24, dur * 0.14],
    [0.5, 0.8, 0.3, 0.26, 0.3, 0.16, 0.12, 0.08],
  );
}

/** A celesta bar: pure and glassy. */
export function celesta(ctx: Ctx, f: number, dur: number): Float32Array {
  return modes(ctx, f, dur, [1, 2.005, 3.0, 5.93], [dur, dur * 0.5, dur * 0.28, dur * 0.1], [0.9, 0.2, 0.1, 0.07]);
}

/** A cut crystal: bright inharmonic ring. */
export function glass(ctx: Ctx, f: number, dur: number): Float32Array {
  return modes(ctx, f, dur, [1, 2.76, 5.4, 8.93], [dur, dur * 0.55, dur * 0.3, dur * 0.18], [0.85, 0.34, 0.18, 0.08]);
}

/** Tempered steel struck on steel: a blade, a shield boss. */
export function steel(ctx: Ctx, f: number, dur: number): Float32Array {
  const s = modes(
    ctx,
    f,
    dur,
    [1, 1.506, 2.32, 3.19, 4.63, 5.87, 7.4],
    [dur, dur * 0.8, dur * 0.65, dur * 0.45, dur * 0.3, dur * 0.2, dur * 0.12],
    [0.55, 0.44, 0.38, 0.3, 0.22, 0.14, 0.1],
  );
  const bite = mul(hp(ctx, noise(ctx, 0.012), 2800), perc(ctx, 0.0003, 0.012, 0.012));
  return sum2(s, bite, 0.55);
}

// ---- strings, wind and voices ----------------------------------------------------------------------------------------------------

/** A band-limited saw with vibrato, the pitch worked out every 48 samples: many bowed and sung voices stay cheap. */
function singingSaw(ctx: Ctx, f: number, dur: number, rate: number, cents: number): Float32Array {
  const out = new Float32Array(len(ctx, dur));
  const depth = (cents / 1200) * Math.LN2;
  let phase = ctx.rand();
  let step = f / ctx.sr;
  for (let i = 0; i < out.length; i++) {
    if (i % 48 === 0) step = (f * (1 + depth * Math.sin((2 * Math.PI * rate * i) / ctx.sr))) / ctx.sr;
    let v = 2 * phase - 1;
    if (phase < step) {
      const x = phase / step;
      v -= x + x - x * x - 1;
    } else if (phase > 1 - step) {
      const x = (phase - 1) / step;
      v -= x * x + x + x + 1;
    }
    out[i] = v;
    phase += step;
    if (phase >= 1) phase -= 1;
  }
  return out;
}

/** A gut-strung harp note: the pluck and the warm body under it. */
export function harp(ctx: Ctx, f: number, dur: number, bright = 0.55): Float32Array {
  const s = pluck(ctx, f, dur, { decay: dur * 1.1, bright });
  const body = mul(osc(ctx, 'sine', f, dur), perc(ctx, 0.003, dur * 0.85, dur));
  sum2(s, body, 0.5);
  mul(s, env(ctx, [[0, 1], [dur * 0.7, 1], [dur, 0]], dur));
  return lp(ctx, s, Math.min(15000, f * 11), 0.6);
}

/** A lute: brighter, drier and woodier than the harp. */
export function lute(ctx: Ctx, f: number, dur: number): Float32Array {
  const s = pluck(ctx, f, dur, { decay: dur * 0.7, bright: 0.8 });
  const body = bp(ctx, s.slice(), 620, 1.6);
  sum2(s, body, 0.7);
  mul(s, env(ctx, [[0, 1], [dur * 0.6, 0.8], [dur, 0]], dur));
  return lp(ctx, s, Math.min(14000, f * 12), 0.6);
}

/** A French horn / war horn: it opens as it speaks and gains a slow vibrato. */
export function horn(ctx: Ctx, f: number, dur: number, o: { attack?: number; bright?: number } = {}): Float32Array {
  const attack = o.attack ?? 0.035;
  const s = singingSaw(ctx, f, dur, 4.8, 5);
  sum2(s, osc(ctx, 'pulse', f * 1.003, dur, { pw: 0.38 }), 0.45);
  sum2(s, osc(ctx, 'sine', f, dur), 0.9);
  const open = Math.min(9000, f * (4 + 5 * (o.bright ?? 0.5)));
  const filtered = lp(ctx, s, (t) => (t < attack * 2 ? f * 1.3 + (open - f * 1.3) * (t / (attack * 2)) : Math.max(f * 2.2, open * (1 - 0.45 * Math.min(1, (t - attack * 2) / Math.max(0.05, dur))))), 0.9);
  return mul(filtered, env(ctx, [[0, 0], [attack, 1], [dur * 0.7, 0.78], [dur, 0]], dur));
}

/** Low bowed strings on several notes. */
export function strings(ctx: Ctx, notes: readonly number[], dur: number, o: { attack?: number; cutoff?: number } = {}): Stereo {
  const mix = new Mix(ctx, dur);
  for (const f of notes) {
    for (const [k, cents] of [-9, 0, 8].entries()) {
      const g = 2 ** (cents / 1200);
      mix.add(singingSaw(ctx, f * g, dur, 5 + k * 0.4, 6), { gain: 0.34 / Math.sqrt(notes.length), pan: (k - 1) * 0.55 });
    }
  }
  const st = mix.out();
  const a = o.attack ?? 0.25;
  const shape = env(ctx, [[0, 0], [a, 1], [Math.max(a + 0.01, dur * 0.65), 0.82], [dur, 0]], dur);
  const c = o.cutoff ?? 2200;
  return { l: mul(lp(ctx, st.l, c, 0.6), shape), r: mul(lp(ctx, st.r, c, 0.6), shape) };
}

const VOWEL: Record<'ah' | 'oh' | 'oo', readonly [number, number, number]> = { ah: [720, 1150, 2500], oh: [520, 880, 2450], oo: [340, 760, 2300] };

/** A small choir singing a vowel: detuned voices through three formants. */
export function choir(ctx: Ctx, notes: readonly number[], dur: number, o: { vowel?: 'ah' | 'oh' | 'oo'; attack?: number; release?: number } = {}): Stereo {
  const left = new Float32Array(len(ctx, dur));
  const right = new Float32Array(len(ctx, dur));
  for (const f of notes) {
    for (const [k, cents] of [-11, 4, 13].entries()) {
      const voice = singingSaw(ctx, f * 2 ** (cents / 1200), dur, 4.6 + k * 0.55 + ctx.rand() * 0.3, 11);
      const g = 1 / Math.sqrt(notes.length * 3);
      addInto(left, voice, 0, g * (k === 0 ? 1 : k === 1 ? 0.7 : 0.25));
      addInto(right, voice, 0, g * (k === 2 ? 1 : k === 1 ? 0.7 : 0.25));
    }
  }
  const formants = VOWEL[o.vowel ?? 'ah'];
  const sing = (x: Float32Array) => {
    const out = new Float32Array(x.length);
    formants.forEach((fc, i) => addInto(out, bp(ctx, x, fc, 6 + i * 2), 0, [1.5, 0.85, 0.35][i]!));
    addInto(out, lp(ctx, x, 420, 0.6), 0, 0.5);
    return out;
  };
  const a = o.attack ?? 0.2;
  const r = o.release ?? Math.min(0.8, dur * 0.4);
  const shape = env(ctx, [[0, 0], [a, 1], [Math.max(a + 0.01, dur - r), 0.9], [dur, 0]], dur);
  return { l: mul(sing(left), shape), r: mul(sing(right), shape) };
}

// ---- wood, stone, skin, vellum ----------------------------------------------------------------------------------------------------

/** A knock on carved wood. */
export function wood(ctx: Ctx, f: number, dur = 0.07): Float32Array {
  const s = modes(ctx, f, dur, [1, 2.57, 4.95], [dur, dur * 0.5, dur * 0.28], [0.9, 0.36, 0.16]);
  const tap = mul(bp(ctx, noise(ctx, 0.005), 2600, 1.2), perc(ctx, 0.0003, 0.005, 0.005));
  return sum2(s, tap, 0.3);
}

/** A heavy thing set down on stone: a falling low note and the grit around it. */
export function stoneHit(ctx: Ctx, f = 62, dur = 0.3): Float32Array {
  const s = mul(osc(ctx, 'sine', glide(f * 2.4, f, 0.07), dur), env(ctx, [[0, 0], [0.003, 1], [dur * 0.4, 0.4], [dur, 0]], dur, 'exp'));
  const grit = mul(lp(ctx, noise(ctx, dur, 'brown'), 700), perc(ctx, 0.001, dur * 0.55, dur));
  return sum2(s, grit, 0.55);
}

/** A skin frame drum / war drum. */
export function drum(ctx: Ctx, f = 80, dur = 0.5): Float32Array {
  const s = mul(osc(ctx, 'sine', glide(f * 1.9, f, 0.05), dur), perc(ctx, 0.002, dur, dur));
  sum2(s, mul(osc(ctx, 'sine', glide(f * 3.1, f * 1.59, 0.05), dur), perc(ctx, 0.002, dur * 0.45, dur)), 0.34);
  const skin = mul(bp(ctx, noise(ctx, 0.05, 'pink'), 340, 0.9), perc(ctx, 0.0006, 0.05, 0.05));
  return sum2(s, skin, 0.8);
}

/** Vellum or card stock moving: soft noise that flutters as it slides. */
export function vellum(ctx: Ctx, dur: number, from = 1900, to = 4400, flutter = 70): Float32Array {
  const s = bp(ctx, noise(ctx, dur, 'pink'), glide(from, to, dur), 0.9);
  let level = 1;
  let target = 1;
  const every = Math.max(1, Math.round(ctx.sr / flutter));
  for (let i = 0; i < s.length; i++) {
    if (i % every === 0) target = 0.35 + 0.65 * ctx.rand();
    level += (target - level) * 0.02;
    s[i] = s[i]! * level;
  }
  return mul(s, env(ctx, [[0, 0], [dur * 0.28, 1], [dur * 0.65, 0.7], [dur, 0]], dur));
}

/** A card snapping onto leather. */
export function snap(ctx: Ctx, f = 2600, dur = 0.03): Float32Array {
  const s = mul(bp(ctx, noise(ctx, dur), f, 0.8), perc(ctx, 0.0003, dur, dur));
  return sum2(s, mul(osc(ctx, 'sine', glide(f * 0.16, f * 0.09, dur), dur), perc(ctx, 0.0006, dur, dur)), 0.55);
}

/** Air rushing past: a staff, a spell or a creature in motion. */
export function swish(ctx: Ctx, dur: number, from: number, to: number, o: { peak?: number; q?: number } = {}): Float32Array {
  const s = bp(ctx, noise(ctx, dur, 'pink'), glide(from, to, dur), o.q ?? 1.3);
  const peak = clamp(o.peak ?? 0.55, 0.05, 0.95);
  return mul(s, env(ctx, [[0, 0], [dur * peak, 1], [dur, 0]], dur));
}

// ---- the elements -----------------------------------------------------------------------------------------------------------------

/** Spellfire: a low roar with sharp crackles in it. The caller shapes how it swells. */
export function fire(ctx: Ctx, dur: number, crackles = 26): Float32Array {
  const s = lp(ctx, noise(ctx, dur, 'brown'), 950, 0.7);
  sum2(s, bp(ctx, noise(ctx, dur, 'pink'), 1700, 0.7), 0.4);
  const count = Math.round(crackles * dur);
  for (let k = 0; k < count; k++) {
    const d = 0.002 + ctx.rand() * 0.009;
    const pop = mul(bp(ctx, noise(ctx, d), 1500 + ctx.rand() * 4200, 2.2), perc(ctx, 0.0002, d, d));
    addInto(s, pop, Math.floor(ctx.rand() * Math.max(1, s.length - pop.length)), 0.5 + ctx.rand() * 0.9);
  }
  return s;
}

/** Arcing lightning: hissing noise and a ragged buzz, torn on and off. */
export function arcing(ctx: Ctx, dur: number, rate = 95): Float32Array {
  const s = hp(ctx, noise(ctx, dur), 1500);
  sum2(s, bp(ctx, osc(ctx, 'saw', (t) => 118 + 40 * Math.sin(t * 91), dur), 1100, 0.8), 1.2);
  const every = Math.max(1, Math.round(ctx.sr / rate));
  let gate = 1;
  let level = 1;
  for (let i = 0; i < s.length; i++) {
    if (i % every === 0) gate = ctx.rand() < 0.58 ? 0.45 + 0.55 * ctx.rand() : 0.04;
    level += (gate - level) * 0.12;
    s[i] = s[i]! * level;
  }
  return s;
}

/** A deep, uneasy drone: close voices beating against each other. */
export function gloom(ctx: Ctx, f: number, dur: number): Float32Array {
  const s = osc(ctx, 'saw', f, dur, { phase: ctx.rand() });
  sum2(s, osc(ctx, 'saw', f * 1.022, dur, { phase: ctx.rand() }));
  sum2(s, osc(ctx, 'sine', f * 0.5, dur), 1.6);
  return lp(ctx, s, glide(f * 9, f * 3, dur), 1.4);
}

/** A rising ring that swells into the moment after it (a bell played backwards). */
export function swell(ctx: Ctx, f: number, dur: number): Float32Array {
  const s = reverse(bell(ctx, f, dur, 0.5));
  return mul(s, env(ctx, [[0, 0], [dur * 0.5, 0.6], [dur * 0.985, 1], [dur, 0]], dur));
}

/** Motes of light: tiny celesta grains on the notes given, scattered over `dur` and across the room. */
export function motes(ctx: Ctx, notes: readonly number[], count: number, dur: number, o: { grain?: number; rise?: boolean; fall?: boolean } = {}): Stereo {
  const grain = o.grain ?? 0.16;
  const mix = new Mix(ctx, dur + grain * 1.5);
  for (let k = 0; k < count; k++) {
    const x = (k + ctx.rand() * 0.8) / count;
    const at = x * dur;
    const index = o.rise ? Math.min(notes.length - 1, Math.floor(x * notes.length)) : o.fall ? Math.max(0, notes.length - 1 - Math.floor(x * notes.length)) : Math.floor(ctx.rand() * notes.length);
    const f = notes[index]! * (ctx.rand() < 0.22 ? 2 : 1);
    mix.add(celesta(ctx, Math.min(9000, f), grain * (0.7 + ctx.rand() * 0.8)), { at, gain: 0.35 + ctx.rand() * 0.4, pan: ctx.rand() * 1.7 - 0.85 });
  }
  return mix.out();
}

/** Several notes of one instrument, one after another: [frequency, start, length, level, pan]. */
export function phrase(mix: Mix, voice: (f: number, dur: number) => Float32Array, notes: readonly (readonly [number, number, number, number?, number?])[], send = 0.35): void {
  for (const [f, at, dur, gain = 0.5, pan = 0] of notes) mix.add(voice(f, dur), { at, gain, pan, send });
}

/**
 * The end of every recipe: the mix in its stone room, then gently saturated so its transients sit close enough to its body to reach the catalog's
 * loudness. `glue` 1 is nearly clean; 2.5 and up is dense, for the heaviest blows.
 */
export function inStone(mix: Mix, room: keyof typeof STONE | null, glue = 1.35): Stereo {
  const st = mix.out(room ? { space: STONE[room] } : {});
  let peak = 1e-9;
  for (let i = 0; i < st.l.length; i++) peak = Math.max(peak, Math.abs(st.l[i]!), Math.abs(st.r[i]!));
  const norm = 1 / Math.tanh(glue);
  for (let i = 0; i < st.l.length; i++) {
    st.l[i] = Math.tanh((st.l[i]! / peak) * glue) * norm;
    st.r[i] = Math.tanh((st.r[i]! / peak) * glue) * norm;
  }
  return st;
}
