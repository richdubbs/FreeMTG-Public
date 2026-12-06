/**
 * Ways to pay part of a spell's mana by doing something else (CR 601.2f-h). Owner: WP7.
 *
 *  - PAYMENT OPTIONS from the keyword library through `hookpoints.paymentOptions` (convoke CR 702.51a, improvise 702.126a, delve 702.66a): "for each generic mana in
 *    the total cost you may [tap / exile] one object rather than pay that mana". They apply only after the total cost is determined and are not additional or
 *    alternative costs (702.51b, 702.66b, 702.126b). An option names ONE pick part (`cost.other[0]`: tap an untapped creature, exile a card from a graveyard) that is
 *    paid once per object, and what each object pays for: `reduces.generic` generic mana (default 1), or one mana of a color the object has when `reduces.colors`
 *    lists it (convoke: a green creature may pay {G}). The caster names the objects, the matching mana is removed from the total, and the objects become a pick part
 *    of the plan that is already chosen, so the usual payment code taps or exiles them before the mana is paid.
 *  - EMERGE (CR 702.119) is not an option here, on purpose (a deviation from design 7.3 / 8.2.6): this contract reduces the mana by a FIXED amount per object, but
 *    "its total cost is reduced by an amount of generic mana equal to the sacrificed creature's mana value" depends on the creature named when the cost is announced
 *    (CR 702.119c). It is read from the alternative cost named "emerge" (a cost with a sacrifice part) in actions/cast.ts using `emergeReduction`, applied to the
 *    TOTAL cost, and `emergePayableCandidates` offers only the creatures that leave the total payable.
 */
import type { CostDef, ObjectFilter } from '../types/ability';
import type { ObjectId, PlayerId } from '../types/ids';
import type { ManaSymbol } from '../types/mana';
import type { GameState } from '../types/state';
import type { PaymentOption } from '../keywords/types';
import { IllegalAction, type Game } from '../core/game';
import { charsOfObject, hasKeyword } from './characteristics';
import { filterNoun, manaCostText, toPlanPart, planDenial, type CostPlan, type PlanPart } from './cost';
import { isPickPart, partCandidates, type PickPart } from './cost-pick';
import type { Denial } from './denial';
import { gameOf, hookpoints } from './hookpoints';
import { overlayAsSpell } from '../statics/rule-sources';
import { gameMentions } from '../statics/mentions';
import { reduceHybridGeneric, reduceManaBy } from '../statics/costmods';

/** Remove up to `n` generic mana from the symbols (CR 118.7a: a generic reduction touches only the generic component). Returns the new symbols and how many were removed. */
export function reduceGeneric(mana: readonly ManaSymbol[], n: number): { mana: ManaSymbol[]; removed: number } {
  let left = n;
  const out: ManaSymbol[] = [];
  for (const sym of mana) {
    if (sym.kind === 'generic' && left > 0) {
      const take = Math.min(left, sym.amount);
      left -= take;
      if (sym.amount - take > 0) out.push({ kind: 'generic', amount: sym.amount - take });
    } else out.push(sym);
  }
  left = reduceHybridGeneric(out, left); // and then the generic half of a {2/B} symbol (CR 601.2b, 118.7a)
  return { mana: out, removed: n - left };
}

/** Remove one colored symbol of `color` (the colored component convoke may pay). */
export function reduceColored(mana: readonly ManaSymbol[], color: string): ManaSymbol[] | null {
  const i0 = mana.findIndex((m) => m.kind === 'colored' && m.color === color);
  // edh-e-147 (CR 702.51a, 107.4e; Hogaak, {5}{B/G}{B/G}): a hybrid symbol with that color is paid by an object of that color too (after a plain colored symbol of it)
  const i1 = i0 >= 0 ? i0 : mana.findIndex((m) => m.kind === 'hybrid' && (m.colors as string[]).includes(color));
  const i = i1 >= 0 ? i1 : mana.findIndex((m) => m.kind === 'monoHybrid' && m.color === color); // and the colored half of a {2/B} symbol (CR 107.4e)
  return i < 0 ? null : [...mana.slice(0, i), ...mana.slice(i + 1)];
}

