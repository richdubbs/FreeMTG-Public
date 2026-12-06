/**
 * The proposal pipeline (CR 614-616, design 8.5): EVERY state-changing op proposes its event here before it happens, so replacement and prevention
 * effects can modify, replace or stop it. Owner: WP11. Contract: effects/api.ts#Propose.
 *
 *   propose(g, e)
 *     1. "can't" (CR 614.17, 101.2; effects/cant.ts): an event that can't happen is dropped; only a self-replacement effect may still modify it (614.17c);
 *        "damage can't be prevented" makes the damage unpreventable (CR 615.12);
 *     2. the loop (CR 616.1): the applicable effects (effects/replacements.ts#applicable, the milestone 6 extension point of design 14) not yet used on this
 *        event (CR 614.5); the lowest priority class below 4 must go first (616.1a-d), otherwise any (616.1e); with more than one, the affected object's
 *        controller or the affected player chooses (`chooseReplacement`); after each application the effects are looked up again (CR 616.2);
 *     3. the body is applied (effects/replace-bodies.ts); null = the event no longer happens (prevented, CR 615.6; replaced, CR 614.6);
 *     4. the final event is checked again: a modified event that can't happen is not carried out (CR 614.6, 614.17);
 *     5. the event is performed (effects/perform.ts), which emits the engine events: only what happened triggers anything (CR 603.2g, 614.6).
 *
 * The same pipeline is installed as the funnel of the milestone 3/4 primitives (`moveObject`, `createToken`, `dealDamage` and simultaneous damage, `destroy`)
 * by effects/funnels.ts, so a permanent entering by any route, combat damage and a state-based destruction see the same effects.
 */
import type { Game } from '../core/game';
import type { PlayerId } from '../types/ids';
import type { DecisionAnswer } from '../types/decisions';
import type { Propose, Proposed } from './api';
import { withProbeToken } from '../core/zones';
import { forbiddenBy, ruleForbids } from './cant';
import { eventWords } from './event-words';
import { performEvent, type CallerOptions, type Performed } from './perform';
import { BODY_KINDS, DESTINATION_PARTS, ENTERS_PARTS, kindOf } from './registries';
import { applyBody } from './replace-bodies';
import { applicable, type Candidate } from './replacements';
import { charsOfObject } from '../rules/characteristics'; // edh-h-69
import { BODY_ANSWERS, CHAIN_OF, collectingAfter, inBranch, inChoiceFrame, OPTIONAL_ANSWERS, REPLAY_OF, type ChoiceFrame } from './nested';
import { holdAfterWork } from './damage-batch'; // edh-h-49
import { turnUpMasked } from '../rules/face-down'; // edh-j-675
import { contextFor } from './replace-ctx';
import { resolveObjs } from './refs';
import { copiableOrWhy } from '../statics/copy';
import { keywordReminder, withName } from './wording';
import { shieldBudgetLeft } from './bodies/m5';
import { canSee } from '../core/view';

export { applicable } from './replacements';
export { forbidden, FORBIDDEN_ACTIONS } from './cant';

/**
 * `ReplacementBody` discriminators (`b`) and value forms the pipeline applies (capabilities `body:<b>`, design 5.2). M6-0 (m6 design 2.6): built from the
 * `capabilities` of the registered body kinds, enters parts and destination parts (effects/registries.ts), never hand-kept. Milestone 5: enters (CR 614.1c-d,
 * 614.12) with attachTo (CR 303.4f) and under (CR 616.1b); modify with a destination (CR 614.1a), random (CR 701.24c) and face down outside the battlefield
 * (CR 406.3; onto the battlefield it also needs layer:1b, CR 708.2a); prevent (CR 615); regeneration (CR 614.8, 701.19, applied by rules/destroy.ts).
 * M6-1: `instead` (CR 614.6), `redirect` with and without a budget (CR 614.9), `skip` (CR 614.10), `modify.amount|count|to` (CR 614.1a, 616.1g) and a
 * prevention effect's additional steps `prevent.then` (CR 615.5). Not yet, so cards that need them stay partial or manual: `during` (M6-3),
 * `enters.copy|faceDown|transformed|prepared` (M6-2, M6-3, M6-4, M6-6) and the destination fields `modify.destination.transformed|attacking|attachedTo|
 * order|owner`.
 */
export const REPLACEMENT_BODIES: Readonly<Record<string, true>> = Object.fromEntries(
  [
    ...Object.values(BODY_KINDS).flatMap((k) => [...(k?.capabilities ?? [])]),
    ...ENTERS_PARTS.flatMap((p) => [p.capability, ...(p.extraCapabilities ?? [])].map((x) => x.replace(/^body:/, ''))), // r4-copy: extraCapabilities
    ...DESTINATION_PARTS.map((p) => p.capability.replace(/^body:/, '')),
  ].sort().map((n) => [n, true as const]),
);

/**
 * Static effect kinds whose effects this module runs (`static:<s>`, design 5.2; the layer system registers `continuous` in statics/live.ts): replacement and
 * prevention effects, within the scope above. (The builder model/capabilities.ts reads this table; WP11 interface change.)
 */
export const STATIC_KINDS: Readonly<Record<string, true>> = { replace: true };

