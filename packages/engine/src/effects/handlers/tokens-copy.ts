/**
 * The `copy` op (CR 707): copies of spells and abilities on the stack (CR 707.10: Twincast, Fork, storm) and tokens that are copies of objects (CR 707.2, 111:
 * "create a token that's a copy of target creature"). Owner: WP14.
 *
 *  - `result: 'spell'`: a copy of each spell or ability is put onto the stack under `who` (effects/perform-direct.ts#performCopyOnStack), with every choice made for the
 *    original (modes, X, targets, division, costs paid). It is not cast (CR 707.10). With `newTargets` its controller may choose new targets first (CR 707.10c:
 *    any number may stay, even illegal ones; a changed target must be legal); `true` asks for them without the "do you want to" question. The original is read
 *    as it last existed on the stack, so storm copies a spell that has been countered meanwhile (CR 702.40a, 608.2h).
 *  - `result: 'token'`: a token copy of each object, created through the pipeline like any token. Its definition is the object's copiable values (CR 707.2,
 *    111.4; statics/copy.ts#copiableOrWhy): the card definition itself when the object is no copy (token-defs.ts#copiableTokenDef: a copy of a double-faced
 *    object is double-faced, CR 707.8a), otherwise a single-faced definition built from the copiable values (token-defs.ts#tokenDefFromCopied: a copy of a copy,
 *    of a face-down object, CR 708.2, or with the step's exceptions, CR 707.9b, "except it's a 1/1": capability `op:copy.except`, M6-2).
 *  - M6-2 (CR 707.10f, `op:copy.permanentSpell`): a copy of a permanent spell is put onto the stack like any copy; as it resolves it becomes a token
 *    (core/move-parts/copy.ts).
 *
 * M6-4 (CR 707.8a): a token copy of a transformed permanent is double-faced and enters with its back face up (effects/perform-events.ts reads the face).
 * Resolved by hand: a token copy of a double-faced object with exceptions (CR 707.8a with 707.9), a copy
 * of a spell with exceptions, an exception whose number can't be worked out, a copy of a Room spell (CR 709.5b, 709.5d).
 */
import { CLEAVE, effectFor } from '../cleave';
import type { EffectProgram, EffectStep, Modification, TargetSpec } from '../../types/ability';
import type { PlayerId } from '../../types/ids';
import type { CardDef } from '../../types/card';
import type { GameObject, LastKnown, ObjHandle, TargetChoice } from '../../types/state';
import { abilityDefOnStack } from '../../rules/abilities';
import { modeInstances } from '../../rules/mode-instances';
import { auraTargetProgram } from '../../rules/attachment';
import { isMutating, MUTATE_TARGET } from '../../rules/merge';
import { charsOfObject, controllerOf, isPermanentCard } from '../../rules/characteristics';
import { targetOptions } from '../../rules/targets';
import { hasSharedTypeLine } from '../../rules/base-parts/room';
import { charsFromCopiable, concreteSnapshot, copiableOrWhy } from '../../statics/copy';
import type { ExecCtx, StepHandler, StepResult } from '../api';
import { evalQty } from '../eval';
import { performCopyOnStack, performExiledCardOnStack } from '../perform-direct';
import { performLink } from '../perform'; // edh-next-130
import { formerIds } from '../../rules/history'; // edh-next-130
import { propose } from '../propose';
import { installRetargetFinder, readInfo, resolveObjs, resolvePlayers } from '../refs';
import { runSteps } from '../run';
import { announcer, spellProgramsOf } from '../../triggers/wiring';
import { whoseTarget } from '../../rules/whose';
import { oracleTextsOf } from '../../rules/ability-label';
import { copiableTokenDef, exceptedSpellDef, flipTokenDefFromCopied, tokenDefFromCopied, transformingTokenDefFromCopied, withoutKeywordDef, type CopiedFace } from './token-defs';
import { extraSpellCopies, ruleDenial } from '../../statics/hooks';
import { tokenAttachment } from './tokens-attach';
import { tokensCreatedSince } from './tokens-create';
import { actOn, addToLink, bindAs, byHand, did, enterAttacking, enteringAttacking, enterBlocking, firstPlayer, NOTHING, wholeNumber } from './zones-util';
import { goneTargetWords } from '../illegal-targets';

type Copy = Extract<EffectStep, { op: 'copy' }>;

/** The target specs of a spell or ability on the stack, parallel to `StackInfo.targets` (the effective program: chosen modes in printed order, then its own; CR 700.2d). */
export function targetSpecsOf(cx: ExecCtx, o: GameObject, modeTexts?: Map<string, string>): TargetSpec[] | null {
  const info = o.stack!;
  let programs: EffectProgram[];
  if (o.kind === 'ability') {
    const def = abilityDefOnStack(cx.g.s, o);
    if (!def || !('effect' in def) || def.effect === undefined) return null;
    programs = [def.effect];
  } else {
    const def = cx.g.s.defs[o.defId];
    if (!def) return null;
    // CR 702.102b, 702.102d: a fused split spell has the spell abilities of both halves, left then right, as it was announced with them
    // edh-cast-2 (CR 115.1b, 303.4a, 702.140a): the specs are the ones the spell was announced with (actions/cast.ts#spellPrograms: the Aura's enchant target first, then the spell abilities), so an Aura spell's enchant target
    // (also a bestowed one's) is included; a mutating spell's own target follows (rules/merge.ts#MUTATE_TARGET)
    const c = charsOfObject(cx.g.s, o);
    const aura = auraTargetProgram(c);
    programs = [...(aura ? [aura] : []), ...c.abilities.flatMap((a) => (a.def.kind === 'spell' ? [effectFor(a.def, info.costsPaid.alternative === CLEAVE)] : []))]; // edh-next-100 (CR 702.148a, 707.10): a spell cast for its cleave cost has the cleaved text, so its copies and retargets do
  }
  const out: TargetSpec[] = [];
  for (const p of programs) {
    if (p.modes) {
      const insts = modeInstances(p, info.modes);
      for (const inst of insts) out.push(...(inst?.program.targets ?? [])); // std-blb (CR 700.2d): each instance's own targets
      // CR 700.2, 707.10c: with two or more chosen modes that have targets, each target's mode text, for the question that changes the copy's targets
      const targeted = insts.filter((inst) => inst !== undefined && inst.program.targets.length > 0);
      if (modeTexts !== undefined && targeted.length > 1) for (const inst of targeted) for (const t of inst!.program.targets) modeTexts.set(t.id, inst!.option.text);
    }
    out.push(...p.targets);
  }
  for (const sp of info.splice ?? []) for (const p of sp.programs) out.push(...p.targets); // edh-next-69 (CR 702.47b, 707.10): the targets of the spliced text follow the spell's own
  if (isMutating(o)) out.push(MUTATE_TARGET);
  return out;
}

/**
 * The current targets of a stack object, for a question about changing them (targets are public, CR 601.2c, 115.1): "Now it targets Bob, Grizzly Bears."
 * A target that no longer exists is named from its last known information ("Grizzly Bears, which left the battlefield"), else "a target that is gone".
 */
export function currentTargetsWords(g: ExecCtx['g'], targets: readonly (readonly TargetChoice[])[]): string {
  const names = targets.flat().map((t) => (t.kind === 'player' ? g.player(t.id).name : g.s.objects[t.id] !== undefined ? g.nameOf(t.id) : goneTargetWords(g, t.id)));
  return names.length > 0 ? `Now it targets ${names.join(', ')}.` : '';
}

/**
 * CR 707.10c: the copy's controller may change any of its targets; a new target must be legal, an unchanged one may stay even if illegal. The number of targets
 * of each instance of the word "target" stays the same. One `chooseTargets` decision per spec that has targets, listing the current targets and every legal one.
 */