/** The pick part an option pays once per object, as a plan part (or null when the option has a shape this build can't pay). */
function optionPart(opt: PaymentOption): PickPart | null {
  const cost: CostDef = opt.cost;
  const raw = cost.other?.[0];
  if (!raw || (cost.other?.length ?? 0) !== 1) return null;
  const part = toPlanPart(raw, 0);
  return isPickPart(part) && (part.kind === 'tapUntapped' || part.kind === 'exileFrom' || part.kind === 'sacrifice' || part.kind === 'returnToHand') ? part : null;
}

/** The objects already named by other parts of the plan (they can't pay twice). */
const takenBy = (plan: CostPlan): Set<ObjectId> => new Set(plan.other.flatMap((p) => ('chosen' in p && p.chosen ? p.chosen : [])));

/** The symbols of `mana` an object may pay by its color (CR 702.51a, 107.4e): a colored or hybrid symbol of a color the option pays, and (with `mono`) the colored half of a {2/W} symbol. */
function colorSlots(opt: PaymentOption, mana: readonly ManaSymbol[], mono: boolean): { index: number; colors: string[] }[] {
  const payable = (opt.reduces.colors ?? []) as string[];
  const out: { index: number; colors: string[] }[] = [];
  mana.forEach((m, index) => {
    const colors = m.kind === 'colored' ? [m.color as string] : m.kind === 'hybrid' ? (m.colors as string[]) : m.kind === 'monoHybrid' && mono ? [m.color as string] : [];
    const usableColors = colors.filter((c) => payable.includes(c));
    if (usableColors.length > 0) out.push({ index, colors: usableColors });
  });
  return out;
}

/** The most objects paired each with a different symbol of its color (augmenting paths): for each object, the index into `slots` it pays, or -1. */
function matchColors(objColors: readonly (readonly string[])[], slots: readonly { colors: string[] }[]): number[] {
  const slotOf = objColors.map(() => -1);
  const objOf = slots.map(() => -1);
  const tryObj = (o: number, seen: boolean[]): boolean => {
    for (let k = 0; k < slots.length; k++) {
      if (seen[k] || !slots[k]!.colors.some((c) => objColors[o]!.includes(c))) continue;
      seen[k] = true;
      if (objOf[k] === -1 || tryObj(objOf[k]!, seen)) { objOf[k] = o; slotOf[o] = k; return true; }
    }
    return false;
  };
  for (let o = 0; o < objColors.length; o++) tryObj(o, slots.map(() => false));
  return slotOf;
}

/**
 * CR 702.51a, 702.126a, 702.66a: one way for `ids` to pay for `mana` under `opt`, each object paying one symbol: as many as possible a colored symbol of
 * their color (a matching, so the order the objects are named in does not matter), the others {1} of generic mana. `mono`: whether a {2/W} symbol may be
 * paid whole by a white object (otherwise its generic half is left to generic payers). Returns the symbols left and how many objects paid by color.
 */
function payByMatching(s: GameState, opt: PaymentOption, mana: readonly ManaSymbol[], ids: readonly ObjectId[], mono: boolean, perObject: number): { rest: ManaSymbol[]; matched: number; unpaid: number } | null {
  const objColors: string[][] = [];
  for (const id of ids) {
    const o = s.objects[id];
    if (!o) return null;
    objColors.push(charsOfObject(s, o).colors as string[]);
  }
  const slots = colorSlots(opt, mana, mono);
  const slotOf = matchColors(objColors, slots);
  const paid = new Set(slotOf.filter((k) => k >= 0).map((k) => slots[k]!.index));
  let rest = mana.filter((_m, i) => !paid.has(i));
  const left = slotOf.filter((k) => k < 0).length;
  if (left === 0) return { rest, matched: paid.size, unpaid: 0 };
  if (perObject <= 0) return { rest, matched: paid.size, unpaid: left };
  const g = reduceGeneric(rest, left * perObject);
  rest = g.mana;
  return { rest, matched: paid.size, unpaid: left - g.removed };
}