/**
 * Features this module implements: replacement effects of an object's own abilities about itself (`feature:replace.self`, CR 614.12, 614.15).
 *
 * M6-1 (m6 design 3.1, 3.2, 7): the replacement effects of other objects and of resolved spells and abilities that are not shields
 * (`feature:replace.foreign`: Leyline of the Void, Doubling Season, Rest in Peace, Fog; effects/replacements.ts#foreignCandidates and #recordCandidates); "if
 * an EFFECT would put counters / create tokens" (`feature:replace.byEffect`, CR 614.16: the proposal's cause, effects/replacements.ts#matchProposed); and
 * shields with every body the pipeline applies (`feature:shield.<b>`: Magma Spray's `modify`, Gather Specimens' `enters`, an `instead`, a `redirect` with
 * a budget, Fatigue's `skip`; the application count of effects/replace-bodies.ts#applyBody).
 *
 * `feature:replace.cause` (M6-5a, m6 design D12, 3.8): a replacement pattern's `zoneChange.cause` is compared with the cause of the proposed move by
 * effects/replacements.ts#matchProposed; core/resolve.ts moves a resolving spell with `cause: 'resolve'` (CR 608.2n), one that doesn't resolve with `'fizzle'`
 * (CR 608.2b) and a countered one moves with `'counter'` (CR 701.6a). Buyback (CR 702.27a) needs it. Trigger patterns name `feature:ev.cause` instead, which
 * nothing registers: the trigger matcher does not compare the cause (fail closed).
 */
export const FEATURES: readonly string[] = [
  'replace.self', 'replace.cause', 'replace.foreign', 'replace.byEffect', 'replace.byKeywordAbility' /* edh-j-35 */, 'replace.byOpponent', 'replace.byYou' /* edh-j-101 */, // FAST5 T36
  'shield.modify', 'shield.instead', 'shield.enters', 'shield.redirect', 'shield.skip',
  'replace.createToken.token', // Cloud r3-repl: "if one or more creature tokens would be created" (effects/replacements.ts#tokenDefMatches, CR 111.1, 614.1a)
  'replace.draw.exceptFirstInDrawStep', // Cloud r5-repl: "except the first one you draw in each of your draw steps" (effects/replacements.ts#matchProposed, CR 504.1)
  'replace.life.loss.fromDamage', // Cloud r3-repl: damage's life loss is proposed (rules/damage.ts#installLifeLossFunnel, CR 120.3a, 614.1a)
  'replace.life.toAtMost', // edh-d-86: "If your life total would be reduced to 0 or less" (effects/replacements.ts#matchProposed: a loss or a payment of life, CR 119.3, 119.4, 614.1a)
  'replace.life.byController', // edh-d-54: "If a spell or ability would cause its controller to gain life" (effects/replacements.ts#matchProposed, lifedamage.ts#proposeLifeChange, CR 614.1a)
  'shield.batch', // edh-next-122: "the next time one or more creatures or planeswalkers enter" (effects/replace-bodies.ts#applyBody, effects/entering-together.ts; CR 614.1c, 616.1)
  'replace.beginTurn.extra', // p2-replace-events-3: "would begin an extra turn" (the turn proposal's `extra`, triggers/match.ts#beginTurn, CR 500.7, 614.10)
  'replace.draw.cycled', // edh-j-443: "if a cycling ability of another nonland card would cause you to draw a card" (effects/replacements.ts#matchProposed, CR 702.29a, 614.1a)
  'replace.draw.firstEachTurn', // edh-d-98: "the first time you would draw a card each turn" (effects/replacements.ts#matchProposed, turnStats.drawsProposed, CR 121.2, 614.1a)
  'shield.each', // edh-d-103: "prevent the next N damage that would be dealt to each creature and each player": one shield each as it resolves (effects/handlers/lasting.ts#eachShields; CR 615.7)
  'shield.insteadThen', // edh-h-33: a one-use shield whose body is "instead A, then the event" (Eye for an Eye: ~ deals that much damage to the source's controller, then the damage is dealt; effects/instead.ts#applyInsteadThen, CR 614.6, 615.7)
];

/**
 * trek-8 review (CR 608.2f, 704.3): several events that happen at the same time, each proposed before any of them is performed (effects/funnels.ts installs
 * `proposeSimultaneous`; a handler reaches it here, as it reaches `propose`): "destroy all creatures" with a replacement effect that protects some of them.
 */
type Together = (g: Game, events: readonly Proposed[]) => (Performed | null)[];
let together: Together | null = null;
/**
 * The question of an optional replacement effect (CR 616.1, 609.3): the source and the ability's own words ("Obstinate Familiar: If you would draw a card, you may
 * skip that draw instead. Do you?"), so the player knows what applying it does; "apply this effect?" only when the ability has no text.
 */
function optionalPrompt(g: Game, c: Candidate, e: Proposed): string {
  const text = c.text === undefined ? '' : withName(c.text.replace(/\([^()]*\)/g, '').replace(/\s+/g, ' ').trim(), c.sourceName);
  const meaning = keywordReminder(text, c.sourceName); // a keyword's line ("Dredge 4") says what it does in its reminder text (CR 702.52a)
  if (meaning !== undefined) return `${c.sourceName}: ${text}: ${meaning}${eventObject(g, e, c.controller)} ${/\byou may\b/i.test(meaning) ? 'Do you?' : 'Apply this effect?'}`;
  const it = eventObject(g, e, c.controller);
  if (text === '') return `${c.sourceName}: apply this effect?${it}`;
  return `${c.sourceName}: ${text}${/[.!?]$/.test(text) ? '' : '.'}${it} ${/\byou may\b/i.test(text) ? 'Do you?' : 'Apply this effect?'}`;
}

/**
 * CR 616.1, 609.3: the object the event moves, as the asked player may see it (" (it: Wheel of Fortune)"), so each answer is known to be about that card (several discards, a
 * random one); a card the player may not see stays "a card" (CR 400.2). Empty for an event that moves no object.
 */
