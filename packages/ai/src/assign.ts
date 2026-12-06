/**
 * Dividing damage: combat damage among blockers or attackers (CR 510.1c-d, trample CR 702.19b) and damage or counters announced on cast (CR 601.2d).
 */
import { hasProtectionFrom, type AssignDamageDecision, type ChooseDivisionDecision } from '@openmtg/engine';
import { controller, isType, kw, life, multi, type Ctx } from './context';
import { damageToKill } from './targets';
import { spellDamageLoss, spellSource } from './boosters';
import { value } from './value';

/**
 * Destroy the most total value the damage can pay for (each recipient's `lethal` is what the engine counts as lethal, deathtouch included); with trample the
 * rest goes to the attacked player or permanent once every blocker has lethal damage (CR 702.19b), otherwise onto the creatures that are left.
 */
export function assignCombatDamage(ctx: Ctx, d: AssignDamageDecision): { id: string; amount: number }[] {
  if (FREE_DIVISION.test(d.prompt)) return divideFreely(ctx, d);
  const amounts = new Map<string, number>(d.recipients.map((r) => [r.id, 0]));
  const target = d.recipients.find((r) => r.trampleTarget);
  const others = d.recipients.filter((r) => !r.trampleTarget);
  // an indestructible creature is not destroyed by lethal damage (CR 702.12b): nothing is won by assigning it lethal damage
  // nor by damage that protection prevents (CR 702.16e)
  const src = ctx.chars(d.attacker);
  const shielded = (id: string): boolean => { const c = ctx.chars(id); return c !== null && src !== null && hasProtectionFrom(c, src); };
  const worth = (id: string): number => (ctx.view.objects[id] && !kw(ctx, id, 'indestructible') && !shielded(id) ? value(ctx, id) * (controller(ctx, id) === ctx.me ? -1 : 1) : 0);
  // trample: lethal damage to every blocker (destroyed or not), then the rest to what it attacks (CR 702.19b)
  const lethalAll = others.reduce((n, r) => n + r.lethal, 0);
  if (target && d.canTrample && lethalAll <= d.amount && others.every((r) => !ctx.view.objects[r.id] || controller(ctx, r.id) !== ctx.me)) {
    for (const r of others) amounts.set(r.id, r.lethal);
    amounts.set(target.id, d.amount - lethalAll);
    return [...amounts].map(([id, amount]) => ({ id, amount }));
  }
  let best: { set: number; value: number; cost: number } = { set: 0, value: 0, cost: 0 };
  const n = Math.min(others.length, 12);
  for (let mask = 1; mask < 1 << n; mask++) {
    let cost = 0, v = 0;
    for (let i = 0; i < n; i++) if (mask & (1 << i)) { cost += others[i]!.lethal; v += worth(others[i]!.id); }
    if (cost <= d.amount && (v > best.value || (v === best.value && cost < best.cost))) best = { set: mask, value: v, cost };
  }
  let left = d.amount;
  for (let i = 0; i < n; i++) if (best.set & (1 << i)) { amounts.set(others[i]!.id, others[i]!.lethal); left -= others[i]!.lethal; }
  const allLethal = others.every((r) => amounts.get(r.id)! >= r.lethal);
  if (left > 0 && target && d.canTrample && allLethal) { amounts.set(target.id, left); left = 0; }
  if (left > 0) {
    const rest = others.filter((r) => amounts.get(r.id)! < r.lethal).sort((a, b) => worth(b.id) - worth(a.id));
    const sink = rest[0] ?? others.sort((a, b) => worth(b.id) - worth(a.id))[0] ?? target ?? d.recipients[0]!;
    amounts.set(sink.id, amounts.get(sink.id)! + left);
  }
  return [...amounts].map(([id, amount]) => ({ id, amount }));
}

/** The engine's prompt for Butcher Orgg's division (CR 510.1a, 510.1c): no recipient needs lethal damage first. */
export const FREE_DIVISION = /^Divide \d+ combat damage from .* among the defending player and creatures they control\./;

/**
 * "Divided as you choose among defending player and/or any number of creatures they control" (Butcher Orgg; CR 510.1a, 510.1c): the defending player
 * takes it all when that is lethal (CR 704.5a); otherwise the most valuable set of their creatures it destroys gets what destroys each, and the
 * player the rest.
 */