/** What using `ids` for `opt` does to the mana of `plan`: the reduced symbols, or null if some object pays for nothing (it would be wasted, CR 702.51a). */
function reduction(s: GameState, opt: PaymentOption, mana: readonly ManaSymbol[], ids: readonly ObjectId[]): ManaSymbol[] | null {
  // FAST4 T24 FIX (CR 702.51a, 702.126a, 702.66a): each object pays for {1} of generic mana; `reduces.generic` is what ALL the objects could pay (the convoke
  // hook reports the number of creatures, keywords/hooks/convoke.ts), as `usable` reads it, never the amount ONE object pays (one creature paid the whole {3})
  const perObject = (opt.reduces.generic ?? 1) > 0 ? 1 : 0;
  for (const mono of [true, false]) {
    const r = payByMatching(s, opt, mana, ids, mono, perObject);
    if (r === null) return null;
    if (r.unpaid === 0) return r.rest;
  }
  return null;
}

/**
 * FXC (audit m1, CR 702.51a, 601.2h): the candidates that could pay for some of `mana` on their own: any object while generic mana is left (for an option that
 * pays generic mana), otherwise only an object of a color the option pays whose symbol is still in the cost (a green creature can't convoke for {R}).
 */
const useful = (s: GameState, opt: PaymentOption, mana: readonly ManaSymbol[], cands: readonly ObjectId[]): ObjectId[] => cands.filter((id) => reduction(s, opt, mana, [id]) !== null);

/**
 * CR 702.51a, 601.2h: the candidates in the order the payability checks take them (a check of k objects tries the first k): first, for each colored symbol of
 * `mana` the option can pay, one candidate of that color not yet taken (those matching fewer of the cost's colors first, so a creature of two colors is kept for
 * the symbol only it can pay), then the others in their own order. Any combination of objects is allowed, so the first k are the best k, not the k listed first.
 */
function colorsFirst(s: GameState, opt: PaymentOption, mana: readonly ManaSymbol[], cands: readonly ObjectId[]): ObjectId[] {
  const payable = (opt.reduces.colors ?? []) as string[];
  if (payable.length === 0) return [...cands];
  const symbols = mana.flatMap((m) => (m.kind === 'colored' && payable.includes(m.color) ? [[m.color as string]] : m.kind === 'hybrid' ? [(m.colors as string[]).filter((c) => payable.includes(c))] : [])).filter((cs) => cs.length > 0);
  if (symbols.length === 0) return [...cands];
  const colorsOf = new Map(cands.map((id) => [id, (charsOfObject(s, s.objects[id]!).colors as string[]).filter((c) => payable.includes(c))]));
  const byFewest = [...cands].filter((id) => colorsOf.get(id)!.length > 0).sort((a, b) => colorsOf.get(a)!.length - colorsOf.get(b)!.length);
  const first: ObjectId[] = [];
  // single-color symbols first, then hybrids (which have a choice), each of them the fewest colors first
  for (const sym of [...symbols].sort((x, y) => x.length - y.length)) {
    const pick = byFewest.find((id) => !first.includes(id) && colorsOf.get(id)!.some((c) => sym.includes(c)));
    if (pick !== undefined) first.push(pick);
  }
  return [...first, ...cands.filter((id) => !first.includes(id))];
}

/**
 * CR 702.51a, 601.2h: how many of `cands` can pay for `mana` together (each object pays for one symbol it can pay): those paired with a colored symbol of
 * their color, plus as many others as the generic mana left. Two green creatures convoking {1}{W}{W} are one payer, not two: only the {1} is theirs to pay.
 */
