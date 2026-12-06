/**
 * Life a play costs (CR 119.4): Phyrexian mana the bot's sources can't pay (CR 107.4f, 2 life each), "pay N life" in a cost (CR 118.3, 601.2f-h), and the
 * life in an alternative cost such as flashback (CR 118.9, 702.34a). The bot never pays its life down to 0: it would lose the game before its spell
 * resolved (CR 104.3b, 704.5a).
 */
import { manaSources, parseManaSymbol, type Action, type Chars, type CostDef, type EffectProgram, type EffectStep, type ManaSymbol, type ManaType, type ObjectId, type PayCostDecision, type PlayerId, type Quantity, type TargetChoice } from '@openmtg/engine';
import { battlefield, boardPower, controller, creatures, hand, LETHAL, life, multi, pt, type Ctx } from './context';
import { programOf, qty, summarize } from './intent';
import { spellAbilityOf } from './source';

/**
 * Life the engine's auto-payer would pay for these mana symbols: it pays Phyrexian symbols with mana when it can (rules/solver.ts), so only the ones the
 * bot's untapped sources can't cover cost life. An estimate: each source counts as one mana of any color it can make.
 */
export function phyrexianLife(ctx: Ctx, symbols: readonly ManaSymbol[]): number {
  const phyrexian = symbols.filter((s) => s.kind === 'phyrexian' || s.kind === 'hybridPhyrexian');
  if (phyrexian.length === 0) return 0;
  const sources: Set<string>[] = (ctx.view.players.find((p) => p.id === ctx.me)?.manaPool ?? []).map((u) => new Set([u.type]));
  try {
    for (const src of manaSources(ctx.state, ctx.me)) sources.push(new Set(src.modes.flatMap((m) => m.units.flat())));
  } catch { /* a view the solver can't read: no sources */ }
  const used = sources.map(() => false);
  /** Use the least flexible free source that makes one of these colors. */
  const take = (colors: readonly string[]): boolean => {
    let best = -1;
    sources.forEach((s, i) => {
      if (!used[i] && colors.some((c) => s.has(c)) && (best < 0 || s.size < sources[best]!.size)) best = i;
    });
    if (best < 0) return false;
    used[best] = true;
    return true;
  };
  let generic = 0;
  for (const s of symbols) {
    if (s.kind === 'colored') take([s.color]);
    else if (s.kind === 'hybrid') take(s.colors);
    else if (s.kind === 'colorless') take(['C']);
    else if (s.kind === 'colorlessHybrid') take(['C', s.color]);
    else if (s.kind === 'monoHybrid') { if (!take([s.color])) generic += s.generic; }
    else if (s.kind === 'generic') generic += s.amount;
    else if (s.kind === 'snow') generic += 1;
  }
  let lifePaid = 0;
  let byMana = 0;
  for (const s of phyrexian) {
    const colors = s.kind === 'phyrexian' ? [s.color] : s.kind === 'hybridPhyrexian' ? s.colors : [];
    if (take(colors)) byMana++;
    else lifePaid += 2;
  }
  // Generic mana needs sources too: a Phyrexian symbol paid with life frees one.
  let free = used.filter((u) => !u).length;
  while (free < generic && byMana > 0) { byMana--; free++; lifePaid += 2; }
  return lifePaid;
}

/** Life a cost asks for: its Phyrexian mana and its "pay N life" parts. */
export function costLife(ctx: Ctx, cost: CostDef | undefined, x = 0): number {
  if (!cost) return 0;
  const paid = (cost.other ?? []).reduce((n, p) => n + (p.kind === 'payLife' ? qty(p.amount, x) : 0), 0);
  return paid + phyrexianLife(ctx, (cost.mana ?? []).filter((s) => s.kind !== 'variable'));
}

