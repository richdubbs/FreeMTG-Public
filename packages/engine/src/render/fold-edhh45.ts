/**
 * edh-h-45 (Commander group F, third wave, round edh-h-45): the folds of its templates (parser/templates/zz-cloud/edh-h-45.json), called from render/fold.ts#foldAt. Every fold
 * compares the whole step JSON, so the card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * `eachOpponentsMilledCreature` (CR 608.2c, 608.2d, 101.4, 404.1, 400.7; The Weaver King, eff.edhh45.forEachOpponent.creatureCardFromLibraryThisTurn.graveyardToBattlefield): for
 * each opponent you choose one creature card of that player's graveyard that was put there from their library this turn (none where there is none); the chosen cards are put onto
 * the battlefield under your control at once.
 */
function eachOpponentsMilledCreature(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 2);
  const f = steps[0];
  if (steps.length !== 2 || f?.op !== 'forEach' || typeof f.gather !== 'string') return null;
  if (!same(steps, [
    { op: 'forEach', over: { ref: 'each', who: 'opponent' }, as: f.as, gather: f.gather, do: [
      { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { types: ['Creature'], zone: 'graveyard', owner: { ref: 'iterating' }, isCard: true, putThereThisTurn: true, putThereFrom: 'library' } }, min: 1, max: 1, as: f.gather },
    ] },
    { op: 'move', what: { ref: 'bound', name: f.gather }, to: { zone: 'battlefield', controller: { ref: 'you' } } },
  ])) return null;
  return { clauses: [plain("for each opponent, put a creature card from that player's graveyard that was put there from their library this turn onto the battlefield under your control", { standalone: true })], consumed: 2 };
}

/**
 * `revealsNAtRandomDiscardsNamed` (CR 701.20a, 608.2d, 701.9a, 201.4; Nebuchadnezzar, eff.edhh45.player.revealsNAtRandom.discardsNamedRevealed): "Target opponent reveals X cards at
 * random from their hand. Then that player discards all cards with that name revealed this way.": that many cards of the player's hand are picked at random (no player chooses; all of
 * them when the hand has fewer), revealed, and the player discards the ones among them that have the chosen card name. Exactly the three steps of the template, with nothing after
 * them reading the pick.
 */
function revealsNAtRandomDiscardsNamed(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const [a, r, dc] = [list[i], list[i + 1], list[i + 2]];
  if (a?.op !== 'chooseObjects' || typeof a.as !== 'string' || a.who.ref === 'each' || a.who.ref === 'you') return null;
  if (!same([a, r, dc], [
    { op: 'chooseObjects', who: a.who, from: { ref: 'each', filter: { zone: 'hand', owner: a.who } }, min: a.min, max: a.min, random: true, as: a.as },
    { op: 'reveal', who: a.who, what: { ref: 'bound', name: a.as } },
    { op: 'discard', who: a.who, count: 'hand', filter: { is: { ref: 'bound', name: a.as }, chosen: { link: 'chosenCardName', quality: 'cardName' }, isCard: true } },
  ])) return null;
  if (list.slice(i + 3).some((x) => JSON.stringify(x).includes(`"name":"${a.as}"`))) return null;
  if (a.min === 'any') return null;
  const who = K.player(a.who, st, 'subject').text;
  const text = `${who} reveals ${K.qty(a.min, st)} cards at random from their hand. then that player discards all cards with that name revealed this way`;
  return { clauses: [plain(text, { standalone: true })], consumed: 3 };
}

/** The folds of edh-h-45 (render/fold.ts#foldAt). */
export function foldEdhH45(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return eachOpponentsMilledCreature(list, i) ?? revealsNAtRandomDiscardsNamed(list, i, st);
}
