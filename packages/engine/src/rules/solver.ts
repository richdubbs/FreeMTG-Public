/**
 * The mana payment solver: given the symbols of a cost (X already substituted) and the providers
 * (floating mana plus mana abilities), find the cheapest way to pay (CR 601.2g-h, 107.4).
 *
 * Model: every symbol becomes one or more alternatives; an alternative is a list of "atoms" (each
 * atom needs one unit of mana that is one of its accepted types) plus an amount of life.
 *   {W}            -> [W]
 *   {W/U}          -> [W or U]
 *   {2/W}          -> [W]  or  [any, any]
 *   {W/P}          -> [W]  or  2 life           (CR 107.4f)
 *   {S}            -> [any unit from a snow source]
 *   {2}            -> [any, any]
 * For each combination of alternatives the atoms are matched to providers as a minimum-cost
 * assignment (Hungarian algorithm), so feasibility is exact and the choice of sources is the
 * cheapest: floating mana first, then the least flexible sources. Combinations that pay life are
 * penalised so mana is always preferred (the auto-payer pays life only when mana cannot pay).
 */
import type { ManaSymbol, ManaType } from '../types/mana';
import type { Provider } from './sources';

interface Atom {
  /** Accepted types; null = any. */
  accept: ManaType[] | null;
  snow: boolean;
  /** edh-mana-keywords-7 (CR 107.4b, 106.6; Jegantha): a unit of generic mana (a generic symbol, the generic half of a hybrid one), which mana that "can't be spent to pay generic mana costs" never pays. */
  generic?: true;
  /** edh-j-316 (CR 609.4b, 107.4h; Draugr Necromancer): a unit from a snow source also pays this atom ("spend mana from snow sources as though it were mana of any color"). */
  orSnow?: true;
}

interface Alt {
  atoms: Atom[];
  life: number;
}

const any = (n: number, snow = false): Atom[] => Array.from({ length: n }, () => ({ accept: null, snow }));
const genericAtoms = (n: number): Atom[] => Array.from({ length: n }, () => ({ accept: null, snow: false, generic: true as const }));
const of = (...accept: ManaType[]): Atom => ({ accept, snow: false });

/** edh-j-407 (CR 107.3a, 106.6; Emblazoned Golem): the X mana paid with colored mana of pairwise different colors: one alternative for every set of `n` colors (none when n exceeds the five colors). */
function distinctColorAlts(n: number): Alt[] {
  const colors: ManaType[] = ['W', 'U', 'B', 'R', 'G'];
  const out: Alt[] = [];
  const go = (from: number, chosen: ManaType[]): void => {
    if (chosen.length === n) { out.push({ atoms: chosen.map((c) => ({ ...of(c), generic: true as const })), life: 0 }); return; }
    for (let i = from; i < colors.length; i++) go(i + 1, [...chosen, colors[i]!]);
  };
  if (n >= 0 && n <= colors.length) go(0, []);
  return out;
}

/** The ways to pay one symbol, in order of preference. X must already be substituted. */
export function alternativesOf(sym: ManaSymbol): Alt[] {
  switch (sym.kind) {
    case 'generic': return sym.xDistinct === true ? distinctColorAlts(sym.amount) : [{ atoms: genericAtoms(sym.amount), life: 0 }];
    case 'colored': return [{ atoms: [of(sym.color)], life: 0 }];
    case 'colorless': return [{ atoms: [of('C')], life: 0 }];
    case 'hybrid': return [{ atoms: [of(sym.colors[0], sym.colors[1])], life: 0 }];
    case 'monoHybrid': return [{ atoms: [of(sym.color)], life: 0 }, { atoms: genericAtoms(sym.generic), life: 0 }];
    case 'colorlessHybrid': return [{ atoms: [of('C', sym.color)], life: 0 }];
    case 'phyrexian': return [{ atoms: [of(sym.color)], life: 0 }, { atoms: [], life: 2 }];
    case 'hybridPhyrexian': return [{ atoms: [of(sym.colors[0], sym.colors[1])], life: 0 }, { atoms: [], life: 2 }];
    case 'snow': return [{ atoms: any(1, true), life: 0 }];
    case 'variable': throw new Error('The solver needs X substituted before payment');
  }
}

/** True for symbols that can be paid with life. */
export const isPhyrexian = (sym: ManaSymbol): boolean => sym.kind === 'phyrexian' || sym.kind === 'hybridPhyrexian';

/**
 * edhc5 (CR 118.1, 107.4): the colors a symbol asks for when it is paid with mana of that color ("{B}" in a cost: a {B}, a {B/R}, the {B} half of a {2/B}, a {B/P}); the
 * symbols that name no color ({2}, {C}, {S}, {X}) are none. Generic and colorless halves are not "{B}" (K'rrik's ruling of 2019-08-23: no life for generic mana).
 */
export function colorsOfSymbol(sym: ManaSymbol): ManaType[] {
  switch (sym.kind) {
    case 'colored': case 'monoHybrid': case 'colorlessHybrid': case 'phyrexian': return [sym.color];
    case 'hybrid': case 'hybridPhyrexian': return [sym.colors[0], sym.colors[1]];
    default: return [];
  }
}