/** Life a priority action would cost the bot: the mana cost of the face, or the alternative cost of the cast method (flashback ...), or the ability's cost. */
export function actionLife(ctx: Ctx, a: Action, abilityCost?: CostDef): number {
  if (a.type === 'activate') return costLife(ctx, abilityCost);
  if (a.type !== 'cast') return 0;
  const o = ctx.view.objects[a.card];
  const topLife = topCardLife(ctx, a);
  if (topLife !== undefined) return topLife;
  const face = ctx.view.defs[o?.defId ?? '']?.faces[a.face ?? 0];
  if (!face) return 0;
  if (a.method) {
    const alt = face.abilities.find((ab) => ab.kind === 'keyword' && ab.keyword === a.method);
    if (alt?.kind === 'keyword' && alt.cost) return costLife(ctx, alt.cost);
  }
  return costLife(ctx, { mana: face.manaCost ?? [] });
}

/**
 * CR 118.9, 202.3, 601.3: the life a cast from the top of the bot's library costs when the permission it is cast with says "pay life equal to its mana
 * value rather than pay its mana cost" (Bolas's Citadel): the `permission:2` method when both ways are offered, or the only way when every top-card cast
 * permission of the bot's permanents is a life one. Undefined for any other cast.
 */
function topCardLife(ctx: Ctx, a: Extract<Action, { type: 'cast' }>): number | undefined {
  if ((ctx.view.zones.library[ctx.me] ?? [])[0] !== a.card) return undefined;
  if (a.method !== undefined && a.method !== 'permission:2') return undefined;
  let lifeWay = false;
  let manaWay = false;
  for (const id of ctx.view.zones.battlefield) {
    if (ctx.view.objects[id]?.controller !== ctx.me) continue;
    for (const ab of ctx.chars(id)?.abilities ?? []) {
      if (ab.def.kind !== 'static') continue;
      for (const e of ab.def.effects) {
        const r = e as unknown as { s?: string; action?: string; fromTop?: boolean; costChange?: { life?: string } };
        if (r.s !== 'permit' || r.action !== 'cast' || r.fromTop !== true) continue;
        if (r.costChange?.life === 'manaValue') lifeWay = true;
        else manaWay = true;
      }
    }
  }
  if (!lifeWay || (manaWay && a.method !== 'permission:2')) return undefined;
  return ctx.chars(a.card)?.manaValue ?? 0;
}

/**
 * Whether the bot can afford to pay `amount` life for a play worth `score`: never down to 0 (CR 119.4, 104.3b), and, unless the play wins the game, not
 * down to what the opponent's creatures could deal on their next attack.
 */
export function affordsLife(ctx: Ctx, amount: number, score: number): boolean {
  if (amount <= 0) return true;
  const left = life(ctx, ctx.me) - amount;
  if (left <= 0) return false;
  if (score >= LETHAL) return true;
  // M12-6 (A6): with several opponents, the strongest one's next attack (each attacks on their own turn)
  const theirPower = multi(ctx) ? Math.max(...ctx.opps.map((p) => boardPower(ctx, p))) : creatures(ctx, ctx.opp).reduce((n, id) => n + pt(ctx, id).power, 0);
  return left > theirPower;
}

/**
 * CR 506.4, 510.1: whether the bot, alive against the opponent's creatures' next attack now, would not be after losing `amount` more life (as
 * `affordsLife` counts that attack: every creature of the strongest opponent, no blocks). False when the attack would already kill it: holding
 * back saves nothing then.
 */
export function lifeIntoAttack(ctx: Ctx, amount: number): boolean {
  if (amount <= 0) return false;
  const theirPower = multi(ctx) ? Math.max(...ctx.opps.map((p) => boardPower(ctx, p))) : creatures(ctx, ctx.opp).reduce((n, id) => n + pt(ctx, id).power, 0);
  const now = life(ctx, ctx.me);
  return theirPower > 0 && now > theirPower && now - amount <= theirPower;
}

/**
 * Life the mana payment of a payCost decision would take, read from its cost text ("{1}{B/P}{B/P}"): its Phyrexian symbols and the damage of the mana
 * sources that would pay it, at the least (`painPlan`).
 */
export function payCostLife(ctx: Ctx, d: PayCostDecision): number {
  return painPlan(ctx, costSymbols(d)).life;
}

