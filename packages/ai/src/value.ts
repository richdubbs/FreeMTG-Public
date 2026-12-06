/**
 * Rough values of objects, in "card points": what the bot is willing to trade, which target to aim removal at, which card to discard. Only visible
 * characteristics are read (rules/characteristics through the view).
 */
import { hasKeyword, ptNumbers, type Chars, type ObjectId, type PlayerId } from '@openmtg/engine';
import { controller, kw, pt, type Ctx } from './context';
import { auraPolarity, reanimatingAura } from './intent';
import { lordWorth } from './tribal';
import { winsSoon } from './wins';
import { loopPiece } from './combos';

/** Combat keywords (CR 702) and what they add to a creature's value. */
const KEYWORD_VALUE: Record<string, number> = {
  flying: 2, deathtouch: 2, lifelink: 1, 'first strike': 1, 'double strike': 3, trample: 0.5, vigilance: 0.5, haste: 0.5, hexproof: 1,
  indestructible: 3, menace: 1, reach: 0.5, protection: 1, shroud: 0.5, toxic: 1, infect: 1, wither: 0.5, landwalk: 0.5,
};

/** What a keyword adds to a creature's value. */
export const keywordValue = (k: string): number => KEYWORD_VALUE[k] ?? 0.3;

export function charsValue(c: Chars, power: number, toughness: number): number {
  if (c.types.includes('Creature')) {
    let v = 1 + power * 1.5 + toughness;
    for (const k of c.keywords) v += keywordValue(k.keyword);
    v += c.abilities.filter((a) => a.def.kind !== 'keyword' && a.def.kind !== 'manual' && !(a.def.kind === 'activated' && a.def.isMana)).length * 0.8;
    if (c.abilities.some((a) => a.def.kind === 'activated' && a.def.isMana)) v += 1; // a mana creature
    return v;
  }
  if (c.types.includes('Planeswalker')) return 4 + Number(c.loyalty ?? 3) * 1.2;
  if (c.types.includes('Land')) return 2;
  return 1.5 + c.manaValue + rockMana(c) * 1.5;
}

/**
 * The mana a noncreature, nonland permanent's best mana ability adds each time (Sol Ring's {C}{C}: 2, CR 605.1a); none for one that sacrifices itself
 * (a Treasure), as that is spent once.
 */
function rockMana(c: Chars): number {
  let best = 0;
  for (const { def: a } of c.abilities) {
    if (a.kind !== 'activated' || !a.isMana || (a.cost.other ?? []).some((x) => x.kind === 'sacrifice')) continue;
    for (const st of a.effect.steps) if (st.op === 'addMana') best = Math.max(best, st.units?.length ?? 1);
  }
  return best;
}

/**
 * A land that does more than make one mana (CR 305): a nonbasic land with an ability that is not a mana ability (a creature land such as Mutavault, Maze of
 * Ith, Strip Mine), a mana ability that makes a variable amount (Gaea's Cradle, Cabal Coffers), or chapter abilities (Urza's Saga, CR 714).
 */
export function utilityLand(c: Chars): boolean {
  if (!c.types.includes('Land') || c.supertypes.includes('Basic')) return false;
  return c.abilities.some(({ def: d }) => d.kind === 'chapter'
    || (d.kind === 'activated' && !d.isMana)
    || (d.kind === 'activated' && d.isMana && (d.effect?.steps ?? []).some((st) => st.op === 'addMana' && (st as { dynamic?: unknown }).dynamic !== undefined)));
}

/** The colors a land's mana abilities make (CR 106.1, 605). */
function landColors(c: Chars): Set<string> {
  const out = new Set<string>();
  for (const { def: d } of c.abilities) {
    if (d.kind !== 'activated' || !d.isMana) continue;
    for (const st of d.effect?.steps ?? []) {
      if (st.op !== 'addMana') continue;
      const m = st as { units?: string[][]; dynamic?: { type?: string } };
      for (const u of m.units ?? []) for (const x of u) if ('WUBRG'.includes(x)) out.add(x);
      if (m.dynamic?.type && 'WUBRG'.includes(m.dynamic.type)) out.add(m.dynamic.type);
    }
  }
  return out;
}

