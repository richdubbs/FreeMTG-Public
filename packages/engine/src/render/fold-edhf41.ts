/**
 * edh-f-41 (group F, round edh-f-41): the folds of its templates (parser/templates/zz-cloud/edh-f-41.json), called from render/fold.ts#foldAt. Every fold compares the whole
 * step JSON, so the card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
const b = (name: string): object => ({ ref: 'bound', name });
const YOU = { ref: 'you' };
const named = (s: EffectStep | undefined): string | null => (typeof (s as { as?: unknown } | undefined)?.as === 'string' ? (s as { as: string }).as : null);

/**
 * `revealCreatureAttacksThenFights` (CR 701.20a, 508.4, 603.12, 701.14a; Hans Eriksson, eff.edhf41.revealTop.creatureEntersAttacking.elseHand.thenFightsSelf): you reveal the top
 * card; a creature card enters tapped and attacking, any other card goes to your hand (the creature attacks the player the source attacks, or whose planeswalker it attacks, or a planeswalker of that player, never another player or a battle); when a creature card entered this way, it fights the source (a reflexive trigger).
 */
function revealCreatureAttacksThenFights(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 4);
  const rn = named(steps[0]);
  const en = named(steps[1]);
  if (steps.length !== 4 || rn === null || en === null) return null;
  const creature = { cond: 'matches', object: b(rn), filter: { types: ['Creature'], isCard: true } };
  if (!same(steps, [
    { op: 'reveal', who: YOU, what: { ref: 'topCards', player: YOU, count: 1 }, as: rn },
    { op: 'move', what: b(rn), to: { zone: 'battlefield', controller: YOU, tapped: true, attacking: { defender: { ref: 'defending' }, orPlaneswalkers: true } }, as: en, guard: creature },
    { op: 'move', what: b(rn), to: { zone: 'hand' }, guard: { cond: 'not', of: creature } },
    { op: 'reflexive', when: { did: en }, targets: [], do: [{ op: 'fight', a: b(en), b: { ref: 'self' } }] },
  ])) return null;
  return { clauses: [plain("reveal the top card of your library. If it's a creature card, put it onto the battlefield tapped and attacking defending player or a planeswalker they control. Otherwise, put that card into your hand. When you put a creature card onto the battlefield this way, it fights ~", { standalone: true })], consumed: 4 };
}

/**
 * `mayPutLesserThenReturnAttached` (CR 608.2d, 202.3, 408.1, 603.7, 303.4f; Next of Kin, eff.edhf41.mayPutLesserCreature.handOrCommandZone.returnAttachedNextEndStep): you may put
 * one creature card you own from your hand or the command zone, with mana value less than the creature of the event's, onto the battlefield; if you did, the source's card
 * returns to the battlefield attached to it at the beginning of the next end step.
 */
function mayPutLesserThenReturnAttached(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 3);
  const cn = named(steps[0]);
  const mn = named(steps[1]);
  if (steps.length !== 3 || cn === null || mn === null) return null;
  const subject = { ref: 'event', role: 'subject' };
  const from = (zone: string): object => ({ ref: 'each', filter: { types: ['Creature'], manaValue: { op: '<', value: { q: 'stat', stat: 'manaValue', of: subject } }, zone, owner: 'you', isCard: true } });
  if (!same(steps, [
    { op: 'chooseObjects', who: YOU, from: { ref: 'union', of: [from('hand'), from('command')] }, min: 0, max: 1, as: cn },
    { op: 'move', what: b(cn), to: { zone: 'battlefield', controller: YOU }, as: mn },
    { op: 'if', cond: { cond: 'compare', left: { q: 'count', of: b(mn) }, op: '>=', right: 1 }, then: [
      { op: 'delay', when: { at: 'step', step: 'end', next: true }, capture: [mn], do: [{ op: 'move', what: { ref: 'self', moved: true }, to: { zone: 'battlefield', controller: YOU, attachedTo: b(mn) } }] },
    ] },
  ])) return null;
  return { clauses: [plain('you may put a creature card you own with lesser mana value from your hand or from the command zone onto the battlefield. If you do, return ~ to the battlefield attached to that creature at the beginning of the next end step', { standalone: true })], consumed: 3 };
}

export function foldEdhF41(list: EffectStep[], i: number, _st: RenderState): Folded | null {
  return revealCreatureAttacksThenFights(list, i) ?? mayPutLesserThenReturnAttached(list, i);
}
