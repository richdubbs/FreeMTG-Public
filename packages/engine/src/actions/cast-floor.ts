/**
 * "Each spell that would cost less than three mana to cast costs three mana to cast" (Trinisphere, a `floor` cost modifier) and the costs it meets
 * (CR 601.2b, 601.2f, 118.7):
 * - the floor is applied after every increase and reduction, also the reductions the cast takes off after the cost modifiers (emerge, offering, harmonize,
 *   "spells you cast this way cost {2} less"): `floorOf` applies it again to such a reduced total;
 * - the way a Phyrexian or {2/W} symbol is paid is announced before the total cost is determined (CR 601.2b), so the floor counts the mana of the way
 *   announced: `flexVariants` lists the ways, `announceFlex` turns the symbols into what is paid.
 */
import type { ObjectId, PlayerId } from '../types/ids';
import type { GameState } from '../types/state';
import type { Chars } from '../rules/characteristics';
import { formatManaCost, type ManaSymbol } from '../types/mana';
import type { CostPlan, CostX } from '../rules/cost';
import { IllegalAction, type Game } from '../core/game';
import { costModsFor, modifyMana } from '../statics/costmods';
import { gameMentions } from '../statics/mentions';

/** A symbol paid one of two ways: a Phyrexian symbol with its mana or 2 life (CR 107.4f), a {2/W} symbol with its color or its generic mana (CR 107.4e). */
const isFlex = (m: ManaSymbol): boolean => m.kind === 'phyrexian' || m.kind === 'hybridPhyrexian' || m.kind === 'monoHybrid';

/** For each flexible symbol of a plan's mana, in order: false = paid with mana of its color (or colors), true = with 2 life or with its generic mana. */
export type FlexWays = readonly boolean[];

/** The most flexible symbols whose ways are enumerated (2^n variants); a cost with more is left as it is. */
const MAX_FLEX = 6;

/**
 * A function that applies the floor modifiers of the spell once more to a total cost, or `null` when none applies. The function answers `null` for a total
 * whose mana can't be counted against the floor (a Phyrexian or {2/W} symbol whose way is not announced and that matters), never a guess.
 */
export function floorOf(s: GameState, player: PlayerId, spell: ObjectId, chars?: Chars, faceDown = false, via?: string): ((plan: CostPlan) => CostPlan | null) | null {
  if (!gameMentions(s, 'floor')) return null; // no cost modifier of the game can be a floor
  const hits = costModsFor(s, spell, player, chars, faceDown, via).filter((h) => h.def.change.kind === 'floor');
  if (hits.length === 0) return null;
  return (plan) => {
    const r = modifyMana(plan.mana, hits);
    return 'unknown' in r ? null : { ...plan, mana: r.mana };
  };
}

/** The flexible symbols of the mana of `plan`, with every way they can be paid (each variant a list of ways in order); `[]` when there is none or too many. */
export function flexVariants(plan: CostPlan): FlexWays[] {
  const n = plan.mana.filter(isFlex).length;
  if (n === 0 || n > MAX_FLEX) return [];
  return Array.from({ length: 2 ** n }, (_, bits) => Array.from({ length: n }, (_, i) => ((bits >> i) & 1) === 1));
}

/** The plan with its flexible symbols replaced by what the ways announce: the mana of the symbol's color, its generic mana, or 2 life (a "Pay 2 life" part). */
export function announceFlex(plan: CostPlan, ways: FlexWays): CostPlan {
  let k = 0;
  let life = 0;
  const mana: ManaSymbol[] = [];
  for (const m of plan.mana) {
    if (!isFlex(m) || k >= ways.length) { mana.push(m); continue; }
    const alt = ways[k++] === true;
    if (m.kind === 'phyrexian') { if (alt) life += 2; else mana.push({ kind: 'colored', color: m.color }); }
    else if (m.kind === 'hybridPhyrexian') { if (alt) life += 2; else mana.push({ kind: 'hybrid', colors: m.colors }); }
    else if (m.kind === 'monoHybrid') mana.push(alt ? { kind: 'generic', amount: m.generic } : { kind: 'colored', color: m.color });
  }
  return { ...plan, mana, other: life > 0 ? [...plan.other, { kind: 'payLife', amount: life }] : plan.other };
}

/** How a variant reads to the player: the total mana (after the cost modifiers) and the life paid. */
export function flexLabel(total: CostPlan): string {
  const life = total.other.reduce((n, p) => n + (p.kind === 'payLife' ? p.amount : 0), 0);
  const mana = total.mana.length === 0 ? '{0}' : formatManaCost(total.mana);
  return life > 0 ? `${mana} and ${life} life` : mana;
}

/**
 * CR 601.2b, 601.2f: while the spell is cast under a floor that can't count its Phyrexian or {2/W} symbols as they are, its caster announces how each is
 * paid (only ways whose total cost can be paid are allowed; one such way is taken without asking) and the base cost of the cast becomes what was announced.
 * `withCosts` adds the other costs announced so far to a base plan, `payable` judges a plan, `totalOf` gives its total cost (null: unknown).
 */
export function announceFlexUnderFloor(g: Game, player: PlayerId, name: string, spellName: string, stackId: ObjectId, info: { base: (x: CostX) => CostPlan },
  withCosts: (plan: CostPlan) => CostPlan, payable: (plan: CostPlan) => boolean, totalOf: (plan: CostPlan) => CostPlan | null): void {
  if (floorOf(g.s, player, stackId) === null) return;
  const plain = info.base('unannounced');
  const variants = flexVariants(plain);
  if (variants.length === 0 || totalOf(withCosts(plain)) !== null) return; // the floor counts the cost as it is (its fewest mana is already enough)
  const opts: { ways: FlexWays; label: string; ok: boolean }[] = [];
  for (const ways of variants) {
    const p = withCosts(announceFlex(plain, ways));
    const total = totalOf(p);
    if (total === null) continue;
    const label = flexLabel(total);
    if (opts.some((o) => o.label === label)) continue;
    opts.push({ ways, label, ok: payable(p) });
  }
  const fits = opts.filter((o) => o.ok);
  if (fits.length === 0) throw new IllegalAction(`You can't pay for ${spellName} with any way of paying its Phyrexian or hybrid mana.`, ['CR 601.2b', 'CR 601.2f', 'CR 601.2h']);
  let pick: (typeof opts)[number] | undefined;
  if (fits.length === 1) {
    pick = fits[0]!;
    g.log(`${name} pays ${spellName} the only way that can be paid: ${pick.label}.`, { rules: ['CR 601.2b', 'CR 601.2f'], level: 'info' });
  } else {
    const ids = g.choose({
      kind: 'chooseOption', player, prompt: `Choose how to pay the Phyrexian or hybrid mana of ${spellName} (the total cost is shown).`, min: 1, max: 1, cancellable: true,
      options: opts.map((o, i) => ({ id: String(i), label: o.label, ...(o.ok ? {} : { disabled: "You can't pay this cost." }) })),
      rules: ['CR 601.2b', 'CR 107.4e', 'CR 107.4f', 'CR 601.2f'],
    }).ids;
    pick = ids.length > 0 ? opts[Number(ids[0])] : undefined;
    if (pick === undefined || !pick.ok) throw new IllegalAction(`That way of paying ${spellName} can't be paid.`, ['CR 601.2b', 'CR 601.2h']);
  }
  const base0 = info.base;
  const ways = pick.ways;
  info.base = (x) => announceFlex(base0(x), ways);
}