/**
 * What destroying a land of another player is worth (CR 701.8): a utility land (`utilityLand`) is worth a good spell; otherwise a land is worth more while
 * its controller has three or fewer (it sets their mana back a turn); either way a little more when it is their only source of one of its colors.
 */
export function landKillWorth(ctx: Ctx, id: ObjectId): number {
  const c = ctx.chars(id);
  const o = ctx.view.objects[id];
  if (!c || !o || o.zone !== 'battlefield' || !c.types.includes('Land')) return 2;
  const theirs = ctx.view.zones.battlefield.filter((x) => x !== id && ctx.view.objects[x]?.controller === o.controller && ctx.chars(x)?.types.includes('Land'));
  const others = new Set<string>();
  for (const x of theirs) for (const col of landColors(ctx.chars(x)!)) others.add(col);
  const only = [...landColors(c)].some((col) => !others.has(col));
  return (utilityLand(c) ? 5 : theirs.length <= 2 ? 3 : 2) + (only ? 0.4 : 0); // the color only breaks ties: alone it stays under a sorcery's bar (score.ts)
}

/** Value of an object the bot can see (a hidden one is a 2/2-ish unknown). */
export function value(ctx: Ctx, id: ObjectId): number {
  const c = ctx.chars(id);
  if (!c) return 4;
  const { power, toughness } = pt(ctx, id);
  let v = charsValue(c, power, toughness);
  const o = ctx.view.objects[id];
  if (o?.zone === 'battlefield' && c.types.includes('Planeswalker')) v = 4 + (o.counters['loyalty'] ?? 0) * 1.2;
  // a noncreature permanent with {X} in its cost has mana value 0 on the battlefield (CR 107.3, 202.3e), but it was paid for with its X, which its counters
  // keep (Chalice of the Void on 1: {X}{X} with X = 1): worth that mana, not less than a land
  if (o?.zone === 'battlefield' && !c.types.includes('Creature') && !c.types.includes('Land')) {
    const xs = (c.manaCost ?? []).filter((m) => m.kind === 'variable').length;
    if (xs > 0) v += xs * Object.values(o.counters).reduce((n, k) => n + (k ?? 0), 0);
  }
  if (o?.kind === 'token' || ctx.view.defs[o?.defId ?? '']?.isToken) v -= 0.5;
  if (o?.zone === 'battlefield' && c.types.includes('Creature') && neutralized(ctx, id)) v *= 0.25;
  if (o?.zone === 'battlefield' && c.types.includes('Creature')) v += lordWorth(ctx, id, c.abilities.map((a) => a.def)); // a lord: what it gives the others
  // an Equipment or Aura that makes the creature it is on bigger (Loxodon Warhammer, Rancor; CR 301.5, 303.4): also worth what it gives
  const host = o?.zone === 'battlefield' ? o.attachedTo : undefined;
  if (host && ctx.chars(host)?.types.includes('Creature') && !c.types.includes('Creature')) {
    const pol = auraPolarity(c.abilities.map((a) => a.def));
    if (pol?.polarity === 'help') v += 1 + Math.max(0, pol.power) * 1.5 + Math.max(0, pol.toughness);
  }
  if (o?.zone === 'battlefield' && holdsTheGame(c)) v += 50;
  if (o?.zone === 'battlefield' && winsSoon(ctx, id)) v += 50; // it wins the game for its controller at the next chance (wins.ts): Laboratory Maniac with an empty library
  if (o?.zone === 'battlefield' && loopPiece(ctx, id)) v += 50; // one card of a loop its controller can start now (combos.ts): Kiki-Jiki, Mirror Breaker with Pestermite
  if (o?.zone === 'battlefield' && endsTheGame(ctx, o.controller, c)) v += 50;
  return v;
}