function eventObject(g: Game, e: Proposed, viewer: PlayerId): string {
  if (e.ev !== 'zoneChange') return '';
  const o = g.s.objects[e.object.id];
  if (o === undefined) return '';
  return ` (it: ${canSee(g.s, o, viewer) ? g.nameOf(o.id) : 'a card'})`;
}

export function installProposeTogether(f: Together | null): void {
  together = f;
}
export function proposeTogether(g: Game, events: readonly Proposed[]): (Performed | null)[] {
  if (!together) throw new Error('proposeTogether: the funnels are not installed (effects/funnels.ts was not loaded)');
  return together(g, events);
}

/** Returns whether the (possibly modified) event should now be performed. */
export const propose: Propose = (g, e) => proposeResult(g, e) !== null;

/** `propose`, saying what happened: null when nothing was performed (forbidden, prevented, replaced away). */
export function proposeResult(g: Game, e: Proposed, caller: CallerOptions = {}, shares?: ReadonlyMap<string, number>): Performed | null {
  // M6-1, CR 615.5: what a body defers ("you gain life equal to the damage prevented this way") happens immediately after the event, or after nothing
  const { value: final, after } = collectingAfter(() => runPipeline(g, e, shares));
  const r = final ? performEvent(g, final, caller) : null;
  if (e.ev === 'damage' && after.length > 0 && holdAfterWork(g, after)) return r; // edh-h-49 (CR 615.5, 120.2b): a damage step's events are one event: what the preventions add waits for all of them
  for (const f of after) f();
  return r;
}

/**
 * Steps 1-4 of the pipeline: the event as it will happen, or null. Exported for tests and for the entry of each token created (CR 616.1g, effects/perform.ts);
 * it performs nothing itself except what the bodies decide (CR 614.12a). `shares`: the division of "prevent the next N" shields among simultaneous damage.
 */
export function runPipeline(g: Game, e: Proposed, shares?: ReadonlyMap<string, number>): Proposed | null {
  if (isZero(e)) return null; // CR 614.7a: 0 damage, 0 life, 0 counters, 0 tokens is no event; nothing can replace it
  // edh-j-675 (CR 614.1a, 708.8; Illusionary Mask): a face-down creature that carries the rule is turned face up instead as it would deal damage or be dealt damage (before the other effects see the event)
  if (e.ev === 'damage') { turnUpMasked(g, e.source.id); if (typeof e.to !== 'string') turnUpMasked(g, e.to.id); }
  // edh-d-98 (CR 121.2, 614.1a; Scion of Halaster): every card a player would draw is counted as it is proposed, before any replacement applies to it (`turnStats.drawsProposed`): "the
  // first time you would draw a card each turn" is the first such proposal of the turn, whether it was then replaced or not (a replaced draw's own "then draw a card" is the second)
  if (e.ev === 'draw') {
    const ts = g.s.players.find((p) => p.id === e.player)?.turnStats;
    if (ts !== undefined) {
      ts.drawsProposed = (ts.drawsProposed ?? 0) + 1;
      // edh-e-48 (Reed Richards): the draw step's own card is the first proposal of the active player's draw step (core/steps.ts#drawStepFrom); the others are counted apart
      if (g.s.turn.step === 'draw' && g.s.turn.activePlayer === e.player && ts.drawStepFrom !== undefined && ts.drawStepFrom === ts.cardsDrawn) ts.drawStepProposed = true; // the same test as replacements.ts#firstInDrawStep: while no card was drawn in the step, the proposal is its card
      else ts.drawsExceptDrawStep = (ts.drawsExceptDrawStep ?? 0) + 1;
    }
  }
  const cantHappen = forbiddenBy(g, e) !== null;
  // CR 614.5, M6-1 (m6 design D3, E2, 3.1.5): the effects already applied to this event and to the events it replaces, per BRANCH: a proposal made while a
  // body of another proposal runs (the steps of an `instead`, the counters an entering permanent gets) starts from that proposal's set, a copy of it.
  const used = new Set<string>(g.chain?.used ?? []);
  // w8-followups (CR 614.5, 616.1e): optional effects already answered for the event these steps belong to (ReplacementChain.decided)
  const decided = g.chain?.decided;
  const answers = new Map<string, boolean>();
  OPTIONAL_ANSWERS.set(used, answers);
  // CR 614.5, 616.1: the answers each body's own decisions get here; an effect applied again to tokens added to the event it already applied to reuses its answers
  const bodyAnswers = new Map<string, DecisionAnswer[]>();
  BODY_ANSWERS.set(used, bodyAnswers);
  const replays = decided !== undefined ? REPLAY_OF.get(decided) : undefined;
  let cur: Proposed | null = unpreventableIfRuled(g, e);
  if (cur.ev === 'createToken' && cur.under === undefined && !cantHappen) cur = entryControlFirst(g, cur);
  for (let i = 0; cur && i < 64; i++) {
    const now: Proposed = cur;
    let pool: Candidate[] = applicable(g, now).filter((c) => !used.has(c.id));
    if (cantHappen) pool = pool.filter((c) => c.klass === 0); // CR 614.17c
    if (pool.length === 0) break;
    const klass = Math.min(...pool.map((c) => c.klass));
    const next = klass < 4 ? pool.filter((c) => c.klass === klass) : pool; // CR 616.1a-e
    const kinds = distinctEffects(g, next);
    const chosen: Candidate = kinds.length === 1 || orderFree(g, now, next) || sameShields(g, next) ? next[0]! : inChoiceFrame(g, null, () => chooseAmong(g, now, kinds, pool.length === 2));
    used.add(chosen.id);
    for (const id of chosen.sameEffect ?? []) used.add(id); // CR 614.5: the other parts of the same effect are used too
    // M11-1: a rule replacement that asks and applies itself (CR 903.9b, effects/rule-replacements/commander.ts); declined, the event goes on unchanged
    if (chosen.rule !== undefined) {
      cur = inChoiceFrame(g, null, () => chosen.rule!(g, now)) ?? now;
      continue;
    }
    // "You may ..." (CR 614.1, 609.3): the effect's controller decides ("you", CR 109.5); for an object's own effect that is the affected player as well
    if (chosen.def.optional === true) {
      const yes = decided?.get(chosen.id) ?? inChoiceFrame(g, null, () => g.choose({ kind: 'yesNo', player: chosen.controller, prompt: optionalPrompt(g, chosen, now), rules: ['CR 616.1', 'CR 609.3'] })).yes;
      answers.set(chosen.id, yes);
      if (!yes) continue;
    }
    const frame: ChoiceFrame = { record: [], replay: replays?.get(chosen.id) ?? [], at: 0, player: chosen.controller, source: chosen.sourceName };
    cur = inChoiceFrame(g, frame, () => inChain(g, used, (): Proposed | null => applyBody(g, now, chosen, shares)));
    if (frame.record.length > 0) bodyAnswers.set(chosen.id, frame.record);
    if (cur && isZero(cur)) cur = null;
    if (cur) cur = fixedOnCreature(g, cur); // edh-h-69 (Lava Burst): damage an effect moved onto a creature is fixed there
    // CR 616.1f: a creation whose creator an effect changed (Crafty Cutpurse) is entered under that player, so the control of the entry is looked at again
    if (cur && cur.ev === 'createToken' && cur.under === undefined && now.ev === 'createToken' && cur.player !== now.player) cur = entryControlFirst(g, cur);
  }
  if (cur) CHAIN_OF.set(cur, used);
  // CR 614.17 (the original event can't happen) and CR 614.6 (a modified event whose instruction can't be carried out is ignored): the final form is checked.
  const why = cur && (cantHappen || cur !== e) ? forbiddenBy(g, cur) : null;
  if (why) {
    g.log(why, { rules: ['CR 614.17', 'CR 101.2', ...(cantHappen ? [] : ['CR 614.6'])], level: 'info' });
    return null;
  }
  return cur;
}

