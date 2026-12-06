/**
 * Declaring blockers (CR 509.1). In order: blocks that kill the attacker and survive, blocks that survive, fair trades, two blockers on one big attacker, and
 * chump blocks only while the unblocked damage would be lethal (life, poison or one commander's damage). Only the pairs the decision offers are used, an attacker with menace gets two blockers
 * or none (CR 702.111b), an attacker that can't be blocked except by N or more creatures gets N or none (`minBlockers`, FAST5 T57, CR 509.1b), and an attacker
 * that can't be blocked by more than N creatures gets at most N (`maxBlockers`, MX5, CR 509.1b).
 */
import { obeyRequirements, type DeclareBlockersDecision, type ObjectId, type ManaSymbol } from '@openmtg/engine';
import { availableMana, commanderDamageLeft, controller, hand, isMyTurn, isType, life, multi as several, poison, type Ctx, kw } from './context';
import { ultimateOf, value } from './value';
import { fight, fighter, toPlayer, type Fighter } from './fight';
import { paysUnblocked } from './attack';
import { payable, manaUnits } from './mana';
import { diesValue, lentThisTurn, selfRegenCost } from './rescue';
import { targetRegenAbilities } from './save';
import { deathLoss, matches } from './targets';
import { blockTricks, trickWinsBlock } from './block-tricks';

