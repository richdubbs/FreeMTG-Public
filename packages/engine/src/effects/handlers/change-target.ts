/**
 * r4-fxb: changeTarget, "Change the target of target spell or ability with a single target." (CR 115.7, 115.7a). Each spell or ability `what` names keeps its
 * one target unless another legal one exists: `who` then chooses which (legal for that spell or ability: its spec, its controller, its source, CR 115.7a).
 * A spell or ability with any other number of targets is left alone (the words say "with a single target"; the target spec of the effect already asks it).
 */
import type { EffectStep, ObjRef, PlayerRef } from '../../types/ability';
import { isPlayerOnlyRef } from '../../types/ability';
import type { ObjectId } from '../../types/ids';
import type { TargetChoice } from '../../types/state';
import { targetOptions } from '../../rules/targets';
import type { ExecCtx, StepResult } from '../api';
import { resolveObjs, resolvePlayers } from '../refs';
import { targetSpecsOf } from './tokens-copy';
import { byHand, did, NOTHING } from './zones-util';
import { changeEveryTarget } from './new-targets';

type ChangeTarget = Extract<EffectStep, { op: 'changeTarget' }>;
/** edh-e-148: does the reference name players (a player-only reference, or `each` with `who`)? */
const namesPlayers = (r: ObjRef | PlayerRef): boolean => isPlayerOnlyRef(r) || (r.ref === 'each' && 'who' in r);

/** The forms of the step this handler carries out beyond the plain one (read by model/capabilities.ts). */
export const OP_FORMS: readonly string[] = ['op:changeTarget.to' /* edh-cast-1: "change a target of target spell or ability to ~", CR 115.7b */, 'op:changeTarget.only' /* edh-e-148: "if it has only one target and that target is a creature, change it to another creature", CR 115.7a */, 'op:changeTarget.all' /* edh-b-31: "you may change the targets of ...", every target or none, CR 115.7a */];

/**
 * edh-cast-1 (CR 115.7b, 115.3): "Change a target of target spell or ability to ~.": one target of each spell or ability `what` names becomes the object
 * `to` names, when that object is a legal choice for that target's spec and is not already one of that spec's targets. `who` chooses which target when several can change.
 */