function payersAtMost(s: GameState, opt: PaymentOption, mana: readonly ManaSymbol[], cands: readonly ObjectId[]): number {
  const perObject = (opt.reduces.generic ?? 1) > 0 ? 1 : 0;
  let best = 0;
  for (const mono of [true, false]) {
    const r = payByMatching(s, opt, mana, cands, mono, perObject);
    if (r !== null) best = Math.max(best, cands.length - r.unpaid);
  }
  return best;
}

/** How many objects at most `opt` could pay for in `mana`: the generic mana plus the colored symbols it can pay. */
function usable(mana: readonly ManaSymbol[], opt: PaymentOption): number {
  const generic = (opt.reduces.generic ?? 1) > 0 ? mana.reduce((n, m) => n + (m.kind === 'generic' ? m.amount : m.kind === 'monoHybrid' ? m.generic : 0), 0) : 0;
  const colored = (opt.reduces.colors ?? []).length > 0 ? mana.filter((m) => (m.kind === 'colored' && (opt.reduces.colors ?? []).includes(m.color)) || (m.kind === 'hybrid' && (m.colors as string[]).some((c) => (opt.reduces.colors ?? []).includes(c as never))) || (m.kind === 'monoHybrid' && (opt.reduces.colors ?? []).includes(m.color as never))).length : 0; // (edh-e-147: a hybrid symbol an object of one of its colors can pay)
  return generic + colored;
}

/**
 * Pure: CR 601.2g-h, could this player pay `plan` for the spell `spellId` if they used the payment options available to it? Used by `castCheck` so a spell that
 * is castable only with convoke or delve is listed. Counts the objects an option could use without naming them (the cost-pick search finds a way).
 */
export function payableWithOptions(s: GameState, player: PlayerId, spellId: ObjectId, plan: CostPlan, assist = true): Denial | null {
  if (!planDenial(s, player, null, plan)) return null;
  // FAST4 T24: the options of the card AS A SPELL (CR 601.2a: it is on the stack while it is cast), so a payment keyword another object grants to spells
  // ("artifact spells you cast have convoke", CR 613.1f) is seen while the card is still in hand (statics/rule-sources.ts#overlayAsSpell)
  // only the keywords convoke, improvise and delve give payment options (keywords/hooks): when nothing in the game names one, the spell has none
  const anyOption = PAYMENT_KEYWORDS.some((k) => gameMentions(s, k));
  const denial = payableWith(s, player, null, plan, anyOption ? hookpoints.paymentOptions(gameOf(overlayAsSpell(s, spellId, player)), spellId, player) : [], spellId);
  return denial === null ? null : assist && payableWithAssist(s, player, spellId, plan) ? null : denial;
}

const PAYMENT_KEYWORDS = ['convoke', 'improvise', 'delve'];

/** edh-e-29 (CR 702.132a): could another player's payment of some of the generic mana make `plan` payable by `player`? Pure. */
function payableWithAssist(s: GameState, player: PlayerId, spellId: ObjectId, plan: CostPlan): boolean {
  const o = s.objects[spellId];
  if (!o || !gameMentions(s, 'assist')) return false; // no object of the game can have assist
  if (!hasKeyword(charsOfObject(s, o), 'assist')) {
    // edh-k-1013 (CR 601.2i, 702.132a; Yume, Chronicler of Valor): a card not cast yet has no place among the spells cast this turn; the one it would take decides "the first spell you cast
    // during each of your turns has assist" (as the cast sets it before the cost is determined, actions/cast.ts)
    if (o.zone === 'stack') return false;
    const ts = s.players.find((p) => p.id === player)?.turnStats;
    if (ts === undefined) return false;
    const as = overlayAsSpell(s, spellId, player);
    const ao = as.objects[spellId];
    if (ao === undefined || ao.zone !== 'stack') return false;
    const ordinal = { turn: ts.spellsCast + 1, all: s.players.reduce((n, p) => n + p.turnStats.spellsCast, 0) + 1, fromZone: 1, notHand: 0 };
    const withOrdinal: GameState = { ...as, objects: { ...as.objects, [spellId]: { ...ao, stack: { ...(ao.stack ?? { targets: [], costsPaid: {} }), castOrdinal: ordinal } as NonNullable<typeof ao.stack> } } };
    if (!hasKeyword(charsOfObject(withOrdinal, withOrdinal.objects[spellId]!), 'assist')) return false;
  }
  const generic = plan.mana.reduce((n, m) => n + (m.kind === 'generic' ? m.amount : 0), 0);
  for (const h of s.players) {
    if (h.id === player || h.hasLost) continue;
    for (let k = generic; k >= 1; k--) {
      if (planDenial(s, h.id, null, { mana: [{ kind: 'generic', amount: k }], tap: false, untap: false, other: [], ...(plan.spend !== undefined ? { spend: plan.spend } : {}) })) continue;
      if (!planDenial(s, player, null, { ...plan, mana: reduceGeneric(plan.mana, k).mana })) return true;
      break;
    }
  }
  return false;
}