export function chooseBlocks(ctx: Ctx, d: DeclareBlockersDecision): { blocker: ObjectId; attacker: ObjectId }[] {
  const combat = ctx.view.combat;
  const attackers = (combat?.attackers ?? []).filter((a) => a.defendingPlayer === ctx.me).map((a) => ({ id: a.id, toMe: a.defender === ctx.me, at: a.defender, f: fighter(ctx, a.id) }));
  const may = new Map(d.candidates.map((c) => [c.id, new Set(c.attackers)]));
  const bf = new Map(d.candidates.map((c) => [c.id, fighter(ctx, c.id)]));
  const free = new Set(d.candidates.map((c) => c.id));
  // a blocker that can pay to regenerate itself (River Boa, Drudge Skeletons) survives the fight: the shield replaces its destruction (CR 701.19a),
  // but not -1/-1 counters (infect, wither: CR 702.90c, 702.80a). The mana is counted once for all such blockers.
  if (!attackers.some((a) => a.f.infect || kw(ctx, a.id, 'wither'))) {
    const units = manaUnits(ctx);
    const owed: ManaSymbol[] = [];
    for (const c of [...d.candidates].sort((x, y) => bf.get(y.id)!.value - bf.get(x.id)!.value)) {
      const cost = selfRegenCost(ctx, c.id) ?? targetRegenAbilities(ctx).find((r) => !r.filter || matches(ctx, c.id, r.filter))?.cost;
      if (cost === undefined || !payable(units, [...owed, ...cost])) continue;
      owed.push(...cost);
      bf.set(c.id, { ...bf.get(c.id)!, indestructible: true });
    }
  }
  const assigned = new Map<ObjectId, ObjectId[]>();
  const multi = new Set(d.needsMultiple);
  const cap = new Map((d.maxBlockers ?? []).map((x) => [x.attacker, x.max])); // CR 509.1b: "can't be blocked by more than one creature"
  const floor = new Map((d.minBlockers ?? []).map((x) => [x.attacker, x.min])); // FAST5 T57, CR 509.1b: "can't be blocked except by three or more creatures"
  const least = (a: ObjectId): number => Math.max(multi.has(a) ? 2 : 1, floor.get(a) ?? 1);
  const most = (a: ObjectId): number => cap.get(a) ?? Infinity;
  const myLife = life(ctx, ctx.me);
  // a near-even trade is taken at low life, or when the attack left unblocked would bring the bot that low (ten 2/2 tokens at 20 life)
  const slack = myLife - attackers.reduce((n, a) => n + (a.toMe ? toPlayer(a.f, a.f.power * (a.f.double ? 2 : 1)).life : 0), 0) <= 8 || myLife <= 8 ? 1.5 : 0;

  const assign = (a: ObjectId, bs: ObjectId[]): void => {
    for (const b of bs) free.delete(b);
    assigned.set(a, [...(assigned.get(a) ?? []), ...bs]);
  };
  const options = (a: ObjectId): Fighter[] => [...free].filter((b) => may.get(b)?.has(a)).map((b) => bf.get(b)!).sort((x, y) => x.value - y.value);
  const open = (): typeof attackers => attackers.filter((a) => !assigned.has(a.id));
  const byValue = [...attackers].sort((x, y) => y.f.value - x.f.value);
  const byId = new Map(attackers.map((a) => [a.id, a]));
  const fullHit = (f: Fighter): number => f.power * (f.double ? 2 : 1);
  /** What a blocker's death costs the bot: its value, less what comes back with persist or undying (targets.ts#deathLoss). */
  const lostOnDeath = (b: Fighter): number => deathLoss(ctx, b.id, b.value);
  /** What killing an attacker takes from the attacking player: less for one that comes back with persist or undying (Kitchen Finks; CR 702.79a, 702.93a). */
  const killWorth = (f: Fighter): number => deathLoss(ctx, f.id, f.value);
  // The attacking player could hold a combat trick: untapped mana and a card in hand (public information only, CR 400.2), life not low. With several
  // opponents, the attacking player is the active one (CR 506.2, 508.1).
  const attackingPlayer = several(ctx) ? ctx.state.turn.activePlayer : ctx.opp;
  const trickRisk = slack === 0 && attackingPlayer !== ctx.me && availableMana(ctx, attackingPlayer) >= 1 && hand(ctx, attackingPlayer).length >= 1;
  // A pump spell after blocks (+2/+2 until end of turn, CR 509.1, 611.2a) would let the attacker live and kill both of its blockers
  const blownOut = (att: Fighter, pair: readonly Fighter[]): boolean => {
    const o = fight({ ...att, power: att.power + 2, toughness: att.toughness + 2 }, pair);
    return !o.attackerDies && pair.every((b) => o.killed.includes(b.id));
  };

  // The bot's own tricks (pump spell, pump ability, protection shield) it could use after blocks (CR 509.2, 116.3)
  const tricks = blockTricks(ctx);

  // The value blocks below (steps 1-4) can leave the unblocked damage lethal: the blocks are then made again with only the survival blocks (step 5).
  // the bot's own creature borrowed by the attacking player until end of turn comes back at the cleanup: it is blocked only to survive (step 5), never
  // killed for value (CR 514.2, 603.3a)
  const lent = new Set(attackers.filter((a) => lentThisTurn(ctx, a.id)).map((a) => a.id));
  const openV = (): typeof attackers => open().filter((a) => !lent.has(a.id));
  const valueBlocks = (): void => {
    // 1. Kill the attacker and survive; 2. survive; 2b. kill it and survive with a trick; 3. a fair trade.
    for (const a of byValue.filter((x) => !assigned.has(x.id) && !lent.has(x.id))) {
      if (multi.has(a.id)) continue;
      const opts = options(a.id);
      const kill = opts.find((b) => { const o = fight(a.f, [b]); return o.attackerDies && !o.killed.includes(b.id); });
      if (kill) { assign(a.id, [kill.id]); continue; }
    }
    for (const a of [...openV()].sort((x, y) => y.f.power - x.f.power)) {
      if (multi.has(a.id) || (a.f.power <= 0 && !paysUnblocked(ctx, a.id))) continue; // a 0-power attacker is walled only when getting through pays it (Swamp Mosquito)
      // a blocker with undying and no +1/+1 counter comes back bigger when it dies (CR 702.93a): its block costs nothing, like one that survives
      // so does one that sacrifices itself for a land or a card before damage (Sakura-Tribe Elder): the attacker stays blocked (CR 506.4, 509.1h) and,
      // without trample, deals no damage (CR 702.19e)
      const wall = options(a.id).find((b) => { const o = fight(a.f, [b]); return !o.killed.includes(b.id) || lostOnDeath(b) <= 0.3 || (!a.f.trample && sacrificesForValue(ctx, b.id)); });
      if (wall) assign(a.id, [wall.id]);
    }
    // 2b. One attacker nobody blocks yet, the most valuable first, that one of the bot's creatures kills and lives with one of its tricks (Giant Growth,
    // Gods Willing, Mother of Runes, Frozen Shade's pump): it blocks, and the trick is used after blocks (targets.ts, rescue.ts). One trick, one fight.
    if (tricks.length > 0) {
      for (const a of openV().filter((x) => least(x.id) === 1 && x.f.power > 0).sort((x, y) => y.f.value - x.f.value)) {
        const b = options(a.id).find((c) => tricks.some((t) => trickWinsBlock(t, a.f, c)));
        if (b) { assign(a.id, [b.id]); break; }
      }
    }
    for (const a of openV().sort((x, y) => y.f.value - x.f.value)) {
      if (multi.has(a.id)) continue;
      // a creature flashed in during this opponent's turn (Ambush Viper) was cast to block: it takes the trade (CR 702.8a, 509.1)
      const ambush = (id: ObjectId): boolean => !isMyTurn(ctx) && ctx.state.objects[id]?.controlledSinceTurn === ctx.state.turn.number;
      // a blocker with persist or undying comes back when it dies (CR 702.79a, 702.93a): only what it loses doing so is traded
      const trade = options(a.id).find((b) => { const o = fight(a.f, [b]); return o.attackerDies && (lostOnDeath(b) <= killWorth(a.f) + slack || ambush(b.id)); });
      if (trade) assign(a.id, [trade.id]);
    }
    // 4. Two blockers on one attacker worth more than what it can kill (menace attackers need exactly this).
    for (const a of openV().sort((x, y) => y.f.value - x.f.value)) {
      if (most(a.id) < 2 || least(a.id) > 2) continue; // (an attacker that needs three or more blockers is a chump-block question only, below)
      const opts = options(a.id);
      let best: { pair: Fighter[]; gain: number } | null = null;
      for (let i = 0; i < opts.length; i++) {
        for (let j = i + 1; j < opts.length; j++) {
          const pair = [opts[i]!, opts[j]!];
          const o = fight(a.f, pair);
          if (!o.attackerDies || (trickRisk && blownOut(a.f, pair))) continue;
          const lost = pair.filter((b) => o.killed.includes(b.id)).reduce((n, b) => n + b.value, 0);
          const gain = killWorth(a.f) - lost;
          if (gain > 0 && (!best || gain > best.gain)) best = { pair, gain };
        }
      }
      if (best) assign(a.id, best.pair.map((b) => b.id));
    }
    // 4b. A blocker in a fair trade can do more beside another on a bigger attacker (two 3/3s on a 5/5, not one 3/3 trading with a 3/3 while the 5/5 walks
    // in): the trade is undone when the pair gains more on the bigger attacker and no more damage gets through.
    for (const a of openV().sort((x, y) => y.f.value - x.f.value)) {
      if (most(a.id) < 2 || least(a.id) > 2) continue;
      const trades = new Map<ObjectId, { att: (typeof attackers)[number]; gain: number }>();
      for (const [x, bs] of assigned) {
        const att = byId.get(x);
        const b = bs.length === 1 ? bf.get(bs[0]!) : undefined;
        if (!att || !b || !may.get(b.id)?.has(a.id)) continue;
        const o = fight(att.f, [b]);
        if (o.attackerDies && o.killed.includes(b.id)) trades.set(b.id, { att, gain: killWorth(att.f) - b.value });
      }
      if (trades.size === 0) continue;
      const pool = [...options(a.id), ...[...trades.keys()].map((b) => bf.get(b)!)];
      let best: { pair: Fighter[]; gain: number } | null = null;
      for (let i = 0; i < pool.length; i++) {
        for (let j = i + 1; j < pool.length; j++) {
          const pair = [pool[i]!, pool[j]!];
          if (!pair.some((b) => trades.has(b.id))) continue;
          const o = fight(a.f, pair);
          if (!o.attackerDies || (trickRisk && blownOut(a.f, pair))) continue;
          const undone = pair.flatMap((b) => trades.get(b.id) ?? []);
          const lost = pair.filter((b) => o.killed.includes(b.id)).reduce((n, b) => n + b.value, 0);
          const gain = killWorth(a.f) - lost - undone.reduce((n, t) => n + t.gain, 0);
          const hit = (a.toMe ? o.through : 0) + undone.reduce((n, t) => n + (t.att.toMe ? fullHit(t.att.f) : 0), 0);
          if (hit > (a.toMe ? fullHit(a.f) : 0)) continue;
          if (gain > 0 && (!best || gain > best.gain)) best = { pair, gain };
        }
      }
      if (!best) continue;
      for (const b of best.pair) { const t = trades.get(b.id); if (t) assigned.delete(t.att.id); }
      assign(a.id, best.pair.map((b) => b.id));
    }
    // 4c. A planeswalker of the bot's whose loyalty the attack removes (CR 306.8, 506.4c, 704.5i) is saved by chump blocks worth clearly less than it, the
    // biggest attacker at it first; no chump block is made when the planeswalker dies anyway.
    for (const w of new Set(attackers.filter((a) => !a.toMe).map((a) => a.at))) {
      if (w === null || w === undefined) continue;
      const o = ctx.view.objects[w];
      if (!o || controller(ctx, w) !== ctx.me || !isType(ctx, w, 'Planeswalker')) continue;
      const worth = value(ctx, w);
      // a planeswalker that can use its ultimate next turn (CR 606.4) is also kept from dropping below the ultimate's cost
      const ult = ultimateOf(ctx, w);
      const now = o.counters['loyalty'] ?? 0;
      const loyalty = ult && now >= ult.cost ? now - ult.cost + 1 : now;
      const at = attackers.filter((a) => a.at === w);
      const toWalker = (): number => at.reduce((n, a) => {
        const bs = assigned.get(a.id);
        return n + (bs ? fight(a.f, bs.map((b) => bf.get(b)!)).through : a.f.power * (a.f.double ? 2 : 1));
      }, 0);
      if (toWalker() < loyalty) continue;
      const made: ObjectId[] = [];
      for (const a of at.filter((x) => !assigned.has(x.id) && least(x.id) === 1).sort((x, y) => y.f.power - x.f.power)) {
        if (toWalker() < loyalty) break;
        const b = options(a.id).find((c) => c.value + 1 < worth);
        if (!b) continue;
        assign(a.id, [b.id]);
        made.push(a.id);
      }
      if (toWalker() >= loyalty) for (const a of made) { for (const b of assigned.get(a)!) free.add(b); assigned.delete(a); }
    }
  };
  valueBlocks();
  // 5. Chump blocks while what gets through would be lethal: life to 0 (CR 104.3b, 704.5a), ten poison counters (infect, toxic: CR 704.5c) or a commander's
  // damage reaching the limit (CR 704.6c).
  // A commander's combat damage to the bot also counts toward the commander-damage limit (CR 903.10a, 704.6c), infect damage included: null outside Commander.
  const poisonLeft = 10 - poison(ctx, ctx.me);
  const cmdLeft = new Map(attackers.filter((a) => a.toMe).map((a) => [a.id, commanderDamageLeft(ctx, a.id, ctx.me)]));
  const through = (): { life: number; poison: number; commander: boolean } => attackers.reduce<{ life: number; poison: number; commander: boolean }>((n, a) => {
    if (!a.toMe) return n;
    const bs = assigned.get(a.id);
    const dmg = bs ? fight(a.f, bs.map((b) => bf.get(b)!)).through : a.f.power * (a.f.double ? 2 : 1);
    const hit = toPlayer(a.f, dmg);
    const left = cmdLeft.get(a.id);
    return { life: n.life + hit.life, poison: n.poison + hit.poison, commander: n.commander || (left != null && dmg > 0 && dmg >= left) };
  }, { life: 0, poison: 0, commander: false });
  const lethal = (): boolean => { const t = through(); return t.life >= myLife || t.poison >= poisonLeft || t.commander; };
  const threat = (f: Fighter): number => {
    const dmg = f.power * (f.double ? 2 : 1);
    const t = toPlayer(f, dmg);
    const left = cmdLeft.get(f.id);
    return Math.max(t.life / Math.max(1, myLife) + t.poison / Math.max(1, poisonLeft), left != null ? dmg / Math.max(1, left) : 0);
  };
  // A trampler that can be blocked by only so many creatures (CR 509.1b) is held back by its blockers' toughness: those that soak up the most damage go first
  // (one point each against deathtouch, CR 702.2c, 702.19b); otherwise the cheapest.
  const soak = (att: Fighter, b: Fighter): number => (att.deathtouch ? 1 : Math.max(0, b.toughness - b.damage));
  // A chump blocker's cost: what its death loses, less what it leaves behind ("when this dies, create a 1/1 Spirit", Doomed Traveler; CR 603.6c), more
  // when it is the bot's "whenever another creature dies" payoff (Blood Artist, Zulaport Cutthroat), which another blocker's death sets off instead.
  const chumpCost = (b: Fighter): number => lostOnDeath(b) - (diesValue(ctx, b.id) ? 2 : 0) + (watchesDeaths(ctx, b.id) ? 3 : 0);
  const picks = (a: (typeof attackers)[number]): Fighter[] => {
    const opts = [...options(a.id)].sort((x, y) => chumpCost(x) - chumpCost(y));
    return a.f.trample && most(a.id) !== Infinity ? opts.sort((x, y) => soak(a.f, y) - soak(a.f, x) || chumpCost(x) - chumpCost(y)) : opts;
  };
  const chumped = new Set<ObjectId>();
  const chump = (): void => {
    for (const a of open().filter((x) => x.toMe).sort((x, y) => threat(y.f) - threat(x.f))) {
      if (!lethal()) break;
      const opts = options(a.id);
      const need = least(a.id);
      if (opts.length < need || need > most(a.id)) continue;
      const bs = picks(a).slice(0, need).map((b) => b.id);
      assign(a.id, bs);
      for (const b of bs) chumped.add(b);
    }
    // A trampler assigns only lethal damage to its blockers and the rest to the bot (CR 702.19b, 510.1c-d): while what tramples over is still lethal, more
    // blockers join the block on the trampler, the cheapest first.
    for (const a of attackers.filter((x) => x.toMe && x.f.trample && assigned.has(x.id)).sort((x, y) => threat(y.f) - threat(x.f))) {
      while (lethal() && assigned.get(a.id)!.length < most(a.id)) {
        const more = picks(a)[0];
        if (!more) break;
        assign(a.id, [more.id]);
        chumped.add(more.id);
      }
      // a chump blocker that soaks too little to matter once a bigger one joined (a 1/1 beside the 4/4 in front of a 6/6 trampler) stays home
      for (const b of [...assigned.get(a.id)!].filter((x) => chumped.has(x)).sort((x, y) => bf.get(x)!.value - bf.get(y)!.value)) {
        const bs = assigned.get(a.id)!;
        if (bs.length <= least(a.id)) break;
        assigned.set(a.id, bs.filter((x) => x !== b));
        if (lethal()) assigned.set(a.id, bs);
        else { free.add(b); chumped.delete(b); }
      }
    }
  };
  // The monarch and the initiative pass to the controller of a creature that deals combat damage to the bot (CR 724.2, 725.2): when cheap creatures (worth 5
  // in all, a 1/1 or a mana creature) can block every attacker that would hit it and keep all the damage off it, they block to keep it.
  const keepDesignation = (): void => {
    if (ctx.state.designations?.monarch !== ctx.me && ctx.state.designations?.initiative !== ctx.me) return;
    const plan: [ObjectId, ObjectId[]][] = [];
    const used = new Set<ObjectId>();
    let lost = 0;
    for (const a of open().filter((x) => x.toMe && x.f.power > 0)) {
      const need = least(a.id);
      const bs = options(a.id).filter((b) => !used.has(b.id)).slice(0, need);
      if (bs.length < need || need > most(a.id)) return;
      for (const b of bs) used.add(b.id);
      const o = fight(a.f, bs);
      lost += bs.filter((b) => o.killed.includes(b.id)).reduce((n, b) => n + b.value, 0) - (o.attackerDies ? killWorth(a.f) : 0);
      plan.push([a.id, bs.map((b) => b.id)]);
    }
    if (plan.length === 0 || lost > 5) return;
    for (const [a, bs] of plan) assign(a, bs);
    const t = through();
    if (t.life + t.poison > 0) for (const [a, bs] of plan) { assigned.delete(a); for (const b of bs) free.add(b); } // a trampler still gets through
  };
  keepDesignation();
  chump();
  // Value blocks that leave the bot dead (two Bears on a Craw Wurm, or one Bear killed by a blocker that survives, while a trampler walks in), when
  // blocks made only to survive keep it alive: those are made instead (CR 509.1, 704.5a).
  if (lethal()) {
    const first = new Map([...assigned].map(([a, bs]) => [a, [...bs]]));
    assigned.clear();
    free.clear();
    for (const c of d.candidates) free.add(c.id);
    chumped.clear();
    chump();
    if (lethal()) { assigned.clear(); for (const [a, bs] of first) assigned.set(a, bs); } // no block survives: keep the value blocks
    else {
      // the creatures the survival blocks left free still make the good blocks (a 3/3 on the 2/2 beside a chump on the 5/5), unless those make it lethal again
      const safe = new Map([...assigned].map(([a, bs]) => [a, [...bs]]));
      valueBlocks();
      if (lethal()) { assigned.clear(); for (const [a, bs] of safe) assigned.set(a, bs); }
    }
  }
  const out: { blocker: ObjectId; attacker: ObjectId }[] = [];
  for (const [a, bs] of assigned) {
    if (bs.length < least(a)) continue; // never answer a declaration the engine rejects (menace: two, `minBlockers`: more)
    if (bs.length > most(a)) continue; // never answer a declaration the engine rejects (it is not cancellable)
    for (const b of bs) out.push({ blocker: b, attacker: a });
  }
  // "Can't block alone" (CR 506.5, 509.1b): the only blocker would be refused, so another creature blocks too: the least valuable one that survives its
  // own block, or joins the same block and the attacker is worth more than it; with none, no blocks at all
  const blockers = new Set(out.map((x) => x.blocker));
  if (blockers.size === 1 && d.candidates.some((c) => blockers.has(c.id) && c.onlyWithOthers === true)) {
    const lone = bf.get([...blockers][0]!)!;
    const partner = d.candidates.filter((c) => !blockers.has(c.id) && c.onlyWith === undefined).sort((x, y) => bf.get(x.id)!.value - bf.get(y.id)!.value)
      .flatMap((c) => c.attackers.map((a) => ({ b: bf.get(c.id)!, a })))
      .find(({ b, a }) => {
        const af = byId.get(a)?.f;
        if (!af) return false;
        const n = out.filter((x) => x.attacker === a).length;
        if (n > 0) {
          if (n + 1 > most(a)) return false;
          const o = fight(af, [lone, b]);
          return o.attackerDies && (!o.killed.includes(b.id) || b.value < af.value);
        }
        return least(a) <= 1 && !fight(af, [b]).killed.includes(b.id);
      });
    if (!partner) return [];
    out.push({ blocker: partner.b.id, attacker: partner.a });
  }
  // "Can't block unless a creature with greater power also blocks" (CR 509.1b; Okk): without one of its partners among the blockers it does not block
  let kept = out;
  for (let again = true; again;) {
    const ids = new Set(kept.map((x) => x.blocker));
    const next = kept.filter((x) => { const c = d.candidates.find((y) => y.id === x.blocker); return c?.onlyWith === undefined || c.onlyWith.filter((id) => ids.has(id)).length >= (c.onlyWithCount ?? 1); }); // onlyWithCount: "unless at least two other creatures block" (Orcish Conscripts)
    again = next.length !== kept.length;
    kept = next;
  }
  if (kept.length !== out.length) {
    // dropping a blocker may leave an attacker with too few blockers (menace): drop those blocks too
    const per = new Map<ObjectId, number>();
    for (const x of kept) per.set(x.attacker, (per.get(x.attacker) ?? 0) + 1);
    return kept.filter((x) => (per.get(x.attacker) ?? 0) >= least(x.attacker));
  }
  return out;
}

