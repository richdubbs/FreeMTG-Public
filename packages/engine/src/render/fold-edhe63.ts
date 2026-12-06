/**
 * edh-e-63 (Commander group E): the folds of its templates (parser/templates/zz-cloud/edh-e-63.json), called from render/fold.ts#foldAt. Each applies only when every part is exactly
 * what the idiom says.
 *
 * `exileTopFaceDownPerOpponent` (CR 406.3, 406.3a, 102.3, 608.2h; Wall of Mourning): "Exile a card from the top of your library face down for each opponent you have." One face-down exile
 * of as many cards from the top of YOUR library as you have opponents (the count of the opponents, taken as the effect resolves).
 */
import type { EffectStep } from '../types/ability';
import { acting } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

function exileTopFaceDownPerOpponent(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const a = list[i];
  if (a?.op !== 'move' || a.guard !== undefined || a.as !== undefined || a.until !== undefined || (a.link !== undefined && a.link !== 'exiled')) return null; // the link is CR 607.2a's (lower/links)
  const w = a.what;
  if (w.ref !== 'topCards' || !same(w.player, { ref: 'you' }) || !same(w.count, { q: 'countPlayers', of: { ref: 'each', who: 'opponent' } })) return null;
  if (w.zone !== undefined || w.fromBottom !== undefined || w.allButBottom !== undefined || w.matching !== undefined) return null;
  if (!same(a.to, { zone: 'exile', faceDown: true })) return null;
  const text = 'exile a card from the top of your library face down for each opponent you have';
  return { clauses: [acting('you', text, text, { standalone: true })], consumed: 1 };
}

/**
 * `exileThemFromYourGraveyard` (CR 603.2c, 701.13a, 404.1; Toluz, Clever Conductor): "Whenever you discard one or more cards, exile them from your graveyard.": the cards of the batch
 * ("them", the anaphor of the trigger's plural event cards, parser/holes/object.ts) that are in your graveyard as the effect resolves (CR 400.7: a card that left it is not exiled).
 */
function exileThemFromYourGraveyard(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const a = list[i];
  if (a?.op !== 'move' || a.guard !== undefined || a.as !== undefined || a.until !== undefined || (a.link !== undefined && a.link !== 'exiled')) return null;
  const w = a.what;
  if (w.ref !== 'each' || !('filter' in w)) return null;
  const f = w.filter as { is?: unknown; zone?: string; owner?: string };
  if (Object.keys(f).filter((k) => (f as Record<string, unknown>)[k] !== undefined).sort().join() !== 'is,owner,zone' || f.zone !== 'graveyard' || f.owner !== 'you') return null;
  // the cards of a batch trigger ("one or more", CR 603.2c) are the event's subject; for a single event the generic renderer says "it"
  if (st.triggerBatch !== true || !same(f.is, { ref: 'event', role: 'subject' })) return null;
  if (!same(a.to, { zone: 'exile' })) return null;
  const text = 'exile them from your graveyard';
  return { clauses: [acting('you', text, text, { standalone: true })], consumed: 1 };
}

/**
 * `castExiledFreeIfElseHand` (CR 601.2, 118.9, 608.2c, 608.2d; Discover the Impossible): "You may cast the exiled card without paying its mana cost if it's an instant spell with mana value 2
 * or less. If you don't, put that card into your hand.": the card chosen and exiled before (bound `chosen`) is cast for free only if it matches the description (the guard; no cast when it does
 * not), and if it was not cast (for either reason) it goes to its owner's hand. The two steps and nothing else; the card is one of YOUR library (its owner is you: "your hand").
 */
function castExiledFreeIfElseHand(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const a = list[i];
  const b = list[i + 1];
  if (a?.op !== 'cast' || !same(a.who, { ref: 'you' }) || a.free !== true || a.optional !== true || a.as !== 'did' || a.what.ref !== 'bound' || a.guard === undefined) return null;
  const name = a.what.name;
  const g = a.guard as { cond?: string; object?: unknown; filter?: { types?: string[]; manaValue?: { op?: string; value?: number }; stackKind?: string; zone?: string } };
  if (g.cond !== 'matches' || !same(g.object, { ref: 'bound', name }) || Object.keys(g.filter ?? {}).sort().join() !== 'manaValue,stackKind,types,zone') return null;
  const f = g.filter!;
  if (f.stackKind !== 'spell' || f.zone !== 'stack' || f.types?.length !== 1 || f.manaValue?.op !== '<=' || typeof f.manaValue.value !== 'number') return null;
  if (Object.keys(a).filter((k) => (a as unknown as Record<string, unknown>)[k] !== undefined).sort().join() !== 'as,free,guard,op,optional,what,who') return null;
  if (b?.op !== 'if' || b.guard !== undefined || b.else !== undefined || !same(b.cond, { cond: 'did', step: 'did', not: true }) || b.then.length !== 1) return null;
  if (!same(b.then[0], { op: 'move', what: { ref: 'bound', name }, to: { zone: 'hand' } })) return null;
  const type = f.types[0]!.toLowerCase();
  const text = `you may cast the exiled card without paying its mana cost if it's ${/^[aeiou]/.test(type) ? 'an' : 'a'} ${type} spell with mana value ${f.manaValue.value} or less. if you don't, put that card into your hand`;
  return { clauses: [acting('you', text, text, { standalone: true })], consumed: 2 };
}

export function foldEdhE63(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return castExiledFreeIfElseHand(list, i, st) ?? exileTopFaceDownPerOpponent(list, i, st) ?? exileThemFromYourGraveyard(list, i, st);
}
