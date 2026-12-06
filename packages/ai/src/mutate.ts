/**
 * Mutate (CR 702.140a-c, 731.2): the bot's choices for its own mutating creature spell.
 *  - The target, "target non-Human creature you own": the creature the merge helps most. It is the bot's own creature, so the general target reading
 *    (a creature it controls is not worth aiming a spell at) would take the cast back. The merged creature keeps the target's status and the turn it came
 *    under the bot's control (CR 731.2b-c), so a creature that can attack now comes first, then the most valuable one.
 *  - On top or underneath (CR 702.140c): the topmost card gives the merged creature its name, types and power and toughness (CR 731.2a); every card gives
 *    its abilities either way. The spell goes on top unless the creature's own printed body is the bigger one.
 */
import { faceChars, ptNumbers, type ChooseOptionDecision, type ChooseTargetsDecision, type ObjectId, type TargetChoice } from '@openmtg/engine';
import { canTapToAttack, controller, stackTop, type Ctx } from './context';
import { value } from './value';

const MUTATE_TARGET_TEXT = 'target non-Human creature you own';

/** The bot's own spell at the top of the stack cast for its mutate cost (CR 702.140a), or null. */
function ownMutatingSpell(ctx: Ctx): ObjectId | null {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) !== ctx.me) return null;
  const st = ctx.view.objects[top]?.stack as { kind?: string; costsPaid?: { alternative?: string } } | undefined;
  return st?.kind === 'spell' && st.costsPaid?.alternative === 'mutate' ? top : null;
}

/** The mutate target of the bot's own mutating spell: the creature that can attack now first, then the most valuable one. Undefined for any other decision. */
export function mutateTarget(ctx: Ctx, d: ChooseTargetsDecision): TargetChoice[] | undefined {
  if (d.targetText !== MUTATE_TARGET_TEXT || ownMutatingSpell(ctx) === null || d.objects.length === 0) return undefined;
  const score = (id: ObjectId): number => value(ctx, id) + (canTapToAttack(ctx, id) ? 3 : 0);
  const best = [...d.objects].sort((a, b) => score(b) - score(a))[0]!;
  return [{ kind: 'object', id: best }];
}

/** Printed power plus toughness of an object's topmost card (a face-down one is a 2/2, CR 708.2a). */
function body(ctx: Ctx, id: ObjectId): number {
  const o = ctx.view.objects[id];
  const def = o && !o.faceDown ? ctx.view.defs[o.defId] : undefined;
  if (!def) return 4;
  const n = ptNumbers(faceChars(def, o!.stack?.face ?? o!.face ?? 0));
  return Math.max(0, n.power ?? 0) + Math.max(0, n.toughness ?? 0);
}

/** "<spell> merges with <creature>: put it on top or underneath?" (CR 702.140c): 'over' unless the creature's printed body is bigger. Undefined otherwise. */
export function mutateOver(ctx: Ctx, d: ChooseOptionDecision): string | undefined {
  if (!(d.rules ?? []).includes('CR 702.140c')) return undefined;
  const ids = d.options.map((o) => o.id);
  if (!ids.includes('over') || !ids.includes('under')) return undefined;
  const spell = ownMutatingSpell(ctx);
  if (spell === null) return undefined;
  const groups = (ctx.view.objects[spell]?.stack as { targets?: readonly (readonly TargetChoice[])[] } | undefined)?.targets ?? [];
  const t = groups[groups.length - 1]?.[0];
  if (t?.kind !== 'object' || !ctx.view.objects[t.id]) return undefined;
  return body(ctx, t.id) > body(ctx, spell) ? 'under' : 'over';
}
