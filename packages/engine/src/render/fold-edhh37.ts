/**
 * edh-h-37 (group F, round edh-h-37): its folds, called from render/fold.ts#foldAt. Every fold compares the whole
 * step JSON, so the card's words are printed for that program only.
 *
 * `revealedCardToGraveyardSelfBecomesCopy` (CR 707.2, 613.1a, 608.2c; Shapeshifter's Marrow; read by eff.edhe149.thePlayer.putsIt.intoTheirGraveyard and eff.r4copy.becomeCopy): right after "<a player> reveals
 * the top card of their library.", "If it's a creature card, the player puts the card into their graveyard and ~ becomes a copy of that card.": the revealed card, if it is a card of
 * one card type, goes to its owner's graveyard and this permanent becomes a copy of it, with no end.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const CARD_TYPES: readonly string[] = ['Artifact', 'Creature', 'Enchantment', 'Land', 'Planeswalker', 'Instant', 'Sorcery', 'Battle'];

function revealedCardToGraveyardSelfBecomesCopy(list: EffectStep[], i: number): Folded | null {
  const r = list[i - 1];
  const s = list[i];
  if (r?.op !== 'reveal' || s?.op !== 'if' || typeof r.as !== 'string') return null;
  const who = r.who as { ref?: string };
  if (who.ref === 'you' || who.ref === 'each') return null; // "the player" is one player other than the words' "you"
  if (!same(r, { op: 'reveal', who: r.who, what: { ref: 'topCards', player: r.who, count: 1 }, as: r.as })) return null;
  const it = { ref: 'bound', name: r.as };
  const type = ((s.cond as { filter?: { types?: unknown[] } }).filter?.types ?? [])[0];
  if (typeof type !== 'string' || !CARD_TYPES.includes(type)) return null;
  if (!same(s, { op: 'if', cond: { cond: 'matches', object: it, filter: { types: [type], isCard: true } }, then: [
    { op: 'move', what: it, to: { zone: 'graveyard' } },
    { op: 'effect', duration: { d: 'permanent' }, effects: [{ s: 'continuous', affects: { ref: 'self' }, mods: [{ layer: '1a', copyOf: it }] }] },
  ] })) return null;
  const noun = type.toLowerCase();
  return { clauses: [plain(`if it's ${/^[aeiou]/.test(noun) ? 'an' : 'a'} ${noun} card, the player puts the card into their graveyard and ~ becomes a copy of that card`, { standalone: true })], consumed: 1 };
}

export function foldEdhH37(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  return revealedCardToGraveyardSelfBecomesCopy(list, i);
}