/** The color of `lifeFor` a symbol may be paid with 2 life for, when it is not a Phyrexian symbol already (null: none). */
export function lifeColorOf(sym: ManaSymbol, lifeFor: ReadonlyMap<ManaType, number> | undefined): ManaType | null {
  if (lifeFor === undefined || lifeFor.size === 0 || isPhyrexian(sym) || ((sym.kind === 'colored' || sym.kind === 'hybrid') && sym.xOnly === true)) return null; // edh-next-85: the X of "Spend only black mana on X" is generic mana
  return colorsOfSymbol(sym).find((c) => lifeFor.has(c)) ?? null;
}

export interface SolveInput {
  symbols: ManaSymbol[];
  providers: Provider[];
  /** The paying player's life total (CR 119.4 limits life payments). */
  life: number;
  /**
   * Symbol indices that MUST be paid with life; every other Phyrexian symbol must be paid with mana.
   * Omit to let the solver decide (mana preferred).
   */
  forceLife?: ReadonlySet<number>;
  /**
   * FAST5X E5 INTERFACE CHANGE (additive): symbol indices that are the mana cost of a filter ability the payment activates (rules/convert.ts); a provider with
   * `innerBan` can't pay them. Omit: every provider may pay every symbol, as before.
   */
  inner?: ReadonlySet<number>;
  /**
   * Symbols of `inner` that the filter ability's controller may pay with mana as though it were mana of any color ('color') or of any type ('type'), because a static
   * ability says so for the activation costs of that ability's source (CR 609.4b; Manascape Refractor). Omit: they keep their types.
   */
  innerAny?: ReadonlyMap<number, 'color' | 'type'>;
  /**
   * FAST5X E29 INTERFACE CHANGE (additive), CR 609.4b: "mana of any type can be spent to cast that spell": every atom accepts any type (snow is not a type:
   * a {S} still needs a snow source, CR 107.4h). Omit: the types the symbols ask for, as before.
   */
  anyType?: boolean;
  /** std-rx32 INTERFACE CHANGE (additive), CR 609.4b: "as though it were mana of any color": an atom that asks only for colors accepts any mana ({C} still needs colorless). */
  anyColor?: boolean;
  /**
   * edh-next-140 INTERFACE CHANGE (additive), CR 609.4b (Quicksilver Elemental: "You may spend blue mana as though it were mana of any color to pay the activation costs of this
   * creature's abilities"): mana of this one type may pay an atom that asks only for colors, beside the types it asks for. Omit: as before.
   */
  anyColorWith?: string;
  /** edh-j-316 INTERFACE CHANGE (additive), CR 609.4b (Draugr Necromancer): mana from a snow source may pay an atom that asks only for colors, beside the types it asks for. Omit: as before. */
  anyColorSnow?: boolean;
  /**
   * edh-e-51 INTERFACE CHANGE (additive), CR 609.4b (Sunglasses of Urza: "You may spend white mana as though it were red mana."): for each pair, an atom that asks for mana of
   * `to` also accepts mana of `from` (a colored, hybrid or monohybrid symbol of that color; never a generic or colorless atom, which are unchanged). Omit: as before.
   */
  spendAs?: readonly { from: ManaType; to: ManaType }[];
  /**
   * edh-j-406 INTERFACE CHANGE (additive), CR 609.4b, 106.1 (Celestial Dawn: "You may spend other mana only as though it were colorless mana."): mana of a color not in this list pays only as
   * colorless mana: a generic atom or a colorless one, never an atom that asks for a color (an atom that accepts several, such as a hybrid one, keeps the listed colors). Applied after `spendAs`.
   * Omit: as before.
   */
  colorlessExcept?: readonly ManaType[];
  /**
   * edhc5 INTERFACE CHANGE (additive), CR 118.1, 119.4: "For each {B} in a cost, you may pay 2 life rather than pay that mana" (K'rrik, Son of Yawgmoth), "you may pay 2
   * life ... those spells cost {G} less" (Defiler of Vigor): a symbol that asks for mana of a color in this map (a colored, hybrid, mono-hybrid or colorless-hybrid symbol
   * of that color) may be paid with 2 life instead, like a Phyrexian symbol; the value is how many symbols of that color at most (Infinity: each). Omit: none.
   */
  lifeFor?: ReadonlyMap<ManaType, number>;
  /**
   * Additive: the colored mana the player's other cards still ask for (the colored symbols of the mana costs of the cards in their hand, by color): a
   * color the sources can't spare for them is not spent on a generic symbol while a less needed source pays it (`genericLean`). It changes only which
   * sources pay, never whether the cost can be paid. Omit: only this cost's own colored symbols are counted.
   */
  keep?: ReadonlyMap<ManaType, number>;
}

export interface Solution {
  /** One entry per mana atom: which provider pays it and the type of mana it supplies. */
  used: { providerId: number; type: ManaType; symbol: number }[];
  /** Symbol indices paid with life. */
  lifeSymbols: number[];
}

const BIG = 1e7;
const LIFE_PENALTY = 1e5;
const MAX_COMBOS = 512;