function chooseNewTargets(cx: ExecCtx, st: Copy, original: GameObject, who: PlayerId, copyDefId?: string): TargetChoice[][] {
  const g = cx.g;
  const current = original.stack!.targets;
  if (!st.newTargets || current.every((l) => l.length === 0)) return current;
  const modeTexts = new Map<string, string>();
  const specs = targetSpecsOf(cx, original, modeTexts);
  if (!specs || specs.length !== current.length) return current; // the specs can't be matched with the choices: the copy keeps them (CR 707.10)
  if (st.newTargets === 'may') {
    const yes = g.choose({ kind: 'yesNo', player: who, prompt: `Choose new targets for the copy of ${copiedName(g, original.id)}? ${currentTargetsWords(g, current)}`, yesLabel: 'Choose new targets', noLabel: 'Keep the targets', rules: ['CR 707.10c'] }).yes;
    if (!yes) return current;
  }
  const sourceId = g.s.objects[original.id] ? original.stack?.sourceId ?? original.id : original.stack?.sourceId;
  // CR 707.9b, 707.10c, 115.1: a copy made with exceptions ("except that the copy is red", Fork) has them as it gets its new targets, so a spell that is its own source is
  // judged with the copy's definition (protection and "hexproof from" read the copy's colours, not the original's)
  const view = copyDefId !== undefined && copyDefId !== original.defId && sourceId === original.id && g.s.objects[original.id] !== undefined
    ? { ...g.s, objects: { ...g.s.objects, [original.id]: { ...g.s.objects[original.id]!, defId: copyDefId } } }
    : g.s;
  const out: TargetChoice[][] = current.map((list) => list.map((t) => ({ ...t })));
  current.forEach((list, i) => {
    if (list.length === 0) return;
    const spec = specs[i]!;
    // "another target" (CR 115.3, `distinctFrom`): a new target may not be one the listed specs of the copy have (as chosen so far).
    const taken = new Set((spec.distinctFrom ?? []).flatMap((id) => { const j = specs.findIndex((x) => x.id === id); return j >= 0 ? out[j]!.map((t) => t.id) : []; }));
    const legal = targetOptions(view, spec, who, sourceId);
    const objects = [...new Set([...list.filter((t) => t.kind === 'object').map((t) => t.id), ...legal.objects.filter((id) => !taken.has(id))])];
    const players = [...new Set([...list.filter((t) => t.kind === 'player').map((t) => t.id), ...legal.players.filter((id) => !taken.has(id))])];
    // CR 707.10c: the copy has as many targets as the original in each place; a spec with a variable number says how many
    const fixed = typeof spec.min === 'number' && spec.min === spec.max;
    const howMany = fixed ? '' : `: ${list.length} target${list.length === 1 ? '' : 's'}, as many as the original`;
    out[i] = g.choose({
      kind: 'chooseTargets', player: who, prompt: `Choose the targets of the copy (${spec.text}${modeTexts.has(spec.id) ? `, mode "${modeTexts.get(spec.id)!.trim().replace(/\.$/, '')}"` : ''})${howMany}. ${currentTargetsWords(g, [list])}`, targetText: spec.text,
      objects, players, min: list.length, max: list.length, rules: ['CR 707.10c'],
    }).targets;
  });
  return out;
}

/**
 * edh-cast-14 (CR 707.10c, 115.1, 601.2c, 608.2b; Scryfall ruling 2018-03-16 of Zada): the objects `retargetEach` names that are a legal target in every place the original spell has a target ("any
 * creature you control that couldn't be targeted by the original spell is just ignored"). A spell with a list of several targets in one place, a "another target" rule, or an ability on the stack
 * is not automated.
 */
function retargetCandidates(cx: ExecCtx, st: Copy, original: GameObject, who: PlayerId): { kind: 'object' | 'player'; id: string }[] | { reason: string } {
  const g = cx.g;
  const current = original.stack!.targets;
  // edh-j-506 (Agrus Kos, Eternal Soldier): `retargetEach` copies an ability on the stack too ("copy that ability for each other creature you control that ability could target")
  const specs = original.kind === 'ability' && st.retargetAll !== true && st.retargetEach === undefined ? null : targetSpecsOf(cx, original);
  if (!specs || specs.length !== current.length || current.every((l) => l.length === 0)) return { reason: 'a copy per object of a spell with no target, or targets the engine cannot match (CR 707.10c)' };
  if (current.some((l) => l.length > 1) || specs.some((sp) => sp.distinctFrom !== undefined && sp.distinctFrom.length > 0)) return { reason: 'a copy per object of a spell with several targets in one place or an "another target" rule is not automated (CR 115.3, 707.10c)' };
  // every place holds the one object (the spell "targets only" it, Zada): a spell whose places hold different objects is copied by hand
  if (new Set(current.flat().map((t) => `${t.kind}:${t.id}`)).size > 1) return { reason: 'a copy per object of a spell whose targets are different objects is not automated (CR 707.10c)' };
  const sourceId = original.stack?.sourceId ?? original.id;
  // edhe32 (CR 115.1, 707.10c; Ink-Treader Nephilim ruling: "the ability cares about who cast the original spell when determining which other creatures that spell could target"): what the spell could
  // target is judged for the spell's own controller, whoever puts the copies on the stack (`who`)
  const caster = original.controller;
  const out: { kind: 'object' | 'player'; id: string }[] = [];
  // edh-next-74 (CR 707.10c, 115.1, 601.2c; Radiate, Radiant Performer; Scryfall rulings 2018-03-16 of Radiate): "for each other permanent or player the spell could target": every permanent and every player,
  // other than the object or player the original targets, that is a legal target in every place the original has a target, in the order of the game's objects and then the players
  if (st.retargetAll === true) {
    const only = current.flat()[0]!;
    for (const id of Object.keys(g.s.objects)) {
      const o = g.s.objects[id]!;
      if (o.zone !== 'battlefield' || (only.kind === 'object' && only.id === id)) continue;
      if (current.every((list, i) => list.length === 0 || targetOptions(g.s, specs[i]!, caster, sourceId).objects.includes(id))) out.push({ kind: 'object', id });
    }
    for (const id of g.s.players.map((p) => p.id)) {
      if (only.kind === 'player' && only.id === id) continue;
      if (current.every((list, i) => list.length === 0 || targetOptions(g.s, specs[i]!, caster, sourceId).players.includes(id))) out.push({ kind: 'player', id });
    }
    return out;
  }
  // edh-next-57 (CR 707.10c, 115.1; Precursor Golem, Mirrorwing Dragon, Scryfall ruling 2018-03-16 of Zada): "for each OTHER <objects> that the spell could target" is other than the object(s) the original spell
  // targets, which keep the original and get no copy of their own: a filter's `other` (other than the object that has the ability, said of Zada, who is the one target) is read that way here, so a
  // Golem that is not the target gets a copy even when it is the object that has the ability (Precursor Golem)
  // edhd60 (CR 707.10c, 115.1; Frontline Heroism): the copy targets the one object `targetsObject` names, when it is a legal target in every place the original has a target
  if (st.targetsObject !== undefined) {
    const sole: { kind: 'object' | 'player'; id: string }[] = [];
    for (const h of resolveObjs(cx, st.targetsObject)) {
      if (h.zone !== 'battlefield' || !g.s.objects[h.id]) continue;
      if (current.every((list, i) => list.length === 0 || targetOptions(g.s, specs[i]!, caster, sourceId).objects.includes(h.id)) && !sole.some((x) => x.id === h.id)) sole.push({ kind: 'object', id: h.id });
    }
    // edh-next-133 (CR 115.1, 608.2b; Ivy, Gleeful Spellthief ruling 2022-09-09: "If Ivy isn't a legal target for the spell, no copy can be created"): no legal object, no copy
    if (sole.length === 0) g.log(`No copy of ${copiedName(g, original.id)} is created: the object the copy must target is not a legal target of it.`, { rules: ['CR 707.10e', 'CR 115.1'], level: 'action' });
    return sole.length <= 1 ? sole : { reason: 'more than one object the copy must target (CR 707.10c, 115.1)' };
  }
  const ref = st.retargetEach ?? st.retargetOne!.among; // edh-f-10: the group one copy's target is chosen from is found like the group of a copy for each
  const otherThanTarget = ref.ref === 'each' && ref.filter.other === true;
  const group = otherThanTarget ? { ...ref, filter: { ...ref.filter, other: undefined } } : ref;
  const targeted = otherThanTarget ? new Set(current.flat().map((t) => `${t.kind}:${t.id}`)) : new Set<string>();
  for (const h of resolveObjs(cx, group)) {
    if (h.zone !== 'battlefield' || !g.s.objects[h.id]) continue;
    if (targeted.has(`object:${h.id}`)) continue;
    const ok = current.every((list, i) => list.length === 0 || targetOptions(g.s, specs[i]!, caster, sourceId).objects.includes(h.id));
    if (ok && !out.some((x) => x.id === h.id)) out.push({ kind: 'object', id: h.id });
  }
  // edh-f-10 (CR 108.4, 115.1; Exterminator Magmarch: "another opponent controls ..."): only objects of a player who controls none of the original's targets and is not one of them
  if (st.retargetOne?.otherController === true) {
    // review (CR 608.2h): a targeted permanent that has left the battlefield since is judged by its last known controller, so its controller's other permanents stay excluded; with
    // no last known information the copy is made by hand
    const holderOf = (t: { kind: 'object' | 'player'; id: string }): string | undefined => (t.kind === 'player' ? t.id : g.s.objects[t.id] ? controllerOf(g.s, t.id) : g.s.lki[t.id]?.object.controller);
    const holders = current.flat().map(holderOf);
    if (holders.some((h) => h === undefined)) return { reason: 'the controller of a target that left the battlefield is not known ("another opponent", CR 608.2h)' };
    return out.filter((x) => !holders.includes(controllerOf(g.s, x.id)));
  }
  return out;
}