/**
 * CR 111.1, 616.1b, 616.1f: creating a token is putting it onto the battlefield, so a replacement that changes under whose control a token would enter (class 1:
 * "If a creature would enter the battlefield under an opponent's control, it enters under your control instead") is applied before the effects of the creation
 * ("twice that many"), which are then judged for the player the tokens are created under. Looked at on a token object that exists only for this. Only an effect
 * of another object that gives a new destination on the battlefield (no choice, no shield to use up) is applied here, and it counts as applied to the entry of
 * each token (`underBy`, CR 614.5); the token's own effects, optional ones and shields are left to the entry of each token.
 */
function entryControlFirst(g: Game, e: Extract<Proposed, { ev: 'createToken' }>): Proposed {
  if (g.s.defs[e.token] === undefined) return e;
  const applied: string[] = [...(e.underBy ?? [])];
  const under = withProbeToken(g, e.token, e.player, e.enter?.face ?? 0, (o): PlayerId | undefined => {
    let z: Proposed | null = { ev: 'zoneChange', object: { id: o.id, zone: 'battlefield' }, from: null, to: 'battlefield', destination: { ...e.enter, controller: e.player, cause: 'create token' } };
    const done = new Set<string>([...(g.chain?.used ?? []), ...applied]);
    for (let i = 0; z && z.ev === 'zoneChange' && z.to === 'battlefield' && i < 8; i++) {
      const now: Proposed = z;
      const pool = applicable(g, now).filter((c) => c.klass === 1 && c.rule === undefined && c.def.optional !== true && c.def.shield === undefined && !c.id.startsWith('self:') && !c.id.startsWith('shield:')
        && c.def.body.b === 'modify' && c.def.body.destination?.zone === 'battlefield' && !done.has(c.id));
      if (pool.length === 0) break;
      const chosen = pool.length === 1 ? pool[0]! : choose(g, now, pool);
      done.add(chosen.id);
      applied.push(chosen.id);
      z = inChain(g, done, (): Proposed | null => applyBody(g, now, chosen));
    }
    return z !== null && z.ev === 'zoneChange' && z.to === 'battlefield' ? z.destination.controller : undefined;
  });
  return under !== undefined && under !== e.player && applied.length > (e.underBy?.length ?? 0) ? { ...e, under, underBy: applied } : e;
}

/**
 * CR 614.5, M6-1 (m6 design 3.1.5): run `f` (a body being applied) with the replacement chain set to this proposal's set of used effects, and restore the
 * chain whatever happens (a decision raised inside unwinds through here). Events the body proposes start from a copy of that set.
 */
const inChain = <T>(g: Game, used: ReadonlySet<string>, f: () => T): T => inBranch(g, used, f);

/**
 * edh-h-69 (CR 615.12, 614.9; Lava Burst): damage marked `fixedOnCreature` whose recipient is now a creature on the battlefield can't be prevented and can't be dealt to another
 * recipient instead, also when a replacement effect has just moved it there ("If ~ would deal damage to a creature, ...").
 */
function fixedOnCreature(g: Game, e: Proposed): Proposed {
  if (e.ev !== 'damage' || e.fixedOnCreature !== true || e.unredirectable === true || typeof e.to === 'string') return e;
  const o = g.s.objects[e.to.id];
  return o !== undefined && o.zone === 'battlefield' && charsOfObject(g.s, o).types.includes('Creature') ? { ...e, unpreventable: true, unredirectable: true } : e;
}