/** Hungarian algorithm. cost is n x m with n <= m (1-indexed rows/cols are handled internally). Returns the column per row. */
function hungarian(cost: number[][], n: number, m: number): number[] {
  const INF = Number.POSITIVE_INFINITY;
  const u = new Array<number>(n + 1).fill(0);
  const v = new Array<number>(m + 1).fill(0);
  const p = new Array<number>(m + 1).fill(0);
  const way = new Array<number>(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array<number>(m + 1).fill(INF);
    const used = new Array<boolean>(m + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0]!;
      let delta = INF;
      let j1 = 0;
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue;
        const cur = cost[i0 - 1]![j - 1]! - u[i0]! - v[j]!;
        if (cur < minv[j]!) { minv[j] = cur; way[j] = j0; }
        if (minv[j]! < delta) { delta = minv[j]!; j1 = j; }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) { u[p[j]!] = u[p[j]!]! + delta; v[j] = v[j]! - delta; } else minv[j] = minv[j]! - delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do {
      const j1 = way[j0]!;
      p[j0] = p[j1]!;
      j0 = j1;
    } while (j0 !== 0);
  }
  const colOfRow = new Array<number>(n).fill(-1);
  for (let j = 1; j <= m; j++) if (p[j]! > 0) colOfRow[p[j]! - 1] = j - 1;
  return colOfRow;
}

function atomFits(a: Atom, pr: Provider): boolean {
  if (a.snow && !pr.snow) return false;
  if (a.generic === true && pr.noGeneric === true) return false; // edh-mana-keywords-7 (CR 106.6): "This mana can't be spent to pay generic mana costs."
  return a.accept === null || a.accept.some((t) => pr.options.includes(t)) || (a.orSnow === true && pr.snow);
}

/** The type a provider supplies for an atom: the first accepted type it can make, else its first option. */
function supplied(a: Atom, pr: Provider): ManaType {
  if (a.accept) for (const t of a.accept) if (pr.options.includes(t)) return t;
  return pr.options[0]!;
}

/** A generic unit paid with a source of colorless mana only: preferred, it can pay nothing else ({C} aside). */
const COLORLESS_LEAN = -2;
/** A generic unit paid with the only type of a source whose color is scarce (`scarceColors`): more than the same-color preference of rules/sources.ts#sourceCost (at most 3), less than a color of flexibility (10). */
const SCARCE_LEAN = 5;
/** A generic unit paid with the only type of a source of a color the player's other cards ask for, of which there are enough but the generic part could use them up (`scarceColors`): more than the same-color preference (at most 3), less than SCARCE_LEAN. */
const KEPT_LEAN = 4;
/** The most added to SCARCE_LEAN for a color that is shorter than another scarce one (one per unit short), and for one asked for more (`scarceColors`). */
const SHORTER_LEAN_MAX = 3;
const DEMAND_LEAN_MAX = 0.5;
/** The most a scarce color's lean may be: less than a color of flexibility (10). */
const SCARCE_LEAN_CAP = 9.5;

/**
 * The colors whose units are too few for what asks for them: the colored atoms of this payment (a hybrid one counts for each of its colors) plus `keep`
 * (the player's other cards; {C} counts as a type of its own), against the units of the providers that can make the color.
 */
function scarceColors(atoms: readonly Atom[], providers: readonly Provider[], keep: ReadonlyMap<ManaType, number> | undefined): Map<ManaType, number> {
  const demand = new Map<ManaType, number>(keep ?? []);
  for (const a of atoms) if (a.generic !== true && a.accept !== null) for (const t of new Set(a.accept)) demand.set(t, (demand.get(t) ?? 0) + 1);
  const generics = atoms.filter((a) => a.generic === true).length; // a color the other cards ask for is scarce too when the generic part could spend what it can spare
  // each scarce color with its lean: of several scarce colors the shortest is kept longest, and of colors as short, the one more units are asked for. The
  // same-color preference of rules/sources.ts#sourceCost (one less per other source of the color, at most 3) is given back, so that it does not decide which
  // scarce color is spent
  const out = new Map<ManaType, number>();
  const generic = atoms.filter((a) => a.generic === true).length;
  for (const [t, n] of demand) {
    if (n <= 0) continue;
    const supply = providers.filter((pr) => pr.cost < BIG && pr.options.includes(t)).length;
    if (supply > n && !((keep?.get(t) ?? 0) > 0 && supply - n < generics)) continue;
    const onlyThis = providers.filter((pr) => pr.cost < BIG && pr.options.length === 1 && pr.options[0] === t).length; // the sources sourceCost counts as of one color
    const lean = SCARCE_LEAN + Math.min(Math.max(onlyThis - 1, 0), 3) + Math.max(Math.min(n - supply, SHORTER_LEAN_MAX), 0) + Math.min(n, 10) * (DEMAND_LEAN_MAX / 10);
    out.set(t, Math.min(lean, SCARCE_LEAN_CAP));
  }
  return out;
}