// edh-f-10 (CR 115.1, 603.4; Beamsplitter Mage): the condition "that spell could target" asks for the same candidates the copy would choose from; a spell the engine cannot
// retarget by itself answers true (the copy is then made by hand, never silently skipped)
installRetargetFinder((cx, spell, among, otherController) => {
  const r = retargetCandidates(cx, { op: 'copy', what: { ref: 'self' }, result: 'spell', who: { ref: 'you' }, retargetOne: { among, ...(otherController ? { otherController: true as const } : {}) } } as Copy, spell, spell.controller);
  return 'reason' in r || r.length > 0;
});

/** std-copy-1 (CR 707.10, 101.2): an ability that says "This ability can't be copied", or a spell that "can't be copied" (statics/hooks.ts#ruleDenial, `beCopied`). */
function uncopiable(cx: ExecCtx, original: GameObject): boolean {
  if (original.kind === 'ability') {
    const def = abilityDefOnStack(cx.g.s, original);
    return def !== undefined && def !== null && def.kind === 'activated' && def.uncopiable === true;
  }
  return cx.g.s.objects[original.id] !== undefined && ruleDenial(cx.g.s, { action: 'beCopied', subject: original.id }) !== null;
}

/**
 * edh-j-605 (CR 707.10, 707.10c, 115.1, 608.2d, 608.2h; Zevlor, Elturel Exile and its rulings of 2022-06-10): "for each other opponent, choose that player or a permanent they control, copy that
 * spell, and the copy targets the chosen player or permanent": the opponents of the copy's controller other than the one the spell targets (or whose permanent it targets), in turn order; the
 * controller chooses, for each, that opponent or a permanent that opponent controls; the copy is made only when the choice is a legal target in every place the original has a target
 * ("if the chosen player or permanent isn't a legal target for the spell, the copy won't be created"); the copies go onto the stack in the order the controller chooses. A spell whose targets
 * the engine cannot match is copied by hand.
 */
function copyForEachOtherOpponent(cx: ExecCtx, original: GameObject, who: PlayerId, ownDefId: string | undefined): { made: ObjHandle[] } | { reason: string } {
  const g = cx.g;
  const current = original.stack!.targets;
  const specs = original.kind === 'ability' ? null : targetSpecsOf(cx, original);
  if (!specs || specs.length !== current.length || current.every((l) => l.length === 0)) return { reason: 'a copy per opponent of a spell with no target, or targets the engine cannot match (CR 707.10c)' };
  if (current.some((l) => l.length > 1) || new Set(current.flat().map((t) => `${t.kind}:${t.id}`)).size > 1) return { reason: 'a copy per opponent of a spell with several targets is not automated (CR 115.9c, 707.10c)' };
  const sourceId = original.stack?.sourceId ?? original.id;
  const caster = original.controller;
  const held = current.flat()[0]!;
  // the opponent the original spell targets, or whose permanent it targets (judged by last known information once the permanent has left, CR 608.2h)
  const holder = held.kind === 'player' ? held.id : g.s.objects[held.id] ? controllerOf(g.s, held.id) : g.s.lki[held.id]?.object.controller;
  if (holder === undefined) return { reason: 'the controller of a target that left the battlefield is not known ("each other opponent", CR 608.2h)' };
  const legal = (t: { kind: 'object' | 'player'; id: string }): boolean => current.every((list, i) => {
    if (list.length === 0) return true;
    const opts = targetOptions(g.s, specs[i]!, caster, sourceId);
    return t.kind === 'object' ? opts.objects.includes(t.id) : opts.players.includes(t.id);
  });
  const picks: { kind: 'object' | 'player'; id: string }[] = [];
  for (const opp of resolvePlayers(cx, { ref: 'each', who: 'opponent' })) {
    if (opp === holder) continue;
    const objects = Object.keys(g.s.objects).filter((id) => g.s.objects[id]!.zone === 'battlefield' && !g.s.objects[id]!.phasedOut && controllerOf(g.s, id) === opp);
    const ans = g.choose({ kind: 'chooseTargets', player: who, prompt: `Choose ${g.player(opp).name} or a permanent they control; the copy of ${copiedName(g, original.id)} targets it.`, targetText: 'player or permanent', objects, players: [opp], min: 1, max: 1, rules: ['CR 608.2d', 'CR 707.10c'] }).targets;
    const t = ans[0];
    if (!t) continue;
    if (!legal(t)) {
      g.log(`No copy of ${copiedName(g, original.id)} is created for ${g.player(opp).name}: the chosen ${t.kind === 'player' ? 'player' : 'permanent'} is not a legal target of it.`, { rules: ['CR 707.10c', 'CR 115.1'], level: 'action' });
      continue;
    }
    picks.push(t);
  }
  let order = picks;
  if (picks.length > 1) {
    const label = (t: { kind: 'object' | 'player'; id: string }): string => (t.kind === 'player' ? g.player(t.id).name : g.nameOf(t.id) + whoseTarget(g, t.id));
    const ans = g.choose({ kind: 'order', player: who, prompt: `Choose the order in which the copies of ${copiedName(g, original.id)} are put onto the stack.`, items: picks.map((t) => ({ id: t.id, label: label(t) })), rules: ['CR 707.10', 'CR 405.1'] });
    order = [...ans.ids.flatMap((id) => picks.filter((t) => t.id === id)), ...picks.filter((t) => !ans.ids.includes(t.id))];
  }
  const made: ObjHandle[] = [];
  for (const t of order) {
    const targets = current.map((list) => list.map(() => ({ kind: t.kind, id: t.id })));
    const id = performCopyOnStack(g, original, who, targets, ownDefId);
    made.push({ id, zone: 'stack' });
    g.log(`${g.player(who).name} puts a copy of ${copiedName(g, original.id)} onto the stack${copyModesWords(g, id)} targeting ${t.kind === 'player' ? g.player(t.id).name : g.nameOf(t.id) + whoseTarget(g, t.id)}.`, { rules: ['CR 707.10', 'CR 707.10c'], level: 'action' });
  }
  return { made };
}

