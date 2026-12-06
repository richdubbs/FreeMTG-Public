/** Manual mana payment (CR 601.2g-h): building the `payCost` answer from the sources the player clicked and the Phyrexian symbols paid with life. */
import type { DecisionAnswer, ManaType, PayCostDecision } from '@openmtg/engine';

export interface PickedSource {
  objectId: string;
  abilityKey: string;
  /** The color for a source that can make several (CR 106.1, "one mana of any color"); unset for a source that makes one fixed kind. */
  color?: ManaType;
  /** The type of each mana an ability that adds several makes, in `adds` order ({W}{B} from "Add {W}{W}, {W}{B}, or {B}{B}", CR 106.1); set instead of `color`. */
  colors?: ManaType[];
}

/** The symbols of a cost text, one per symbol ("{2}{B/P}" -> ["{2}", "{B/P}"]); the engine's `lifeForPhyrexian` indices point into this list. */
export function costSymbols(costText: string): string[] {
  return costText.match(/\{[^}]+\}/g) ?? [];
}

/** Indices of the Phyrexian symbols (CR 107.4f: "{B/P}", "{W/U/P}"), which may be paid with 2 life each. */
export function phyrexianIndices(costText: string, lifeSymbols: readonly number[] = []): number[] {
  // edhc5: and the symbols the engine says a static ability lets the player pay with life (K'rrik, the Defilers)
  return costSymbols(costText).flatMap((s, i) => (/\/P\}$/.test(s) || lifeSymbols.includes(i) ? [i] : []));
}

export const sourceKey = (s: { objectId: string; abilityKey: string }) => `${s.objectId}|${s.abilityKey}`;

const MAX_OUTPUTS = 20;

/**
 * The mana one activation can add when it adds several mana of which some may be one of several types (CR 106.1, 605.3a: "Add {W}{W}, {W}{B}, or {B}{B}" is
 * [W,W], [W,B], [B,B]), each once whatever the order of its mana; null when there is no such choice, when every mana must be one type (`oneColor`, chosen
 * with one color), or when there are too many to list (then one color for all of them, as before).
 */
export function manaOutputs(src: PayCostDecision['manaSources'][number]): ManaType[][] | null {
  const adds = src.adds;
  if (!adds || adds.length < 2 || src.oneColor === true || !adds.some((u) => u.length > 1)) return null;
  let out: ManaType[][] = [[]];
  for (const u of adds) {
    out = out.flatMap((o) => u.map((c) => [...o, c]));
    if (out.length > MAX_OUTPUTS * 8) return null;
  }
  const seen = new Set<string>();
  const order = (c: ManaType) => MANA_LETTERS.indexOf(c);
  const unique = out.filter((o) => {
    const k = [...o].sort((a, b) => order(a) - order(b)).join('');
    return seen.has(k) ? false : (seen.add(k), true);
  });
  return unique.length > MAX_OUTPUTS ? null : unique;
}

/** The output of `outputs` that gives the most of the colors the cost still needs (`needed`), else the first. */
function bestOutput(outputs: readonly ManaType[][], needed: readonly ManaType[]): ManaType[] {
  const score = (o: readonly ManaType[]) => {
    const want = [...needed];
    let n = 0;
    for (const c of o) {
      const i = want.indexOf(c);
      if (i >= 0) { want.splice(i, 1); n += 2; } else if (needed.includes(c)) n += 1;
    }
    return n;
  };
  return outputs.reduce((best, o) => (score(o) > score(best) ? o : best), outputs[0]!);
}

/**
 * Click a mana ability: add it, or take it back. A source that can make several colors starts with the first of them the cost still needs (`needed`, from
 * `neededColors`), else its first color.
 */
