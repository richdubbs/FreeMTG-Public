/**
 * Crew and saddle (CR 702.122, 702.171): "Tap any number of untapped creatures you control with total power N or more". A Vehicle is crewed before
 * combat on the bot's turn when it attacks better than the creatures that crew it and no blocker kills it for nothing, and in the opponent's declare attackers step when it blocks an
 * attacker well; a Mount is saddled only with creatures that could not attack anyway.
 */
import { isSummoningSick, type AbilityDef, type ObjectId } from '@openmtg/engine';
import { canTapToAttack, creatures, isType, kw, pt, type Ctx } from './context';
import { attackIsLethal, crackBackLethal, safeAttack } from './attack';
import { fight, fighter } from './fight';
import { qty } from './intent';
import type { Window } from './windows';

type Activated = Extract<AbilityDef, { kind: 'activated' }>;

/** The crew or saddle part of an ability's cost, with the power it needs. */
export function crewPart(def: Activated): { as: 'crew' | 'saddle'; power: number } | undefined {
  const others = def.cost.other ?? [];
  const p = others.find((x) => x.kind === 'tapPower' && x.as !== undefined);
  if (!p || p.kind !== 'tapPower' || others.length !== 1 || (def.cost.mana ?? []).length > 0 || def.cost.tap || def.cost.untap) return undefined;
  return { as: p.as!, power: qty(p.power) };
}

/** What tapping this creature costs the bot this turn: nothing for one that could not attack anyway (summoning sick), else its power. */
const tapCost = (ctx: Ctx, id: ObjectId): number => (canTapToAttack(ctx, id) ? pt(ctx, id).power + 0.5 : 0);

/**
 * The fewest, cheapest creatures (other than `source`) whose power (`worth`: what each counts for the cost, the decision's values) adds up to `power` (CR 702.122a: tapping any number with that total); undefined when the
 * bot's untapped creatures can't reach it.
 */
export function crewers(ctx: Ctx, options: readonly ObjectId[], power: number, worth: (id: ObjectId) => number = (id) => pt(ctx, id).power): ObjectId[] | undefined {
  const pool = [...options].filter((id) => worth(id) > 0).sort((a, b) => tapCost(ctx, a) - tapCost(ctx, b) || worth(b) - worth(a));
  const out: ObjectId[] = [];
  let total = 0;
  for (const id of pool) {
    if (total >= power) break;
    out.push(id);
    total += worth(id);
  }
  if (total < power) return undefined;
  // a creature the others already cover is left untapped (the most costly first)
  for (const id of [...out].sort((a, b) => tapCost(ctx, b) - tapCost(ctx, a))) {
    if (total - worth(id) >= power) { out.splice(out.indexOf(id), 1); total -= worth(id); }
  }
  return out;
}

/**
 * Whether the Vehicle could attack this turn once crewed: a permanent that becomes a creature is summoning sick when it has not been under the bot's
 * control since its most recent turn began (CR 302.6), so one that entered this turn can't attack even crewed.
 */
function attacksOnceCrewed(ctx: Ctx, id: ObjectId): boolean {
  const o = ctx.view.objects[id];
  const c = ctx.chars(id);
  if (!o || !c || o.tapped) return false;
  const asCreature = c.types.includes('Creature') ? c : { ...c, types: [...c.types, 'Creature' as const] };
  try { return !isSummoningSick(ctx.state, o, asCreature); } catch { return false; }
}

export function scoreCrew(ctx: Ctx, source: ObjectId, part: { as: 'crew' | 'saddle'; power: number }, w: Window): number {
  const o = ctx.view.objects[source];
  if (!o || o.tapped) return 0;
  const options = creatures(ctx, ctx.me).filter((id) => id !== source && !ctx.view.objects[id]?.tapped);
  const crew = crewers(ctx, options, part.power);
  if (!crew) return 0;
  const cost = crew.reduce((n, id) => n + tapCost(ctx, id), 0);
  // before combat: the crew stays tapped through the opponent's next turn, so it is not tapped when that leaves too few blockers home for their attack
  // (and the Mount, which attacks, or the Vehicle, a creature only until end of turn, adds none), unless the attack it joins is lethal
  const others = creatures(ctx, ctx.me).filter((id) => id !== source && !crew.includes(id) && canTapToAttack(ctx, id));
  const untapped = creatures(ctx, ctx.me).filter((id) => !ctx.view.objects[id]?.tapped);
  const exposes = (): boolean => crackBackLethal(ctx, untapped.filter((id) => id !== source && !crew.includes(id))) && !crackBackLethal(ctx, untapped);
  if (part.as === 'saddle') {
    // saddled, a Mount's "whenever it attacks while saddled" applies (CR 702.171b): worth only creatures that could not attack this turn, and only when
    // the Mount attacks: no blocker kills it for nothing, or the attack is lethal; once saddled this turn, saddling again taps more creatures for nothing
    if (w !== 'myMain1' || !canTapToAttack(ctx, source) || cost !== 0 || (o as { saddled?: boolean }).saddled) return 0;
    const lethal = attackIsLethal(ctx, [source, ...others]);
    return (safeAttack(ctx, fighter(ctx, source)) || lethal) && (lethal || !exposes()) ? 8 : 0;
  }
  if (isType(ctx, source, 'Creature')) return 0; // already crewed this turn
  const vehicle = pt(ctx, source);
  if (w === 'myMain1') {
    // a crew creature with vigilance attacks and still blocks, and a flier attacks over the ground blockers a Vehicle without flying meets: tapping
    // one to crew loses more than its power
    const lost = cost + crew.reduce((n, id) => n + (canTapToAttack(ctx, id) && (kw(ctx, id, 'vigilance') || (kw(ctx, id, 'flying') && !kw(ctx, source, 'flying'))) ? pt(ctx, id).power : 0), 0);
    if (!attacksOnceCrewed(ctx, source) || vehicle.power <= lost) return 0;
    // crewed only to attack: a Vehicle the opponent's blockers would kill for free or in a bad trade stays home, its crew untapped, unless
    // the whole attack with it is lethal
    const lethal = attackIsLethal(ctx, [source, ...others]);
    return (safeAttack(ctx, fighter(ctx, source)) || lethal) && (lethal || !exposes()) ? 15 + vehicle.power - lost : 0;
  }
  if (w === 'oppAttack') {
    // a blocker for an attacker aimed at the bot that it survives or kills, crewed by creatures worth less in a block
    const attackers = (ctx.view.combat?.attackers ?? []).filter((a) => a.defendingPlayer === ctx.me);
    const good = attackers.some((a) => { const r = fight(fighter(ctx, a.id), [fighter(ctx, source)]); return !r.killed.includes(source) || r.attackerDies; });
    const crewBlock = crew.reduce((n, id) => n + pt(ctx, id).power + pt(ctx, id).toughness, 0);
    return good && vehicle.power + vehicle.toughness > crewBlock ? 12 : 0;
  }
  return 0;
}