/**
 * CR 615.12, design 9.4 (`preventDamage`): "damage can't be prevented" makes the damage unpreventable before any prevention effect is applied. r5-repl:
 * "combat damage can't be prevented" (`preventCombatDamage`) does the same for combat damage only (CR 510.2).
 */
export function unpreventableIfRuled(g: Game, e: Proposed): Proposed {
  if (e.ev !== 'damage' || e.unpreventable) return e;
  const recipient = typeof e.to === 'string' ? e.to : e.to.id;
  const ruled = ruleForbids(g, { action: 'preventDamage', subject: recipient, other: e.source.id })
    || (e.combat && ruleForbids(g, { action: 'preventCombatDamage', subject: recipient, other: e.source.id }));
  return ruled ? { ...e, unpreventable: true } : e;
}

export const isZero = (e: Proposed): boolean =>
  (e.ev === 'damage' || e.ev === 'life') ? e.amount <= 0 : e.ev === 'counters' || e.ev === 'createToken' || e.ev === 'mill' || e.ev === 'drawMany' || e.ev === 'scry' ? e.count <= 0 : false;

/**
 * Several effects whose order cannot change the outcome need no choice: "as it enters" bodies without a choice or a payment (tapped, counters, abilities)
 * commute. Anything else (shields with budgets, choices, payments, destinations) is ordered by the player (CR 616.1).
 */
function orderFree(g: Game, e: Proposed, cs: Candidate[]): boolean {
  if (cs.some((c) => c.def.optional === true)) return false;
  // CR 615.12: damage that can't be prevented is not prevented and uses up no shield, so a prevention effect with no other part changes nothing and its place
  // in the order can't matter (Fog against Furnace of Rath after Stomp)
  if (e.ev === 'damage' && e.unpreventable && cs.filter((c) => !(c.def.body.b === 'prevent' && c.def.body.then === undefined)).length <= 1) return true;
  if (!copiesCommute(g, e, cs)) return false;
  if (cs.every((c) => {
    const b = c.def.body;
    return b.b === 'enters' && !b.choose && !b.tappedUnlessPay && !b.under && !b.attachTo && b.untapped !== true; // r5-fxb: tapped then untapped is not untapped then tapped (CR 616.1)
  })) return true;
  // CR 616.1: one "as it enters, choose ..." body with nothing else in it, among plain enters bodies that read neither the entering object nor a choice, gives the
  // same result in either order (Thran Portal: the basic land type and "enters tapped unless you control two or fewer other lands")
  const chooseOnly = cs.filter((c) => {
    const b = c.def.body;
    return b.b === 'enters' && b.choose !== undefined && Object.keys(b).every((k) => k === 'b' || k === 'choose');
  });
  if (chooseOnly.length === 1 && cs.every((c) => {
    if (c === chooseOnly[0]) return true;
    const b = c.def.body;
    if (!(b.b === 'enters' && !b.choose && !b.tappedUnlessPay && !b.under && !b.attachTo && b.untapped !== true)) return false;
    const reads = JSON.stringify([b, c.def.condition ?? null]);
    return !/"ref":"(self|linked|chosen)"|"chosen"|"link"/.test(reads);
  })) return true;
  // M6-1 (m6 design 3.1.4): changes of the same number that are all multiplications (two doublings: x2 x2 in either order), or all additions of a fixed
  // number, commute; a mix (Doubling Season and Hardened Scales: (n+1)x2 or 2n+1, CR 616.1e) is the player's choice.
  const ops = cs.map((c) => {
    const b = c.def.body;
    if (b.b !== 'modify' || b.destination !== undefined || b.to !== undefined || (b.amount !== undefined) === (b.count !== undefined)) return null;
    const a = (b.amount ?? b.count)!;
    if (a.set !== undefined || a.min !== undefined || a.round !== undefined) return null;
    if (a.mul !== undefined && a.add === undefined && Number.isInteger(a.mul)) return 'mul';
    if (a.add !== undefined && a.mul === undefined && typeof a.add === 'number') return 'add';
    return null;
  });
  return ops.every((o) => o !== null && o === ops[0]);
}

/**
 * CR 616.1, 616.1c, 616.1f (cites from memory, unverified; Essence of the Wild and Infinite Reflection rulings): the object enters as a copy of what the copy
 * effect applied last copies. The entering object's own copy effect (Clone) never decides it: applied first, a later one overrides it; once another copy
 * effect is applied, the object no longer has it. Two or more copy effects of other objects commute only when each copies one fixed object and all would
 * give the same copiable values (two Essence of the Wild); otherwise the player orders them.
 */
function copiesCommute(g: Game, e: Proposed, cs: Candidate[]): boolean {
  if (e.ev !== 'zoneChange') return true;
  const foreign = cs.filter((c) => c.def.body.b === 'enters' && c.def.body.copy !== undefined && c.source.id !== e.object.id);
  if (foreign.length < 2) return true;
  const keys = foreign.map((c) => {
    const b = c.def.body;
    const source = g.s.objects[c.source.id];
    if (b.b !== 'enters' || b.copy === undefined || source === undefined) return null;
    const { of, optional, ...rest } = b.copy;
    if (of.zone !== undefined || Object.keys(rest).length > 0) return null; // exceptions and additional effects may read their own source: ordered by the player
    const ids = resolveObjs(contextFor(g, source, c.controller), { ref: 'each', filter: of }).map((h) => h.id)
      .filter((id) => id !== e.object.id && g.s.objects[id]?.zone === 'battlefield');
    if (ids.length !== 1) return null;
    const cv = copiableOrWhy(g.s, g.s.objects[ids[0]!]!);
    return 'reason' in cv ? null : JSON.stringify([cv, optional === true]);
  });
  return keys.every((k) => k !== null && k === keys[0]);
}

