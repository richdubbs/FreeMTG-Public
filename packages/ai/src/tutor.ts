/**
 * A card the bot takes from its own library into its hand or onto the top of its library (Demonic Tutor, Vampiric Tutor, Worldly Tutor, Stoneforge
 * Mystic; CR 701.23a): weighed by what it can do with the card, not only by the card's size.
 */
import type { Chars, ObjectId } from '@openmtg/engine';
import { missingLoopPiece } from './combos';
import { battlefield, hand, life, pt, type Ctx } from './context';
import { programOf, summarize } from './intent';
import { colorsMade } from './plays';
import { matchesFor } from './stakes';
import { value } from './value';

/**
 * Whether the search being answered keeps the card (into the hand or on top of the library) rather than putting it into the graveyard (Entomb, Buried
 * Alive: there the biggest card is the right one, for reanimation) or onto the battlefield: read from the sentence of the resolving object's text that
 * searches.
 */
export function keepsFoundCard(oracle: string): boolean {
  const sentence = oracle.split(/(?<=\.)\s+/).find((x) => /search your library\b/i.test(x)) ?? '';
  return /\binto your hand\b|\bon top\b/i.test(sentence) && !/\bgraveyard\b|\bonto the battlefield\b/i.test(sentence);
}

/**
 * Colors the bot can make or will soon make: its permanents' mana abilities and basic land types (CR 305.6), the cards in its hand, and the lands among
 * the cards this search shows (CR 106.1).
 */
function colorSources(ctx: Ctx, shown: readonly ObjectId[]): Set<string> {
  const out = new Set<string>();
  const add = (id: ObjectId): void => { const c = ctx.chars(id); if (c) for (const col of colorsMade(c)) out.add(col); };
  for (const id of battlefield(ctx, ctx.me)) add(id);
  for (const id of hand(ctx, ctx.me)) add(id);
  for (const id of shown) if (ctx.chars(id)?.types.includes('Land')) add(id);
  return out;
}

/** Whether every colored symbol of the card's mana cost is a color the bot can make (a hybrid symbol needs one of its colors; CR 107.4e). */
function colorsCastable(c: Chars, sources: ReadonlySet<string>): boolean {
  return (c.manaCost ?? []).every((sym) => sym.kind === 'colored' ? sources.has(sym.color) : sym.kind === 'hybrid' ? sym.colors.some((col) => sources.has(col)) : true);
}

/** The power of the opponents' creatures: all attacking unblocked, the damage the next attack can deal the bot (CR 510.1). */
function attackPower(ctx: Ctx): number {
  let n = 0;
  for (const p of ctx.opps) for (const id of battlefield(ctx, p, 'Creature')) n += Math.max(0, pt(ctx, id).power);
  return n;
}

/**
 * A removal spell that takes away enough of a lethal attack (destroy, exile, bounce, or enough damage to one opposing creature; CR 701.8a, 701.13a,
 * 120.6) is the card the bot needs most: the value of the creature it answers plus a margin over any threat of its own.
 */
function answersLethal(ctx: Ctx, c: Chars): number {
  if (!c.types.includes('Instant') && !c.types.includes('Sorcery')) return 0;
  const power = attackPower(ctx);
  const me = life(ctx, ctx.me);
  if (power < me) return 0;
  let best = 0;
  for (const { def: a } of c.abilities) {
    if (a.kind !== 'spell') continue;
    for (const u of summarize(programOf(a)).uses) {
      if (u.polarity !== 'harm' || !['destroy', 'exile', 'damage', 'bounce'].includes(u.kind) || u.spec.kind === 'player') continue;
      for (const p of ctx.opps) for (const id of battlefield(ctx, p, 'Creature')) {
        if (!matchesFor(ctx, id, u.spec.filter, ctx.me)) continue;
        const { power: pw, toughness } = pt(ctx, id);
        if (u.kind === 'damage' && toughness > u.amount) continue;
        if (power - pw >= me) continue;
        best = Math.max(best, 30 + value(ctx, id));
      }
    }
  }
  return best;
}

/** A card that completes a two-card loop with the bot's permanents or hand (combos.ts#missingLoopPiece): it wins the game, worth more than any threat. */
const LOOP_PIECE = 60;

/**
 * The score of a card the bot's own search keeps (`keepsFoundCard`): a card of a color none of its mana makes is worth a fifth (it may never be cast),
 * and a removal spell that stops a lethal attack, or the missing piece of a loop, is worth more than any threat. Lands keep their own score (the land color rules in `colorsWanted`).
 */
export function tutorScore(ctx: Ctx, id: ObjectId, shown: readonly ObjectId[], base: number): number {
  const c = ctx.chars(id);
  if (!c || c.types.includes('Land')) return base;
  const fit = colorsCastable(c, colorSources(ctx, shown)) ? 1 : 0.2;
  return base * fit + (fit === 1 ? Math.max(answersLethal(ctx, c), missingLoopPiece(ctx, id) ? LOOP_PIECE : 0) : 0);
}