/**
 * What the Equipment attached to a creature adds to its value (power, toughness, keywords it grants; CR 301.5): the Equipment stays on the battlefield
 * when the creature dies (CR 301.5c, 704.5n), so a combat trade loses only the rest. An Aura goes with its creature (CR 704.5m) and is not taken off.
 */
export function equipmentLent(ctx: Ctx, id: ObjectId): number {
  let n = 0;
  for (const e of ctx.view.zones.battlefield) {
    if (ctx.view.objects[e]?.attachedTo !== id) continue;
    const c = ctx.chars(e);
    if (!c?.subtypes.includes('Equipment') || c.types.includes('Creature')) continue;
    for (const { def } of c.abilities) {
      if (def.kind !== 'static') continue;
      for (const eff of (def as { effects?: readonly unknown[] }).effects ?? []) {
        const x = eff as { s?: string; affects?: { ref?: string }; mods?: readonly { power?: unknown; toughness?: unknown; add?: readonly { kind?: string; keyword?: string }[] }[] };
        if (x.s !== 'continuous' || x.affects?.ref !== 'attachedTo') continue;
        for (const m of x.mods ?? []) {
          if (typeof m.power === 'number') n += Math.max(0, m.power) * 1.5;
          if (typeof m.toughness === 'number') n += Math.max(0, m.toughness);
          for (const a of m.add ?? []) if (a.kind === 'keyword' && a.keyword) n += keywordValue(a.keyword);
        }
      }
    }
  }
  return n;
}

/** A creature enchanted by an Aura that keeps it from attacking or blocking (Pacifism, CR 303.4) is hardly worth removing. */
export function neutralized(ctx: Ctx, id: ObjectId): boolean {
  for (const other of ctx.view.zones.battlefield) {
    const o = ctx.view.objects[other];
    if (o?.attachedTo !== id) continue;
    const c = ctx.chars(other);
    if (!c?.subtypes.includes('Aura')) continue;
    // Animate Dead's -1/-0 on the creature it brought back (CR 303.4): it still attacks and blocks (its printed text: on the battlefield it has lost
    // "enchant creature card in a graveyard")
    if (reanimatingAura(ctx.view.defs[o.defId]?.faces[o.face ?? 0]?.abilities ?? [])) continue;
    const pol = auraPolarity(c.abilities.map((a) => a.def));
    if (pol?.becomes && pol.stops.length === 0) continue; // a plain 3/3 Elk (Kenrith's Transformation) still attacks and blocks
    if (pol?.polarity === 'harm') return true;
  }
  return false;
}

/** A creature that can never attack as it is: defender (CR 702.3b), "This creature can't attack" (CR 508.1c), or an Aura that keeps it home (Pacifism). */
export function neverAttacks(ctx: Ctx, id: ObjectId): boolean {
  if (kw(ctx, id, 'defender') || neutralized(ctx, id)) return true;
  return (ctx.chars(id)?.abilities ?? []).some(({ def: a }) => a.kind === 'static' && a.effects.some((e) => {
    const r = e as { s?: string; subject?: { ref?: string }; mode?: string; action?: string };
    return r.s === 'restrict' && r.subject?.ref === 'self' && r.mode === 'cant' && r.action === 'attack';
  }));
}

/**
 * What removing an opponent's harmful Aura gives back to the bot (CR 303.4, 704.5m: the Aura goes, its effect ends): the bot's creature it alone holds
 * down (Pacifism on the bot's Serra Angel) is worth its full value again, not the quarter `value` gives it while it is neutralized.
 */