/** The mana symbols of a payCost decision's cost text ("{1}{B/P}{B/P}"), X already announced. */
export function costSymbols(d: PayCostDecision): ManaSymbol[] {
  const symbols: ManaSymbol[] = [];
  for (const m of d.costText.matchAll(/\{([^}]+)\}/g)) {
    try {
      const s = parseManaSymbol(m[1]!);
      if (s.kind !== 'variable') symbols.push(s);
    } catch { /* a symbol that is not mana */ }
  }
  return symbols;
}

// ---- the bot's own life: what a play, a mode, an X or a payment takes from it ---------------------------------------------------

/**
 * Whether the bot is still alive after losing `amount` life to its own play (CR 104.3b, 704.5a): a cost paid down to 0 loses before the spell resolves,
 * and a loss at resolution is checked as the spell finishes, so even an opponent losing to the same spell makes the game a draw (CR 104.4a). There is
 * no play worth it.
 */
export function survives(ctx: Ctx, amount: number): boolean {
  return amount <= 0 || life(ctx, ctx.me) - amount > 0;
}

/**
 * The most damage one card from an opponent's hand can be expected to deal the bot (CR 120.3a): the largest fixed damage to a player of the instants and
 * sorceries that opponent has already cast (in their graveyard, public, CR 404.2), while they hold a card. 0 when no opponent has shown such a spell.
 */
export function burnReach(ctx: Ctx): number {
  let reach = 0;
  for (const p of ctx.opps) {
    if ((ctx.view.zones.hand[p] ?? []).length === 0) continue;
    for (const id of ctx.view.zones.graveyard[p] ?? []) {
      const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
      const face = def?.faces[0];
      if (!face || !face.types.some((t) => t === 'Instant' || t === 'Sorcery')) continue;
      const ab = spellAbilityOf(def, 0);
      if (!ab || ab.kind === 'manual') continue;
      for (const u of summarize(programOf(ab)).uses) {
        if (u.kind === 'damage' && u.polarity === 'harm' && (u.spec.kind === 'anyTarget' || u.spec.kind === 'player' || u.spec.players !== undefined)) reach = Math.max(reach, u.amount);
      }
    }
  }
  return reach;
}

/**
 * Life the bot loses to the triggers its own spell sets off as it is cast (CR 601.2i, 603.2): "Whenever a player casts a spell with mana value 3 or less,
 * ~ deals 2 damage to that player" (Eidolon of the Great Revel), each such permanent once. Only plain numbers dealt or lost by the casting player, and only
 * spell conditions read here (mana value, card types); any other condition counts as not met.
 */
export function castPunishment(ctx: Ctx, card: ObjectId): number {
  const c = ctx.chars(card);
  if (!c) return 0;
  let n = 0;
  for (const id of ctx.view.zones.battlefield) {
    const mine = (ctx.view.objects[id]?.controller ?? ctx.view.objects[id]?.owner) === ctx.me;
    for (const { def } of ctx.chars(id)?.abilities ?? []) {
      if (def.kind !== 'triggered') continue;
      const on = (def.trigger as { on?: readonly unknown[] }).on ?? [];
      const hit = on.some((p) => {
        const e = p as { ev?: string; player?: unknown; spell?: Record<string, unknown>; from?: unknown; nth?: unknown; via?: unknown; copyOnly?: unknown; manaFromSelf?: unknown };
        if (e.ev !== 'cast' || e.from !== undefined || e.nth !== undefined || e.via !== undefined || e.copyOnly !== undefined || e.manaFromSelf !== undefined) return false;
        if (!(e.player === 'any' || (e.player === 'opponent' && !mine) || (e.player === 'you' && mine))) return false;
        return spellMatches(c, e.spell);
      });
      if (!hit) continue;
      for (const st of def.effect?.steps ?? []) {
        const s = st as { op: string; to?: { ref?: string; role?: string }; who?: { ref?: string; role?: string }; amount?: unknown };
        const atCaster = (r: { ref?: string; role?: string } | undefined): boolean => r?.ref === 'event' && r.role === 'player';
        if (typeof s.amount !== 'number') continue;
        if ((s.op === 'damage' && atCaster(s.to)) || (s.op === 'loseLife' && atCaster(s.who))) n += s.amount;
      }
    }
  }
  return n;
}

