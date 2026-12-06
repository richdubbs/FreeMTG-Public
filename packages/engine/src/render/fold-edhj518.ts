/**
 * edh-j-518: the fold of its template (parser/templates/zz-cloud/edh-j-518.json), called from render/fold.ts#foldAt. It applies only when every part is exactly what the idiom says.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';
import { numWord } from './text';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const IT = { ref: 'iterating' };

/**
 * `eachPlayerExilesPermanentsAndOrHand` (CR 101.4, 406.1, 608.2d, 400.7; Descent into Madness, eff.edhj518.eachPlayer.exiles.permanentsAndOrHand): "each player exiles X permanents they control
 * and/or cards from their hand": each player in turn order chooses that many objects among the permanents they control and the cards in their own hand (all of them when they have no more), then
 * every chosen object is exiled together. Exactly the two steps of the template, with nothing after them reading the choice.
 */
function eachPlayerExilesPermanentsAndOrHand(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, m] = [list[i], list[i + 1]];
  if (a?.op !== 'chooseObjects' || a.as === undefined || !same(a.who, IT) || !same(a.perPlayer, { ref: 'each', who: 'player' }) || a.random === true) return null;
  if (a.guard !== undefined || a.distinct !== undefined || a.groupLimit !== undefined || a.startingWith !== undefined || a.eachCardType !== undefined || a.link !== undefined) return null;
  if (!same(a.min, a.max) || a.min === 'any') return null;
  if (!same(a.from, { ref: 'each', filter: { anyOf: [{ zone: 'battlefield', controller: IT }, { zone: 'hand', owner: IT, isCard: true }] } })) return null;
  if (m?.op !== 'move' || m.guard !== undefined || m.as !== undefined || m.until !== undefined || m.link !== undefined || m.remember !== undefined) return null;
  if (!same(m.what, { ref: 'bound', name: a.as }) || !same(m.to, { zone: 'exile' })) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes(`"name":"${a.as}"`))) return null;
  const text = typeof a.min === 'number' ? `${numWord(a.min)} permanents they control and/or cards from their hand` : `x permanents they control and/or cards from their hand, where x is ${K.qty(a.min, st)}`;
  return { clauses: [plain(`each player exiles ${text}`)], consumed: 2 };
}

/** The folds of edh-j-518 (render/fold.ts#foldAt). */
export function foldEdhJ518(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return eachPlayerExilesPermanentsAndOrHand(list, i, st);
}