export function togglePicked(
  picked: readonly PickedSource[],
  src: PayCostDecision['manaSources'][number],
  needed: readonly ManaType[] = [],
  /** Picks the output of an ability that adds several mana (`manaOutputs`) from the whole payment; else the one that gives most of `needed`. */
  chooseOutput?: (outputs: readonly ManaType[][], rest: readonly PickedSource[]) => ManaType[],
): PickedSource[] {
  const key = sourceKey(src);
  if (picked.some((p) => sourceKey(p) === key)) return picked.filter((p) => sourceKey(p) !== key);
  // One mana ability per permanent at a time: a land with two abilities ("Add {R} or {G}") picks the clicked one instead of both.
  const rest = picked.filter((p) => p.objectId !== src.objectId);
  const outputs = manaOutputs(src);
  if (outputs) return [...rest, { objectId: src.objectId, abilityKey: src.abilityKey, colors: [...(chooseOutput ? chooseOutput(outputs, rest) : bestOutput(outputs, needed))] }];
  const color = needed.find((c) => src.produces.includes(c)) ?? src.produces[0]!;
  return [...rest, { objectId: src.objectId, abilityKey: src.abilityKey, ...(src.produces.length > 1 ? { color } : {}) }];
}

const MANA_LETTERS: readonly ManaType[] = ['W', 'U', 'B', 'R', 'G', 'C'];

/**
 * The colors that could still pay a colored symbol of the cost (CR 601.2h), in cost order, after the mana already chosen (`provided`, each with the color it
 * makes) and the mana in the pool. A hybrid symbol accepts either color (CR 107.4e), a Phyrexian one its color (CR 107.4f); generic and X need no color.
 */
export function neededColors(costText: string, provided: readonly { color?: ManaType }[], pool: readonly { type: ManaType }[]): ManaType[] {
  const open = coloredSymbols(costText);
  const units = [...pool.map((u) => u.type), ...provided.flatMap((p) => (p.color ? [p.color] : []))];
  const best = matchMana(open, units).size;
  // a symbol is still open when the most mana that can be matched stays the same without it (some best match leaves it unpaid)
  return [...new Set(open.flatMap((cs, i) => (matchMana(open.filter((_, j) => j !== i), units).size === best ? cs : [])))];
}

/** The colors each colored symbol of a cost accepts ({U/B} -> [U, B], {2/W} -> [W]), in cost order; generic and X symbols are left out. */
function coloredSymbols(costText: string): ManaType[][] {
  return costSymbols(costText)
    .map((s) => MANA_LETTERS.filter((c) => s.slice(1, -1).split('/').includes(c)))
    .filter((cs) => cs.length > 0);
}

/**
 * The most symbols the mana units can pay, one unit each (CR 107.4e: a hybrid symbol takes either of its colors): a matching of symbols (each the colors it
 * accepts) to units, found by augmenting paths, so the order the mana was picked in doesn't matter ({U/B}{B/R} with {B}{U} pays both). Symbols are tried in
 * order and stay paid once paid, so earlier symbols have priority. Returns symbol index -> unit index.
 */
function matchMana(symbols: readonly (readonly ManaType[])[], units: readonly ManaType[]): Map<number, number> {
  const unitOf = new Map<number, number>();
  const symbolOf = new Map<number, number>();
  const tryPay = (i: number, seen: Set<number>): boolean => {
    for (let u = 0; u < units.length; u++) {
      if (seen.has(u) || !symbols[i]!.includes(units[u]!)) continue;
      seen.add(u);
      const other = symbolOf.get(u);
      if (other === undefined || tryPay(other, seen)) {
        unitOf.set(i, u);
        symbolOf.set(u, i);
        return true;
      }
    }
    return false;
  };
  symbols.forEach((_, i) => tryPay(i, new Set()));
  return unitOf;
}

/**
 * The mana the picked sources leave for the cost, in pick order (CR 601.2h, 605.3a): each source adds its mana (`adds`, else one mana: the picked color or the
 * one it makes), and a source with a mana cost of its own (a filter: "{W/B}, {T}: Add {W}{W}, {W}{B}, or {B}{B}") first spends mana picked before it for that
 * cost (else mana of the pool `pool`, which is then no longer counted: `poolLeft`). The engine asks for that cost on its own, so this is the likely payment.
 */
