/**
 * Opening hands and hand management: keep or mulligan (CR 103.5), which cards go to the bottom, which cards to discard (CR 514.1, 701.9).
 */
import { faceChars, type Chars, type ManaSymbol, type MulliganDecision, type ObjectId } from '@openmtg/engine';
import { battlefield, hand, type Ctx } from './context';
import { manaUnits, paidFrom, payable, type Unit } from './mana';
import { colorsMade } from './plays';
import { cardValue } from './value';
import { fillsOwnGraveyard, ownGraveyardSealed, reanimates, reanimationBlocked, reanimationFodder } from './reanimator';

const isLand = (ctx: Ctx, id: ObjectId): boolean => ctx.chars(id)?.types.includes('Land') ?? false;

/**
 * CR 103.5: keep a seven-card hand with two to five lands; each card fewer makes the bot less picky: a six-card hand needs a land and a spell, a five-card
 * hand a land, and it never goes below four cards. The size is that of the hand it would keep (the cards to put on the bottom are already gone), so a free
 * first mulligan (CR 103.5c, 903.12g) leaves it as picky as before.
 */
export function keepHand(ctx: Ctx, d: MulliganDecision): boolean {
  const cards = hand(ctx, ctx.me);
  const lands = cards.filter((id) => isLand(ctx, id)).length;
  const spells = cards.length - lands;
  if (d.handSize <= 3 || cards.length <= 4) return true;
  if (cards.length === 5) return lands >= 1;
  if (cards.length === 6) return lands >= 1 && spells >= 1 && lands <= 5;
  if (lands < 2 || lands > 5) return false;
  // At least one spell the lands could cast soon: its mana value within reach and every color it asks for made by a land in hand (CR 106.1, 305.6).
  const made = new Set(cards.flatMap((id) => colorsOf(ctx, id)));
  return cards.some((id) => !isLand(ctx, id) && (ctx.chars(id)?.manaValue ?? 99) <= lands + 1 && colorsReachable(ctx.chars(id)?.manaCost ?? [], made));
}

const ANY = ['W', 'U', 'B', 'R', 'G', 'C'];

/** The colors a card gives as a land: a land's own, a card with a land face (Turntimber Symbiosis // Turntimber, Serpentine Wood, CR 712.12) that land's; none otherwise. */
function colorsOf(ctx: Ctx, id: ObjectId): string[] {
  if (isLand(ctx, id)) { const c = ctx.chars(id); return c ? landColors(c) : ANY; }
  const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  return (def?.faces ?? []).flatMap((_, i) => { const f = faceChars(def!, i); return f.types.includes('Land') ? landColors(f) : []; });
}

/**
 * The land in `pool` is the only source, among the cards kept and the bot's lands on the battlefield, of a color that a spell kept needs: without it that
 * spell could no longer be cast (CR 106.1, 305.6).
 */
function onlySource(ctx: Ctx, id: ObjectId, pool: readonly ObjectId[], inPlay: readonly ObjectId[]): boolean {
  const others = new Set([...pool.filter((o) => o !== id), ...inPlay].flatMap((o) => colorsOf(ctx, o)));
  const all = new Set([...others, ...colorsOf(ctx, id)]);
  return pool.some((o) => {
    if (isLand(ctx, o)) return false;
    const cost = ctx.chars(o)?.manaCost ?? [];
    return colorsReachable(cost, all) && !colorsReachable(cost, others);
  });
}

/**
 * The land in `pool` makes a color that a spell kept needs more symbols of than the other lands kept and on the battlefield make together (Counterspell's
 * {U}{U} with one other Island: CR 106.1, 202.1).
 */
function colorShort(ctx: Ctx, id: ObjectId, pool: readonly ObjectId[], inPlay: readonly ObjectId[]): boolean {
  const others = [...pool.filter((o) => o !== id && isLand(ctx, o)), ...inPlay].map((o) => colorsOf(ctx, o));
  return colorsOf(ctx, id).some((col) => pool.some((o) => {
    if (isLand(ctx, o)) return false;
    const need = (ctx.chars(o)?.manaCost ?? []).filter((sym) => sym.kind === 'colored' && sym.color === col).length;
    return need > 1 && others.filter((cs) => cs.includes(col)).length < need;
  }));
}

/**
 * A spell needs more mana symbols of one color than the bot's lands on the battlefield and the lands kept in `pool` can make together (Eternal Witness's
 * {1}{G}{G} with one Forest and no other green source: CR 106.1, 202.1); a hybrid symbol counts for either of its colors.
 */
