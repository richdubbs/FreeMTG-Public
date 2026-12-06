/**
 * Provoke and its kin (CR 702.39a): "you may have target creature defending player controls untap and block this creature if able". The forced block is
 * worth having when the attacker kills the blocker and lives (first strike, more power) or trades up; it is a loss when the blocker only soaks up the
 * attacker's damage (a wall) or kills it. The target is the creature whose forced block is best, and the "you may" is taken only when that is a gain.
 */
import type { ObjectId, TargetChoice } from '@openmtg/engine';
import { controller, kw, pt, type Ctx } from './context';
import { couldBlock } from './attack';
import { programOf } from './intent';
import { chosenTargets, stackAbility } from './source';
import { value } from './value';

type St = { op?: string; do?: St[]; effects?: { s?: string; mode?: string; action?: string; subject?: { ref?: string; id?: string }; other?: { is?: { ref?: string } } }[] };

/** The target spec id whose creature the ability on the stack forces to block its own source ("blocks it this combat if able"), or undefined. */
export function forcedBlockSpec(ctx: Ctx, sid: ObjectId): string | undefined {
  const walk = (steps: readonly St[]): string | undefined => {
    for (const st of steps) {
      if (st.op === 'may' || st.op === 'if') { const inner = walk(st.do ?? []); if (inner) return inner; }
      if (st.op !== 'effect') continue;
      for (const e of st.effects ?? []) {
        if (e.s === 'restrict' && e.mode === 'mustIfAble' && e.action === 'block' && e.subject?.ref === 'target' && e.other?.is?.ref === 'self' && e.subject.id) return e.subject.id;
      }
    }
    return undefined;
  };
  return walk((programOf(stackAbility(ctx, sid))?.steps ?? []) as unknown as St[]);
}

const firstStrike = (ctx: Ctx, id: ObjectId): boolean => kw(ctx, id, 'first strike') || kw(ctx, id, 'double strike');
const kills = (ctx: Ctx, from: ObjectId, to: ObjectId): boolean => {
  const p = pt(ctx, from).power;
  if (p <= 0 || kw(ctx, to, 'indestructible')) return false;
  return kw(ctx, from, 'deathtouch') || p >= pt(ctx, to).toughness - (ctx.view.objects[to]?.damage ?? 0);
};

/** How good it is for the bot that `blocker` must block its `attacker` (positive = good): what dies on each side, less the damage the block soaks up. */
export function forcedBlockGain(ctx: Ctx, attacker: ObjectId, blocker: ObjectId): number {
  if (!couldBlock(ctx, blocker, attacker)) return -0.1; // the requirement can't be met (CR 509.1c): only an untapped creature for the opponent
  const killsIt = kills(ctx, attacker, blocker);
  // first strike kills the blocker before it deals damage (CR 510.4), unless it has first strike too
  const diesFirst = killsIt && firstStrike(ctx, attacker) && !firstStrike(ctx, blocker);
  const killed = !diesFirst && kills(ctx, blocker, attacker);
  const soaked = kw(ctx, attacker, 'trample') ? 0 : pt(ctx, attacker).power * 0.5;
  return (killsIt ? value(ctx, blocker) : 0) - (killed ? value(ctx, attacker) : 0) - soaked;
}

/** The best target for the bot's own forced-block ability on top of the stack, among `objects`; undefined when the ability is not one. */
export function forcedBlockTarget(ctx: Ctx, top: ObjectId, objects: readonly ObjectId[]): TargetChoice[] | undefined {
  const source = ctx.view.objects[top]?.stack?.sourceId;
  if (!source || controller(ctx, top) !== ctx.me || forcedBlockSpec(ctx, top) === undefined || objects.length === 0) return undefined;
  const best = [...objects].sort((a, b) => forcedBlockGain(ctx, source, b) - forcedBlockGain(ctx, source, a))[0]!;
  return [{ kind: 'object', id: best }];
}

/** "You may have target creature ... block it": yes only when the forced block on the chosen target is a gain; undefined when the ability is not one. */
export function forcedBlockWanted(ctx: Ctx, top: ObjectId): boolean | undefined {
  const spec = forcedBlockSpec(ctx, top);
  const source = ctx.view.objects[top]?.stack?.sourceId;
  if (spec === undefined || !source || controller(ctx, top) !== ctx.me) return undefined;
  const target = chosenTargets(ctx, top, spec).find((t) => t.kind === 'object');
  return target !== undefined && target.kind === 'object' && forcedBlockGain(ctx, source, target.id) > 0;
}
