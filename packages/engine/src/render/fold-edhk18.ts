/**
 * edh-k-18 (Commander group E, worker K=3, piles): the folds of its templates (parser/templates/zz-cloud/edh-k-18.json), called from render/fold.ts#foldAt. Each applies only when
 * every part is exactly what the idiom says. A new fold file never imports a value from render/fold.ts (an import cycle).
 *
 * `eachPlayerSeparatesRandomSacrifice` (CR 700.3, 700.3a, 700.3d, 701.21a, 101.4, 608.2d; Whims of the Fates): "Starting with you, each player separates all permanents they control into
 * three piles. Then each player chooses one of their piles at random and sacrifices those permanents."
 *
 * `eachPlayerSeparatesLandsOpponentChooses` (CR 700.3, 701.8a, 701.26a, 608.2d; Bend or Break): "Each player separates all nontoken lands they control into two piles. For each player, one of
 * their piles is chosen by one of their opponents of their choice. Destroy all lands in the chosen piles. Tap all lands in the other piles."
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const IT = { ref: 'iterating' };
const NAME = 'chosenPiles';

/** A forEach over every player whose body is one `piles` step with `many`; returns that step. `gather` is the name the loop collects (the pick pass only). */
function loopOf(f: EffectStep | undefined, cardFilter: unknown, many: unknown, startingWithYou: boolean, gather: string | undefined, chosen: string, other: string): Extract<EffectStep, { op: 'piles' }> | null {
  if (f?.op !== 'forEach' || f.guard !== undefined || f.as === undefined || f.gather !== gather || f.do.length !== 1 || f.inDirection !== undefined || f.revealChoices !== undefined) return null;
  if (!same(f.over, { ref: 'each', who: 'player' }) || !same(f.startingWith, startingWithYou ? { ref: 'you' } : undefined)) return null;
  const p = f.do[0]!;
  if (p.op !== 'piles' || p.guard !== undefined || p.as !== undefined || p.faceDown !== undefined || p.second !== undefined || p.turnUp !== undefined) return null;
  if (!same(p.cards, { ref: 'each', filter: cardFilter }) || !same(p.separator, IT) || !same(p.chooser, { ref: 'you' }) || p.chosen !== chosen || p.other !== other || !same(p.many, many)) return null;
  return p;
}

const unread = (list: EffectStep[], from: number, names: string[]): boolean => !list.slice(from).some((x) => names.some((n) => JSON.stringify(x).includes(`"${n}"`)));

function eachPlayerSeparatesRandomSacrifice(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const perm = { zone: 'battlefield', controller: IT };
  if (loopOf(list[i], perm, { key: 'w', phase: 'separate', piles: 3 }, true, undefined, 'sepNone', 'sepRest') === null) return null;
  if (loopOf(list[i + 1], perm, { key: 'w', phase: 'pick', pick: 'random' }, true, NAME, NAME, 'otherPile') === null) return null;
  const s = list[i + 2];
  if (s?.op !== 'sacrifice' || s.guard !== undefined || s.as !== undefined || s.byControllers !== true || !same(s.what, { ref: 'bound', name: NAME }) || !unread(list, i + 3, [NAME, 'otherPile', 'sepNone', 'sepRest'])) return null;
  return { clauses: [plain('starting with you, each player separates all permanents they control into three piles. then each player chooses one of their piles at random and sacrifices those permanents', { standalone: true })], consumed: 3 };
}

function eachPlayerSeparatesLandsOpponentChooses(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const lands = { zone: 'battlefield', token: false, types: ['Land'], controller: IT };
  if (loopOf(list[i], lands, { key: 'b', phase: 'separate', piles: 2 }, false, undefined, 'sepNone', 'sepRest') === null) return null;
  if (loopOf(list[i + 1], lands, { key: 'b', phase: 'pick', pick: 'opponent' }, false, NAME, NAME, 'otherPile') === null) return null;
  const d = list[i + 2];
  const t = list[i + 3];
  if (d?.op !== 'destroy' || d.guard !== undefined || d.as !== undefined || d.regeneration !== undefined || d.boundTo !== undefined || !same(d.what, { ref: 'bound', name: NAME })) return null;
  if (t?.op !== 'tap' || t.guard !== undefined || t.as !== undefined || t.attacking !== undefined || t.changedOnly !== undefined || !same(t.what, { ref: 'each', filter: { zone: 'battlefield', token: false, types: ['Land'], not: { is: { ref: 'bound', name: NAME } } } })) return null;
  if (!unread(list, i + 4, [NAME, 'otherPile', 'sepNone', 'sepRest'])) return null;
  return { clauses: [plain('each player separates all nontoken lands they control into two piles. for each player, one of their piles is chosen by one of their opponents of their choice. destroy all lands in the chosen piles. tap all lands in the other piles', { standalone: true })], consumed: 4 };
}

/** The folds of this round's templates, called from render/fold.ts#foldAt. */
export function foldEdhK18(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return eachPlayerSeparatesRandomSacrifice(list, i, st) ?? eachPlayerSeparatesLandsOpponentChooses(list, i, st);
}
