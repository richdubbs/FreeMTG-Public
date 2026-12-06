/**
 * edh-j-384 folds of its templates (parser/templates/zz-cloud/edh-j-384.json), called from render/fold.ts#foldAt. Every fold compares the whole step JSON, so the card's words are
 * printed for that program only. This file imports no value from render/fold.ts (an import cycle); it takes the types only.
 * CR cites are from memory: unverified.
 */
import type { EffectStep } from '../types/ability';
import { acting, plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const NUM: Record<number, string> = { 2: 'two', 3: 'three', 4: 'four', 5: 'five', 6: 'six', 7: 'seven', 8: 'eight', 9: 'nine', 10: 'ten' };

/**
 * `searchCardsExileFacedownPile` (CR 701.23a, 700.3, 406.3, 607.2a; template eff.edhj384.search.cards.exileFacedownPile.shuffleIt; Parallel Thoughts, Mangara's Tome):
 * "search your library for seven cards, exile them in a face-down pile, and shuffle that pile": exactly N cards found (a search with no quality finds all it can, CR 701.23b),
 * exiled face down and remembered under the link `pile`. Which card is "on top" of the shuffled, face-down pile is unknown to everybody, so a reader takes one at random.
 */
function searchCardsExileFacedownPile(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  const [a, b] = [list[i], list[i + 1]];
  if (a?.op !== 'search' || b?.op !== 'move') return null;
  const n = (a as { max?: unknown }).max;
  if (typeof n !== 'number' || NUM[n] === undefined) return null;
  const want = { op: 'search', who: { ref: 'you' }, zone: 'library', filter: {}, min: n, max: n, as: 'pileCards' };
  if (!same(a, want)) return null;
  if (!same(b, { op: 'move', what: { ref: 'bound', name: 'pileCards' }, to: { zone: 'exile', faceDown: true }, link: 'pile' })) return null;
  const text = `search your library for ${NUM[n]} cards, exile them in a face-down pile, and shuffle that pile`;
  return { clauses: [acting('you', text, `you ${text}`)], consumed: 2 };
}

const TOP = { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'linked', link: 'pile' }, min: 1, max: 1, random: true, as: 'pileTop' };
const TAKE = (to: unknown) => ({ op: 'move', what: { ref: 'bound', name: 'pileTop' }, to });

/**
 * `takeTopOfPile` (CR 614.1a, 121.2, 607.2a, 700.3; templates sta.edhj384.draw.mayInstead.putTopOfPileYouExiled and eff.edhj384.nextDraw.instead.putTopCardOfExiledPile.intoOwnerHand): a random card of
 * the pile the object exiled goes to hand. "put the top card of the pile you exiled into your hand" (the hand named) or "put the top card of the exiled pile into its owner's hand".
 */
function takeTopOfPile(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  if (!same(list[i], TOP)) return null;
  const m = list[i + 1];
  if (same(m, TAKE({ zone: 'hand', owner: { ref: 'you' } }))) return { clauses: [plain('put the top card of the pile you exiled into your hand', { standalone: true })], consumed: 2 };
  if (same(m, TAKE({ zone: 'hand' }))) return { clauses: [plain("put the top card of the exiled pile into its owner's hand", { standalone: true })], consumed: 2 };
  return null;
}

/**
 * `eachPlayerExilesTopGreatestExtraTurn` (CR 701.20, 202.3, 500.7, 608.2c; template eff.edhj384.eachPlayerExilesTop.greatestManaValue.extraTurn.repeatTies; Timesifter): the contest and the extra turn
 * of the player it found, three sentences of the card.
 */
function eachPlayerExilesTopGreatestExtraTurn(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  if (!same(list[i], { op: 'exileTopContest', who: { ref: 'each', who: 'player' }, as: 'contestWinner' })) return null;
  if (!same(list[i + 1], { op: 'extraTurn', who: { ref: 'bound', name: 'contestWinner' }, count: 1 })) return null;
  return {
    clauses: [
      plain('each player exiles the top card of their library', { standalone: true }),
      plain('the player who exiled the card with the greatest mana value takes an extra turn after this one', { standalone: true }),
      plain("if two or more players' cards are tied for greatest, the tied players repeat this process until the tie is broken", { standalone: true }),
    ],
    consumed: 2,
  };
}

/**
 * `eachPlayerRevealsTopGreatestChangeTargets` (CR 701.20a, 202.3, 115.7a, 608.2c; template eff.edhn37.eachRevealsTop.greatest.mayChangeTargets; Psychic Battle): the reveal contest and the
 * chance of the player it found to change the targets of the spell or ability that triggered it; four sentences of the card.
 */
function eachPlayerRevealsTopGreatestChangeTargets(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  if (!same(list[i], { op: 'exileTopContest', who: { ref: 'each', who: 'player' }, as: 'contestWinner', reveal: true })) return null;
  if (!same(list[i + 1], { op: 'changeTarget', who: { ref: 'bound', name: 'contestWinner' }, what: { ref: 'event', role: 'spell' }, all: true })) return null;
  return {
    clauses: [
      plain('each player reveals the top card of their library', { standalone: true }),
      plain('the player who reveals the card with the greatest mana value may change the target or targets', { standalone: true }),
      plain('if two or more cards are tied for greatest, the target or targets remain unchanged', { standalone: true }),
      plain("changing targets this way doesn't trigger abilities of permanents named ~", { standalone: true }),
    ],
    consumed: 2,
  };
}

export function foldEdhJ384(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return searchCardsExileFacedownPile(list, i, st) ?? takeTopOfPile(list, i, st) ?? eachPlayerExilesTopGreatestExtraTurn(list, i, st) ?? eachPlayerRevealsTopGreatestChangeTargets(list, i, st);
}