export function freedBy(ctx: Ctx, auraId: ObjectId): number {
  const host = ctx.view.objects[auraId]?.attachedTo;
  if (!host || controller(ctx, host) !== ctx.me || controller(ctx, auraId) === ctx.me) return 0;
  const c = ctx.chars(auraId);
  if (!c?.subtypes.includes('Aura') || auraPolarity(c.abilities.map((a) => a.def))?.polarity !== 'harm') return 0;
  const locks = ctx.view.zones.battlefield.filter((other) => {
    if (ctx.view.objects[other]?.attachedTo !== host) return false;
    const oc = ctx.chars(other);
    return oc?.subtypes.includes('Aura') && auraPolarity(oc.abilities.map((a) => a.def))?.polarity === 'harm';
  });
  if (locks.length !== 1 || !ctx.chars(host)?.types.includes('Creature')) return 0;
  return value(ctx, host) * 3; // from a quarter of its value back to all of it
}

/** Value of a card as it would be on the battlefield (for cards in hand or on the stack): printed numbers. */
export function cardValue(c: Chars): number {
  const n = ptNumbers(c);
  return charsValue(c, Math.max(0, n.power ?? 0), n.toughness ?? 1);
}

export const isEvasive = (c: Chars): boolean => hasKeyword(c, 'flying') || hasKeyword(c, 'menace') || hasKeyword(c, 'trample');

/**
 * A permanent whose own trigger makes other players lose the game (CR 104.3e) and whose intervening "if" holds now (CR 603.4): "if you have at least 15
 * life more than your starting life total, each player this creature attacked this turn loses the game" (Angel of Destiny) with its controller's life
 * that high. The game ends at that step unless it leaves the battlefield first, so it is the one to remove. Only a life total against a number or the
 * starting life total plus a number is read; any other condition is "can't tell" and adds nothing.
 */
function endsTheGame(ctx: Ctx, controller: PlayerId, c: Chars): boolean {
  const lifeOf = ctx.view.players.find((p) => p.id === controller)?.life;
  if (lifeOf === undefined) return false;
  const start = ctx.state.options?.startingLife ?? 20;
  const num = (q: unknown): number | null => {
    if (typeof q === 'number') return q;
    const r = q as { q?: string; op?: string; args?: unknown[] } | undefined;
    if (r?.q === 'startingLife') return start;
    if (r?.q === 'math' && r.op === '+' && r.args?.length === 2) { const a = num(r.args[0]), b = num(r.args[1]); return a === null || b === null ? null : a + b; }
    return null;
  };
  return c.abilities.some(({ def: a }) => {
    if (a.kind !== 'triggered' || !a.effect.steps.some((st) => (st.op as string) === 'loseGame' && ((st as { who?: { ref?: string } }).who?.ref ?? 'you') !== 'you')) return false;
    const g = (a as { interveningIf?: { cond?: string; left?: { q?: string; of?: { ref?: string } }; op?: string; right?: unknown } }).interveningIf;
    if (g?.cond !== 'compare' || g.left?.q !== 'life' || g.left.of?.ref !== 'you' || (g.op !== '>=' && g.op !== '>')) return false;
    const n = num(g.right);
    return n !== null && (g.op === '>=' ? lifeOf >= n : lifeOf > n);
  });
}

/**
 * A permanent its controller can't lose without losing the game, or that keeps them in it: "When ~ leaves the battlefield, you lose the game" (CR 603.10a,
 * 104.3e; Lich's Mastery), "You can't lose the game" (CR 104.3; Platinum Angel). Never the one to give up.
 */
function holdsTheGame(c: Chars): boolean {
  return c.abilities.some(({ def: a }) =>
    (a.kind === 'triggered' && a.trigger.on.some((e) => e.ev === 'zoneChange' && (e as { from?: string }).from === 'battlefield' && (e as { subject?: { self?: boolean } }).subject?.self === true)
      && a.effect.steps.some((st) => (st.op as string) === 'loseGame' && ((st as { who?: { ref?: string } }).who?.ref ?? 'you') === 'you'))
    || (a.kind === 'static' && a.effects.some((e) => e.s === 'restrict' && (e as { subject?: { ref?: string }; action?: string }).subject?.ref === 'you' && (e as { action?: string }).action === 'lose')));
}

