/**
 * "Target opponent chooses an artifact card in their graveyard. Put that card onto the battlefield under your control." (Scrounge): while another
 * player's spell or ability resolves, the bot chooses among its own objects the one that player takes (CR 608.2d). The chosen object is lost to the bot,
 * whatever the prompt says, so it gives up the one worth least.
 */
import type { ChooseObjectsDecision, EffectStep, ObjectId } from '@openmtg/engine';
import { controller, stackTop, type Ctx } from './context';
import { modePrograms, programOf } from './intent';
import { stackAbility } from './source';

/** Every step of a program, the nested branches included. */
function allSteps(steps: readonly EffectStep[]): EffectStep[] {
  return steps.flatMap((s) => {
    const o = s as unknown as Record<string, unknown>;
    const nested = ['then', 'else', 'do', 'otherwise'].flatMap((k) => (Array.isArray(o[k]) ? (o[k] as EffectStep[]) : []));
    return [s, ...allSteps(nested)];
  });
}

/**
 * The objects the bot gives to another player: undefined when the resolving object is the bot's own, or no later step puts the chosen objects onto the
 * battlefield under, or gives control of them to, a player other than the bot (CR 110.2, 613.1b). Otherwise the `d.min` least valuable (none when none must be chosen).
 */
export function handOver(ctx: Ctx, d: ChooseObjectsDecision, worth: (id: ObjectId) => number): ObjectId[] | undefined {
  if (!(d.rules ?? []).includes('CR 608.2d') || d.options.length === 0) return undefined;
  const top = stackTop(ctx);
  if (top === null) return undefined;
  const caster = controller(ctx, top);
  if (caster === null || caster === ctx.me) return undefined;
  if (!d.options.every((id) => (controller(ctx, id) ?? ctx.view.objects[id]?.owner) === ctx.me)) return undefined;
  // the program and, of a modal spell or ability, the modes chosen for it (CR 700.2)
  const program = programOf(stackAbility(ctx, top));
  const chosenModes = modePrograms(program).filter((_, i) => ctx.view.objects[top]?.stack?.modes?.includes(i));
  const steps = allSteps([program, ...chosenModes].flatMap((p) => p?.steps ?? []));
  // one choice in the program, so the decision is that choice (with several, which one is asked can't be told)
  const choices = steps.filter((s) => s.op === 'chooseObjects');
  if (choices.length !== 1 || d.limit !== undefined) return undefined;
  const names = new Set(choices.flatMap((s) => (s.op === 'chooseObjects' ? [s.as] : [])));
  const bound = (s: EffectStep): boolean => [...names].some((n) => JSON.stringify(s).includes(`"name":"${n}"`));
  const given = steps.some((s) => {
    if (!bound(s)) return false;
    // "under your control" / "you gain control of": the resolving object's controller, who is not the bot
    if (s.op === 'move') return s.to.zone === 'battlefield' && typeof s.to.controller === 'object' && s.to.controller.ref === 'you';
    if (s.op !== 'effect') return false;
    const mods = s.effects.flatMap((e) => ((e as { mods?: unknown }).mods as { layer?: unknown; controller?: { ref?: string } }[] | undefined) ?? []);
    return mods.some((m) => m.layer === 2 && m.controller?.ref === 'you');
  });
  if (!given) return undefined;
  return [...d.options].sort((a, b) => worth(a) - worth(b)).slice(0, d.min);
}