/**
 * std-rx30 (CR 616.1, 614.10): one-use skip shields that are the same effect (one source, controller, wording and duration: "Target opponent skips their next X turns"
 * creates X of them) leave no choice: whichever applies, the event is skipped and one of the same shields is used up.
 */
function sameShields(g: Game, cs: Candidate[]): boolean {
  if (samePreventShields(g, cs)) return true;
  if (cs.some((c) => c.recId === undefined || c.def.body.b !== 'skip' || c.def.optional === true || c.rule !== undefined)) return false;
  const recs = cs.map((c) => g.s.continuousEffects.find((r) => r.id === c.recId));
  if (recs.some((r) => r === undefined)) return false;
  const key = (i: number): string => JSON.stringify([cs[i]!.sourceName, cs[i]!.controller, cs[i]!.def, recs[i]!.duration, recs[i]!.source?.id ?? null, recs[i]!.usesLeft ?? null]);
  return cs.every((_, i) => key(i) === key(0));
}

/**
 * CR 615.7, 616.1: prevention shields that are the same effect from copies of one card (two Healing Salves' "prevent the next 3 damage that would be dealt to
 * any target this turn" on one player, the same amount of each left) leave no choice: whichever applies, the same damage is prevented and an identical shield is
 * left. Shields whose effect may read their own source keep the question.
 */
function samePreventShields(g: Game, cs: Candidate[]): boolean {
  if (cs.length < 2 || cs.some((c) => c.recId === undefined || c.def.body.b !== 'prevent' || c.def.optional === true || c.rule !== undefined)) return false;
  const recs = cs.map((c) => g.s.continuousEffects.find((r) => r.id === c.recId));
  // a "fixed" reference names the players or objects the shield was made for, not its source
  if (recs.some((r) => r === undefined || SOURCE_READS.test(JSON.stringify(r.effect).replace(/"ref":"fixed"/g, '')))) return false;
  const key = (i: number): string => JSON.stringify([cs[i]!.sourceName, cs[i]!.controller, cs[i]!.def, recs[i]!.effect, recs[i]!.duration, recs[i]!.startedTurn ?? null, recs[i]!.usesLeft ?? null, shieldBudgetLeft(g, cs[i]!.recId!) ?? null]);
  return cs.every((_, i) => key(i) === key(0));
}

/**
 * CR 616.1: effects that would do exactly the same thing (copies of one card under one controller: three Rest in Peace, two Fatespinners' "skip your draw
 * step") are one choice: whichever is applied, the event becomes the same. One of each such group is offered, in the order they came. Kept apart: rule
 * replacements, optional effects, shields, copy effects (`copiesCommute` judges them) and effects whose body or condition reads its own source.
 */
function distinctEffects(g: Game, cs: Candidate[]): Candidate[] {
  const out: Candidate[] = [];
  const seen = new Set<string>();
  for (const c of cs) {
    const k = effectKey(g, c);
    if (k !== null && seen.has(k)) continue;
    if (k !== null) seen.add(k);
    out.push(c);
  }
  return out;
}

/** A body or condition that may read its own source: any reference but "you", a target, "each", the event, a name bound inside the body or a player's top cards. */
const SOURCE_READS = /"ref":"(?!you"|target"|each"|event"|bound"|iterating"|topCards")[a-zA-Z]+"|"link(ed)?"|"chosen"|"(self|other)":true/;

function effectKey(g: Game, c: Candidate): string | null {
  const d = c.def;
  if (c.rule !== undefined || d.optional === true || d.shield !== undefined || (d.body.b === 'enters' && d.body.copy !== undefined)) return null; // copies: copiesCommute decides
  const rec = c.recId === undefined ? undefined : g.s.continuousEffects.find((r) => r.id === c.recId);
  if (c.recId !== undefined && rec === undefined) return null;
  // umbra armor destroys its own Aura (CR 702.89a): two of them on one permanent do different things, so each keeps its source
  const reads = JSON.stringify([d.body, d.condition ?? null]) + (d.body.b === 'umbraArmor' ? '"self":true' : '');
  // a plain change or prevention of the event that names no object or player and has no steps does the same under any controller (Rest in Peace under each player)
  const plain = (d.body.b === 'modify' || d.body.b === 'prevent') && !/"(ref|op|self|other|chosen|link|linked|controller|owner|player|under|attachedTo|then|do)"/.test(JSON.stringify(d.body));
  return JSON.stringify([d.body, d.condition ?? null, d.selfReplacement === true, c.klass, plain ? null : c.controller, rec?.duration ?? null, rec?.usesLeft ?? null, SOURCE_READS.test(reads) ? c.source.id : null]);
}

/** `choose` among `cs`, each option named so that two of them never read the same: same-named sources get "#1", "#2" (of different controllers they are told apart by whose each is, `labelsOf`). */
function chooseAmong(g: Game, e: Proposed, cs: Candidate[], onlyTwo = false): Candidate {
  const named = cs.map((c) => {
    const twins = cs.filter((x) => x.sourceName === c.sourceName);
    if (twins.length < 2) return c;
    const controllers = new Set(twins.map((x) => x.controller));
    // twins of different controllers read apart by the "(yours)" / "(Bob's)" of their label (labelsOf); twins of one controller by their number
    if (controllers.size === twins.length) return c;
    return { ...c, sourceName: `${c.sourceName} #${twins.indexOf(c) + 1}` };
  });
  const picked = choose(g, e, named, onlyTwo);
  return cs.find((c) => c.id === picked.id) ?? cs[0]!;
}