function changeTargetTo(cx: ExecCtx, st: ChangeTarget, who: string): StepResult {
  const g = cx.g;
  const dest = st.to === undefined ? undefined : resolveObjs(cx, st.to)[0];
  if (dest === undefined) return NOTHING;
  const destId = dest.id;
  let changed = 0;
  for (const h of resolveObjs(cx, st.what)) {
    const o = g.s.objects[h.id];
    if (!o || o.zone !== 'stack' || !o.stack) continue; // it left the stack: nothing to change (CR 608.2b)
    const specs = targetSpecsOf(cx, o);
    if (!specs || specs.length !== o.stack.targets.length) continue;
    const sourceId: ObjectId | undefined = o.kind === 'ability' ? o.stack.sourceId : o.id;
    const slots: { spec: number; at: number; old: TargetChoice }[] = [];
    // review (edh-cast-1): a target spec tied to the whole set ("different names", "total power ...", "for each opponent") can't be changed here without re-checking those
    // ties (CR 115.3, 115.7b, 115.7d; effects/handlers/new-targets.ts does): fail closed, the target stays. edh-cast-2 (CR 115.7b, 115.3): "another target" (`distinctFrom`) is
    // the one tie checked: the change is made when the new target is none of the other target's (Spellskite ruling 2, Mizzium Meddler ruling 0)
    // edh-next-146 review (CR 601.7a; Evangelize ruling 2006-09-25): "of an opponent's choice they control" ties the target to the opponent who chose it: fails closed too
    const TIES = ['groupLimit', 'sameOwner', 'differentNames', 'differentManaValues', 'perOpponent', 'perPlayer', 'sharedCardType', 'sharedCreatureType', 'equalToughness', 'noSharedCreatureType', 'differentControllers', 'sameController', 'chooserControls'] as const;
    const tied = (i: number): boolean => TIES.some((k) => (specs[i] as unknown as Record<string, unknown>)[k] !== undefined);
    const clashes = (i: number): boolean => specs.some((x, j) => j !== i && ((specs[i]!.distinctFrom?.includes(x.id) === true) || (x.distinctFrom?.includes(specs[i]!.id) === true)) && o.stack!.targets[j]!.some((t) => t.kind === 'object' && t.id === destId));
    o.stack.targets.forEach((list, i) => {
      if (tied(i) || clashes(i)) return;
      if (list.some((t) => t.kind === 'object' && t.id === destId)) return; // already a target of that "target" (CR 115.3)
      if (!targetOptions(g.s, specs[i]!, o.controller, sourceId, o.id).objects.includes(destId)) return;
      list.forEach((old, at) => { slots.push({ spec: i, at, old }); });
    });
    if (slots.length === 0) {
      g.log(`No target of ${g.nameOf(o.id)} can be changed to ${g.nameOf(destId)}: it is unchanged.`, { rules: ['CR 115.7b'], level: 'info' });
      continue;
    }
    // edh-e-137 (CR 115.9c, 115.7b; Muck Drubb ruling 2021-03-19): "a spell that targets only a single creature" has one different target, however many of its slots name it ("Seeds of Strength"
    // aimed three times at one creature): all of those slots change, with no choice. Only for a step whose own spec says "targets only" (Spellskite's "a target" changes one).
    const own = cx.stackId !== null ? g.s.objects[cx.stackId] : undefined;
    const ownSpecs = own?.stack ? targetSpecsOf(cx, own) : null;
    const everySlot = ownSpecs?.some((sp) => sp.filter?.targetsOnly !== undefined) === true && slots.every((x) => x.old.kind === slots[0]!.old.kind && x.old.id === slots[0]!.old.id);
    if (everySlot) {
      const hit = new Set(slots.map((x) => `${x.spec}:${x.at}`));
      o.stack.targets = o.stack.targets.map((l, i) => l.map((t, at) => (hit.has(`${i}:${at}`) ? { kind: 'object' as const, id: destId } : t)));
      g.log(`${g.player(who).name} changes the target of ${g.nameOf(o.id)} to ${g.nameOf(destId)}.`, { rules: ['CR 115.7b', 'CR 115.9c'], level: 'action' });
      g.emit({ type: 'becameTarget', objectId: destId, byStackId: o.id, byController: o.controller });
      changed++;
      continue;
    }
    let slot = slots[0]!;
    if (slots.length > 1) {
      const [picked] = g.choose({
        kind: 'chooseTargets', player: who, prompt: `Choose the target of ${g.nameOf(o.id)} to change to ${g.nameOf(destId)}.`, targetText: 'a target of the spell or ability',
        objects: [...new Set(slots.filter((x) => x.old.kind === 'object').map((x) => x.old.id))], players: [...new Set(slots.filter((x) => x.old.kind === 'player').map((x) => x.old.id))],
        min: 1, max: 1, rules: ['CR 115.7b'],
      }).targets;
      slot = slots.find((x) => picked !== undefined && x.old.kind === picked.kind && x.old.id === picked.id) ?? slots[0]!;
    }
    o.stack.targets = o.stack.targets.map((l, i) => (i === slot.spec ? l.map((t, at) => (at === slot.at ? { kind: 'object' as const, id: destId } : t)) : l));
    g.log(`${g.player(who).name} changes a target of ${g.nameOf(o.id)} to ${g.nameOf(destId)}.`, { rules: ['CR 115.7b'], level: 'action' });
    g.emit({ type: 'becameTarget', objectId: destId, byStackId: o.id, byController: o.controller }); // CR 603.2: it becomes a target of that spell or ability
    changed++;
  }
  return changed > 0 ? did(changed) : NOTHING;
}

