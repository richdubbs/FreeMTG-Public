/**
 * What the bot's mana can pay this turn, read from its untapped mana sources (CR 605.3a) and its mana pool: used to keep the lands its other cards need
 * when it pays (CR 601.2g-h: the player chooses the sources) and to play an untapped land when a spell needs it this turn (CR 305.2).
 */
import { manaSources, type Chars, type GameState, type ManaSymbol, type ObjectId } from '@openmtg/engine';
import { hand, type Ctx } from './context';
import { painlessTypes } from './life';

/** One unit of mana the bot can make: the types it may be. */
export type Unit = readonly string[];

/** "This land enters tapped." with no condition (a replacement of its own entering, CR 614.1c); a land that enters tapped only "unless ..." is not one. */
export function entersTapped(c: Chars): boolean {
  return c.abilities.some((ab) => {
    const d = ab.def;
    if (d.kind !== 'static' || /\bunless\b|\bif\b/i.test(d.text)) return false;
    return d.effects.some((e) => {
      const r = e as { s?: string; replaces?: { ev?: string; subject?: { self?: boolean }; to?: string }; body?: { b?: string; tapped?: boolean } };
      return r.s === 'replace' && r.replaces?.ev === 'zoneChange' && r.replaces.subject?.self === true && r.replaces.to === 'battlefield' && r.body?.b === 'enters' && r.body.tapped === true;
    });
  });
}

/** The units of mana each untapped source of the bot (or of `player`) can make now (one activation: the mode with the most units; sacrifices left out). */
export function manaUnitsBy(ctx: Ctx, state: GameState = ctx.state, player: string = ctx.me): { id: ObjectId; units: Unit[] }[] {
  const out: { id: ObjectId; units: Unit[] }[] = [];
  try {
    for (const src of manaSources(state, player)) {
      const modes = src.modes.filter((m) => !m.sacrifices);
      if (modes.length === 0) continue;
      if (modes.every((m) => m.units.length === 1)) out.push({ id: src.objectId, units: [[...new Set(modes.flatMap((m) => m.units[0]!))]] });
      else out.push({ id: src.objectId, units: modes.reduce((a, b) => (b.units.length > a.units.length ? b : a)).units });
    }
  } catch { /* a view the solver can't read: no sources */ }
  return out;
}

/** The bot's sources that make mana only by sacrificing themselves ("Sacrifice this token: Add {C}.", an Eldrazi Spawn, CR 605.1a): one activation's units each. */
export function selfSacrificeUnitsBy(ctx: Ctx): { id: ObjectId; units: Unit[] }[] {
  const out: { id: ObjectId; units: Unit[] }[] = [];
  try {
    for (const src of manaSources(ctx.state, ctx.me)) {
      const modes = src.modes.filter((m) => m.sacrifices);
      if (modes.length === 0 || modes.length !== src.modes.length) continue;
      out.push({ id: src.objectId, units: modes.reduce((a, b) => (b.units.length > a.units.length ? b : a)).units });
    }
  } catch { /* a view the solver can't read: no sources */ }
  return out;
}

/** The units of mana the bot can make now: its pool and its untapped sources, without the ones in `without`. */
export function manaUnits(ctx: Ctx, without?: ReadonlySet<ObjectId>): Unit[] {
  const pool: Unit[] = (ctx.view.players.find((p) => p.id === ctx.me)?.manaPool ?? []).map((u) => [u.type]);
  return [...pool, ...manaUnitsBy(ctx).filter((x) => !without?.has(x.id)).flatMap((x) => x.units)];
}

/**
 * The units of mana the bot's permanents can make at its next upkeep: every permanent it controls untapped (CR 502.3) and under its control since its turn
 * began (CR 302.6), its mana pool empty (CR 500.4). A permanent that would not untap is counted as untapped (the estimate is the most it could make).
 */
export function unitsAtNextUpkeep(ctx: Ctx): Unit[] {
  const objects = { ...ctx.state.objects };
  for (const id of ctx.state.zones.battlefield) {
    const o = objects[id];
    if (o && o.controller === ctx.me) objects[id] = { ...o, tapped: false, controlledSinceTurn: -1 };
  }
  const next = { ...ctx.state, objects, turnActivations: {} } as GameState;
  return manaUnitsBy(ctx, next).flatMap((x) => x.units);
}

/** The atoms of a mana cost: each needs one unit of one of its types (null: any type). X is 0, a Phyrexian symbol is paid with life. */
function atomsOf(cost: readonly ManaSymbol[]): (readonly string[] | null)[] {
  const colored: (readonly string[])[] = [];
  let generic = 0;
  for (const sym of cost) {
    switch (sym.kind) {
      case 'generic': generic += sym.amount; break;
      case 'colored': colored.push([sym.color]); break;
      case 'colorless': colored.push(['C']); break;
      case 'hybrid': colored.push(sym.colors); break;
      case 'colorlessHybrid': colored.push(['C', sym.color]); break;
      case 'monoHybrid': colored.push([sym.color]); break;
      case 'snow': generic += 1; break;
      default: break;
    }
  }
  return [...colored, ...Array.from({ length: generic }, () => null)];
}