function choose(g: Game, e: Proposed, cs: Candidate[], onlyTwo = false): Candidate {
  const ans = g.choose({
    kind: 'chooseReplacement',
    player: affectedPlayer(g, e), // CR 616.1: the affected object's controller (owner if none) or the affected player
    prompt: `Choose which replacement or prevention effect to apply first${about(g, e)}.`,
    options: (onlyTwo ? withOutcomes(e, cs, g, numbered(labelsOf(cs, g, affectedPlayer(g, e)))) : numbered(labelsOf(cs, g, affectedPlayer(g, e)))).map((label, i) => ({ id: cs[i]!.id, label })),
    rules: ['CR 616.1'],
  });
  return cs.find((c) => c.id === ans.id) ?? cs[0]!;
}

/**
 * CR 616.1, 616.1e: two effects that each change the event's number by a fixed doubling or addition (Doubling Season and Hardened Scales) give a different
 * result in each order, so each option says what it gives when applied first: "(This first gives 4 +1/+1 counters in all.)". Only when these two are all the
 * effects that apply (`onlyTwo`): with more (two Hardened Scales), later picks change the total. A prevention of damage counts too (Furnace of Rath and a "prevent
 * the next 3 damage" shield: 0 or 3 damage). Other choices keep their labels.
 */
function withOutcomes(e: Proposed, cs: Candidate[], g: Game, labels: string[]): string[] {
  if (cs.length !== 2) return labels;
  if (e.ev === 'life' && e.change === 'gain') return lifeGainOutcomes(e.amount, cs, labels);
  const n = e.ev === 'damage' || e.ev === 'life' ? e.amount : e.ev === 'counters' || e.ev === 'createToken' || e.ev === 'mill' || e.ev === 'drawMany' ? e.count : undefined;
  if (n === undefined) return labels;
  const steps = cs.map((c) => {
    const b = c.def.body;
    // a prevention effect of damage (CR 615): all of it, a fixed amount, or what is left of a "prevent the next N damage" shield
    if (b.b === 'prevent' && e.ev === 'damage') {
      if (b.amount === 'all') return (): number => 0;
      const left = c.recId !== undefined ? shieldBudgetLeft(g, c.recId) : typeof b.amount === 'number' ? b.amount : undefined;
      return left === undefined ? null : (v: number): number => Math.max(0, v - left);
    }
    if (b.b !== 'modify' || b.destination !== undefined || b.to !== undefined || (b.amount !== undefined) === (b.count !== undefined)) return null;
    const a = (b.amount ?? b.count)!;
    if (a.set !== undefined || a.min !== undefined || a.round !== undefined) return null;
    if (a.mul !== undefined && a.add === undefined && Number.isInteger(a.mul)) return (v: number): number => v * a.mul!;
    if (a.add !== undefined && a.mul === undefined && typeof a.add === 'number') return (v: number): number => Math.max(0, v + (a.add as number));
    return null;
  });
  if (steps.some((f) => f === null)) return labels;
  const [f, h] = steps as ((v: number) => number)[];
  const totals = [h!(f!(n)), f!(h!(n))];
  if (totals[0] === totals[1]) return labels;
  const unit = (v: number): string => {
    const s = v === 1 ? '' : 's';
    switch (e.ev) {
      case 'counters': return `${v} ${e.kind} counter${s}`;
      case 'createToken': return `${v} token${s}`;
      case 'damage': return `${v} damage`;
      case 'life': return `${v} life`;
      default: return `${v} card${s}`;
    }
  };
  return labels.map((l, i) => `${l} (This first gives ${unit(totals[i]!)} in all.)`);
}

/**
 * CR 616.1, 119.10: two effects on a life gain where one may turn the gain into a loss of that much life (Tainted Remedy, Rain of Gore) or into no gain
 * (Sulfuric Vortex), and the other doubles or adds to it (Boon Reflection, Rhox Faithmender): each option says what the chooser ends with when it is applied
 * first, "(This first: you lose 6 life in all.)". A gain that became a loss, or a gain of 0 (no life gain event, CR 119.10), is no longer changed by the
 * other effect. Other effects keep their labels.
 */
function lifeGainOutcomes(n: number, cs: Candidate[], labels: string[]): string[] {
  type Life = { gain: boolean; v: number };
  const steps = cs.map((c): ((x: Life) => Life) | null => {
    const b = c.def.body;
    if (b.b === 'instead') {
      const [op] = b.do as { op?: string; who?: { ref?: string; role?: string }; amount?: { q?: string } }[];
      if (b.do.length !== 1 || op?.op !== 'loseLife' || op.who?.ref !== 'event' || op.who.role !== 'player' || op.amount?.q !== 'eventAmount') return null;
      return (x) => (x.gain && x.v > 0 ? { gain: false, v: x.v } : x);
    }
    if (b.b !== 'modify' || b.destination !== undefined || b.to !== undefined || b.amount === undefined || b.count !== undefined) return null;
    const a = b.amount;
    if (a.min !== undefined || a.round !== undefined) return null;
    if (a.set === 0 && a.mul === undefined && a.add === undefined) return (x) => (x.gain ? { gain: true, v: 0 } : x);
    if (a.set !== undefined) return null;
    if (a.mul !== undefined && a.add === undefined && Number.isInteger(a.mul)) return (x) => (x.gain && x.v > 0 ? { gain: true, v: x.v * a.mul! } : x);
    if (a.add !== undefined && a.mul === undefined && typeof a.add === 'number') return (x) => (x.gain && x.v > 0 ? { gain: true, v: Math.max(0, x.v + (a.add as number)) } : x);
    return null;
  });
  if (steps.some((f) => f === null)) return labels;
  const [f, h] = steps as ((x: Life) => Life)[];
  const start: Life = { gain: true, v: n };
  const ends = [h!(f!(start)), f!(h!(start))];
  if (ends[0]!.gain === ends[1]!.gain && ends[0]!.v === ends[1]!.v) return labels;
  const words = (x: Life): string => (x.v === 0 ? 'you gain no life' : `you ${x.gain ? 'gain' : 'lose'} ${x.v} life in all`);
  return labels.map((l, i) => `${l} (This first: ${words(ends[i]!)}.)`);
}