/** The tie-break of paying one generic unit with `pr`: colorless mana first, a source that can make a scarce color last, the shortest color the very last (CR 601.2g-h leaves the choice to the player). */
function genericLean(pr: Provider, scarce: ReadonlyMap<ManaType, number>): number {
  if (pr.options.length === 0) return 0;
  if (pr.options.every((t) => t === 'C')) return scarce.get('C') ?? COLORLESS_LEAN; // a {C} the other cards ask for is kept like a color
  return Math.max(0, ...pr.options.map((t) => scarce.get(t) ?? 0)); // a source that can make a scarce color (a dual land too) is kept for it
}

/** From this many atoms on, the assignment is solved over groups of identical atoms and identical providers (`assignGrouped`) instead of unit by unit. */
const GROUP_FROM = 24;

function assign(atoms: { atom: Atom; symbol: number }[], providers: Provider[], inner?: ReadonlySet<number>, keep?: ReadonlyMap<ManaType, number>): { total: number; lean: number; used: Solution['used'] } | null {
  const n = atoms.length;
  if (n === 0) return { total: 0, lean: 0, used: [] };
  const m = providers.length;
  if (n > m) return null;
  const scarce = atoms.some(({ atom }) => atom.generic === true) || (keep?.size ?? 0) > 0 ? scarceColors(atoms.map(({ atom }) => atom), providers, keep) : new Map<ManaType, number>();
  // a colored unit paid by a source of several colors gives up the others: a scarce one leans as for a generic unit (a dual land kept for the card that needs its other color)
  const otherLean = (atom: Atom, pr: Provider): number => (atom.accept === null || pr.options.length < 2 ? 0 : Math.max(0, ...pr.options.filter((t) => !atom.accept!.includes(t)).map((t) => scarce.get(t) ?? 0)));
  const lean = (atom: Atom, pr: Provider): number => (atom.generic === true ? genericLean(pr, scarce) : otherLean(atom, pr));
  if (n >= GROUP_FROM) return assignGrouped(atoms, providers, inner, lean);
  const cost = atoms.map(({ atom, symbol }) => providers.map((pr) => (atomFits(atom, pr) && !(pr.innerBan && inner?.has(symbol)) && pr.cost < BIG ? pr.cost + lean(atom, pr) : BIG)));
  const cols = hungarian(cost, n, m);
  let total = 0;
  let leanTotal = 0;
  const used: Solution['used'] = [];
  for (let i = 0; i < n; i++) {
    const j = cols[i]!;
    if (j < 0 || cost[i]![j]! >= BIG) return null;
    total += cost[i]![j]!;
    leanTotal += lean(atoms[i]!.atom, providers[j]!);
    const pr = providers[j]!;
    used.push({ providerId: pr.id, type: supplied(atoms[i]!.atom, pr), symbol: atoms[i]!.symbol });
  }
  return { total, lean: leanTotal, used };
}

/**
 * The same minimum-cost assignment as `assign`, for many atoms: atoms that accept the same mana (and may or may not be paid by a unit with `innerBan`) form
 * one group, providers that are the same unit (types, snow, cost, bans) another, and the groups are matched by a minimum-cost flow (successive shortest
 * paths, each augmenting as much as the path allows). A board of 200 lands or a pool of 600 red mana is a handful of groups, so its cost no longer grows
 * with the cube of the units (the Hungarian algorithm's). The total is the same minimum; within a group the atoms take the providers in their order.
 */
