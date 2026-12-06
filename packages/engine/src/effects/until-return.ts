/**
 * FAST4 MX1: the second one-shot effect of CR 610.3. "Exile target creature an opponent controls until this creature leaves the battlefield": when the event
 * happens (core/durations.ts#endDurations), each object the first effect moved that is still in the zone it was moved to returns to its previous zone
 * (CR 610.3), to the battlefield under its owner's control (CR 610.3c), as a new object (CR 400.7). The records ended by the same events return at the same
 * time (CR 610.3d): one `move` step per previous zone, run through the `move` handler (replacement effects, the entering face, an Aura's object chosen as it
 * enters, CR 303.4f, the log), in a context with no stack object and no targets, like a mana ability's (effects/mana-ability.ts). It is not a triggered
 * ability: nothing goes on the stack and nobody can respond. Loading this module installs it; effects/funnels.ts loads it.
 */
import { installUntilReturner } from '../core/durations';
import { phaseInPermanent } from '../rules/phasing';
import { withResolvingAbility } from '../statics/hooks';
import type { EffectStep } from '../types/ability';
import type { ObjectId } from '../types/ids';
import type { ObjHandle, UntilMoveRec, ZoneKind } from '../types/state';
import type { ExecCtx } from './api';
import { enterInstruction, leaveInstructions } from './entering-together';
import { runSteps } from './run';

installUntilReturner((g, endedAll: readonly UntilMoveRec[]) => {
  // edh-perms-22 (CR 702.26, 610.3, 610.3d): what phased out until the event phases in at once, tapped when the effect said so; it does not move
  for (const r of endedAll) {
    if (r.phase === undefined) continue;
    const back = r.objects.flatMap((o) => (g.s.objects[o.object.id]?.zone === 'battlefield' ? phaseInPermanent(g, o.object.id, r.phase!.tapped) : []));
    if (back.length > 0) g.log(`${r.sourceName} left the battlefield: ${back.map((id) => g.nameOf(id)).join(', ')} phase${back.length === 1 ? 's' : ''} in${r.phase.tapped ? ' tapped' : ''}.`, { rules: ['CR 610.3', 'CR 702.26c', 'CR 702.26g'], level: 'info' });
  }
  const ended = endedAll.filter((r) => r.phase === undefined);
  if (ended.length === 0) return;
  // the context's controller is the first record's, preferring one still in the game (CR 800.4a); the return runs even when every exiler left (CR 610.3)
  const first = ended.find((r) => !g.player(r.controller).hasLost) ?? ended[0]!;
  const byZone = new Map<ZoneKind, ObjHandle[]>();
  for (const r of ended) {
    for (const o of r.objects) {
      if (g.s.objects[o.object.id]?.zone !== o.object.zone) continue; // it left the zone it was moved to: a new object, not returned (CR 400.7)
      byZone.set(o.back, [...(byZone.get(o.back) ?? []), o.object]);
    }
  }
  const names = [...new Set(ended.map((r) => r.sourceName))].join(', ');
  // edh-players-18 (CR 610.3, 726.3): a record that waits for a player to become the monarch is not about the source leaving
  const monarch = ended.every((r) => r.duration.event.ev === 'monarch');
  g.log(`${monarch ? 'A player became the monarch' : `${names} left the battlefield`}: what ${ended.length === 1 ? 'it' : 'they'} exiled until then returns.`, { rules: ['CR 610.3', 'CR 610.3c', 'CR 610.3d'], level: 'info' });
  // edh-j-616 (CR 610.3c, 603.6a, 122.1; Lagrella, the Magpie): the cards that return to the battlefield under the exiler's control (their owner is the exiler) get the record's counters;
  // the others come back under their owner's control and get none. Each such record returns its own cards in its own step, so the counters are put on exactly those.
  const span = monarch ? 'Return the cards exiled until a player became the monarch.' : `Return the cards exiled until ${names} left the battlefield.`;
  const moveOf = (objects: readonly ObjHandle[], zone: ZoneKind, as?: string): EffectStep => ({
    op: 'move',
    what: { ref: 'fixed', objects: objects.map((h) => ({ id: h.id, zone: h.zone })) },
    to: zone === 'battlefield' ? { zone, controller: 'owner' } : { zone: zone as Exclude<ZoneKind, 'battlefield'> },
    span,
    ...(as !== undefined ? { as } : {}),
  });
  const counted = new Map<ObjectId, number>(); // object id -> index of the record whose counters it gets
  ended.forEach((r, ri) => {
    if (r.returnCounters === undefined) return;
    for (const o of r.objects) if (o.back === 'battlefield' && g.s.objects[o.object.id]?.zone === o.object.zone && g.s.objects[o.object.id]?.owner === r.controller) counted.set(o.object.id, ri);
  });
  const steps: EffectStep[] = [];
  const after: EffectStep[] = [];
  for (const [zone, objects] of byZone) {
    const plain = objects.filter((h) => !counted.has(h.id));
    if (plain.length > 0) steps.push(moveOf(plain, zone));
  }
  ended.forEach((r, ri) => {
    const mine = (byZone.get('battlefield') ?? []).filter((h) => counted.get(h.id) === ri);
    if (mine.length === 0 || r.returnCounters === undefined) return;
    const name = `edhj616Returned${ri}`;
    steps.push(moveOf(mine, 'battlefield', name));
    after.push({ op: 'putCounters', on: { ref: 'bound', name }, kind: r.returnCounters.kind, count: r.returnCounters.count, span: 'Put the counters on the cards that returned under your control.' });
  });
  steps.push(...after);
  const cx: ExecCtx = {
    g, source: { ...first.source }, stackId: null, controller: first.controller, ignoreLeft: true, program: { targets: [], steps }, stack: null, targets: new Map(), event: null,
    bindings: new Map(), results: new Map(), vars: new Map(),
  };
  const outer = leaveInstructions(g);
  try {
    enterInstruction(g, undefined);
    withResolvingAbility(undefined, () => runSteps(cx, steps));
  } finally {
    leaveInstructions(g, outer);
  }
});
