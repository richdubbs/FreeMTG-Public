/**
 * edh-h-33 (group F, round edh-h-33): the folds of its templates (parser/templates/zz-cloud/edh-h-33.json), called from render/fold.ts#foldAtPlain. Every fold compares the
 * whole step JSON, so the card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

/**
 * `sourceOfChoiceAlsoDamagesController` (CR 609.7a, 615.7, 614.6, 120.3; Eye for an Eye, eff.edhh33.nextSourceOfChoice.damageToYou.alsoDamageSourceController): a source you choose as the
 * spell resolves, then a one-use shield: when it would deal damage to you, ~ first deals that much damage to the source's controller and then the damage is dealt unchanged.
 */
function sourceOfChoiceAlsoDamagesController(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const c = list[i];
  const e = list[i + 1];
  if (c?.op !== 'chooseObjects' || typeof c.as !== 'string' || e?.op !== 'effect' || e.duration === undefined) return null;
  const dur = K.dur(e.duration, st);
  const body = { b: 'insteadThen', do: [{ op: 'damage', source: { ref: 'self' }, to: { ref: 'controllerOf', object: { ref: 'bound', name: c.as } }, amount: { q: 'eventAmount' } }] };
  if (!same(list.slice(i, i + 2), [
    { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { zone: ['battlefield', 'stack', 'command'] } }, min: 1, max: 1, damageSource: true, as: c.as },
    { op: 'effect', duration: e.duration, effects: [{ s: 'replace', replaces: { ev: 'damage', source: { is: { ref: 'bound', name: c.as } }, recipient: { player: 'you' } }, body, shield: { uses: 1 } }] },
  ])) return null;
  if (list.slice(i + 2).some((x) => JSON.stringify(x).includes(`"name":${JSON.stringify(c.as)}`))) return null;
  const self = K.obj({ ref: 'self' }, st, 'object').text;
  return { clauses: [plain(`the next time a source of your choice would deal damage to you${dur ? ` ${dur}` : ''}, instead that source deals that much damage to you and ${self} deals that much damage to that source's controller`, { standalone: true })], consumed: 2 };
}

/**
 * `lookHandTopFaceDown` (CR 701.20, 708.2, 400.2; Spy Network, eff.edhh33.look.targetPlayer.handTopCardAndFaceDownCreatures): you look at one target player's hand, at the top card
 * of that player's library and at the face-down creatures that player controls, said as one list.
 */