export function changeTarget(cx: ExecCtx, st: ChangeTarget): StepResult {
  const g = cx.g;
  const [who] = resolvePlayers(cx, st.who);
  if (who === undefined) return NOTHING;
  if (st.to !== undefined) return changeTargetTo(cx, st, who);
  // edh-b-31 (CR 115.7a; Goblin Flectomancer): "You may change the targets of ...": every target of each spell or ability `what` names, or none (new-targets.ts#changeEveryTarget)
  if (st.all === true) {
    let n = 0;
    for (const h of resolveObjs(cx, st.what)) {
      const o = g.s.objects[h.id];
      if (!o || o.zone !== 'stack' || !o.stack) continue; // it left the stack: nothing to change (CR 608.2b)
      const current = o.stack.targets;
      const next = changeEveryTarget(cx, o, who);
      if (next === null) return byHand(cx, st, `the targets of ${g.nameOf(o.id)} can't be matched with its target words, or one is described with X (CR 115.7, 107.3)`);
      if (next === current) continue;
      const before = new Set(current.flat().map((t) => `${t.kind}:${t.id}`));
      o.stack.targets = next;
      n++;
      g.log(`${g.player(who).name} changes the targets of ${g.nameOf(o.id)}: ${next.flat().map((t) => (t.kind === 'player' ? g.player(t.id).name : g.nameOf(t.id))).join(', ')}.`, { rules: ['CR 115.7a'], level: 'action' });
      const seen = new Set<string>();
      for (const t of next.flat()) {
        const k = `${t.kind}:${t.id}`;
        if (before.has(k) || seen.has(k)) continue;
        seen.add(k);
        g.emit({ type: 'becameTarget', objectId: t.id, byStackId: o.id, byController: o.controller }); // CR 603.2: it becomes a target of that spell or ability
      }
    }
    return n > 0 ? did(n) : NOTHING;
  }
  let changed = 0;
  for (const h of resolveObjs(cx, st.what)) {
    const o = g.s.objects[h.id];
    if (!o || o.zone !== 'stack' || !o.stack) continue; // it left the stack: nothing to change (CR 608.2b)
    const current = o.stack.targets;
    const filled = current.map((l, i) => [i, l] as const).filter(([, l]) => l.length > 0);
    if (filled.length !== 1 || filled[0]![1].length !== 1) continue; // CR 115.7: only a spell or ability with a single target
    const [index, [old]] = filled[0]! as readonly [number, readonly TargetChoice[]];
    // edh-e-148 (CR 115.7a, 115.9c; Meddle, Quicksilver Dragon): "if target spell has only one target and that target is a creature / ~": any other single target is left as it is
    if (st.onlyTarget !== undefined) {
      const ofPlayers = namesPlayers(st.onlyTarget);
      const ok = ofPlayers ? resolvePlayers(cx, st.onlyTarget as PlayerRef).includes(old!.id) : resolveObjs(cx, st.onlyTarget as ObjRef).some((x) => x.id === old!.id);
      if (!ok || (old!.kind === 'player') !== ofPlayers) continue;
    }
    const specs = targetSpecsOf(cx, o);
    const spec = specs?.[index];
    if (!spec || specs!.length !== current.length) continue;
    const sourceId: ObjectId | undefined = o.kind === 'ability' ? o.stack.sourceId : o.id;
    const legal = targetOptions(g.s, spec, o.controller, sourceId, o.id);
    // CR 115.7a: only to ANOTHER legal target. The resolving spell or ability is still on the stack and may be chosen (CR 608.2n: it leaves as it finishes, and the changed spell then has an illegal target)
    // edh-e-148 (CR 115.7a; Meddle "to another creature", Rebound "The new target must be a player"): the new target is also one of the objects or players `newTarget` names
    const only = st.newTarget;
    const onlyPlayers = only !== undefined && namesPlayers(only) ? new Set(resolvePlayers(cx, only as PlayerRef)) : undefined;
    const onlyObjects = only !== undefined && onlyPlayers === undefined ? new Set(resolveObjs(cx, only as ObjRef).map((x) => x.id)) : undefined;
    const objects = legal.objects.filter((id) => !(old!.kind === 'object' && old!.id === id) && (only === undefined || (onlyObjects?.has(id) ?? false)));
    const players = legal.players.filter((id) => !(old!.kind === 'player' && old!.id === id) && (only === undefined || (onlyPlayers?.has(id) ?? false)));
    if (objects.length + players.length === 0) {
      g.log(`The target of ${g.nameOf(o.id)} can't be changed to another legal target: it is unchanged.`, { rules: ['CR 115.7a'], level: 'info' });
      continue;
    }
    const [picked] = g.choose({
      kind: 'chooseTargets', player: who, prompt: `Choose the new target of ${g.nameOf(o.id)} (${spec.text}).`, targetText: spec.text,
      objects, players, min: 1, max: 1, rules: ['CR 115.7', 'CR 115.7a'],
    }).targets;
    if (picked === undefined) continue;
    o.stack.targets = current.map((l, i) => (i === index ? [{ ...picked }] : l));
    g.log(`${g.player(who).name} changes the target of ${g.nameOf(o.id)} to ${picked.kind === 'player' ? g.player(picked.id).name : g.nameOf(picked.id)}.`, { rules: ['CR 115.7'], level: 'action' });
    g.emit({ type: 'becameTarget', objectId: picked.id, byStackId: o.id, byController: o.controller }); // CR 603.2: it becomes a target of that spell or ability
    changed++;
  }
  return changed > 0 ? did(changed) : NOTHING;
}