export function chosenMana(picked: readonly PickedSource[], sources: PayCostDecision['manaSources'], pool: readonly { type: ManaType }[] = []): { mana: ManaType[]; poolLeft: { type: ManaType }[] } {
  const out: ManaType[] = [];
  const poolLeft = [...pool];
  for (const p of picked) {
    const s = sources.find((x) => sourceKey(x) === sourceKey(p));
    if (!s) continue;
    for (const sym of costSymbols(s.manaCost ?? '')) {
      const inner = sym.slice(1, -1);
      const colors = MANA_LETTERS.filter((c) => inner.split('/').includes(c));
      const generic = /^\d+$/.test(inner) ? Number(inner) : colors.length === 0 ? 1 : 0;
      if (colors.length > 0) {
        const i = out.findIndex((c) => colors.includes(c));
        if (i >= 0) out.splice(i, 1);
        else {
          const j = poolLeft.findIndex((u) => colors.includes(u.type));
          if (j >= 0) poolLeft.splice(j, 1);
        }
      }
      for (let k = 0; k < generic; k++) {
        if (out.length > 0) {
          const i = out.lastIndexOf('C');
          out.splice(i >= 0 ? i : out.length - 1, 1);
        } else if (poolLeft.length > 0) poolLeft.pop();
      }
    }
    (s.adds ?? [s.produces]).forEach((u, i) => {
      const c = u.length === 1 ? u[0] : p.colors?.[i] ?? p.color ?? u[0];
      if (c) out.push(c);
    });
  }
  return { mana: out, poolLeft };
}

/**
 * The output of a source that adds several mana (`outputs`, from `manaOutputs`) that leaves the fewest colors of the cost unpaid, counted on the whole
 * payment: the source added after `rest`, its own mana cost paid first (`chosenMana`), then the cost's colored symbols (`costText`, without the symbols paid
 * with life). Swamp then "{W/B}, {T}: Add {W}{W}, {W}{B}, or {B}{B}" for {W}{B} is {W}{B}: the Swamp's {B} pays the filter. Ties keep the earlier output.
 */
export function outputForCost(
  outputs: readonly ManaType[][],
  rest: readonly PickedSource[],
  src: { objectId: string; abilityKey: string },
  sources: PayCostDecision['manaSources'],
  pool: readonly { type: ManaType }[],
  costText: string,
): ManaType[] {
  const left = (o: readonly ManaType[]) => {
    const { mana, poolLeft } = chosenMana([...rest, { objectId: src.objectId, abilityKey: src.abilityKey, colors: [...o] }], sources, pool);
    return neededColorsCount(costText, mana, poolLeft);
  };
  return [...outputs.reduce((best, o) => (left(o) < left(best) ? o : best), outputs[0]!)];
}

/** How many colored symbols of the cost the mana and the pool leave unpaid (as `neededColors`, counted per symbol). */
function neededColorsCount(costText: string, mana: readonly ManaType[], pool: readonly { type: ManaType }[]): number {
  const open = coloredSymbols(costText);
  return open.length - matchMana(open, [...pool.map((u) => u.type), ...mana]).size;
}

export function manualAnswer(picked: readonly PickedSource[], life: readonly number[]): DecisionAnswer {
  return {
    kind: 'payCost',
    auto: false,
    activations: picked.map((p) => ({ objectId: p.objectId, abilityKey: p.abilityKey, ...(p.colors ? { colors: [...p.colors] } : p.color ? { color: p.color } : {}) })),
    ...(life.length ? { lifeForPhyrexian: [...life].sort((a, b) => a - b) } : {}),
  };
}