/** edh-j-530 (CR 400.7, 608.2h): what a spell was on the stack when it was exiled from there, for the card now in exile (the last known information keeps the id the move gave it). */
function exiledSpellInfo(cx: ExecCtx, h: ObjHandle): LastKnown | undefined {
  if (h.zone !== 'exile') return undefined;
  const cur = cx.g.s.objects[h.id];
  if (!cur || cur.zone !== 'exile') return undefined;
  const lki = Object.entries(cx.g.s.lki).find(([id, l]) => l.leftZone === 'stack' && l.object.kind !== 'ability' && (l.newId === h.id || (l.newId === undefined && id === h.id)));
  return lki?.[1];
}

function copySpells(cx: ExecCtx, st: Copy, who: PlayerId, n: number): StepResult {
  const g = cx.g;
  const made: ObjHandle[] = [];
  const originals: GameObject[] = [];
  // CLOUD std-misc (CR 707.9b): the exceptions with their numbers worked out now (CR 608.2h); each copy's definition is made before any copy is put on the stack
  const ex = concreteExcept(cx, st.except ?? []);
  if ('reason' in ex) return byHand(cx, st, ex.reason);
  // edh-next-137 (CR 707.9b, 707.10, 306.5b; Ob Nixilis, the Adversary): "the copy has starting loyalty X": its printed loyalty, worked out now (CR 608.2h)
  const loyalty = st.startingLoyalty === undefined ? undefined : evalQty(cx, st.startingLoyalty);
  if (st.startingLoyalty !== undefined && (loyalty === undefined || !Number.isInteger(loyalty) || loyalty < 0)) return byHand(cx, st, 'the starting loyalty of the copy can\'t be worked out (CR 707.9b)');
  const defs = new Map<string, CardDef>();
  const exiledCards = new Map<string, string>(); // the original spell's id -> the card in exile that is put onto the stack as it (ofExiledSpell)
  for (const h of resolveObjs(cx, st.what)) {
    if (st.exceptThis === true && h.id === cx.stackId) continue; // edh-cast-15 (CR 113.7a): "all other abilities" leaves out the ability being resolved
    // edh-j-530 (CR 707.10, 400.7, 608.2h; Ertai's Meddling): the spell a card in exile was exiled from the stack as: the last known information the move kept (its targets, X and modes)
    const exiledFrom = st.ofExiledSpell === true ? exiledSpellInfo(cx, h) : undefined;
    if (st.ofExiledSpell === true && exiledFrom === undefined) continue;
    const info = exiledFrom ?? readInfo(cx, h); // as it is, or as it last existed on the stack (CR 608.2h, 702.40a)
    const original = info?.object;
    if (!original || !original.stack || (exiledFrom === undefined && h.zone !== 'stack' && info.leftZone !== 'stack')) continue;
    // std-copy-1 (CR 707.10, 101.2): "This ability can't be copied." (ActivatedAbilityDef.uncopiable) and "This spell can't be copied." (a `cant` beCopied restriction
    // of the spell): no copy is put onto the stack (an ability whose definition can't be read is copied as before; Gogo's own is always readable)
    if (uncopiable(cx, original)) {
      g.log(`${g.nameOf(original.id)} can't be copied.`, { rules: ['CR 707.10', 'CR 101.2'], level: 'info' });
      continue;
    }
    // FAST5X E8 review: a copy of a Room spell has both halves' copiable values (CR 709.5b) and becomes a token Room (CR 707.10f) whose designations no rule
    // spells out for a spell that was not cast (CR 709.5d): resolved by hand, as statics/copy.ts#copiableOrWhy refuses a token copy of one
    const def = g.s.defs[original.defId];
    if (original.kind !== 'ability' && def && def.layout === 'split' && def.faces.length > 1 && hasSharedTypeLine(def)) {
      return byHand(cx, st, 'copying a Room spell is not automated yet (CR 709.5b, 709.5d)');
    }
    // CR 707.2, 708.2, 707.9b (A-8): the exceptions would be applied to the real card's definition, not to the face-down spell's nameless 2/2: not automated (fail closed)
    if (original.faceDown && original.kind !== 'ability' && (ex.length > 0 || loyalty !== undefined || st.exceptKeyword !== undefined)) return byHand(cx, st, 'a copy with exceptions of a face-down spell is not automated yet (CR 707.2, 708.2, 707.9b)');
    if (ex.length > 0 || loyalty !== undefined) {
      if (original.kind === 'ability' || original.prototyped === true || !def) return byHand(cx, st, 'a copy with exceptions of an ability or a prototyped spell is not automated (CR 707.9b, 707.10, 719.3c)');
      const d = exceptedSpellDef(def, original.face, ex, loyalty, original.stack.fused);
      if ('reason' in d) return byHand(cx, st, d.reason);
      defs.set(original.id, d);
    }
    // edh-e-156 (CR 702.50a, 707.9b; epic): "copy this spell except for its epic ability": the copy's definition has no ability of that keyword (on top of the exceptions above)
    if (st.exceptKeyword !== undefined) {
      if (original.kind === 'ability' || original.prototyped === true || !def) return byHand(cx, st, 'a copy without a keyword of an ability or a prototyped spell is not automated (CR 707.9b, 707.10, 719.3c)');
      const base = defs.get(original.id) ?? def;
      const d = withoutKeywordDef(base, original.face, st.exceptKeyword);
      if ('reason' in d) return byHand(cx, st, d.reason);
      defs.set(original.id, d);
    }
    if (exiledFrom !== undefined) exiledCards.set(original.id, h.id);
    originals.push(original);
  }
  for (const original of originals) {
    // edh-j-530 (CR 707.10, 400.7, 608.2h; Ertai's Meddling): "puts it onto the stack as a copy of the original spell": the card itself leaves exile for the
    // stack with the original spell's choices (once: it is no longer exiled), and resolves as that card (a permanent spell becomes the card, not a token)
    const exiledCard = exiledCards.get(original.id);
    if (exiledCard !== undefined) {
      if (defs.has(original.id) || st.eachOtherOpponent === true || st.retargetEach !== undefined || st.retargetAll === true || st.targetsObject !== undefined || st.retargetOne !== undefined || st.newTargets !== undefined || n !== 1) {
        return byHand(cx, st, 'putting an exiled card onto the stack as a copy of its spell with other instructions is not automated (CR 707.10)');
      }
      const id = performExiledCardOnStack(g, exiledCard, original, who);
      if (id === null) continue;
      made.push({ id, zone: 'stack' });
      const targets = g.s.objects[id]!.stack!.targets.flat();
      g.log(`${g.player(who).name} puts ${g.nameOf(id)} onto the stack from exile as a copy of the original spell${targets.length > 0 ? ` targeting ${targets.map((t) => (t.kind === 'player' ? g.player(t.id).name : g.nameOf(t.id) + whoseTarget(g, t.id))).join(', ')}` : ''}.`, { rules: ['CR 707.10', 'CR 608.2h'], level: 'action' });
      continue;
    }
    const own = defs.get(original.id);
    if (own) g.addDef(own);
    // edh-j-605 (CR 707.10c, 608.2d; Zevlor, Elturel Exile): a copy for each other opponent, targeting the player or permanent the controller chooses for that opponent
    if (st.eachOtherOpponent === true) {
      const r = copyForEachOtherOpponent(cx, original, who, own?.id);
      if ('reason' in r) return byHand(cx, st, r.reason);
      made.push(...r.made);
      continue;
    }
    // edh-cast-14 (CR 707.10, 707.10c, 115.1, 601.2c; Zada, Hedron Grinder): one copy for each object of the group that the spell could target, each targeting only that object
    if (st.retargetEach !== undefined || st.retargetAll === true || st.targetsObject !== undefined || st.retargetOne !== undefined) {
      if (st.different !== true && st.targetsObject === undefined && st.retargetOne === undefined) return byHand(cx, st, 'a copy per object that does not say each copy targets a different one (CR 707.10c)');
      const objs = retargetCandidates(cx, st, original, who);
      if ('reason' in objs) return byHand(cx, st, objs.reason);
      let order = objs;
      if (st.retargetOne !== undefined) {
        // edh-f-10 (CR 608.2d, 707.10c; Beamsplitter Mage): "choose one of those creatures": the copy's controller chooses one as the instruction is carried out; none, no copy
        if (objs.length === 0) g.log(`No copy of ${copiedName(g, original.id)} is created: there is no other object it could target.`, { rules: ['CR 707.10c', 'CR 115.1'], level: 'action' });
        const pick = objs.length > 1 ? g.choose({ kind: 'chooseObjects', player: who, options: objs.map((t) => t.id), min: 1, max: 1, prompt: `Choose what the copy of ${copiedName(g, original.id)} targets`, rules: ['CR 608.2d', 'CR 707.10c'] }).ids : objs.map((t) => t.id);
        order = objs.filter((t) => t.id === pick[0]).slice(0, 1);
      } else if (st.payEach !== undefined) {
        // edh-k-49 (CR 707.10c, 118.1, 601.2c, 608.2d; Feather, Radiant Arbiter; Scryfall rulings): "you may choose any number of other creatures that spell could target and pay {2} for each of those
        // creatures. If you do, ...": the choice is made as the instruction is carried out, the payment is one payment of the cost times the number chosen; unpaid (or none chosen), no copy
        if (st.who.ref !== 'you') return byHand(cx, st, 'a copy per chosen object paid for by a player other than the controller of the ability (CR 118.1)');
        const picked = objs.length === 0 ? [] : g.choose({ kind: 'chooseObjects', player: who, options: objs.map((t) => t.id), min: 0, max: objs.length, prompt: `Choose any number of objects ${g.nameOf(original.id)} could target; you pay for each, and each gets a copy of it`, rules: ['CR 608.2d', 'CR 707.10c'] }).ids;
        const chosen = objs.filter((t) => picked.includes(t.id));
        const paid = chosen.length > 0 && runSteps(cx, [{ op: 'pay', who: { ref: 'you' }, cost: { mana: st.payEach }, times: chosen.length }]).performed;
        if (!paid) g.log(`No copy of ${copiedName(g, original.id)} is created: ${chosen.length === 0 ? 'no creature was chosen' : 'the payment was not made'}.`, { rules: ['CR 608.2d', 'CR 118.1'], level: 'action' });
        order = paid ? chosen : [];
        if (order.length > 1) {
          const label = (t: { kind: 'object' | 'player'; id: string }): string => (t.kind === 'player' ? g.player(t.id).name : g.nameOf(t.id) + whoseTarget(g, t.id));
          const ans = g.choose({ kind: 'order', player: who, prompt: `Choose the order in which the copies of ${copiedName(g, original.id)} are put onto the stack.`, items: order.map((t) => ({ id: t.id, label: label(t) })), rules: ['CR 707.10', 'CR 405.1'] });
          order = [...ans.ids.flatMap((id) => order.filter((t) => t.id === id)), ...order.filter((t) => !ans.ids.includes(t.id))];
        }
      } else if (objs.length > 1) {
        // CR 707.10: their controller puts them onto the stack in the order they choose (the first chosen goes first, so resolves last)
        const label = (t: { kind: 'object' | 'player'; id: string }): string => (t.kind === 'player' ? g.player(t.id).name : g.nameOf(t.id) + whoseTarget(g, t.id));
        const ans = g.choose({ kind: 'order', player: who, prompt: `Choose the order in which the copies of ${copiedName(g, original.id)} are put onto the stack.`, items: objs.map((t) => ({ id: t.id, label: label(t) })), rules: ['CR 707.10', 'CR 405.1'] });
        order = [...ans.ids.flatMap((id) => objs.filter((t) => t.id === id)), ...objs.filter((t) => !ans.ids.includes(t.id))];
      }
      for (const target of order) {
        const targets = original.stack!.targets.map((list) => list.map(() => ({ kind: target.kind, id: target.id })));
        const id = performCopyOnStack(g, original, who, targets, own?.id);
        made.push({ id, zone: 'stack' });
        g.log(`${g.player(who).name} puts a copy of ${copiedName(g, original.id)} onto the stack${copyModesWords(g, id)} targeting ${target.kind === 'player' ? g.player(target.id).name : g.nameOf(target.id) + whoseTarget(g, target.id)}.`, { rules: ['CR 707.10', 'CR 707.10c'], level: 'action' });
      }
      // edh-cast-13 (CR 614.1a, 707.10c; Twinning Staff): "instead copy it that many times plus an additional time": the additional copy of a spell, whose new targets may be chosen
      const more = original.kind === 'ability' || order.length === 0 ? 0 : extraSpellCopies(g.s, who);
      for (let i = 0; i < more; i++) {
        const targets = chooseNewTargets(cx, { ...st, newTargets: 'may' }, original, who, own?.id);
        const id = performCopyOnStack(g, original, who, targets, own?.id);
        made.push({ id, zone: 'stack' });
        g.log(`${g.player(who).name} puts an additional copy of ${copiedName(g, original.id)} onto the stack${copyModesWords(g, id)}.`, { rules: ['CR 707.10', 'CR 707.10c', 'CR 614.1a'], level: 'action' });
      }
      continue;
    }
    // M6-2: a copy of a permanent spell becomes a token as it resolves (CR 707.10f, core/move-parts/copy.ts)
    for (let i = 0; i < n; i++) {
      const targets = chooseNewTargets(cx, st, original, who, own?.id);
      const id = performCopyOnStack(g, original, who, targets, own?.id);
      made.push({ id, zone: 'stack' });
      g.log(`${g.player(who).name} puts a copy of ${copiedName(g, original.id)} onto the stack${copyModesWords(g, id)}${targets.flat().length > 0 ? ` targeting ${targets.flat().map((t) => (t.kind === 'player' ? g.player(t.id).name : g.nameOf(t.id) + whoseTarget(g, t.id))).join(', ')}` : ''}.`, {
        rules: ['CR 707.10', ...(st.newTargets ? ['CR 707.10c'] : [])], level: 'action',
      });
    }
    // edh-cast-13 (CR 707.10, 614.1a, 707.10c; Twinning Staff): "instead copy it that many times plus an additional time. You may choose new targets for the additional copy."
    // One more copy for each such effect of the copier, of a spell only (an ability is no spell), whose targets they may change even where the original copy's may not
    const extra = original.kind === 'ability' ? 0 : extraSpellCopies(g.s, who);
    for (let i = 0; i < extra && n > 0; i++) {
      const targets = chooseNewTargets(cx, { ...st, newTargets: 'may' }, original, who, own?.id);
      const id = performCopyOnStack(g, original, who, targets, own?.id);
      made.push({ id, zone: 'stack' });
      g.log(`${g.player(who).name} puts an additional copy of ${copiedName(g, original.id)} onto the stack${copyModesWords(g, id)}.`, { rules: ['CR 707.10', 'CR 707.10c', 'CR 614.1a'], level: 'action' });
    }
  }
  if (st.gains !== undefined) copiesGain(cx, st.gains, made);
  bindAs(cx, st.as, made);
  return did(made.length);
}

