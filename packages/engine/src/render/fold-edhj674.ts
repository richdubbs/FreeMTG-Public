/**
 * Replacement round edh-j-674 (piles): the fold of the steps its templates build (render/fold.ts#foldAt tries `foldEdhJ674` after the other slices' own folds).
 * A fold applies only when every part is exactly what the idiom says. This file imports no value from render/fold.ts (an import cycle); it takes the types only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const canon = (v: unknown): unknown => (Array.isArray(v) ? v.map(canon) : v !== null && typeof v === 'object' ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([x], [y]) => (x < y ? -1 : 1)).map(([k, x]) => [k, canon(x)])) : v);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(canon(a)) === JSON.stringify(canon(b));
const bound = (name: string | undefined): unknown => ({ ref: 'bound', name });
const unread = (list: EffectStep[], from: number, names: (string | undefined)[]): boolean => !list.slice(from).some((x) => names.some((n) => n !== undefined && JSON.stringify(x).includes(`"${n}"`)));

/**
 * `exileAnyFaceDownRestFaceUpChoosePile` (CR 700.3, 700.3a, 406.3, 608.2d; The Celestial Toymaker, templates eff.edhj674.exileAnyOfThem.faceDownPileAndRestFaceUp,
 * rid.edhj674.defendingPlayerChoosesPile, eff.edhj674.putThatPile.hand): "Exile any number of them in a face-down pile and the rest in a face-up pile. Defending player chooses one of
 * those piles. Put that pile into your hand." Exactly the choice of any number of the cards you looked at, the two exiles as the two given piles, another player's choice and the move of
 * the chosen pile to your hand, with nothing after reading the piles.
 */
function exileAnyFaceDownRestFaceUpChoosePile(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [c, down, up, p, put] = list.slice(i, i + 5);
  if (c?.op !== 'chooseObjects' || down?.op !== 'move' || up?.op !== 'move' || p?.op !== 'piles' || put?.op !== 'move') return null;
  if ([c, down, up, p, put].some((x) => x.guard !== undefined)) return null;
  if (c.as === undefined || down.as === undefined || up.as === undefined || down.as === up.as || p.chosen === undefined) return null;
  const from = c.from as { ref?: string; filter?: { is?: { ref?: string; name?: string } } };
  const seen = from.filter?.is?.name;
  if (seen === undefined || !same(c, { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { is: bound(seen), zone: 'library' } }, min: 0, max: 'any', as: c.as })) return null;
  if (!same(down, { op: 'move', what: bound(c.as), to: { zone: 'exile', faceDown: true }, as: down.as })) return null;
  if (!same(up, { op: 'move', what: { ref: 'each', filter: { is: bound(seen), not: { is: bound(c.as) }, zone: 'library' } }, to: { zone: 'exile' }, as: up.as })) return null;
  if (!same(p, { op: 'piles', cards: bound(down.as), second: bound(up.as), separator: { ref: 'you' }, chooser: p.chooser, chosen: p.chosen, other: p.other })) return null;
  const ch = p.chooser as { ref?: string };
  if (ch.ref !== 'anOpponent' && ch.ref !== 'defending') return null;
  if (!same(put, { op: 'move', what: bound(p.chosen), to: { zone: 'hand' } })) return null;
  if (!unread(list, i + 5, [c.as, down.as, up.as, p.chosen, p.other])) return null;
  const chooser = K.player(p.chooser, st, 'subject').text;
  const text = `exile any number of them in a face-down pile and the rest in a face-up pile. ${chooser} chooses one of those piles. put that pile into your hand`;
  return { clauses: [plain(text, { standalone: true })], consumed: 5 };
}

/**
 * `eachOpponentLosesForEachGroupedOrGuessed` (CR 119.3, 608.2d, 700.3; The Celestial Toymaker, template eff.edhj674.eachOpponent.loseLife.forEachGroupedOrGuessed): "Each opponent loses 2 life for
 * each spell or ability that caused one or more players to guess or to group cards or permanents into a pile this turn." Exactly each opponent in turn losing a whole number of life times the
 * quantity `groupedOrGuessedThisTurn`.
 */
function eachOpponentLosesForEachGroupedOrGuessed(list: EffectStep[], i: number): Folded | null {
  const f = list[i];
  if (f?.op !== 'forEach' || f.guard !== undefined || f.do.length !== 1) return null;
  const [lose] = f.do;
  if (lose?.op !== 'loseLife' || lose.guard !== undefined || lose.as !== undefined) return null;
  const n = (lose.amount as { args?: unknown[] }).args?.[0];
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > 20) return null;
  if (!same(f, { op: 'forEach', over: { ref: 'each', who: 'opponent' }, as: f.as, do: [{ op: 'loseLife', who: { ref: 'iterating' }, amount: { q: 'math', op: '*', args: [n, { q: 'groupedOrGuessedThisTurn' }] } }] })) return null;
  if (f.as !== 'eachOpponent' || Object.keys(f).some((k) => !['op', 'over', 'as', 'do'].includes(k))) return null;
  const text = `each opponent loses ${n} life for each spell or ability that caused one or more players to guess or to group cards or permanents into a pile this turn`;
  return { clauses: [plain(text, { standalone: true })], consumed: 1 };
}

/** The folds of edh-j-674 (render/fold.ts#foldAt). */
export function foldEdhJ674(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return exileAnyFaceDownRestFaceUpChoosePile(list, i, st) ?? eachOpponentLosesForEachGroupedOrGuessed(list, i);
}