/**
 * What of the cost the chosen mana and the pool leave unpaid (CR 601.2h), as cost text ("{1}{W}"), "" when nothing is left. `costText` is the cost without
 * the symbols paid with life. Colored and {C} symbols take their own mana first (CR 107.4a, 107.4c), then hybrid ones either color (CR 107.4e); a {2/W}
 * takes {W} if any is left, else two mana; generic and {S} take any mana left. `snow` (CR 107.4h): how many of that mana came from snow sources; a {S} is then
 * paid only while snow mana is left (counted, not tracked per unit: the engine checks it). Absent: {S} counts any mana.
 */
export function stillToPay(costText: string, mana: readonly ManaType[], pool: readonly { type: ManaType }[] = [], snow?: number): string {
  return payDown(costText, mana, pool, snow).owed;
}

/**
 * CR 106.4, 500.5: the mana the chosen sources and the pool make beyond the cost ("{U}" for {U}{G}{U}{U} chosen for {2}{U}); it stays in the pool after
 * paying. Empty while something is still owed, and for a cost with X (its amount is the player's).
 */
export function manaLeftOver(costText: string, mana: readonly ManaType[], pool: readonly { type: ManaType }[] = [], snow?: number): ManaType[] {
  if (/\{[XYZ]\}/i.test(costText)) return [];
  const { owed, left } = payDown(costText, mana, pool, snow);
  return owed === '' ? left : [];
}

function payDown(costText: string, mana: readonly ManaType[], pool: readonly { type: ManaType }[], snow: number | undefined): { owed: string; left: ManaType[] } {
  let snowLeft = snow ?? Infinity;
  const left = [...pool.map((u) => u.type), ...mana];
  const take = (ok: (c: ManaType) => boolean): boolean => {
    const i = left.findIndex(ok);
    if (i < 0) return false;
    left.splice(i, 1);
    return true;
  };
  const syms = costSymbols(costText).map((s) => s.slice(1, -1).toUpperCase());
  const parts = syms.map((b) => b.split('/').filter((x) => x !== 'P'));
  const unpaid: (string | null)[] = syms.map((s) => `{${s}}`);
  // one fixed type first: {W}, {C}, {W/P}
  parts.forEach((p, i) => { if (p.length === 1 && MANA_LETTERS.includes(p[0] as ManaType) && take((c) => c === p[0])) unpaid[i] = null; });
  // then a choice of types: {W/U}, {C/W}, {W/U/P}, matched so that the most of them are paid whatever the pick order; then {2/W} with its color, where
  // that color is not needed by one of them
  const choice = parts.flatMap((p, i) => {
    if (unpaid[i] === null || p.length < 2) return [];
    const types = p.filter((x): x is ManaType => MANA_LETTERS.includes(x as ManaType));
    return types.length > 0 ? [{ i, types, twoOrColor: /^\d+$/.test(p[0]!) }] : [];
  });
  const ordered = [...choice.filter((c) => !c.twoOrColor), ...choice.filter((c) => c.twoOrColor)];
  const matched = matchMana(ordered.map((c) => c.types), left);
  for (const [k] of matched) unpaid[ordered[k]!.i] = null;
  [...matched.values()].sort((a, b) => b - a).forEach((u) => left.splice(u, 1));
  // then any mana: generic numbers, {S}, and a {2/W} paid with two mana
  let generic = 0;
  parts.forEach((p, i) => {
    if (unpaid[i] === null) return;
    const n = p.length === 1 && /^\d+$/.test(p[0]!) ? Number(p[0]) : p.length === 2 && /^\d+$/.test(p[0]!) ? Number(p[0]) : p.length === 1 && p[0] === 'S' ? -1 : null;
    if (n === null) return;
    if (n === -1) { if (snowLeft > 0 && take(() => true)) { unpaid[i] = null; snowLeft--; } return; }
    let due = n;
    while (due > 0 && take(() => true)) due--;
    if (p.length === 2 && due === n) return; // a {2/W} nothing paid stays itself
    unpaid[i] = null;
    generic += due;
  });
  const colored = unpaid.filter((u): u is string => u !== null && !/^\{[XYZ]\}$/.test(u));
  return { owed: `${generic > 0 ? `{${generic}}` : ''}${colored.join('')}`, left };
}