/** The name a copy is bound to while the effect of `gains` is created (never a name the parser writes: those are letters and digits). */
const GAINS_NAME = '@copy.gains';

/**
 * std-copy-1 (CR 611.2a, 613.1f, 400.7a, 707.10f): "The copy gains haste and "..."" / "If the copy is a permanent spell, it gains haste.": each copy put onto the stack
 * (a permanent spell only, with `ifPermanent`: CR 110.4b, its characteristics on the stack) gains the abilities with no duration, a resolved layer-6 effect created as
 * an `effect` step would create it (effects/handlers/lasting.ts); the token the copy becomes keeps it (core/move-parts/spell-effects.ts).
 */
function copiesGain(cx: ExecCtx, gains: NonNullable<Copy['gains']>, made: readonly ObjHandle[]): void {
  const g = cx.g;
  for (const h of made) {
    const o = g.s.objects[h.id];
    if (!o || o.zone !== 'stack') continue;
    if (gains.ifPermanent === true && !isPermanentCard(charsOfObject(g.s, o))) continue;
    bindAs(cx, GAINS_NAME, [h]);
    runSteps(cx, [{ op: 'effect', duration: { d: 'permanent' }, effects: [{ s: 'continuous', affects: { ref: 'bound', name: GAINS_NAME }, mods: [{ layer: 6, add: gains.add }] }] }]);
  }
}