function assignGrouped(atoms: { atom: Atom; symbol: number }[], providers: Provider[], inner: ReadonlySet<number> | undefined, lean: (atom: Atom, pr: Provider) => number): { total: number; lean: number; used: Solution['used'] } | null {
  const aKey = (x: { atom: Atom; symbol: number }): string => JSON.stringify([x.atom.accept, x.atom.snow, x.atom.generic === true, x.atom.orSnow === true, inner?.has(x.symbol) === true]);
  const pKey = (pr: Provider): string => JSON.stringify([pr.options, pr.snow, pr.cost, pr.innerBan === true, pr.noGeneric === true]);
  const aGroups = new Map<string, number[]>();
  atoms.forEach((x, i) => { const k = aKey(x); const g = aGroups.get(k); if (g) g.push(i); else aGroups.set(k, [i]); });
  const pGroups = new Map<string, number[]>();
  providers.forEach((pr, j) => { const k = pKey(pr); const g = pGroups.get(k); if (g) g.push(j); else pGroups.set(k, [j]); });
  const A = [...aGroups.values()];
  const P = [...pGroups.values()];
  // nodes: 0 source, 1..A atom groups, A+1..A+P provider groups, A+P+1 sink
  const N = A.length + P.length + 2;
  const sink = N - 1;
  interface Edge { to: number; cap: number; cost: number; rev: number }
  const graph: Edge[][] = Array.from({ length: N }, () => []);
  const edge = (u: number, v: number, cap: number, cost: number): void => {
    graph[u]!.push({ to: v, cap, cost, rev: graph[v]!.length });
    graph[v]!.push({ to: u, cap: 0, cost: -cost, rev: graph[u]!.length - 1 });
  };
  A.forEach((g, a) => edge(0, 1 + a, g.length, 0));
  P.forEach((g, p) => edge(1 + A.length + p, sink, g.length, 0));
  const fits: { a: number; p: number; e: number }[] = [];
  A.forEach((ga, a) => {
    const x = atoms[ga[0]!]!;
    P.forEach((gp, p) => {
      const pr = providers[gp[0]!]!;
      if (!atomFits(x.atom, pr) || (pr.innerBan && inner?.has(x.symbol)) || pr.cost >= BIG) return; // a unit priced BIG is banned (solveModes, solveBest), as `assign` refuses it
      fits.push({ a, p, e: graph[1 + a]!.length });
      edge(1 + a, 1 + A.length + p, Math.min(ga.length, gp.length), pr.cost + lean(x.atom, pr)); // `lean` is the same for a whole group: one generic flag, one set of types
    });
  });
  let flow = 0;
  let total = 0;
  for (;;) {
    // Bellman-Ford over the residual graph (it has negative reverse costs; the groups are few)
    const dist = new Array<number>(N).fill(Number.POSITIVE_INFINITY);
    const prev: ([number, number] | null)[] = new Array(N).fill(null);
    dist[0] = 0;
    for (let round = 0, changed = true; changed && round < N; round++) {
      changed = false;
      for (let u = 0; u < N; u++) {
        if (dist[u] === Number.POSITIVE_INFINITY) continue;
        graph[u]!.forEach((e, k) => {
          if (e.cap > 0 && dist[u]! + e.cost < dist[e.to]!) { dist[e.to] = dist[u]! + e.cost; prev[e.to] = [u, k]; changed = true; }
        });
      }
    }
    if (dist[sink] === Number.POSITIVE_INFINITY) break;
    let push = Number.POSITIVE_INFINITY;
    for (let v = sink; v !== 0; v = prev[v]![0]) push = Math.min(push, graph[prev[v]![0]]![prev[v]![1]]!.cap);
    for (let v = sink; v !== 0; v = prev[v]![0]) {
      const e = graph[prev[v]![0]]![prev[v]![1]]!;
      e.cap -= push;
      graph[e.to]![e.rev]!.cap += push;
    }
    flow += push;
    total += push * dist[sink]!;
  }
  if (flow < atoms.length) return null;
  const nextAtom = A.map(() => 0);
  const nextProv = P.map(() => 0);
  const byAtom = new Array<number>(atoms.length).fill(-1);
  for (const { a, p, e } of fits) {
    const ed = graph[1 + a]![e]!;
    const used = graph[ed.to]![ed.rev]!.cap; // the flow on the edge is its reverse capacity
    for (let k = 0; k < used; k++) byAtom[A[a]![nextAtom[a]!++]!] = P[p]![nextProv[p]!++]!;
  }
  const used: Solution['used'] = [];
  let leanTotal = 0;
  for (let i = 0; i < atoms.length; i++) {
    const pr = providers[byAtom[i]!]!;
    leanTotal += lean(atoms[i]!.atom, pr);
    used.push({ providerId: pr.id, type: supplied(atoms[i]!.atom, pr), symbol: atoms[i]!.symbol });
  }
  return { total, lean: leanTotal, used };
}

/** Find the cheapest payment, or null if the symbols cannot be paid. */
export function solve(input: SolveInput): Solution | null {
  const r = solveModes(input);
  return r ? { used: r.used, lifeSymbols: r.lifeSymbols } : null;
}

/** At most this many combinations of abilities of the sources with several conflicting mana abilities are tried; the sources beyond use their first one. */
const MAX_MODE_COMBOS = 32;

/**
 * CR 605.3a, 601.2g: a source with several mana abilities that need the same {T} offers the units of each (`Provider.source.mode`), but only one of them can be
 * activated. One ability is fixed per such source (the units of the others can't be used) and each combination is solved; the cheapest wins.
 */
function solveModes(input: SolveInput): Scored | null {
  const modes = new Map<string, number[]>();
  for (const pr of input.providers) {
    const m = pr.source?.mode;
    if (m === undefined) continue;
    const list = modes.get(pr.source!.objectId) ?? [];
    if (!list.includes(m)) list.push(m);
    modes.set(pr.source!.objectId, list);
  }
  if (modes.size === 0) return solveOneType(input);
  const ids = [...modes.keys()];
  let combos = 1;
  const limited = ids.map((id) => {
    const c = modes.get(id)!;
    if (combos * c.length > MAX_MODE_COMBOS) return [c[0]!]; // its first ability, as before; fewer payments found, never a wrong one
    combos *= c.length;
    return c;
  });
  let best: Scored | null = null;
  const pick: number[] = [];
  const walk = (i: number): void => {
    if (i === ids.length) {
      const fixed = new Map(ids.map((id, k) => [id, pick[k]!]));
      const providers = input.providers.map((pr) => (pr.source?.mode !== undefined && fixed.get(pr.source.objectId) !== pr.source.mode ? { ...pr, cost: BIG } : pr));
      const r = solveOneType({ ...input, providers });
      if (r && (!best || r.score < best.score)) best = r;
      return;
    }
    for (const m of limited[i]!) { pick[i] = m; walk(i + 1); }
  };
  walk(0);
  return best;
}