/** Whether the units pay the cost (an exact matching of the colored symbols, then the generic mana from what is left). */
export function payable(units: readonly Unit[], cost: readonly ManaSymbol[]): boolean {
  return matches(units, atomsOf(cost), () => true);
}

/**
 * Whether the units pay `first` so that what is left of them, with `made` added (the mana `first` buys, a ritual's), pays `then` (CR 106.4, 601.2g-h).
 */
export function payableThen(units: readonly Unit[], first: readonly ManaSymbol[], made: readonly Unit[], then: readonly ManaSymbol[]): boolean {
  const second = atomsOf(then);
  return matches(units, atomsOf(first), (used) => matches([...units.filter((_, j) => !used[j]), ...made], second, () => true));
}

/** The units left once the cost is paid from them (one payment that works), or null when they can't pay it. */
export function paidFrom(units: readonly Unit[], cost: readonly ManaSymbol[]): Unit[] | null {
  let left: Unit[] | null = null;
  matches(units, atomsOf(cost), (used) => { left = units.filter((_, j) => !used[j]); return true; });
  return left;
}

/** A matching of the atoms to distinct units, each found one passed to `done` (the units it used) until `done` accepts one; bounded search. */
function matches(units: readonly Unit[], atoms: readonly (readonly string[] | null)[], done: (used: readonly boolean[]) => boolean): boolean {
  if (atoms.length > units.length) return false;
  const used = new Array<boolean>(units.length).fill(false);
  let steps = 0;
  const go = (i: number): boolean => {
    if (i === atoms.length) return done(used);
    if (++steps > 5000) return false;
    const a = atoms[i]!;
    const seen = new Set<string>();
    for (let j = 0; j < units.length; j++) {
      if (used[j] || (a !== null && !units[j]!.some((t) => a.includes(t)))) continue;
      const key = units[j]!.join(',');
      if (seen.has(key)) continue; // an identical unit was tried already
      seen.add(key);
      used[j] = true;
      if (go(i + 1)) return true;
      used[j] = false;
    }
    return false;
  };
  return go(0);
}

/** The mana costs of the nonland cards in the bot's hand. */
export function handCosts(ctx: Ctx): ManaSymbol[][] {
  return hand(ctx, ctx.me).flatMap((h) => {
    const c = ctx.chars(h);
    return c && !c.types.includes('Land') && c.manaCost && c.manaCost.length > 0 ? [c.manaCost] : [];
  });
}

/**
 * The mana sources to spend only when no other payment exists: the ones that make a color a colored symbol of another card in hand asks for (the card
 * being paid for is on the stack, not in the hand, CR 601.2a), and the snow sources when one asks for {S}. A pain land is not kept for a color another
 * source makes without damage.
 */
export function sourcesToKeep(ctx: Ctx, sources: readonly { objectId: ObjectId; produces: readonly string[]; adds?: readonly unknown[] }[], paying?: readonly ManaSymbol[]): ObjectId[] {
  const wanted = new Set<string>();
  // with the cost being paid known, only the cards the mana left after it could still pay for this turn: a card it can't reach keeps no source
  const left = paying === undefined ? Infinity : sources.reduce((n, s) => n + Math.max(1, s.adds?.length ?? 1), 0) - atomsOf(paying).length;
  const costs = handCosts(ctx).filter((cost) => atomsOf(cost).length <= left);
  for (const cost of costs) for (const a of atomsOf(cost)) if (a !== null) for (const t of a) wanted.add(t);
  const snow = costs.some((cost) => cost.some((sym) => sym.kind === 'snow')); // {S}: mana from a snow source (CR 107.4h)
  if (wanted.size === 0 && !snow) return [];
  // a source that makes the wanted colors only with damage or life (a pain land's {R}) is kept only when no other source makes one of them painlessly:
  // otherwise its painless mana ({C}) is the one to spend now and the painless source of the color pays the later card (CR 601.2g-h)
  const painless = painlessTypes(ctx);
  const freely = new Set(sources.flatMap((s) => s.produces.filter((t) => wanted.has(t) && painless.get(s.objectId)?.has(t))));
  const keeps = (s: { objectId: ObjectId; produces: readonly string[] }): boolean => {
    const asked = s.produces.filter((t) => wanted.has(t));
    if (asked.length === 0) return false;
    const free = painless.get(s.objectId);
    return free === undefined || asked.some((t) => free.has(t) || !freely.has(t));
  };
  return [...new Set(sources.filter((s) => keeps(s) || (snow && (ctx.chars(s.objectId)?.supertypes ?? []).includes('Snow'))).map((s) => s.objectId))];
}