/**
 * Blocks that obey the decision's requirements (CR 509.1c): the chosen blocks are kept and each creature that must block ("blocks each combat if able",
 * Provoke) or each attacker that must be blocked (Gaea's Protector) not yet obeyed gets the block that costs the least: one that kills the attacker and
 * survives, then one that survives, then a trade for the most valuable attacker, then a chump block on the attacker that hits hardest. Only when that does
 * not obey enough requirements is the engine's example declaration used.
 */
export function obeyBlocks(ctx: Ctx, d: DeclareBlockersDecision, blocks: { blocker: ObjectId; attacker: ObjectId }[]): { blocker: ObjectId; attacker: ObjectId }[] {
  const done = obeyRequirements(d, blocks);
  if (done === blocks || (d.limits ?? []).length > 0) return done;
  const out = [...blocks];
  const may = new Map(d.candidates.map((c) => [c.id, c.attackers]));
  const multi = new Set(d.needsMultiple);
  const cap = new Map((d.maxBlockers ?? []).map((x) => [x.attacker, x.max]));
  const floor = new Map((d.minBlockers ?? []).map((x) => [x.attacker, x.min]));
  const on = (a: ObjectId): ObjectId[] => out.filter((b) => b.attacker === a).map((b) => b.blocker);
  // a lone blocker added to an attacker that needs two or more (menace, CR 702.111b) or one at its cap (CR 509.1b) would be refused
  const room = (a: ObjectId): boolean => on(a).length + 1 <= (cap.get(a) ?? Infinity) && on(a).length + 1 >= Math.max(multi.has(a) ? 2 : 1, floor.get(a) ?? 1);
  const busy = (b: ObjectId): boolean => out.some((x) => x.blocker === b);
  const plain = (b: ObjectId): boolean => { const c = d.candidates.find((x) => x.id === b); return c !== undefined && !c.taxed && c.onlyWith === undefined && c.onlyWithOthers !== true; };
  const score = (b: ObjectId, a: ObjectId): number => {
    const att = fighter(ctx, a);
    const o = fight(att, [...on(a).map((x) => fighter(ctx, x)), fighter(ctx, b)]);
    const lost = o.killed.includes(b) ? value(ctx, b) : 0;
    return (o.attackerDies ? 1000 + att.value : 0) - lost * 10 + (on(a).length === 0 ? att.power * att.toughness / 100 : 0) + (o.killed.includes(b) ? 0 : 500);
  };
  for (const r of d.requirements ?? []) {
    if (obeyRequirements({ ...d, requirements: [r], mustObey: 1 }, out) === out) continue;
    if (r.kind === 'block' && !busy(r.creature) && plain(r.creature)) {
      const opts = (may.get(r.creature) ?? []).filter((a) => (!r.among || r.among.includes(a)) && room(a));
      const best = opts.sort((x, y) => score(r.creature, y) - score(r.creature, x))[0];
      if (best !== undefined) out.push({ blocker: r.creature, attacker: best });
    } else if (r.kind === 'beBlocked' && (r.exactly ?? r.min ?? 1) === 1 && on(r.creature).length === 0 && room(r.creature)) {
      const opts = d.candidates.filter((c) => !busy(c.id) && plain(c.id) && c.attackers.includes(r.creature) && (!r.among || r.among.includes(c.id))).map((c) => c.id);
      const best = opts.sort((x, y) => score(y, r.creature) - score(x, r.creature))[0];
      if (best !== undefined) out.push({ blocker: best, attacker: r.creature });
    }
  }
  return obeyRequirements(d, out) === out ? out : done;
}

