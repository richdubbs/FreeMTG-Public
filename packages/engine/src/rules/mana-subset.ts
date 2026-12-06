/**
 * Could a mana cost be paid by some of a pile of mana? (CR 202.1, 107.4, 106.1; Illusionary Mask: "a creature card in your hand whose mana cost could be paid by some
 * amount of, or all of, the mana you spent on {X}"; ruling 2009-10-01: "Both the amount and types of mana you spend on {X} are taken into account ... if you spent
 * {U}{U} on {X}, you can choose a creature card with mana cost {U}{U}, {1}{U}, {2}, or {W/U}{W/U}, among other possibilities, but not one that costs {2}{U} or one that
 * costs {G}.") Pure: it reads the cost and the units, nothing else.
 *
 * Each unit pays for at most one symbol. {X} in a card's cost in a hand is 0 (CR 107.3b); a Phyrexian symbol is read as its color of mana (fail closed);
 * {S} needs mana from a snow source; a card with no mana cost can't be paid for (CR 202.1b).
 */
import type { ManaCost, ManaType } from '../types/mana';

export interface SpentUnit { type: ManaType; snow?: boolean }

type Need =
  | { k: 'types'; types: readonly ManaType[] }        // one unit of one of these types
  | { k: 'mono'; type: ManaType; generic: number }    // {2/W}: one unit of that type, or `generic` units of any type
  | { k: 'snow' };                                    // {S}: one unit from a snow source

export function manaCostPayableBy(cost: ManaCost | null | undefined, units: readonly SpentUnit[]): boolean {
  if (cost === null || cost === undefined) return false; // CR 202.1b
  const pool = new Map<ManaType, number>();
  const snowPool = new Map<ManaType, number>();
  for (const u of units) {
    pool.set(u.type, (pool.get(u.type) ?? 0) + 1);
    if (u.snow === true) snowPool.set(u.type, (snowPool.get(u.type) ?? 0) + 1);
  }
  let generic = 0;
  const needs: Need[] = [];
  for (const sym of cost) {
    switch (sym.kind) {
      case 'generic': generic += sym.amount; break;
      case 'variable': break; // CR 107.3b: X is 0 for a card that is not on the stack
      case 'phyrexian': needs.push({ k: 'types', types: [sym.color] }); break; // fail closed: a Phyrexian symbol is read as its color of mana (paying life is not paying with the mana spent)
      case 'hybridPhyrexian': needs.push({ k: 'types', types: [sym.colors[0], sym.colors[1]] }); break;
      case 'colored': needs.push({ k: 'types', types: [sym.color] }); break;
      case 'colorless': needs.push({ k: 'types', types: ['C'] }); break;
      case 'hybrid': needs.push({ k: 'types', types: [sym.colors[0], sym.colors[1]] }); break;
      case 'colorlessHybrid': needs.push({ k: 'types', types: ['C', sym.color] }); break;
      case 'monoHybrid': needs.push({ k: 'mono', type: sym.color, generic: sym.generic }); break;
      case 'snow': needs.push({ k: 'snow' }); break;
    }
  }
  const take = (t: ManaType): void => { pool.set(t, pool.get(t)! - 1); };
  const give = (t: ManaType): void => { pool.set(t, pool.get(t)! + 1); };
  /** `left`: the units not yet used (they pay the generic part, and the any-type part of a mono-hybrid symbol). */
  const go = (i: number, left: number): boolean => {
    if (i === needs.length) return left >= generic;
    const need = needs[i]!;
    if (need.k === 'types') {
      for (const t of need.types) {
        if ((pool.get(t) ?? 0) <= 0) continue;
        take(t);
        const ok = go(i + 1, left - 1);
        give(t);
        if (ok) return true;
      }
      return false;
    }
    if (need.k === 'mono') {
      if ((pool.get(need.type) ?? 0) > 0) {
        take(need.type);
        const ok = go(i + 1, left - 1);
        give(need.type);
        if (ok) return true;
      }
      return left >= need.generic && go(i + 1, left - need.generic); // the `generic` units are any of the rest: only their number matters
    }
    for (const [t, n] of snowPool) {
      if (Math.min(n, pool.get(t) ?? 0) <= 0) continue; // a snow unit of that type that a symbol before did not use up
      take(t);
      snowPool.set(t, n - 1);
      const ok = go(i + 1, left - 1);
      snowPool.set(t, n);
      give(t);
      if (ok) return true;
    }
    return false;
  };
  return go(0, units.length);
}