function spellMatches(c: Chars, f: Record<string, unknown> | undefined): boolean {
  if (!f) return true;
  if (Object.keys(f).some((k) => k !== 'manaValue' && k !== 'types')) return false;
  const types = f['types'] as readonly string[] | undefined;
  if (types && !types.some((t) => (c.types as readonly string[]).includes(t))) return false;
  const mv = f['manaValue'] as { op?: string; value?: unknown } | undefined;
  if (mv) {
    if (typeof mv.value !== 'number') return false;
    const a = c.manaValue;
    const v = mv.value;
    const ok = mv.op === '<=' ? a <= v : mv.op === '<' ? a < v : mv.op === '>=' ? a >= v : mv.op === '>' ? a > v : mv.op === '==' ? a === v : mv.op === '!=' ? a !== v : false;
    if (!ok) return false;
  }
  return true;
}

/** The bot's life is within the reach of one burn spell an opponent has shown (`burnReach`) and gaining `gain` lifts it out of that reach. */
export function outOfBurnReach(ctx: Ctx, gain: number): boolean {
  const reach = burnReach(ctx);
  const now = life(ctx, ctx.me);
  return reach > 0 && now <= reach && now + gain > reach;
}

/** The targets chosen (or that the bot would choose) for a target id of the program; undefined when unknown. */
export type TargetsOf = (id: string) => readonly TargetChoice[] | undefined;

/**
 * Life the bot itself loses, or is dealt, by the steps of an effect (CR 119.3, 120.3a): "you lose N life", "~ deals N damage to you", "each player loses
 * N life", and a "target player" step when the bot is that target (Sign in Blood); "life equal to that card's mana value" reads the chosen card
 * (Reanimate). Modes are counted one by one by their chooser (`modeLife`). A branch or a "may" counts as taken; an unknown amount as 1 (`qty`).
 */
export function effectLife(ctx: Ctx, program: EffectProgram | undefined, x = 0, targetsOf: TargetsOf = () => undefined, also = true): number {
  return program ? stepsLife(ctx, program.steps, x, targetsOf, also) : 0;
}

/** Life of each mode of a modal effect (CR 700.2), in option order. */
export function modeLife(ctx: Ctx, program: EffectProgram | undefined, x = 0, targetsOf: TargetsOf = () => undefined): number[] {
  return (program?.modes?.options ?? []).map((o) => effectLife(ctx, o.program, x, targetsOf));
}

function stepsLife(ctx: Ctx, steps: readonly EffectStep[], x: number, targetsOf: TargetsOf, also = true): number {
  let n = 0;
  for (const st of steps) {
    const o = st as unknown as Record<string, unknown>;
    if (st.op === 'loseLife' && hitsMe(ctx, st.who as Record<string, unknown>, targetsOf)) n += lifeQty(ctx, st.amount, x, targetsOf);
    else if (st.op === 'damage' && hitsMe(ctx, st.to as Record<string, unknown>, targetsOf) && st.divided === undefined) n += lifeQty(ctx, st.amount, x, targetsOf);
    // "~ deals X damage to each creature without flying and each player": the further recipients of the same damage
    if (also && st.op === 'damage' && Array.isArray(o['also'])) {
      for (const a of o['also'] as { to?: Record<string, unknown>; amount?: Quantity }[]) if (hitsMe(ctx, a.to, targetsOf)) n += lifeQty(ctx, a.amount ?? st.amount, x, targetsOf);
    }
    for (const k of ['then', 'else', 'do', 'otherwise']) if (Array.isArray(o[k])) n += stepsLife(ctx, o[k] as EffectStep[], x, targetsOf, also);
  }
  return n;
}