/** `lean`: the part of `score` that is the generic-unit tie-break of `genericLean`, which `solveBest` adds to the real cost of a payment. */
type Scored = { score: number; lean: number; used: Solution['used']; lifeSymbols: number[] };

/** At most this many combinations of types for the "any one color" sources are tried; the sources beyond keep their first candidate type. */
const MAX_TYPE_COMBOS = 64;

/**
 * PAY1: a source whose units must all be one type ("Add X mana of any one color", CR 106.1b; `Provider.source.oneType`) can't be expressed in the assignment,
 * which matches every unit on its own. So one type is fixed per such source and each combination is solved; the cheapest wins. The candidate types of a
 * source are the ones some symbol of the cost asks for, plus its first type (generic mana takes any type). Without such sources this is `solveFlat`.
 */
function solveOneType(input: SolveInput): Scored | null {
  const groups = new Map<string, ManaType[]>();
  for (const pr of input.providers) if (pr.source?.oneType && !groups.has(pr.source.objectId)) groups.set(pr.source.objectId, pr.options);
  if (groups.size === 0) return solveFlat(input);
  const asked = new Set<ManaType>();
  for (const sym of input.symbols) for (const alt of alternativesOf(sym)) for (const a of alt.atoms) for (const t of a.accept ?? []) asked.add(t);
  // edh-j-406 (CR 609.4b): under `colorlessExcept` a {C} atom also takes the other colors, so a one-color source may be tried as any of them
  if (input.colorlessExcept !== undefined && asked.has('C')) for (const t of ['W', 'U', 'B', 'R', 'G'] as ManaType[]) if (!input.colorlessExcept.includes(t)) asked.add(t);
  const ids = [...groups.keys()];
  const candidates = ids.map((id) => {
    const options = groups.get(id)!;
    return [...new Set([...options.filter((t) => asked.has(t)), options[0]!])];
  });
  let combos = 1;
  const limited = candidates.map((c, i) => {
    if (combos * c.length > MAX_TYPE_COMBOS) return [groups.get(ids[i]!)![0]!]; // its first type (pays generic mana); fewer payments found, never a wrong one
    combos *= c.length;
    return c;
  });
  let best: Scored | null = null;
  const pick: ManaType[] = [];
  const walk = (i: number): void => {
    if (i === ids.length) {
      const fixed = new Map(ids.map((id, k) => [id, pick[k]!]));
      const providers = input.providers.map((pr) => (pr.source?.oneType ? { ...pr, options: [fixed.get(pr.source.objectId)!] } : pr));
      const r = solveFlat({ ...input, providers });
      if (r && (!best || r.score < best.score)) best = r;
      return;
    }
    for (const t of limited[i]!) { pick[i] = t; walk(i + 1); }
  };
  walk(0);
  return best;
}

/** FAST5X E29 (CR 609.4b): the same alternative with every atom accepting mana of any type (a snow atom still needs a snow source). */
const anyTypeAlt = (a: Alt): Alt => ({ atoms: a.atoms.map((x) => ({ accept: null, snow: x.snow, ...(x.generic === true ? { generic: true as const } : {}) })), life: a.life });
/** std-rx32 (CR 609.4b): an atom that asks only for colored mana accepts mana of any type; colorless and generic atoms are unchanged. */
const COLOR_TYPES: ReadonlySet<string> = new Set(['W', 'U', 'B', 'R', 'G']);
const anyColorAlt = (a: Alt): Alt => ({ atoms: a.atoms.map((x) => (x.accept !== null && x.accept.length > 0 && x.accept.every((t) => COLOR_TYPES.has(t)) ? { accept: null, snow: x.snow } : x)), life: a.life });

/** edh-next-140 (CR 609.4b): an atom that asks only for colored mana also accepts mana of the type `t` ("spend blue mana as though it were mana of any color"). */
const anyColorWithAlt = (a: Alt, t: string): Alt => ({ atoms: a.atoms.map((x) => (x.accept !== null && x.accept.length > 0 && x.accept.every((y) => COLOR_TYPES.has(y)) && !x.accept.includes(t as never) ? { ...x, accept: [...x.accept, t as never] } : x)), life: a.life });

/** edh-j-316 (CR 609.4b): an atom that asks only for colored mana also takes a unit from a snow source. */
const anyColorSnowAlt = (a: Alt): Alt => ({ atoms: a.atoms.map((x) => (x.accept !== null && x.accept.length > 0 && x.accept.every((y) => COLOR_TYPES.has(y)) ? { ...x, orSnow: true as const } : x)), life: a.life });

/** edh-e-51 (CR 609.4b): an atom that accepts mana of `to` also accepts mana of `from` ("spend white mana as though it were red mana"). */
const spendAsAlt = (a: Alt, pairs: readonly { from: ManaType; to: ManaType }[]): Alt => ({
  atoms: a.atoms.map((x) => {
    if (x.accept === null || x.accept.length === 0) return x;
    const extra = pairs.filter((p) => x.accept!.includes(p.to) && !x.accept!.includes(p.from)).map((p) => p.from);
    return extra.length === 0 ? x : { ...x, accept: [...x.accept, ...extra] };
  }),
  life: a.life,
});