/** A planeswalker's ultimate (its biggest minus loyalty cost, 5 or more) and its biggest plus cost (CR 606.4, 606.5). */
export function ultimateOf(ctx: Ctx, id: ObjectId): { cost: number; plus: number } | undefined {
  const o = ctx.view.objects[id];
  const abilities = o ? ctx.view.defs[o.defId]?.faces[o.face ?? 0]?.abilities ?? [] : [];
  const costs = abilities.flatMap((a) => (a.kind === 'activated' && typeof a.cost.loyalty === 'number' ? [a.cost.loyalty] : []));
  const cost = -Math.min(0, ...costs);
  return cost >= 5 ? { cost, plus: Math.max(0, ...costs) } : undefined;
}

/**
 * What an opponent's helpful Aura or Equipment does for the bot while it is attached to the bot's own creature (CR 301.5, 303.4: the bonus goes to the
 * creature, whoever controls the attachment): an opponent's Rancor on the bot's Llanowar Elves. Removing it takes that bonus away from the bot (and a Rancor
 * only goes back to its owner's hand), so it is no target for the bot's removal. 0 for anything else.
 */
export function helpingMe(ctx: Ctx, id: ObjectId): number {
  const o = ctx.view.objects[id];
  const c = ctx.chars(id);
  if (!o || !c || o.zone !== 'battlefield' || controller(ctx, id) === ctx.me || c.types.includes('Creature')) return 0;
  if (!c.subtypes.includes('Aura') && !c.subtypes.includes('Equipment')) return 0;
  const host = o.attachedTo;
  if (!host || !ctx.view.objects[host] || controller(ctx, host) !== ctx.me || !ctx.chars(host)?.types.includes('Creature')) return 0;
  const pol = auraPolarity(c.abilities.map((a) => a.def));
  if (pol?.polarity !== 'help') return 0;
  return 1 + Math.max(0, pol.power) * 1.5 + Math.max(0, pol.toughness);
}

/**
 * What an opponent's permanent does for them beyond its card value, for an effect that removes it: an Equipment or a helpful Aura on one of their creatures
 * takes its boost away with it (CR 301.5, 303.4; at least 2 for an Equipment in use, whose triggers `auraPolarity` does not weigh: Umezawa's Jitte), and a
 * mana rock that taps for mana every turn, while they have three lands or fewer, sets their mana back as a land would (Sol Ring: two mana a turn, CR 605.1a).
 */
export function workingFor(ctx: Ctx, id: ObjectId): number {
  const o = ctx.view.objects[id];
  const c = ctx.chars(id);
  if (!o || !c || o.zone !== 'battlefield' || controller(ctx, id) === ctx.me || c.types.includes('Creature') || c.types.includes('Land')) return 0;
  const host = o.attachedTo;
  if (host && ctx.view.objects[host] && controller(ctx, host) !== ctx.me && ctx.chars(host)?.types.includes('Creature')) {
    const pol = auraPolarity(c.abilities.map((a) => a.def));
    const boost = pol?.polarity === 'help' ? Math.max(0, pol.power) * 1.5 + Math.max(0, pol.toughness) : 0;
    return c.subtypes.includes('Equipment') ? Math.max(2, boost) : boost;
  }
  const lands = ctx.view.zones.battlefield.filter((x) => ctx.view.objects[x]?.controller === o.controller && ctx.chars(x)?.types.includes('Land')).length;
  if (lands > 3) return 0;
  let mana = 0;
  for (const { def: d } of c.abilities) {
    if (d.kind !== 'activated' || !d.isMana || (d.cost.mana ?? []).length > 0 || (d.cost.other ?? []).length > 0) continue; // not a Treasure: it makes its mana once
    for (const st of d.effect?.steps ?? []) if (st.op === 'addMana') mana = Math.max(mana, ((st as { units?: unknown[] }).units ?? [0]).length);
  }
  return mana;
}