function lookHandTopFaceDown(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 3);
  const [h] = steps;
  if (steps.length !== 3 || h?.op !== 'look') return null;
  const at = h.at as { filter?: { owner?: { ref?: string; id?: string } } };
  const p = at.filter?.owner;
  if (p?.ref !== 'target' || typeof p.id !== 'string') return null;
  if (!same(steps, [
    { op: 'look', who: { ref: 'you' }, at: { ref: 'each', filter: { zone: 'hand', owner: p } } },
    { op: 'look', who: { ref: 'you' }, at: { ref: 'topCards', player: p, count: 1 } },
    { op: 'look', who: { ref: 'you' }, at: { ref: 'each', filter: { faceDown: true, types: ['Creature'], controller: p } } },
  ])) return null;
  const spec = st.specs.get(p.id);
  if (spec === undefined || spec.kind !== 'player' || spec.min !== 1 || spec.max !== 1) return null;
  const who = K.player(p as never, st, 'object').text;
  return { clauses: [plain(`look at ${who === 'target player' ? "target player's" : `${who}'s`} hand, the top card of that player's library, and any face-down creatures they control`, { standalone: true })], consumed: 3 };
}

const said = (st: RenderState, id: string): void => { st.used.add(id); st.mentioned.add(`t:${id}`); };
/**
 * `exileSelfOrTargetReturnNextUpkeep` (CR 701.13a, 608.2b, 603.7, 400.7; Kaya, Ghost Assassin, eff.edhh33.exile.selfOrUpToOneTargetCreature.returnNextUpkeep): this permanent is
 * exiled unless a target creature was chosen (up to one), in which case that creature is exiled; the exiled card returns to the battlefield under its owner's control at the beginning of
 * your next upkeep.
 */
function exileSelfOrTargetReturnNextUpkeep(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const f = list[i];
  if (f?.op !== 'if' || f.then.length !== 1 || f.else === undefined || f.else.length !== 1) return null;
  const c = f.cond as { cond?: string; of?: { ref?: string; id?: string } };
  const m = f.then[0]!;
  if (c.cond !== 'exists' || c.of?.ref !== 'target' || typeof c.of.id !== 'string' || m.op !== 'move' || typeof m.as !== 'string') return null;
  const spec = st.specs.get(c.of.id);
  if (spec === undefined || spec.kind !== 'object' || spec.min !== 0 || spec.max !== 1 || !same(spec.filter, { types: ['Creature'] }) || spec.chooser !== undefined || spec.random === true) return null;
  const t = { ref: 'target', id: c.of.id };
  if (!same(list.slice(i, i + 2), [
    { op: 'if', cond: { cond: 'exists', of: t }, then: [{ op: 'move', what: t, to: { zone: 'exile' }, as: m.as }], else: [{ op: 'move', what: { ref: 'self' }, to: { zone: 'exile' }, as: m.as }] },
    { op: 'delay', when: { at: 'step', step: 'upkeep', whose: 'you', next: true }, do: [{ op: 'move', what: { ref: 'bound', name: m.as }, to: { zone: 'battlefield', controller: 'owner' } }], capture: [m.as] },
  ])) return null;
  said(st, c.of.id);
  const self = K.obj({ ref: 'self' }, st, 'object').text;
  return { clauses: [plain(`exile ${self} or up to one target creature. Return that card to the battlefield under its owner's control at the beginning of your next upkeep`, { standalone: true })], consumed: 2 };
}

/**
 * `attackersFirstStrikeDrawThenCounter` (CR 508.1, 603.7, 603.7c, 510.2, 702.7a, 122.1; Love on the Battlefield, eff.edhh33.attackers.firstStrikeDrawThenCounterOnCombatDamage): the
 * attackers of the trigger's declaration gain first strike until end of turn, you draw a card, and until end of combat each of those creatures that deals combat damage to a player gets
 * a +1/+1 counter. The whole program, said in Oracle's two sentences.
 */
function attackersFirstStrikeDrawThenCounter(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 3);
  const n = steps[0]?.as;
  if (steps.length !== 3 || typeof n !== 'string') return null;
  if (!same(steps, [
    { op: 'effect', duration: { d: 'endOfTurn' }, effects: [{ s: 'continuous', affects: { ref: 'event', role: 'attacker' }, mods: [{ layer: 6, add: [{ kind: 'keyword', keyword: 'first strike', text: 'first strike' }] }] }], as: n },
    { op: 'draw', who: { ref: 'you' }, count: 1 },
    { op: 'delay', when: { at: 'event', event: { ev: 'damage', source: { is: { ref: 'bound', name: n } }, combat: true, recipient: { player: 'any' } } }, do: [{ op: 'putCounters', on: { ref: 'event', role: 'source' }, kind: '+1/+1', count: 1 }], capture: [n], duration: { d: 'endOfCombat' } },
  ])) return null;
  return { clauses: [plain('those creatures gain first strike until end of turn, then draw a card. Whenever either of those creatures deals combat damage to a player this combat, put a +1/+1 counter on it', { standalone: true })], consumed: 3 };
}

/**
 * `copiesForEachDiscarded` (CR 707.10, 111.1, 508.4, 603.7, 701.8; Living Laser, eff.edhh33.copy.forEachDiscarded.tappedAttacking.exileNextEnd): one token copy of this permanent, not
 * legendary, for each card you discarded this turn, entering tapped and attacking, exiled at the beginning of the next end step. The whole program, said in Oracle's three sentences.
 */
function copiesForEachDiscarded(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 2);
  const n = steps[0]?.as;
  if (steps.length !== 2 || typeof n !== 'string') return null;
  if (!same(steps, [
    { op: 'copy', what: { ref: 'self' }, result: 'token', who: { ref: 'you' }, except: [{ layer: 4, supertypes: { remove: ['Legendary'] } }], count: { q: 'happenedCount', event: { ev: 'action', verb: 'discard', actor: 'you' }, scope: 'turn' }, as: n, tapped: true, attacking: true },
    { op: 'delay', when: { at: 'step', step: 'end', next: true }, do: [{ op: 'move', what: { ref: 'bound', name: n }, to: { zone: 'exile' } }], capture: [n] },
  ])) return null;
  const self = K.obj({ ref: 'self' }, st, 'object').text;
  return { clauses: [plain(`for each card you've discarded this turn, create a token that's a copy of ${self}, except the token isn't legendary. The tokens enter tapped and attacking. Exile the tokens at the beginning of the next end step`, { standalone: true })], consumed: 2 };
}

export function foldEdhH33(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return sourceOfChoiceAlsoDamagesController(list, i, st) ?? lookHandTopFaceDown(list, i, st) ?? exileSelfOrTargetReturnNextUpkeep(list, i, st) ?? attackersFirstStrikeDrawThenCounter(list, i)
    ?? copiesForEachDiscarded(list, i, st);
}