/** `payableWithOptions` for a given list of options; `sourceId` is the object whose cost it is (an activated ability's source, null for a spell). Pure. */
export function payableWith(s: GameState, player: PlayerId, sourceId: ObjectId | null, plan: CostPlan, opts: readonly PaymentOption[], self?: ObjectId): Denial | null {
  const direct = planDenial(s, player, sourceId, plan);
  if (!direct) return null;
  for (const opt of opts) {
    const part = optionPart(opt);
    if (!part) continue;
    const taken = takenBy(plan);
    const cands = colorsFirst(s, opt, plan.mana, useful(s, opt, plan.mana, partCandidates(s, player, sourceId, part).filter((id) => !taken.has(id) && id !== self)));
    for (let k = Math.min(cands.length, usable(plan.mana, opt)); k >= 1; k--) {
      const mana = reduction(s, opt, plan.mana, cands.slice(0, k));
      const reduced = mana ?? reduceGeneric(plan.mana, k).mana; // colors only help when the objects match; assume generic for the count check
      const trial: CostPlan = { ...plan, mana: reduced, other: [...plan.other, { ...part, count: k } as PlanPart] };
      if (!planDenial(s, player, sourceId, trial)) return null;
    }
  }
  // edh-e-147 (CR 601.2h, 702.51a, 702.66a; Hogaak, Arisen Necropolis: convoke and delve): the payment options are used together (applyOptions applies each in turn on what the one before left), so
  // a spell is payable when SOME combination pays it. Each option is tried with every count from most to none on the cost the options before it left; the objects an earlier option
  // took are not offered to a later one
  const withPart = opts.filter((o) => optionPart(o));
  if (withPart.length >= 2) {
    const search = (cur: CostPlan, i: number): boolean => {
      if (i === withPart.length) return !planDenial(s, player, sourceId, cur);
      const opt = withPart[i]!;
      const part = optionPart(opt)!;
      const cands = colorsFirst(s, opt, cur.mana, useful(s, opt, cur.mana, partCandidates(s, player, sourceId, part).filter((id) => !takenBy(cur).has(id) && id !== self))); // (edh-e-147: never the spell itself, which is in the graveyard while it is checked, CR 601.2a, 702.66a)
      for (let k = Math.min(cands.length, usable(cur.mana, opt)); k >= 0; k--) {
        if (k === 0) { if (search(cur, i + 1)) return true; continue; }
        const mana = reduction(s, opt, cur.mana, cands.slice(0, k)) ?? reduceGeneric(cur.mana, k).mana;
        if (search({ ...cur, mana, other: [...cur.other, { ...part, count: k, chosen: cands.slice(0, k) } as PlanPart] }, i + 1)) return true;
      }
      return false;
    };
    if (search(plan, 0)) return null;
  }
  return direct;
}

/**
 * CR 601.2f-h: after the total cost is fixed, the caster may use each payment option available to the spell. For each one the caster names the objects (none
 * to decline); the matching mana leaves the cost and the objects join the plan as an already chosen part. Cancellable. Returns the plan to pay.
 */