function colorsShort(ctx: Ctx, id: ObjectId, pool: readonly ObjectId[], inPlay: readonly ObjectId[]): boolean {
  const sources = [...pool.filter((o) => isLand(ctx, o)), ...inPlay].map((o) => colorsOf(ctx, o));
  const cost = ctx.chars(id)?.manaCost ?? [];
  const colors = new Set(cost.flatMap((sym) => (sym.kind === 'colored' ? [sym.color] : [])));
  return [...colors].some((col) => {
    const need = cost.filter((sym) => sym.kind === 'colored' && sym.color === col).length + cost.filter((sym) => sym.kind === 'hybrid' && sym.colors.every((h) => !sources.some((cs) => cs.includes(h)) || h === col)).length;
    return need > sources.filter((cs) => cs.includes(col)).length;
  });
}

/**
 * The colors a land in hand gives: those its mana abilities name; any color when one of them makes mana of a color chosen later ("one mana of any color",
 * "of the chosen color") or when it has no mana ability (a land that fetches another, or one the bot can't read).
 */
export function landColors(c: Chars): string[] {
  const steps = c.abilities.flatMap((ab) => (ab.def.kind === 'activated' && ab.def.isMana ? ab.def.effect.steps : []));
  const subtypes = c.subtypes.some((st) => ['Plains', 'Island', 'Swamp', 'Mountain', 'Forest'].includes(st));
  if ((steps.length === 0 && !subtypes) || steps.some((st) => st.op === 'addMana' && st.units === undefined)) return ANY;
  return colorsMade(c);
}

/** Every colored symbol of the cost can be paid by one of the colors made (a hybrid symbol by either color, CR 107.4e; a Phyrexian one with life, CR 107.4f). */
export function colorsReachable(cost: readonly ManaSymbol[], made: ReadonlySet<string>): boolean {
  return cost.every((sym) => {
    switch (sym.kind) {
      case 'colored': return made.has(sym.color);
      case 'hybrid': return sym.colors.some((c) => made.has(c));
      case 'colorless': return made.has('C');
      case 'colorlessHybrid': return made.has('C') || made.has(sym.color);
      default: return true;
    }
  });
}

/**
 * How much the bot wants to keep a card in hand: lands while it needs them (below five, or up to `topCost`, the costliest spell it keeps), spells it can
 * cast soon.
 */
export function keepValue(ctx: Ctx, id: ObjectId, landsAfter: number, topCost = 0): number {
  const c = ctx.chars(id);
  if (!c) return 0;
  if (c.types.includes('Land')) return landsAfter < 5 || landsAfter <= topCost ? 8 : 1.5;
  return cardValue(c) * 0.6 + (c.manaValue <= landsAfter + 1 ? 3 : 0) - Math.max(0, c.manaValue - landsAfter - 2);
}

/** Keywords that let a card be cast or used from its owner's graveyard (CR 702.34a, 702.81a, 702.84a, 702.128a, 702.129a, 702.138a, 702.141a, 702.146a). */
export const FROM_GRAVEYARD = new Set(['escape', 'flashback', 'unearth', 'retrace', 'jump-start', 'embalm', 'eternalize', 'disturb', 'encore']);

/**
 * How much less a card loses by being discarded: one usable from the graveyard (flashback, jump-start ...) keeps most of its worth, and one with madness
 * whose madness cost the bot's mana (`units`, by default all it has untapped) can pay now is cast for it (CR 702.35a). 0 for any other card.
 */
export function discardEase(ctx: Ctx, id: ObjectId, units: readonly Unit[] = manaUnits(ctx)): number {
  const c = ctx.chars(id);
  if (!c) return 0;
  const sealed = ownGraveyardSealed(ctx); // an opponent's Rest in Peace: a discarded card is exiled, nothing is used from the graveyard (CR 614.1a)
  if (c.keywords.some((k) => FROM_GRAVEYARD.has(k.keyword))) return sealed ? 0 : 4;
  const madness = c.keywords.find((k) => k.keyword === 'madness')?.cost;
  if (madness?.mana !== undefined && payable(units, madness.mana)) return 6;
  if (reanimationFodder(ctx, id)) return 20; // the big creature a reanimation spell in hand brings back: it goes first
  if (reanimates(ctx, id) && reanimationBlocked(ctx)) return 6; // a dead card under graveyard hate
  return 0;
}

/**
 * What a card adds to the hand beside the others, discarded or put on the bottom after a mulligan: a reanimation spell with something to bring back, and
 * Entomb or Faithless Looting beside a reanimation spell (the two make the plan). 0 while graveyard hate blocks reanimation.
 */
function planWorth(ctx: Ctx, id: ObjectId): number {
  if (reanimationBlocked(ctx)) return 0;
  if (reanimates(ctx, id)) return reanimationPlan(ctx, id) ? 8 : 0;
  return fillsOwnGraveyard(ctx, id) && reanimatorInHand(ctx, id) ? 8 : 0;
}