/**
 * edh-j-406 (CR 609.4b; Celestial Dawn): mana of a color other than those in `keep` pays only as colorless mana. An atom that asks for a type list loses those colors from it, and one that
 * accepts colorless mana ({C}, a colorless-hybrid symbol) accepts them in its place; an atom left with nothing to accept makes the alternative impossible (null).
 */
const colorlessOnlyAlt = (a: Alt, keep: readonly ManaType[]): Alt | null => {
  const others = ['W', 'U', 'B', 'R', 'G'].filter((t) => !keep.includes(t as ManaType)) as ManaType[];
  const atoms: Atom[] = [];
  for (const x of a.atoms) {
    if (x.accept === null) { atoms.push(x); continue; }
    const kept = x.accept.filter((t) => !others.includes(t));
    const accept = x.accept.includes('C') ? [...kept, ...others.filter((t) => !kept.includes(t))] : kept;
    if (accept.length === 0 && x.orSnow !== true) return null;
    atoms.push({ ...x, accept });
  }
  return { atoms, life: a.life };
};

/** `solve` with every provider's units matched on their own. */
function solveFlat(input: SolveInput): Scored | null {
  const { symbols, providers, life, forceLife } = input;
  const choices: Alt[][] = symbols.map((sym, i) => {
    const own = input.inner?.has(i) === true; // a filter ability's own cost keeps its types
    const ownAny = own ? input.innerAny?.get(i) : undefined;
    const base = ownAny === 'type' ? alternativesOf(sym).map(anyTypeAlt) : ownAny === 'color' ? alternativesOf(sym).map(anyColorAlt)
      : input.anyType === true && !own ? alternativesOf(sym).map(anyTypeAlt) : input.anyColor === true && !own ? alternativesOf(sym).map(anyColorAlt)
      : input.anyColorWith !== undefined && !own ? alternativesOf(sym).map((a) => anyColorWithAlt(a, input.anyColorWith!))
      : input.anyColorSnow === true && !own ? alternativesOf(sym).map(anyColorSnowAlt) : alternativesOf(sym); // edh-next-140; edh-j-316
    const withAs = input.spendAs !== undefined && input.spendAs.length > 0 && !own && input.anyType !== true && input.anyColor !== true ? base.map((a) => spendAsAlt(a, input.spendAs!)) : base; // edh-e-51
    const alts = input.colorlessExcept !== undefined && !own && input.anyType !== true && input.anyColor !== true ? withAs.flatMap((a) => { const r = colorlessOnlyAlt(a, input.colorlessExcept!); return r === null ? [] : [r]; }) : withAs; // edh-j-406
    // edhc5 (CR 118.1): a symbol of a color the player may pay 2 life for is paid with mana as it asks, or with 2 life (no mana) like a Phyrexian symbol
    const lifeFor = !own && lifeColorOf(sym, input.lifeFor) !== null;
    if (lifeFor) alts.push({ atoms: [], life: 2 });
    if (!isPhyrexian(sym) && !lifeFor) return alts;
    if (forceLife) return forceLife.has(i) ? alts.filter((a) => a.life > 0) : alts.filter((a) => a.life === 0);
    return alts;
  });
  if (choices.some((c) => c.length === 0)) return null;

  // Enumerate combinations of alternatives (a handful of hybrid/Phyrexian symbols in practice).
  const combos: number[][] = [];
  const pick = new Array<number>(symbols.length).fill(0);
  const walk = (i: number): void => {
    if (combos.length >= MAX_COMBOS) return;
    if (i === symbols.length) { combos.push([...pick]); return; }
    for (let a = 0; a < choices[i]!.length; a++) { pick[i] = a; walk(i + 1); }
  };
  walk(0);

  let best: Scored | null = null;
  for (const combo of combos) {
    let lifeTotal = 0;
    const lifeSymbols: number[] = [];
    const atoms: { atom: Atom; symbol: number }[] = [];
    const perColor = new Map<ManaType, number>();
    combo.forEach((a, i) => {
      const alt = choices[i]![a]!;
      if (alt.life > 0) {
        lifeTotal += alt.life; lifeSymbols.push(i);
        const c = lifeColorOf(symbols[i]!, input.lifeFor);
        if (c !== null && input.inner?.has(i) !== true) perColor.set(c, (perColor.get(c) ?? 0) + 1);
      }
      for (const atom of alt.atoms) atoms.push({ atom, symbol: i });
    });
    if (lifeTotal > life) continue; // CR 119.4: a player can pay life only if their life total is at least the payment
    if ([...perColor].some(([c, n]) => n > (input.lifeFor?.get(c) ?? 0))) continue; // edhc5: "once per spell" (Defiler of Vigor)
    const r = assign(atoms, providers, input.inner, input.keep);
    if (!r) continue;
    // of two payments with as much life, the one that pays life for a Phyrexian symbol less often (a compleated permanent enters with fewer counters, CR 702.150)
    const score = r.total + lifeSymbols.length * LIFE_PENALTY + lifeSymbols.filter((i) => isPhyrexian(symbols[i]!)).length;
    if (!best || score < best.score) best = { score, lean: r.lean, used: r.used, lifeSymbols };
  }
  return best;
}