function hitsMe(ctx: Ctx, who: Record<string, unknown> | undefined, targetsOf: TargetsOf): boolean {
  if (!who) return false;
  if (who['ref'] === 'you') return true;
  if (who['ref'] === 'each') return who['who'] === 'player';
  if (who['ref'] === 'target' && typeof who['id'] === 'string') return (targetsOf(who['id']) ?? []).some((t) => t.kind === 'player' && (t.id as PlayerId) === ctx.me);
  return false;
}

/** The mana value expected of a card the bot can't see yet (a deck's cards, lands included, average under 2). */
const UNSEEN_MANA_VALUE = 2;

/** An amount of life: as `qty`, and "that card's mana value" of a chosen target (the largest when several). */
function lifeQty(ctx: Ctx, q: Quantity, x: number, targetsOf: TargetsOf): number {
  const o = q as unknown as Record<string, unknown>;
  const of = o && typeof o === 'object' ? (o['of'] as Record<string, unknown> | undefined) : undefined;
  if (o && typeof o === 'object' && o['q'] === 'stat' && o['stat'] === 'manaValue' && of?.['ref'] === 'target' && typeof of['id'] === 'string') {
    const chosen = (targetsOf(of['id']) ?? []).filter((t) => t.kind === 'object');
    return chosen.reduce((n, t) => Math.max(n, ctx.chars(t.id)?.manaValue ?? 0), 0);
  }
  // "life equal to its mana value" of a card not yet seen (Dark Confidant's revealed top card, Ad Nauseam): about a deck's average card, lands counted
  if (o && typeof o === 'object' && o['q'] === 'stat' && o['stat'] === 'manaValue' && of?.['ref'] === 'bound') return UNSEEN_MANA_VALUE;
  return qty(q, x);
}

/** Life a mana ability costs its controller (CR 605): "Pay N life" in its cost, damage or life loss to "you" in its effect. */
function abilityPain(ctx: Ctx, def: { cost?: CostDef; effect?: EffectProgram } | undefined): number {
  if (!def) return 0;
  return costLife(ctx, def.cost) + effectLife(ctx, def.effect);
}

/** Life a permanent's "Whenever ~ becomes tapped, it deals N damage to you" costs each time it is tapped for mana (City of Brass, CR 603.2). */
function tapPain(ctx: Ctx, id: string): number {
  let n = 0;
  for (const ab of ctx.chars(id)?.abilities ?? []) {
    const d = ab.def;
    if (d.kind !== 'triggered') continue;
    const tapped = d.trigger.on.some((e) => { const r = e as unknown as Record<string, unknown>; return r['ev'] === 'becomes' && r['what'] === 'tapped' && (r['object'] as Record<string, unknown> | undefined)?.['self'] === true; });
    if (tapped) n += effectLife(ctx, d.effect);
  }
  return n;
}

/** The mana types each of the bot's untapped mana sources makes without dealing damage to it or costing life (Karplusan Forest: {C}, not {G} or {R}). */
export function painlessTypes(ctx: Ctx): Map<string, Set<string>> {
  const out = new Map<string, Set<string>>();
  try {
    for (const src of manaSources(ctx.state, ctx.me)) {
      const types = out.get(src.objectId) ?? new Set<string>();
      const tap = tapPain(ctx, src.objectId);
      for (const m of src.modes) if (tap + abilityPain(ctx, m.info.def as never) <= 0) for (const t of m.units.flat() as string[]) types.add(t);
      out.set(src.objectId, types);
    }
  } catch { /* a view the solver can't read: no sources */ }
  return out;
}

/** A way to pay mana symbols with the bot's sources: the activations (in the PayCostDecision answer's form), the Phyrexian symbols paid with life, and the life it all takes. */
export interface PainPlan {
  life: number;
  activations: { objectId: string; abilityKey: string; color?: ManaType }[];
  lifeForPhyrexian: number[];
  /** Every symbol found mana (or life) in this plan. */
  complete: boolean;
  /** The most life the painful sources could take if all of them were tapped (what the engine's auto-payer might do). */
  worst: number;
}