/** The creature has a trigger on another creature dying ("Whenever Blood Artist or another creature dies", Zulaport Cutthroat; CR 603.6c, 603.10a). */
function watchesDeaths(ctx: Ctx, id: ObjectId): boolean {
  return (ctx.chars(id)?.abilities ?? []).some(({ def: a }) => a.kind === 'triggered'
    && a.trigger.on.some((e) => e.ev === 'zoneChange' && e.to === 'graveyard' && e.subject !== undefined && e.subject.self !== true));
}

/**
 * The creature has a "Sacrifice this: search your library ... / draw ..." ability with no other cost (Sakura-Tribe Elder; CR 602.2): after blocking it is
 * sacrificed before combat damage for what the ability gives (rescue.ts#lostAnyway), so the block loses nothing.
 */
function sacrificesForValue(ctx: Ctx, id: ObjectId): boolean {
  return (ctx.chars(id)?.abilities ?? []).some(({ def: a }) => a.kind === 'activated' && !a.isMana && !a.sorcerySpeed && !a.cost.tap && !a.cost.untap
    && (a.cost.mana ?? []).length === 0 && a.cost.loyalty === undefined && (a.cost.other ?? []).length === 1
    && a.cost.other![0]!.kind === 'sacrifice' && (a.cost.other![0] as { self?: boolean }).self === true
    && a.effect.steps.some((st) => st.op === 'search' || st.op === 'draw'));
}