/** The step's exceptions with every number worked out now (CR 608.2h), or why one can't be. */
function concreteExcept(cx: ExecCtx, except: readonly Modification[]): Modification[] | { reason: string } {
  const out: Modification[] = [];
  for (const m of except) {
    if (m.layer === '1a' || m.layer === '1b' || m.layer === 3 || m.layer === 2) return { reason: `a copy exception of layer ${m.layer} is not automated (CR 707.9)` };
    if (m.layer === '7a' || m.layer === '7b' || m.layer === '7c') {
      const p = m.power === undefined ? undefined : evalQty(cx, m.power);
      const t = m.toughness === undefined ? undefined : evalQty(cx, m.toughness);
      if ((m.power !== undefined && p === undefined) || (m.toughness !== undefined && t === undefined)) return { reason: 'a number in the copy exception can\'t be worked out (CR 707.9b)' };
      out.push({ layer: m.layer, ...(p !== undefined ? { power: p } : {}), ...(t !== undefined ? { toughness: t } : {}) });
    } else out.push(m);
  }
  return out;
}

/**
 * The definition of a token copy of `original` (CR 707.2, 111.4) and the face it enters with. An object that is no copy, with no exception to add: its card
 * definition (double-faced when it is, CR 707.8a). Otherwise the copiable values (a copy's snapshot, a face-down profile, CR 708.2) with the step's exceptions
 * (CR 707.9b) as a single-faced definition.
 */
function tokenCopyDef(cx: ExecCtx, original: GameObject, except: readonly Modification[], noManaCost = false, startingLoyalty?: number): { def: CardDef; face: number } | { reason: string } {
  const s = cx.g.s;
  const copied = copiableOrWhy(s, original);
  if ('reason' in copied) return copied;
  // edh-next-136 (CR 707.9b, 306.5b; Jace, Mirror Mage): "its starting loyalty is 1" is an exception of the copiable values (statics/copy.ts#concreteSnapshot)
  if (startingLoyalty !== undefined) {
    const cv1 = concreteSnapshot(s, original, copied, [...except, { startingLoyalty }]);
    if ('reason' in cv1) return cv1;
    const def1 = s.defs[cv1.defId];
    if (!def1) return { reason: 'the copied definition is not in this game' };
    if (def1.faces.length !== 1 || def1.layout === 'flip' || cv1.prototyped === true) return { reason: 'a token copy with a starting loyalty of a card with more than one face is not automated yet (CR 707.8, 707.9b)' };
    const c1 = charsFromCopiable(s, cv1, original.id, original.controller);
    return {
      def: tokenDefFromCopied({
        name: c1.name, manaCost: noManaCost ? null : c1.manaCost, colors: c1.colors, supertypes: c1.supertypes, types: c1.types, subtypes: c1.subtypes,
        abilities: c1.abilities.filter((a) => a.parent === undefined && a.origin === 'copied').map((a) => a.def),
        ...(c1.power !== undefined ? { power: c1.power } : {}), ...(c1.toughness !== undefined ? { toughness: c1.toughness } : {}),
        loyalty: String(startingLoyalty), ...(c1.defense !== undefined ? { defense: c1.defense } : {}),
      }),
      face: 0,
    };
  }
  // CR 707.9b, 707.9d: the step's exceptions are appended, and a copied characteristic-defining ability that defines a characteristic an exception sets is not
  // copied ("except it's 1/1" over a P/T CDA), as for every other copy effect (statics/copy.ts#concreteSnapshot)
  const cv = concreteSnapshot(s, original, copied, except);
  if ('reason' in cv) return cv;
  // (wave 3 merge, CR 719.3d: a copy of a prototyped permanent has the prototype characteristics: built from the copiable values, not the card definition)
  const plain = cv.defId === original.defId && cv.except.length === 0 && cv.dropCda === undefined && !noManaCost && cv.prototyped !== true && (cv.alsoAbilitiesOf?.length ?? 0) === 0; // CR 702.140e, 731.2a: a merged permanent's copy has every component's abilities
  if (plain) return copiableTokenDef(s.defs, original);
  const def = s.defs[cv.defId];
  if (!def) return { reason: 'the copied definition is not in this game' };
  const dfc = def.faces.length === 2 && ['transform', 'modal_dfc', 'double_faced_token'].includes(def.layout);
  if (dfc && cv.defId === original.defId && (except.length > 0 || noManaCost)) {
    // CR 707.8a, 707.9b: a token copy of a transforming permanent is a transforming token; each face has the copiable values of the same face with the
    // exceptions, which are part of its copiable values whichever face is up. A modal double-faced object with exceptions stays by hand.
    const transforms = def.layout === 'transform' || def.transforms === true;
    if (!transforms || cv.name !== undefined || (cv.alsoAbilitiesOf?.length ?? 0) > 0) return { reason: 'a token copy of a double-faced object with exceptions is not automated yet (CR 707.8a, 707.9)' };
    const faces = [0, 1].map((i): CopiedFace => {
      const { manaValueZero: _mv, ...rest } = cv;
      const ci = charsFromCopiable(s, { ...rest, face: i }, original.id, original.controller);
      return {
        name: ci.name, manaCost: noManaCost || i === 1 ? null : ci.manaCost, colors: ci.colors, supertypes: ci.supertypes, types: ci.types, subtypes: ci.subtypes,
        abilities: ci.abilities.filter((a) => a.parent === undefined && a.origin === 'copied').map((a) => a.def),
        ...(ci.power !== undefined ? { power: ci.power } : {}), ...(ci.toughness !== undefined ? { toughness: ci.toughness } : {}),
        ...(ci.loyalty !== undefined ? { loyalty: ci.loyalty } : {}), ...(ci.defense !== undefined ? { defense: ci.defense } : {}),
      };
    });
    const token = transformingTokenDefFromCopied(`${faces[0]!.name} // ${faces[1]!.name}`, faces[0]!, faces[1]!);
    return { def: token, face: original.zone === 'battlefield' ? cv.face : 0 }; // CR 707.8a: a copy of a card elsewhere enters front face up
  }
  if (hasSharedTypeLine(def)) return { reason: 'a token copy of a Room is not automated yet (CR 709.5b, 709.5d)' };
  if (def.layout === 'flip' && def.faces.length > 1) {
    // CR 707.2, 707.3, 110.5b: the token copies both halves and enters unflipped, so the flipped status of the original (or of a copy of it) is not copied;
    // the exceptions apply to each half (CR 707.9b)
    const halves = ([0, 1] as const).map((i): CopiedFace => {
      const ci = charsFromCopiable(s, cv, original.id, original.controller, i);
      return {
        name: ci.name, manaCost: noManaCost ? null : ci.manaCost, colors: ci.colors, supertypes: ci.supertypes, types: ci.types, subtypes: ci.subtypes,
        abilities: ci.abilities.filter((a) => a.parent === undefined && a.origin === 'copied').map((a) => a.def),
        ...(ci.power !== undefined ? { power: ci.power } : {}), ...(ci.toughness !== undefined ? { toughness: ci.toughness } : {}),
      };
    });
    return { def: flipTokenDefFromCopied(def.name, halves[0]!, halves[1]!), face: 0 };
  }
  const c = charsFromCopiable(s, cv, original.id, original.controller);
  const abilities = c.abilities.filter((a) => a.parent === undefined && a.origin === 'copied').map((a) => a.def);
  return {
    def: tokenDefFromCopied({
      // M6-12, CR 707.9b: "except it has no mana cost" (embalm, eternalize)
      name: c.name, manaCost: noManaCost ? null : c.manaCost, colors: c.colors, supertypes: c.supertypes, types: c.types, subtypes: c.subtypes, abilities,
      ...(c.power !== undefined ? { power: c.power } : {}), ...(c.toughness !== undefined ? { toughness: c.toughness } : {}),
      ...(c.loyalty !== undefined ? { loyalty: c.loyalty } : {}), ...(c.defense !== undefined ? { defense: c.defense } : {}),
      ...(def.layout === 'prepare' && def.faces[1] ? { prepare: def.faces[1] } : {}), // M6-6, CR 723.2b: the prepare spell is copied whatever the exceptions
    }),
    face: 0,
  };
}