/**
 * The least life the bot's mana sources take to pay these mana symbols (CR 605, 106.12, 107.4f): painless sources and the mana pool first, then
 * the cheapest painful ones (Ancient Tomb, the pain lands and Talismans, City of Brass's "Whenever ~ becomes tapped"), and a Phyrexian symbol with mana
 * from a painless source, else with 2 life or a painful source, whichever costs less. Each mode of a source is one way to tap it; a source is tapped one
 * way only. `extra` is generic mana besides the symbols (X, a commander tax). An estimate: a mode makes its units in any of its colors.
 */
export function painPlan(ctx: Ctx, symbols: readonly ManaSymbol[], extra = 0, avoid?: ReadonlySet<string>): PainPlan {
  type Way = { obj: string; key: string | null; types: Set<string>; units: number; pain: number };
  const ways: Way[] = (ctx.view.players.find((p) => p.id === ctx.me)?.manaPool ?? []).map((u, i) => ({ obj: `pool${i}`, key: null, types: new Set([u.type]), units: 1, pain: 0 }));
  try {
    for (const src of manaSources(ctx.state, ctx.me)) {
      const tap = tapPain(ctx, src.objectId);
      for (const m of src.modes) ways.push({ obj: src.objectId, key: m.key, types: new Set(m.units.flat() as string[]), units: m.units.length, pain: tap + abilityPain(ctx, m.info.def as never) });
    }
  } catch { /* a view the solver can't read: no sources */ }
  const worstBy = new Map<string, number>();
  for (const w of ways) worstBy.set(w.obj, Math.max(worstBy.get(w.obj) ?? 0, w.pain));
  const worst = [...worstBy.values()].reduce((n, v) => n + v, 0);
  const left = new Map<Way, number>(ways.map((w) => [w, w.units]));
  const tappedAs = new Map<string, Way>();
  const colorOf = new Map<Way, string>();
  let life = 0;
  let complete = true;
  const lifeForPhyrexian: number[] = [];
  const open = (w: Way): boolean => left.get(w)! > 0 && (tappedAs.get(w.obj) ?? w) === w;
  const fitting = (colors: readonly string[] | undefined): Way[] => ways.filter((w) => open(w) && (colors === undefined || colors.some((c) => w.types.has(c))));
  /** The way that pays one unit at least life: a source already tapped, then the cheapest, the least flexible on a tie. */
  const cheapest = (colors: readonly string[] | undefined): Way | undefined => {
    const fits = fitting(colors);
    const kept = (w: Way): number => (avoid?.has(w.obj) ? 1 : 0); // a source to keep for a later card goes after the others of the same pain
    return fits.find((f) => tappedAs.get(f.obj) === f) ?? fits.sort((a, b) => a.pain - b.pain || kept(a) - kept(b) || a.types.size - b.types.size)[0];
  };
  const costOf = (w: Way): number => (tappedAs.has(w.obj) ? 0 : w.pain);
  const use = (w: Way, colors: readonly string[] | undefined): void => {
    left.set(w, left.get(w)! - 1);
    if (!tappedAs.has(w.obj)) { tappedAs.set(w.obj, w); life += w.pain; }
    if (colors !== undefined && !colorOf.has(w)) colorOf.set(w, colors.find((c) => w.types.has(c))!);
  };
  const take = (colors: readonly string[] | undefined): void => {
    const w = cheapest(colors);
    if (w) use(w, colors);
    else complete = false;
  };
  let generic = extra;
  symbols.forEach((s, i) => {
    if (s.kind === 'colored') take([s.color]);
    else if (s.kind === 'hybrid') take(s.colors);
    else if (s.kind === 'colorless') take(['C']);
    else if (s.kind === 'colorlessHybrid') take(['C', s.color]);
    else if (s.kind === 'monoHybrid') { if (cheapest([s.color])) take([s.color]); else generic += s.generic; }
    else if (s.kind === 'generic') generic += s.amount;
    else if (s.kind === 'snow') generic += 1;
    else if (s.kind === 'phyrexian' || s.kind === 'hybridPhyrexian') {
      const colors = s.kind === 'phyrexian' ? [s.color] : s.colors;
      const w = cheapest(colors);
      if (w && costOf(w) < 2) use(w, colors);
      else { lifeForPhyrexian.push(i); life += 2; }
    }
  });
  for (let i = 0; i < generic; i++) take(undefined);
  // CR 106.1b, 605.3b: a source that can make several types always names one; one tapped only for generic mana (Woodland Cemetery's {B} or {G} paying a {1})
  // names any of its types, else the engine refuses the activation and the same answer comes back again
  const activations = [...tappedAs.values()].filter((w) => w.key !== null).map((w) => ({ objectId: w.obj, abilityKey: w.key!, ...(w.types.size > 1 ? { color: (colorOf.get(w) ?? [...w.types][0]) as ManaType } : {}) }));
  return { life, activations, lifeForPhyrexian, complete, worst };
}