function divideFreely(ctx: Ctx, d: AssignDamageDecision): { id: string; amount: number }[] {
  const amounts = new Map<string, number>(d.recipients.map((r) => [r.id, 0]));
  const player = d.recipients.find((r) => !ctx.view.objects[r.id]);
  if (player && d.amount >= life(ctx, player.id)) { amounts.set(player.id, d.amount); return [...amounts].map(([id, amount]) => ({ id, amount })); }
  const others = d.recipients.filter((r) => ctx.view.objects[r.id] && controller(ctx, r.id) !== ctx.me).slice(0, 12);
  const need = others.map((r) => damageToKill(ctx, { kind: 'object', id: r.id }));
  let best = { set: 0, value: 0, cost: 0 };
  for (let mask = 1; mask < 1 << others.length; mask++) {
    let cost = 0, v = 0;
    for (let i = 0; i < others.length; i++) if (mask & (1 << i)) { cost += need[i]!; v += value(ctx, others[i]!.id); }
    if (cost <= d.amount && (v > best.value || (v === best.value && cost < best.cost))) best = { set: mask, value: v, cost };
  }
  let left = d.amount;
  others.forEach((r, i) => { if (best.set & (1 << i)) { amounts.set(r.id, need[i]!); left -= need[i]!; } });
  const sink = player ?? d.recipients[0]!;
  amounts.set(sink.id, amounts.get(sink.id)! + left);
  return [...amounts].map(([id, amount]) => ({ id, amount }));
}

/** CR 601.2d: each target gets at least 1; damage destroys the most valuable set of the opponent's creatures and planeswalkers it can, the rest goes to the opponent; counters to the bot's best creature. */
export function divide(ctx: Ctx, d: ChooseDivisionDecision): number[] {
  const amounts = d.targets.map(() => 1);
  let left = d.total - amounts.length;
  if (left <= 0) return amounts;
  const idx = d.targets.map((t, i) => ({ t, i }));
  if (d.what === 'damage') {
    const creaturesFirst = idx.filter(({ t }) => ctx.view.objects[t.id] && controller(ctx, t.id) !== ctx.me && (isType(ctx, t.id, 'Creature') || isType(ctx, t.id, 'Planeswalker')))
      .sort((a, b) => value(ctx, b.t.id) - value(ctx, a.t.id));
    // the most valuable set the damage destroys (CR 704.5g, 704.5i) gets what destroys it; the rest goes on below
    // a spell's part loses what "that much damage minus 1" takes off (Benevolent Unicorn, boosters.ts#spellDamageLoss)
    const top = ctx.view.zones.stack[ctx.view.zones.stack.length - 1] ?? null;
    const loss = top !== null && spellSource(ctx, top) ? spellDamageLoss(ctx) : 0;
    const need = (id: string): number => Math.max(0, damageToKill(ctx, { kind: 'object', id }) - 1 + loss);
    let killSet = 0, worth = 0, spent = 0;
    const n = Math.min(creaturesFirst.length, 12);
    for (let mask = 1; mask < 1 << n; mask++) {
      let c = 0, v = 0;
      for (let k = 0; k < n; k++) if (mask & (1 << k)) { c += need(creaturesFirst[k]!.t.id); v += value(ctx, creaturesFirst[k]!.t.id); }
      if (c <= left && (v > worth || (v === worth && c < spent))) { killSet = mask; worth = v; spent = c; }
    }
    creaturesFirst.forEach(({ t, i }, k) => { if (killSet & (1 << k)) { amounts[i]! += need(t.id); left -= need(t.id); } });
    // M12-6 (A12): with several opponents, an opponent the rest finishes first (CR 704.5a), then the focus
    const kill = multi(ctx) ? idx.find(({ t, i }) => ctx.opps.includes(t.id) && amounts[i]! + left >= life(ctx, t.id)) : undefined;
    const face = kill ?? idx.find(({ t }) => t.id === ctx.opp) ?? idx.find(({ t }) => !ctx.view.objects[t.id] && t.id !== ctx.me)
      ?? creaturesFirst.find((_, k) => !(killSet & (1 << k))) ?? creaturesFirst[0] ?? idx[0]!;
    amounts[face.i]! += left;
    return amounts;
  }
  const mine = idx.filter(({ t }) => ctx.view.objects[t.id] && controller(ctx, t.id) === ctx.me).sort((a, b) => value(ctx, b.t.id) - value(ctx, a.t.id));
  amounts[(mine[0] ?? idx[0]!).i]! += left;
  return amounts;
}