/** The event a CR 616.1 choice is about (" to 5 damage from Gisela, Blade of Goldnight to Gisela, Blade of Goldnight"), or nothing when it has no words. */
function about(g: Game, e: Proposed): string {
  const w = eventWords(g, e);
  return w === undefined ? '' : ` to ${w}`;
}

/** Labels that still read the same (two copies of one card) numbered in order ("#1", "#2"), so each button is told apart. */
function numbered(labels: string[]): string[] {
  const seen = new Map<string, number>();
  return labels.map((l) => {
    if (labels.filter((x) => x === l).length < 2) return l;
    const n = (seen.get(l) ?? 0) + 1;
    seen.set(l, n);
    return `${l} #${n}`;
  });
}

/**
 * The option labels of a CR 616.1 choice: the printed text of the ability each effect comes from (with its source's name for "~"), or what the effect does when
 * it has none; two options that would still read the same also name what each does.
 */
function labelsOf(cs: Candidate[], g: Game, chooser: PlayerId): string[] {
  // whose each effect is, when the effects are not all one player's: "you" and "an opponent" in their texts are that player (CR 109.5)
  const whose = new Set(cs.map((c) => c.controller)).size > 1;
  const named = (c: Candidate): string => (whose ? `${c.sourceName} (${c.controller === chooser ? 'yours' : `${g.s.players.find((p) => p.id === c.controller)?.name ?? c.controller}'s`})` : c.sourceName);
  const first = cs.map((c) => `${named(c)}: ${c.text !== undefined ? c.text.replace(/~/g, c.sourceName) : describe(c, g)}${redirectedTo(c, g, chooser)}`);
  return first.map((l, i) => (first.filter((x) => x === l).length > 1 && cs[i]!.text !== undefined ? `${l} (${describe(cs[i]!, g)})` : l));
}

/**
 * CR 614.9: a redirection to the creature its Aura or Equipment is attached to ("is dealt to enchanted creature instead", Pariah) names that creature, and
 * whose it is, so the player sees where the damage goes: " It goes to Prodigal Pyromancer (Bob's)." Empty for any other effect.
 */
function redirectedTo(c: Candidate, g: Game, chooser: PlayerId): string {
  const b = c.def.body as { b: string; to?: { ref?: string } };
  if (b.b !== 'redirect' || b.to?.ref !== 'attachedTo') return '';
  const at = g.s.objects[c.source.id]?.attachedTo;
  const o = typeof at === 'string' ? g.s.objects[at] : undefined;
  if (o === undefined || o.zone !== 'battlefield') return '';
  const whose = o.controller === chooser ? 'yours' : `${g.s.players.find((p) => p.id === o.controller)?.name ?? o.controller}'s`;
  return ` It goes to ${g.nameOf(o.id)} (${whose}).`;
}

function describe(c: Candidate, g: Game): string {
  const b = c.def.body;
  switch (b.b) {
    case 'prevent': {
      if (b.amount === 'all') return 'prevent the damage';
      // a "prevent the next N damage" shield says how much of it is left (CR 615.7)
      const left = c.recId !== undefined ? shieldBudgetLeft(g, c.recId) : undefined;
      if (left !== undefined) return `prevent the next ${left} damage`;
      return typeof b.amount === 'number' ? `prevent ${b.amount} of the damage` : 'prevent some of the damage';
    }
    case 'modify':
      if (b.destination) return `put it into ${b.destination.zone} instead`;
      if (b.count?.mul === 2 || b.amount?.mul === 2) return 'twice that many instead';
      if (b.count?.add !== undefined || b.amount?.add !== undefined) return 'more instead';
      return 'modify the event';
    case 'enters': return 'as it enters';
    case 'instead': return 'do something else instead';
    case 'insteadThen': return 'do something else first, then it happens'; // merge wave 8 (audit D4)
    case 'redirect': return 'the damage is dealt to another instead';
    case 'skip': return 'skip it';
    case 'regeneration': return 'regenerate it instead';
    case 'shieldCounter': return 'remove a shield counter instead';
    case 'umbraArmor': return 'remove all damage from it and destroy the Aura instead (umbra armor)';
    case 'healFirst': return 'the damage is dealt and the damage already marked is removed';
    case 'during': return 'something happens as it does';
    default: return 'change the event';
  }
}

/**
 * CR 616.1: who chooses among replacement effects: the affected object's controller (its owner if it has none), or the affected player. M6-0: dispatched
 * through effects/registries.ts#PROPOSAL_KINDS (the milestone 5 cases moved unchanged to effects/proposal-kinds/m5.ts; M6-1 reads `controllerOf`, D4).
 */
export function affectedPlayer(g: Game, e: Proposed): PlayerId {
  return kindOf(e).affectedPlayer(g, e);
}