/**
 * Review of r3-copy (CR 111.2, 101.4): "Each opponent creates a token that's a copy of it" (Life of the Party; `eff.r3copy.player.creates.copyToken` reads any
 * player phrase): every player `who` names creates its own copies (in the order the reference gives them, APNAP), each the owner and controller of its tokens.
 */
function copyAsTokens(cx: ExecCtx, st: Copy, whos: readonly PlayerId[], n: number): StepResult {
  const g = cx.g;
  const created: ObjHandle[] = [];
  // edh-next-122 (CR 608.2c, 707.9b; Benthic Anomaly): with nothing to copy no token is made, so the exceptions' numbers (the total power of an empty group) are not needed
  let whats = resolveObjs(cx, st.what);
  // edh-e-88 (CR 608.2h, 400.7, 707.2; Supplant Form): the object an earlier step of this resolution put into a hand or a library is found by its last known information on the battlefield
  if (whats.length === 0 && st.lastOnBattlefield === true && st.what.ref === 'bound') {
    const hidden = cx.bindings.get(st.what.name)?.hiddenMoved ?? [];
    // ruling 2014-11-24: a token copy of a token that left copies what the effect that made it stated; its last known information is not kept as a card here: by hand (fail closed)
    // the review of edh-e-88: only an object that left the BATTLEFIELD is copied from its last known information there; one that went to a hand or library from another zone is by hand (fail closed)
    if (hidden.some((lk) => lk.leftZone !== 'battlefield')) return byHand(cx, st, 'a token copy of an object that moved from a zone other than the battlefield into a hand or a library is not automated (CR 608.2h, 707.2)');
    if (hidden.some((lk) => lk.object.kind === 'token')) return byHand(cx, st, 'a token copy of a token that left the battlefield is not automated (CR 707.2, 111.7)');
    whats = hidden.map((lk) => ({ id: lk.object.id, zone: 'hand' as const }));
  }
  const ex = whats.length === 0 ? [] : concreteExcept(cx, st.except ?? []);
  if ('reason' in ex) return byHand(cx, st, ex.reason);
  const except = ex;
  // edh-next-131 (CR 303.4f, 301.5c, 707.2; Arna Kennerüd, Skycaptain, rulings 2024-06-07): "create a token that's a copy of that permanent attached to that creature": an Aura copy enters attached to
  // that object, or is not created when it can't legally enchant it (or the object is gone); an Equipment copy that can't equip it enters unattached (token-attach.ts#tokenAttachment)
  const given: ObjHandle | null | undefined = st.attachTo === undefined ? undefined : (resolveObjs(cx, st.attachTo).find((x) => x.zone === 'battlefield' && g.s.objects[x.id]?.zone === 'battlefield') ?? null);
  for (const h of whats) {
    if (h.zone === 'battlefield' && g.s.objects[h.id]?.phasedOut) continue; // CR 702.26b: a phased-out permanent is treated as though it doesn't exist
    let original = readInfo(cx, h)?.object; // a copy of an object that left uses its last known information (CR 608.2h)
    // edh-next-130 (CR 603.10a, 608.2h, 400.7): "a copy of that creature" of an object that left the battlefield since: as it last existed there
    // edh-e-88 (CR 608.2h, 400.7, 707.2; Supplant Form, ruling: the token copies the creature as it last existed on the battlefield): an object an earlier instruction returned to a hand or a library
    // is not found by the binding (a hidden zone is not re-based), its last known information on the battlefield is what is copied
    if (st.lastOnBattlefield === true && (original === undefined || original.zone !== 'battlefield')) {
      const last = lastOnBattlefield(cx, h.id);
      if (last === 'byHand') return byHand(cx, st, 'the creature was a copy or changed as it last existed on the battlefield: its copiable values then are not kept (CR 603.10a, 707.2)');
      if (last !== undefined) original = last;
    }
    if (!original || original.kind === 'ability') continue;
    // edh-next-136 (CR 707.9b): a token copy's starting loyalty is a fixed number (edh-next-137's amounts are of a spell copy, #copySpells)
    if (st.startingLoyalty !== undefined && typeof st.startingLoyalty !== 'number') return byHand(cx, st, 'a token copy with a starting loyalty that is not a fixed number is not automated (CR 707.9b)');
    const c = tokenCopyDef(cx, original, except, st.noManaCost === true, typeof st.startingLoyalty === 'number' ? st.startingLoyalty : undefined);
    if ('reason' in c) return byHand(cx, st, c.reason);
    const def = c.def;
    // M6-4, CR 707.8a: a copy of a transformed permanent is a double-faced token that enters with its back face up (and can transform back)
    const backUp = c.face !== 0;
    if (backUp && !(def.faces.length === 2 && ['transform', 'modal_dfc', 'double_faced_token'].includes(def.layout))) return byHand(cx, st, 'a token copy of this face is not automated yet (CR 707.8a)');
    const types = def.faces[backUp ? c.face : 0]!.types;
    if (types.includes('Instant') || types.includes('Sorcery')) continue; // CR 111.5: no token is created
    // CR 303.4f-g: a token copy of an Aura enters attached to what its controller chooses as it enters (each token its own choice), and isn't created when
    // nothing is legal. Every choice is made before any token is created (design 8.6 stage 3).
    const plans: { who: PlayerId; hosts: (string | null)[] }[] = [];
    for (const who of whos) {
      const hosts: (string | null)[] = [];
      for (let i = 0; i < n; i++) {
        const where = tokenAttachment(cx, def, who, given);
        if (where === 'manual') return byHand(cx, st, `the engine can't tell what a copy of ${copiedName(g, original.id)} may enchant (CR 303.4f)`);
        if (where === 'none') break;
        hosts.push(where);
      }
      if (hosts.length > 0) plans.push({ who, hosts });
    }
    if (plans.length === 0) {
      g.log(`No copy of ${copiedName(g, original.id)} is created: there is nothing it can legally enchant.`, { rules: ['CR 303.4g', 'CR 707.2'], level: 'info' });
      continue;
    }
    g.addDef(def);
    const enter = (host: string | null): { enter?: { tapped?: true; attachTo?: string; face?: number; counters?: { kind: string; count: number }[]; embalmed?: true } } => {
      // edh-fix-1 (CR 614.6, 110.5b, 122.6): copies made INSTEAD of a token creation (Moonlit Meditation) enter tapped and with the counters the creating instruction gave
      // edh-next-114 (CR 707.9e, 122.6; Littjara Mirrorlake): the counters the instruction itself gives each copy, counted as the copy is made
      const own = (st.counters ?? []).map((k) => ({ kind: k.kind, count: typeof k.count === 'number' ? k.count : evalQty(cx, k.count) ?? 0 })).filter((k) => k.count > 0);
      const instead = cx.insteadCounters !== undefined ? cx.insteadCounters.map((k) => ({ kind: k.kind, count: k.count })) : [];
      const counters = own.length + instead.length > 0 ? { counters: [...instead, ...own] } : {};
      // edh-next-122 (CR 702.128b): a token a resolving embalm ability creates is "embalmed" as it enters (an "except if this creature was embalmed" copy reads it)
      const facts = { ...(st.tapped || cx.insteadTapped === true ? { tapped: true as const } : {}), ...counters, ...(host !== null ? { attachTo: host } : {}), ...(backUp ? { face: c.face } : {}), ...(st.embalmed === true ? { embalmed: true as const } : {}) };
      return Object.keys(facts).length > 0 ? { enter: facts } : {};
    };
    for (const { who, hosts } of plans) {
      const batches: { count: number; host: string | null }[] = hosts.every((x) => x === null) ? [{ count: hosts.length, host: null }] : hosts.map((host) => ({ count: 1, host }));
      for (const b of batches) {
        const mark = g.events.length;
        const ok = propose(g, { ev: 'createToken', player: who, count: b.count, token: def.id, ...enter(b.host), copyOf: { token: def.id, name: g.nameOf(original.id) } });
        // edh-fix-1 (CR 614.6, 111.1): tokens a replacement made INSTEAD of this copy ("that many 4/4 Angel tokens are created instead", Divine Visitation) are the tokens this instruction
        // created: "it gains haste", "sacrifice it at the beginning of the next end step", "tapped and attacking" and the name it binds apply to them (as tokens-create.ts does)
        const made = tokensCreatedSince(cx, mark);
        if (st.embalmed === true) for (const h of made) { const t = g.s.objects[h.id]; if (t) t.embalmed = true; } // edh-next-122 (CR 702.128b)
        // edh-next-130 (CR 607.2a, 607.1; Hofri Ghostforge, ruling 2021-04-16): each token's own link holds the card it was copied from, in exile now ("the exiled card" of its granted ability)
        if (st.linkCopied !== undefined && h.zone === 'exile' && g.s.objects[h.id]?.zone === 'exile') for (const t of made) performLink(g, t, st.linkCopied, { objects: [{ id: h.id, zone: 'exile' }] });
        if (ok || made.length > 0) created.push(...made);
      }
    }
  }
  if (st.attacking) enterAttacking(cx, created.map((h) => h.id), st.attacking); // CR 508.4; M6-12: the named defender (myriad, CR 702.116a)
  // edhk12 (CR 506.3e, 509.3a): "that's blocking that creature" (Mirror Match): the tokens block the attacker the step names, if it is still attacking their controller
  if (st.blocking) {
    const attacker = actOn(cx, st.blocking).find((h) => h.zone === 'battlefield');
    if (attacker) enterBlocking(cx, created.map((h) => h.id), attacker.id);
  }
  addToLink(cx, st.link, created); // edh-perms-21: "all other tokens created with ~" (Faerie Artisans)
  bindAs(cx, st.as, created);
  return did(created.length);
}