export function applyPaymentOptions(g: Game, player: PlayerId, spellId: ObjectId, plan: CostPlan, label: string): CostPlan {
  return applyOptions(g, player, null, plan, label, hookpoints.paymentOptions(gameOf(g.s), spellId, player));
}

/** `applyPaymentOptions` for a given list of options; `sourceId` is the object whose cost it is (an activated ability's source, null for a spell). */
export function applyOptions(g: Game, player: PlayerId, sourceId: ObjectId | null, plan: CostPlan, label: string, opts: readonly PaymentOption[]): CostPlan {
  let current = plan;
  for (const [optIndex, opt] of opts.entries()) {
    const part = optionPart(opt);
    if (!part) continue;
    const taken = takenBy(current);
    const cands = useful(g.s, opt, current.mana, partCandidates(g.s, player, sourceId, part).filter((id) => !taken.has(id)));
    const max = payersAtMost(g.s, opt, current.mana, cands);
    if (max <= 0) continue;
    const ids = g.choose({
      kind: 'chooseObjects', player, prompt: `${optionQuestion(opt.describe, label)} Choose up to ${max} (none to pay all the mana).`, options: cands, min: 0, max, cancellable: true, rules: ['CR 601.2f', 'CR 601.2h'],
    }).ids;
    // CR 601.2h: choosing none is refused like any other choice when the mana alone (and the options still to come) can't pay what is left
    if (ids.length === 0 && planDenial(g.s, player, sourceId, current) && payableWith(g.s, player, sourceId, current, opts.slice(optIndex + 1)) !== null) {
      throw new IllegalAction(`With none chosen the rest of the cost of ${label} could not be paid.`, ['CR 118.3', 'CR 601.2h']);
    }
    if (ids.length === 0) continue;
    const mana = reduction(g.s, opt, current.mana, ids);
    if (!mana) throw new IllegalAction(`Each object you choose must pay for some mana of ${label} (${opt.describe}).`, ['CR 601.2h']);
    current = { ...current, mana, other: [...current.other, { ...part, count: ids.length, chosen: [...ids] } as PlanPart], ...(opt.key === 'convoke' ? { convoked: [...(current.convoked ?? []), ...ids] } : {}) };
    // edh-e-147 (CR 601.2h, 702.51a, 702.66a; Hogaak): what is left may be paid by the options still to come (convoke, then delve), not by mana alone
    if (planDenial(g.s, player, sourceId, current) && payableWith(g.s, player, sourceId, current, opts.slice(optIndex + 1)) !== null) {
      throw new IllegalAction(`With those choices the rest of the cost of ${label} could not be paid.`, ['CR 118.3', 'CR 601.2h']);
    }
    // CR 601.2h, 702.51a: the log says what was done with the chosen objects (convoke taps them) and the mana still to pay
    const verb = part.kind === 'tapUntapped' ? 'tapping' : part.kind === 'exileFrom' ? 'exiling' : part.kind === 'sacrifice' ? 'sacrificing' : part.kind === 'returnToHand' ? 'returning' : 'choosing';
    const left = current.mana.some((m) => m.kind !== 'generic' || m.amount > 0) ? ` ${manaCostText(current.mana)} is left to pay.` : ' No mana is left to pay.';
    g.log(`${g.player(player).name} pays part of ${label} by ${verb} ${andWords(ids.map((id) => g.nameOf(id)))} (${opt.key}).${left}`, { rules: ['CR 601.2h'], level: 'info' });
  }
  return current;
}

/** "A, B and C" */
const andWords = (xs: readonly string[]): string => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

/**
 * The question of a payment option's prompt as one sentence: an option's text is "<what to do>: <what each object pays>." ("Tap untapped creatures you control:
 * each pays for {1} or for one mana of that creature's color."), asked as "Tap untapped creatures you control to pay part of <label> (each pays for ...)?".
 */
