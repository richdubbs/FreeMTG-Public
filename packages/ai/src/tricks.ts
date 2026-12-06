/**
 * The opponents' combat tricks and Auras on the stack, read from the bot's side: what a pump spell changes in a combat the bot is in (the bot's creature
 * it kills, their creature it saves; CR 510.1), and the opponent's creature whose removal now also leaves such a spell with no legal target, so it does
 * nothing (CR 608.2b; an Aura spell, CR 303.4a, 702.5a).
 */
import type { ObjectId } from '@openmtg/engine';
import { controller, type Ctx } from './context';
import { fight, fighter, fightGain, type Fighter } from './fight';
import { auraPolarity } from './intent';
import { chosenTargets, stackSummary } from './source';
import { boostsOf, stackBoosts, type Boosts } from './stakes';

/** A combat fighter with its boosts from the stack (CR 608.2). */
const boosted = (ctx: Ctx, boosts: Boosts) => (x: ObjectId): Fighter => {
  const b = boosts.get(x);
  const out = fighter(ctx, x, { power: b?.power ?? 0, toughness: b?.toughness ?? 0 });
  return { ...out, ...(b?.trample ? { trample: true } : {}), ...(b?.double ? { double: true } : {}) };
};

/** The bot's net in one combat (its creatures killed count against it) with these boosts applied (CR 510.1). */
function combatNet(ctx: Ctx, boosts: Boosts): number {
  const combat = ctx.view.combat;
  if (!combat) return 0;
  const f = boosted(ctx, boosts);
  let net = 0;
  for (const a of combat.attackers) {
    if (!a.blocked || a.blockedBy.length === 0) continue;
    const gain = fightGain(f(a.id), a.blockedBy.map(f));
    net += controller(ctx, a.id) === ctx.me ? gain : -gain;
  }
  return net;
}

/**
 * What an opponent's pump on the stack costs the bot in the current combat: the fights as they will be with everything on the stack, against the same
 * without this spell (CR 405.5, 608.2). 0 when it boosts none of its controller's creatures in a blocked combat, or when it helps the bot.
 */
export function trickSwing(ctx: Ctx, sid: ObjectId): number {
  const who = controller(ctx, sid);
  if (who === null || who === ctx.me || !ctx.view.combat || (ctx.view.combat.damageSteps ?? 0) > 0) return 0;
  const mine = boostsOf(ctx, sid);
  if (![...mine.keys()].some((id) => controller(ctx, id) === who)) return 0;
  return Math.max(0, combatNet(ctx, stackBoosts(ctx, sid)) - combatNet(ctx, stackBoosts(ctx)));
}

/**
 * An opponent's spell on the stack that helps their creature `id` and targets nothing else (a pump, a keyword, protection, a helpful Aura): removing
 * the creature now leaves it with no legal target, so it does nothing (CR 608.2b, 303.4a).
 */
export function fizzlesWith(ctx: Ctx, id: ObjectId): boolean {
  const owner = controller(ctx, id);
  if (owner === null || owner === ctx.me) return false;
  for (const sid of ctx.view.zones.stack) {
    const o = ctx.view.objects[sid];
    if (!o?.stack || o.stack.kind !== 'spell' || controller(ctx, sid) !== owner) continue;
    const targets = o.stack.targets.flat();
    if (targets.length === 0 || !targets.every((t) => t.kind === 'object' && t.id === id)) continue;
    const c = ctx.chars(sid);
    if (c?.subtypes.includes('Aura')) {
      if (auraPolarity(c.abilities.map((a) => a.def))?.polarity === 'help') return true;
      continue;
    }
    const uses = stackSummary(ctx, sid).uses.filter((u) => chosenTargets(ctx, sid, u.spec.id).some((t) => t.kind === 'object' && t.id === id));
    if (uses.length > 0 && uses.every((u) => u.polarity === 'help')) return true;
  }
  return false;
}

/**
 * Whether the creature dies in the combat it is in even with every pump on the stack (CR 510.1, 704.5g): killing it in response to its own trick then
 * gains the bot nothing the combat does not already give.
 */
export function diesInCombatAnyway(ctx: Ctx, id: ObjectId): boolean {
  const combat = ctx.view.combat;
  if (!combat || (combat.damageSteps ?? 0) > 0) return false;
  const f = boosted(ctx, stackBoosts(ctx));
  for (const a of combat.attackers) {
    if (!a.blocked || a.blockedBy.length === 0 || (a.id !== id && !a.blockedBy.includes(id))) continue;
    const o = fight(f(a.id), a.blockedBy.map(f));
    return a.id === id ? o.attackerDies : o.killed.includes(id);
  }
  return false;
}

/**
 * Removal on the opponent's creature now is worth more than the creature: their spell aimed at it does nothing (`fizzlesWith`), and either the creature
 * would live through its combat, or the spell would turn that combat against the bot (`trickSwing`: its pumped attacker that would trade with the bot's
 * blocker).
 */
export function answersTrick(ctx: Ctx, id: ObjectId): boolean {
  if (!fizzlesWith(ctx, id)) return false;
  if (!diesInCombatAnyway(ctx, id)) return true;
  return ctx.view.zones.stack.some((sid) => controller(ctx, sid) === controller(ctx, id) && trickSwing(ctx, sid) > 0);
}