/** The life `painPlan` takes from the mana sources alone (its Phyrexian life left out). */
export function manaPainLife(ctx: Ctx, symbols: readonly ManaSymbol[], extra = 0): number {
  return painPlan(ctx, symbols.filter((m) => m.kind !== 'phyrexian' && m.kind !== 'hybridPhyrexian'), extra).life;
}

// ---- an opponent's "whenever an opponent draws / discards a card" permanents --------------------------------------------------------------------------

const isEventPlayer = (who: unknown): boolean => { const r = who as { ref?: string; role?: string } | undefined; return r?.ref === 'event' && r.role === 'player'; };
const drawsOrDiscardsMe = (who: unknown): boolean => { const r = who as { ref?: string; who?: string } | undefined; return r?.ref === 'you' || (r?.ref === 'each' && r.who === 'player'); };

/** A count of cards drawn or discarded: "their hand" is the bot's hand less the card being cast; a count read from an earlier step (Windfall) the largest hand. */
function cardCount(ctx: Ctx, q: unknown, x: number): number {
  const mine = Math.max(0, hand(ctx, ctx.me).length - 1);
  if (q === 'hand') return mine;
  if (q && typeof q === 'object' && (q as { q?: string }).q === 'resultCount') return Math.max(mine, ...ctx.opps.map((p) => hand(ctx, p).length));
  return qty(q as Quantity, x);
}

/**
 * What the bot's own effect costs it through an opponent's "Whenever an opponent draws a card, ~ deals 1 damage to that player" (Underworld Dreams) and
 * "Whenever an opponent discards a card, ~ deals 2 damage to that player" (Megrim) (CR 603.2, 121.1, 701.9a): `life`, the life those triggers take for the
 * cards the effect makes the bot draw and discard, and `net`, the cards it draws less the cards it discards. Damage "to any target" (Orcish Bowmasters)
 * counts as dealt to the bot. A discard trigger limited to some cards (Waste Not's creature cards) is left out, and a draw an opponent's replacement takes
 * away (Notion Thief) still counts.
 */