function optionQuestion(describe: string, label: string): string {
  const at = describe.indexOf(': ');
  if (at < 0) return `${describe.replace(/[.]$/, '')} to pay part of ${label}?`;
  return `${describe.slice(0, at)} to pay part of ${label} (${describe.slice(at + 2).replace(/[.]$/, '')})?`;
}

/**
 * std-rx27 (CR 601.2f-h, 602.2b): "For each mana in this ability's activation cost, you may tap an untapped creature you control rather than pay that mana."
 * (ActivatedAbilityDef.tapForMana): the option of an activated ability, convoke's way of paying (CR 702.51a) for one generic mana per tapped permanent. The
 * source tapped by a {T} in the same cost is not a candidate (rules/cost-pick.ts). Tapping a permanent this way is not a {T} cost of it, so summoning sickness
 * does not matter (CR 302.6).
 */
export function tapForManaOption(filter: ObjectFilter): PaymentOption {
  return {
    key: 'tapForMana',
    describe: `Tap untapped ${filterNoun(filter, 2) ?? 'permanents'} you control: each pays for {1}.`,
    reduces: { generic: 1 },
    cost: { other: [{ kind: 'tapUntapped', filter: JSON.parse(JSON.stringify(filter)) as ObjectFilter, count: 'any' }] },
  };
}

/**
 * CR 702.119a: with emerge the total cost is reduced by generic mana equal to the sacrificed permanent's mana value. `id` is the permanent chosen when the
 * emerge cost was announced (CR 702.119c); it becomes the already chosen object of the plan's sacrifice part.
 */
export function emergeReduction(s: GameState, plan: CostPlan, id: ObjectId): CostPlan | null {
  const o = s.objects[id];
  if (!o) return null;
  const i = plan.other.findIndex((p) => p.kind === 'sacrifice' && !p.self);
  if (i < 0) return null;
  const mv = charsOfObject(s, o).manaValue;
  const other = plan.other.map((p, j) => (j === i && p.kind === 'sacrifice' ? { ...p, count: 1, chosen: [id] } : p));
  return { ...plan, mana: reduceGeneric(plan.mana, mv).mana, other };
}

/**
 * edh-combat-7 (CR 702.48a-c; Blast-Furnace Hellkite, ruling 2022-10-14): with offering the total cost is reduced by the sacrificed permanent's MANA COST: generic mana reduces generic
 * mana, colored and colorless mana reduce mana of the same type, and any excess reduces that much generic mana; never below {0} (statics/costmods.ts#reduceManaBy). A permanent with no
 * mana cost (a token) reduces nothing. `id` is the permanent chosen as the cost was announced (CR 702.48b); it becomes the already chosen object of the plan's sacrifice part.
 */
export function offeringReduction(s: GameState, plan: CostPlan, id: ObjectId): CostPlan | null {
  const o = s.objects[id];
  if (!o) return null;
  const i = plan.other.findIndex((p) => p.kind === 'sacrifice' && !p.self);
  if (i < 0) return null;
  const by = (charsOfObject(s, o).manaCost ?? []).filter((m) => m.kind !== 'variable'); // an {X} in the cost of a permanent is 0 (CR 107.3, 202.1b): Walking Ballista reduces nothing but may be sacrificed
  const mana = by.length === 0 ? plan.mana : reduceManaBy(plan.mana, by);
  if (mana === null) return null;
  const other = plan.other.map((p, j) => (j === i && p.kind === 'sacrifice' ? { ...p, count: 1, chosen: [id] } : p));
  return { ...plan, mana, other };
}

/**
 * The permanents whose sacrifice makes the emerge cost payable: `plan` is the total cost (base + additional costs) with the sacrifice part; each candidate is tried with
 * the reduction by its mana value and every payment option (CR 702.119a, 601.2h). Pure.
 */