/** What a solution costs the player: each floating unit at its price, each activated source once, whatever number of its units is used. */
export function trueCost(sol: Solution, providers: Provider[]): number {
  const activated = new Set<string>();
  let total = 0;
  for (const u of sol.used) {
    const pr = providers[u.providerId]!;
    if (!pr.source) total += pr.cost;
    else if (!activated.has(pr.source.objectId)) {
      activated.add(pr.source.objectId);
      total += pr.source.activationCost;
    }
  }
  return total;
}

/**
 * Like `solve`, but a source that makes several mana with one activation (Sol Ring) is priced once per activation, not once
 * per unit: {2} is paid by Sol Ring alone, while {1} is still paid by a land (Sol Ring would waste a mana). The assignment
 * problem can't express "pay once, use any number of units", so each such source is tried as a bundle: its units made nearly
 * free, accepted only when the solution uses all of its units (or none) and is really cheaper.
 */
export function solveBest(input: SolveInput): Solution | null {
  const base = solveModes(input);
  if (!base) return null;
  const bundles = new Set<string>();
  for (const pr of input.providers) if (pr.source && pr.source.unitCount >= 2) bundles.add(pr.source.objectId);
  // a source that makes several mana with one activation but is used for fewer of them wastes the rest (the mana empties from the pool): each unit left unused
  // counts half a unit, at most 250, so City of Traitors is not tapped to pay {1} while Wastes is untapped, and a Treasure is not sacrificed to spare Gaea's Cradle
  const wasted = (sol: Scored): number => {
    const usedOf = new Map<string, { units: number; used: number }>();
    for (const u of sol.used) {
      const src = input.providers[u.providerId]!.source;
      if (!src || src.unitCount < 2) continue;
      const e = usedOf.get(src.objectId) ?? { units: src.unitCount, used: 0 };
      e.used += 1;
      usedOf.set(src.objectId, e);
    }
    let n = 0;
    for (const e of usedOf.values()) n += Math.min(250, Math.max(0, e.units - e.used) * 50); // never as much as sacrificing a permanent (rules/sources.ts#sourceCost: 300)
    return n;
  };
  // the generic-unit tie-break (`genericLean`) counts too: of two payments that cost as much, the one that keeps the scarce colors
  const priceOf = (sol: Scored): number => trueCost(sol, input.providers) + wasted(sol) + sol.lean;
  let best = base;
  let bestCost = priceOf(base);
  // a source the cheapest payment leaves half used: the payment without it
  for (const objectId of bundles) {
    if (!best.used.some((u) => input.providers[u.providerId]!.source?.objectId === objectId)) continue;
    const without = input.providers.map((pr) => (pr.source?.objectId === objectId ? { ...pr, cost: BIG } : pr));
    const alt = solveModes({ ...input, providers: without });
    if (!alt || alt.lifeSymbols.length > best.lifeSymbols.length) continue;
    const cost = priceOf(alt);
    if (cost < bestCost) { best = alt; bestCost = cost; }
  }
  // each such source is tried as nearly free, alone and beside the ones already taken that way (three Sol Rings pay {5} two at a time with one land)
  const taken = new Set<string>();
  for (const objectId of bundles) {
    const trials = taken.size === 0 ? [new Set([objectId])] : [new Set([objectId]), new Set([...taken, objectId])];
    for (const trial of trials) {
      const cheap = input.providers.map((pr) => (pr.source && trial.has(pr.source.objectId) && pr.cost < BIG ? { ...pr, cost: 1 } : pr)); // a unit priced BIG stays banned
      const whole = (sol: Scored): boolean => [...trial].every((id) => { // the units of the ability it uses: all of them, or none
        const mine = sol.used.filter((u) => cheap[u.providerId]!.source?.objectId === id);
        return mine.length === 0 || mine.length === cheap[mine[0]!.providerId]!.source!.unitCount;
      });
      let alt = solveModes({ ...input, providers: cheap });
      if (alt && !whole(alt)) {
        // floating mana is free, so it is spent before the bundle's units and leaves the bundle half used (two auras on a Forest and one {U} floating, for
        // {2}{G}): the same trial with the floating units priced above the bundle's and their color tie-breaks (still below any source), so the bundle pays
        // whole and another source stays untapped
        const poolLast = cheap.map((pr) => (!pr.source && pr.cost < BIG ? { ...pr, cost: 50 } : pr));
        const second = solveModes({ ...input, providers: poolLast });
        alt = second && whole(second) ? second : null;
      }
      if (!alt || alt.lifeSymbols.length > best.lifeSymbols.length) continue;
      if (!whole(alt)) continue;
      const cost = priceOf(alt);
      if (cost < bestCost) { best = alt; bestCost = cost; for (const id of trial) taken.add(id); }
    }
  }
  return { used: best.used, lifeSymbols: best.lifeSymbols };
}