/**
 * A reanimation spell in hand has a creature card worth bringing back to aim at: a big one (mana value 5 or more) in the bot's hand or graveyard, or another
 * card in hand that puts cards into its graveyard (Entomb, Faithless Looting).
 */
function reanimationPlan(ctx: Ctx, spell: ObjectId): boolean {
  const big = (id: ObjectId): boolean => { const o = ctx.chars(id); return o != null && o.types.includes('Creature') && o.manaValue >= 5; };
  if (hand(ctx, ctx.me).some((h) => h !== spell && (big(h) || fillsOwnGraveyard(ctx, h)))) return true;
  return (ctx.view.zones.graveyard[ctx.me] ?? []).some(big);
}

/**
 * Another card in the bot's hand puts a creature card from a graveyard onto the battlefield under the bot's control (Reanimate, Exhume, Animate Dead;
 * CR 110.2a, 303.4): a big creature card discarded is then the card it means to bring back, not a loss.
 */
function reanimatorInHand(ctx: Ctx, except: ObjectId): boolean {
  return hand(ctx, ctx.me).some((id) => id !== except && reanimates(ctx, id));
}

/**
 * The `count` cards to let go (to the bottom after a mulligan, or discarded): keep a land count close to 40% of what stays; mid-game (one to four lands
 * on the battlefield), the lands its uncastable spells still wait for and those of colors they need are kept, and a spell of a color it has no land
 * for goes first. `discard`: the cards go to
 * the graveyard, so those that still do something there go first.
 */
export function cardsToShed(ctx: Ctx, options: readonly ObjectId[], count: number, discard = false): ObjectId[] {
  const out: ObjectId[] = [];
  const pool = [...options];
  const inPlay = battlefield(ctx, ctx.me, 'Land');
  const landsInPlay = inPlay.length;
  const midGame = landsInPlay > 0 && landsInPlay < 5; // from five lands on, extra lands are the first to go
  // the mana still free for madness casts: two madness cards discarded together share it (CR 702.35a, 601.2h)
  let free: readonly Unit[] = discard ? manaUnits(ctx) : [];
  for (let k = 0; k < count && pool.length > 0; k++) {
    const keptLands = pool.filter((id) => isLand(ctx, id)).length;
    const keptSize = pool.length - 1;
    // mid-game, a land is spare only once its lands reach what the spells it keeps but can't cast yet ask for (CR 202.3): one land per such spell, up to
    // the costliest of them (capped at six), and at least four lands while one waits; not just by the share of lands
    const costs = pool.filter((id) => !isLand(ctx, id)).map((id) => Math.min(6, ctx.chars(id)?.manaValue ?? 0)).filter((mv) => mv > landsInPlay);
    const topCost = Math.max(landsInPlay + Math.min(Math.max(0, ...costs) - landsInPlay, costs.length), Math.min(4, Math.max(0, ...costs)));
    const tooManyLands = landsInPlay + keptLands > Math.max(3, Math.round((landsInPlay + keptSize) * 0.45)) && (!midGame || landsInPlay + keptLands > topCost);
    const short = midGame && landsInPlay + keptLands <= topCost; // a spell kept still waits for the lands kept
    const made = new Set([...pool, ...inPlay].flatMap((o) => colorsOf(ctx, o)));
    let worst = 0;
    let worstScore = Infinity;
    pool.forEach((id, i) => {
      let s = keepValue(ctx, id, landsInPlay + keptLands, midGame ? topCost : 0) - (discard ? discardEase(ctx, id, free) : 0) + planWorth(ctx, id);
      // mid-game, a spell of a color no land it has or keeps makes waits for lands it hasn't drawn (CR 106.1, 202.1)
      if (landsInPlay > 0 && !isLand(ctx, id) && (!colorsReachable(ctx.chars(id)?.manaCost ?? [], made) || colorsShort(ctx, id, pool, inPlay))) s -= 4;
      // not a land of a color its spells need; the only source of a color a kept spell needs is never a spare land, however many lands are out
      if (isLand(ctx, id)) { const only = onlySource(ctx, id, pool, inPlay); s += (tooManyLands && !only ? -6 : short ? 6 : 2) + (only || colorShort(ctx, id, pool, inPlay) ? 5 : 0); }
      if (s < worstScore) { worstScore = s; worst = i; }
    });
    const picked = pool.splice(worst, 1)[0]!;
    out.push(picked);
    const madness = discard ? ctx.chars(picked)?.keywords.find((k) => k.keyword === 'madness')?.cost?.mana : undefined;
    if (madness !== undefined) free = paidFrom(free, madness) ?? free;
  }
  return out;
}
