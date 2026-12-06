/**
 * edh-e-116 (Commander lane edh-e): the folds of its templates eff.edhe116.* (parser/templates/zz-cloud/edh-e-116.json), called from render/fold.ts#foldAt.
 *
 * (CR 701.13a, 406.3, 607.2a, 101.4; Pyxis of Pandemonium): "Each player exiles the top card of their library face down." (a loop over the players, each moving the top card
 * of their own library face down, kept linked to the source) and "Each player turns face up all cards they own exiled with ~, then puts all permanent cards among them onto the
 * battlefield." (CR 406.3: the linked cards are turned face up in exile, then the permanent cards among them enter, each under its owner's control).
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const IT = { ref: 'iterating' };
const LINKED = { ref: 'linked', link: 'exiled' };
const PERMANENT_TYPES = ['Artifact', 'Battle', 'Creature', 'Enchantment', 'Land', 'Planeswalker'];

function eachPlayerExileTopFaceDown(list: EffectStep[], i: number): Folded | null {
  const s = list[i];
  if (s?.op !== 'forEach' || s.guard !== undefined || s.gather !== undefined || !same(s.over, { ref: 'each', who: 'player' }) || s.do.length !== 1) return null;
  const m = s.do[0];
  if (m?.op !== 'move' || m.guard !== undefined || m.until !== undefined || m.as !== undefined || (m.link !== undefined && m.link !== 'exiled')) return null;
  if (!same(m.what, { ref: 'topCards', player: IT, count: 1 }) || !same(m.to, { zone: 'exile', faceDown: true })) return null;
  return { clauses: [plain('each player exiles the top card of their library face down', { standalone: true })], consumed: 1 };
}

function eachPlayerTurnLinkedUpPutPermanents(list: EffectStep[], i: number): Folded | null {
  const a = list[i];
  const b = list[i + 1];
  if (a?.op !== 'changeFace' || b?.op !== 'move' || a.guard !== undefined || b.guard !== undefined) return null;
  if (a.to !== 'faceUp' || a.inExile !== true || !same(a.what, LINKED)) return null;
  if (b.until !== undefined || b.as !== undefined || b.link !== undefined) return null;
  const want = { ref: 'each', filter: { zone: 'exile', is: LINKED, types: PERMANENT_TYPES, isCard: true } };
  if (!same(b.what, want) || !same(b.to, { zone: 'battlefield', controller: 'owner' })) return null;
  return { clauses: [plain('each player turns face up all cards they own exiled with ~, then puts all permanent cards among them onto the battlefield', { standalone: true })], consumed: 2 };
}

/** The folds of edh-e-116 (render/fold.ts#foldAt). */
export function foldEdhE116(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  return eachPlayerExileTopFaceDown(list, i) ?? eachPlayerTurnLinkedUpPutPermanents(list, i);
}