export function punishedCards(ctx: Ctx, program: EffectProgram | undefined, x = 0): { life: number; net: number } {
  let draws = 0;
  let discards = 0;
  const walk = (steps: readonly EffectStep[]): void => {
    for (const st of steps) {
      const o = st as unknown as Record<string, unknown>;
      if (st.op === 'draw' && drawsOrDiscardsMe(o['who'])) draws += cardCount(ctx, o['count'], x);
      if (st.op === 'discard' && drawsOrDiscardsMe(o['who'])) discards += cardCount(ctx, o['count'], x);
      for (const k of ['then', 'else', 'do', 'otherwise']) if (Array.isArray(o[k])) walk(o[k] as EffectStep[]);
    }
  };
  if (program) walk(program.steps);
  if (draws === 0 && discards === 0) return { life: 0, net: 0 };
  let perDraw = 0;
  let perDiscard = 0;
  for (const p of ctx.opps) {
    for (const id of battlefield(ctx, p)) {
      for (const ab of ctx.chars(id)?.abilities ?? []) {
        const d = ab.def;
        if (d.kind !== 'triggered') continue;
        // damage "to any target" (Orcish Bowmasters) counts as aimed at the bot: its opponent chooses
        const aimable = new Set(d.effect.targets.filter((t) => t.kind === 'anyTarget' || t.kind === 'player').map((t) => t.id));
        const atMe = (to: unknown): boolean => { const r = to as { ref?: string; id?: string } | undefined; return isEventPlayer(to) || (r?.ref === 'target' && aimable.has(r.id ?? '')); };
        let hurt = 0;
        for (const st of d.effect.steps) {
          if (st.op === 'loseLife' && isEventPlayer(st.who)) hurt += qty(st.amount, 0);
          else if (st.op === 'damage' && atMe(st.to) && st.divided === undefined) hurt += qty(st.amount, 0);
        }
        if (hurt <= 0) continue;
        for (const e of d.trigger.on) {
          const r = e as unknown as Record<string, unknown>;
          // "except the first one they draw in each of their draw steps": a spell's or an ability's draws are never that first one
          if (r['ev'] === 'draw' && r['player'] === 'opponent') perDraw += hurt;
          else if (r['ev'] === 'action' && r['verb'] === 'discard' && r['actor'] === 'opponent' && r['object'] === undefined) perDiscard += hurt;
        }
      }
    }
  }
  return { life: draws * perDraw + discards * perDiscard, net: draws - discards };
}

/**
 * The life the bot loses to "Whenever a player casts a spell with mana value 3 or less, ~ deals 2 damage to that player" (Eidolon of the Great Revel) and
 * like triggers of any permanent (its own included; an opponent's "whenever an opponent casts" too) when it casts the spell `card` (CR 603.2, 120.3a): the
 * trigger goes on the stack above the spell and resolves first, so this is lost before the spell does anything. A filter of the spell other than its card
 * types and its mana value is not read (no loss counted).
 */
export function castTriggerLife(ctx: Ctx, card: ObjectId): number {
  const c = ctx.chars(card);
  if (!c) return 0;
  let n = 0;
  for (const id of ctx.view.zones.battlefield) {
    if (ctx.view.objects[id]?.phasedOut) continue;
    const owner = controller(ctx, id);
    for (const ab of ctx.chars(id)?.abilities ?? []) {
      const d = ab.def;
      if (d.kind !== 'triggered' || (d as { interveningIf?: unknown }).interveningIf !== undefined) continue;
      const fits = d.trigger.on.some((e) => {
        const r = e as unknown as { ev?: string; player?: string; spell?: Record<string, unknown> };
        if (r.ev !== 'cast') return false;
        if (!(r.player === 'any' || (r.player === 'opponent' && owner !== ctx.me) || (r.player === 'you' && owner === ctx.me))) return false;
        const f = r.spell ?? {};
        if (Object.keys(f).some((k) => !['types', 'notTypes', 'manaValue'].includes(k))) return false;
        const types = f['types'] as string[] | undefined;
        if (types && types.length > 0 && !c.types.some((t) => types.includes(t))) return false;
        if (((f['notTypes'] as string[] | undefined) ?? []).some((t) => (c.types as readonly string[]).includes(t))) return false;
        const mv = f['manaValue'] as { op?: string; value?: unknown } | undefined;
        if (mv) {
          if (typeof mv.value !== 'number') return false;
          const v = mv.value; const m = c.manaValue;
          const ok = mv.op === '<=' ? m <= v : mv.op === '<' ? m < v : mv.op === '>=' ? m >= v : mv.op === '>' ? m > v : mv.op === '==' ? m === v : false;
          if (!ok) return false;
        }
        return true;
      });
      if (!fits) continue;
      for (const st of d.effect.steps) {
        if (st.op === 'loseLife' && isEventPlayer(st.who)) n += qty(st.amount, 0);
        else if (st.op === 'damage' && isEventPlayer(st.to) && st.divided === undefined) n += qty(st.amount, 0);
      }
    }
  }
  return n;
}