/**
 * edh-next-130 (CR 603.10a, 608.2h, 400.7): the object `id` was (it, or an id it had before) as it last existed on the battlefield: its last known information there. 'byHand' when that form
 * showed other characteristics than its card's printed ones (a copy effect or another effect changed its name or types: the copiable values then are not kept); undefined when it was never
 * on the battlefield (the caller copies it as it is).
 */
function lastOnBattlefield(cx: ExecCtx, id: string): GameObject | 'byHand' | undefined {
  const s = cx.g.s;
  for (const old of [id, ...formerIds(s, id)]) {
    const l = s.lki[old];
    if (l === undefined || l.leftZone !== 'battlefield') continue;
    const def = s.defs[l.object.defId];
    const face = def?.faces[l.object.face ?? 0];
    if (l.object.faceDown === true || def === undefined || face === undefined || l.chars === null) return 'byHand';
    const same = (a: readonly string[], b: readonly string[]): boolean => a.length === b.length && a.every((x) => b.includes(x));
    if (l.chars.name !== face.name || !same(l.chars.types, face.types) || !same(l.chars.subtypes, face.subtypes) || !same(l.chars.supertypes, face.supertypes)) return 'byHand';
    return l.object;
  }
  return undefined;
}

/**
 * M6-2: the value forms of `copy` this handler runs (capability names as the walker writes them, model/cap-walk.ts): copy exceptions on token copies (CR 707.9b)
 * and copies of permanent spells (CR 707.10f). Read by model/capabilities.ts.
 */
export const OP_FORMS: readonly string[] = ['op:copy.exiledSpell' /* edh-j-530 */, 'op:copy.except', 'op:copy.embalmed' /* edh-next-122 */, 'op:copy.targetsObject' /* edhd60 */, 'op:copy.permanentSpell', 'op:copy.gains' /* std-copy-1: copiesGain */, 'op:copy.spellExcept' /* CLOUD std-misc: types, colors, P/T (token-defs.ts#exceptedSpellDef) */, 'op:copy.retargetEach' /* edh-cast-14: copySpells */, 'op:copy.payEach' /* edh-k-49: the controller chooses any number of the candidates and pays for each */, 'op:copy.link' /* edh-perms-21: tokens created with ~ */, 'op:copy.exceptThis' /* edh-cast-15 */, 'op:copy.counters' /* edh-next-114: a token copy enters with counters */, 'op:copy.retargetAll' /* edh-next-74: copySpells, retargetCandidates */, 'op:copy.attachTo' /* edh-next-131: a token copy enters attached to an object */, 'op:copy.lastOnBattlefield' /* edh-next-130 */, 'op:copy.linkCopied' /* edh-next-130 */, 'op:copy.startingLoyalty' /* edh-next-137: copySpells, token-defs.ts#exceptedSpellDef (CR 707.9b, 306.5b) */, 'op:copy.retargetOne' /* edh-f-10: one copy, its target chosen among those the spell could target */, 'op:copy.exceptKeyword' /* edh-e-156: copySpells, token-defs.ts#withoutKeywordDef (CR 702.50a, 707.9b) */, 'op:copy.blocking' /* edhk12: a token copy enters blocking an attacker */, 'op:copy.eachOtherOpponent' /* edh-j-605: copyForEachOtherOpponent */];

export const copy: StepHandler<Copy> = (cx, st) => {
  if (st.result === 'spell' && st.noManaCost) return byHand(cx, st, 'a copy of a spell with no mana cost is not automated yet (CR 707.9b, 707.10)');
  const n = st.count === undefined ? 1 : wholeNumber(cx, st.count);
  // edh-next-114 (CR 608.2c, 111.1; Mirror March: "For each flip you won, create a token that's a copy of that creature. Those tokens gain haste."): no copy made, the name a later sentence reads ("those tokens") is bound to nothing
  if (n === 0 && st.result !== 'spell') bindAs(cx, st.as, []);
  if (n === undefined || n === 0) return NOTHING;
  if (st.result !== 'spell') {
    const whos = resolvePlayers(cx, st.who);
    return whos.length === 0 ? NOTHING : enteringAttacking(cx, st.attacking, () => copyAsTokens(cx, st, whos, n)); // trek-8 review (CR 508.4)
  }
  // p2-copy-spell-3 (CR 707.10c, 101.4): several players who each copy the spell ("each opponent copies it and may choose new targets for the copy") each put a copy
  // of their own onto the stack, in turn order, each choosing its new targets; a name for all those copies (`as`) is not read
  const whos = resolvePlayers(cx, st.who);
  if (whos.length > 1) {
    if (st.as !== undefined) return byHand(cx, st, 'copies of a spell made by several players and named later are not automated (CR 707.10c)');
    let made = 0;
    for (const p of whos) made += copySpells(cx, st, p, n).count;
    return did(made);
  }
  const who = firstPlayer(cx, st.who);
  if (who === undefined) return NOTHING;
  return copySpells(cx, st, who, n);
};


/** What a copy is a copy of, in a log line or prompt (CR 707.10, 113.7a): "Mulldrifter's ability" for an ability on the stack, else the spell's name. */
function copiedName(g: ExecCtx['g'], id: string): string {
  const o = g.s.objects[id];
  const source = o?.kind === 'ability' ? o.stack?.sourceName : undefined;
  return source ? `${source}'s ability` : g.nameOf(id);
}

/** CR 707.10, 700.2: a copy of a modal spell has the original's chosen modes; its log line names them as the cast line does (" (modes: ...)"). */
function copyModesWords(g: ExecCtx['g'], id: string): string {
  const o = g.s.objects[id];
  if (!o || o.kind === 'ability' || !o.stack?.modes?.length) return '';
  return announcer().modesWords(spellProgramsOf(charsOfObject(g.s, o)), o.stack.modes, g.nameOf(id), oracleTextsOf(g.s, o.defId));
}