export function emergePayableCandidates(s: GameState, player: PlayerId, spellId: ObjectId, plan: CostPlan, reduction: (s: GameState, plan: CostPlan, id: ObjectId) => CostPlan | null = emergeReduction): ObjectId[] {
  return emergeCandidates(s, player, plan).filter((c) => {
    const reduced = reduction(s, plan, c);
    return reduced !== null && payableWithOptions(s, player, spellId, reduced) === null;
  });
}

/** The permanents that could be sacrificed for the emerge cost of `plan` (CR 702.119a-b). */
export function emergeCandidates(s: GameState, player: PlayerId, plan: CostPlan): ObjectId[] {
  const part = plan.other.find((p) => p.kind === 'sacrifice' && !p.self);
  return part ? partCandidates(s, player, null, part) : [];
}

/**
 * edh-e-29 (CR 702.132a-c; Gang Up, Out of Bounds): assist. After the total cost is determined (CR 601.2f) the caster may choose another player; that player may pay
 * any amount of the generic mana in the total cost, and the caster pays the rest (CR 702.132b: it is not an additional or alternative cost). The helper pays as
 * the caster would: their own mana abilities and pool, through the usual payment code. The helper's share is checked payable and the rest checked payable
 * by the caster BEFORE anything is paid. Returns the plan the caster still pays and the mana the helper paid (for the log). `pay` is the payment function
 * (rules/pay.ts#payPlan; passed in so this file keeps its imports).
 */
export function applyAssist(
  g: Game, player: PlayerId, spellId: ObjectId, plan: CostPlan, label: string,
  pay: (g: Game, helper: PlayerId, plan: CostPlan) => void, // the caller keeps the mana the helper spent (CR 601.2h: it is mana spent to cast the spell)
): CostPlan {
  const o = g.s.objects[spellId];
  if (!o || !hasKeyword(charsOfObject(g.s, o), 'assist')) return plan;
  const generic = plan.mana.reduce((n, m) => n + (m.kind === 'generic' ? m.amount : 0), 0);
  if (generic <= 0) return plan;
  const share = (k: number): CostPlan => ({ mana: [{ kind: 'generic', amount: k }], tap: false, untap: false, other: [], ...(plan.spend !== undefined ? { spend: plan.spend } : {}) });
  const maxOf = (helper: PlayerId): number => { let k = generic; while (k > 0 && planDenial(g.s, helper, null, share(k))) k -= 1; return k; };
  const helpers = g.s.players.filter((p) => p.id !== player && !p.hasLost && maxOf(p.id) > 0);
  if (helpers.length === 0) return plan;
  const pick = g.choose({
    kind: 'chooseOption', player, prompt: `Choose another player to help pay the generic mana of ${label} (assist; none to pay it all yourself).`, min: 0, max: 1,
    options: helpers.map((p) => ({ id: p.id, label: g.player(p.id).name })), rules: ['CR 702.132a'],
  }).ids[0];
  if (pick === undefined) return plan;
  const helper = pick as PlayerId;
  if (!helpers.some((p) => p.id === helper)) throw new IllegalAction('That player cannot help pay for the spell.', ['CR 702.132a']);
  const n = g.choose({
    kind: 'chooseNumber', player: helper, prompt: `How much of the generic mana of ${label} do you pay (assist)? Up to ${maxOf(helper)}.`, min: 0, max: maxOf(helper), rules: ['CR 702.132a'],
  }).n;
  if (n <= 0) return plan;
  if (n > maxOf(helper)) throw new IllegalAction('That player cannot pay that much.', ['CR 702.132a']);
  const rest: CostPlan = { ...plan, mana: reduceGeneric(plan.mana, n).mana };
  if (planDenial(g.s, player, null, rest)) throw new IllegalAction(`After that help, you could not pay the rest of the cost of ${label}.`, ['CR 118.3', 'CR 702.132a']);
  pay(g, helper, share(n));
  g.log(`${g.player(helper).name} pays {${n}} of the cost of ${label} (assist).`, { rules: ['CR 702.132a'], level: 'info' });
  return rest;
}
