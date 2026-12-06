/**
 * fix-dungeon-rooms: the fold of the steps its templates build (render/fold.ts#foldAt tries `foldFixDr` after the other slices' own folds). A fold applies only when
 * every part is exactly what the idiom says. This file imports no value from render/fold.ts (an import cycle); it takes the types only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { numWord } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const keys = (o: object, allowed: readonly string[]): boolean => Object.keys(o).every((k) => allowed.includes(k));

/**
 * "Reveal the top ten cards of your library. Put a creature card from among them onto the battlefield with three +1/+1 counters on it. It gains hexproof until your
 * next turn. Then shuffle." (Throne of the Dead Three; CR 701.20a, 608.2c, 608.2d, 122.6, 611.2a, 701.24a): you reveal the top N cards of your library, choose one card
 * of a description among them (none when there is none), put it onto the battlefield under your control with the counters, the permanent it became gains a keyword
 * until your next turn, then you shuffle. Only that exact shape, with nothing after it reading the names.
 */
function revealPutOneWithCountersGainsShuffle(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [r, c, m, e, sh] = [list[i], list[i + 1], list[i + 2], list[i + 3], list[i + 4]];
  if (r?.op !== 'reveal' || c?.op !== 'chooseObjects' || m?.op !== 'move' || e?.op !== 'effect' || sh?.op !== 'shuffle') return null;
  if (!keys(r, ['op', 'who', 'what', 'as']) || r.as === undefined || !same(r.who, { ref: 'you' }) || r.what.ref !== 'topCards' || !same(r.what.player, { ref: 'you' })) return null;
  const n = r.what.count;
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 2 || !keys(r.what, ['ref', 'player', 'count'])) return null;
  if (!keys(c, ['op', 'who', 'from', 'min', 'max', 'as']) || !same(c.who, { ref: 'you' }) || c.min !== 1 || c.max !== 1 || c.from.ref !== 'each' || !('filter' in c.from)) return null;
  const f = c.from.filter;
  if (!keys(f, ['anyOf', 'is', 'zone']) || f.zone !== 'library' || !same(f.is, { ref: 'bound', name: r.as }) || f.anyOf?.length !== 1) return null;
  if (!keys(m, ['op', 'what', 'to']) || !same(m.what, { ref: 'bound', name: c.as })) return null;
  const to = m.to;
  if (to.zone !== 'battlefield' || !keys(to, ['zone', 'controller', 'counters']) || !same(to.controller, { ref: 'you' }) || to.counters?.length !== 1) return null;
  const k = to.counters[0]!;
  if (!keys(k, ['kind', 'count']) || typeof k.count !== 'number' || !Number.isInteger(k.count) || k.count < 2 || typeof k.kind !== 'string') return null;
  if (!keys(e, ['op', 'duration', 'effects']) || !same(e.duration, { d: 'untilNextTurn', whose: { ref: 'you' } }) || e.effects.length !== 1) return null;
  const g = e.effects[0]!;
  if (g.s !== 'continuous' || !keys(g, ['s', 'affects', 'mods']) || !same(g.affects, { ref: 'bound', name: c.as }) || g.mods.length !== 1) return null;
  const mod = g.mods[0]! as { layer?: number; add?: { kind: string; keyword?: string; text?: string }[] };
  if (!keys(mod, ['layer', 'add']) || mod.layer !== 6 || mod.add?.length !== 1) return null;
  const kw = mod.add[0]!;
  if (!keys(kw, ['kind', 'keyword', 'text']) || kw.kind !== 'keyword' || typeof kw.keyword !== 'string' || kw.text !== kw.keyword || !/^[a-z]+$/.test(kw.keyword)) return null;
  if (!same(sh, { op: 'shuffle', who: { ref: 'you' } })) return null;
  if (list.slice(i + 5).some((x) => JSON.stringify(x).includes(`"name":"${r.as}"`) || JSON.stringify(x).includes(`"name":"${c.as}"`))) return null;
  const one = K.np({ ...f.anyOf[0]!, zone: 'library' }, st, { det: 'a', noZone: true });
  const text = `reveal the top ${numWord(n)} cards of your library. put ${one} from among them onto the battlefield with ${numWord(k.count)} ${k.kind} counters on it. `
    + `it gains ${kw.keyword} until your next turn. then shuffle`;
  return { clauses: [plain(text, { standalone: true })], consumed: 5 };
}

/**
 * "Draw three cards and reveal them. You may cast one of them without paying its mana cost." (Mad Wizard's Lair; CR 121.1, 701.20a, 608.2c, 608.2d, 608.2g, 118.9): you draw N
 * cards, reveal the cards drawn this way, choose at most one of them still in your hand that is not a land card (CR 305.9) and cast it during the resolution without paying its mana cost. Only that exact shape,
 * with nothing after it reading the names.
 */
function drawRevealMayCastOneFree(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const [d, r, c, k] = [list[i], list[i + 1], list[i + 2], list[i + 3]];
  if (d?.op !== 'draw' || r?.op !== 'reveal' || c?.op !== 'chooseObjects' || k?.op !== 'cast') return null;
  if (!keys(d, ['op', 'who', 'count', 'as']) || d.as === undefined || !same(d.who, { ref: 'you' }) || typeof d.count !== 'number' || !Number.isInteger(d.count) || d.count < 2) return null;
  // the reveal names what it revealed (`as`, the cards drawn) or not; the choice is among those cards, by either name
  if (!keys(r, ['op', 'who', 'what', 'as']) || !same(r.who, { ref: 'you' }) || !same(r.what, { ref: 'bound', name: d.as })) return null;
  const pool = [d.as, ...(r.as !== undefined ? [r.as] : [])];
  if (!keys(c, ['op', 'who', 'from', 'min', 'max', 'as']) || c.as === undefined || !same(c.who, { ref: 'you' }) || c.min !== 0 || c.max !== 1
    || !pool.some((n) => same(c.from, { ref: 'each', filter: { is: { ref: 'bound', name: n }, zone: 'hand', not: { types: ['Land'] } } }))) return null;
  if (!same(k, { op: 'cast', who: { ref: 'you' }, what: { ref: 'bound', name: c.as }, free: true, optional: false })) return null;
  if (list.slice(i + 4).some((x) => [...pool, c.as].some((n) => JSON.stringify(x).includes(`"name":"${n}"`)))) return null;
  const text = `draw ${numWord(d.count)} cards and reveal them. you may cast one of them without paying its mana cost`;
  return { clauses: [plain(text, { standalone: true })], consumed: 4 };
}

/** The folds of fix-dungeon-rooms (render/fold.ts#foldAt). */
export function foldFixDr(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return revealPutOneWithCountersGainsShuffle(list, i, st) ?? drawRevealMayCastOneFree(list, i, st);
}
