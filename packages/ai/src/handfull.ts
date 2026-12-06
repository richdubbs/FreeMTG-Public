/**
 * A draw spell cast in the bot's own main phase while its hand is nearly full: the cards over seven at its cleanup step are discarded (CR 402.2, 514.1),
 * so "draw two" with one card to spare gains nothing over waiting a turn and loses whatever is discarded (Sign in Blood on turn two with seven cards).
 */
import type { ObjectId } from '@openmtg/engine';
import { availableMana, controller, hand, isMyTurn, multi, type Ctx } from './context';
import { possibleDraws, programOf, summarize, type Summary } from './intent';
import { manaUnits, payable } from './mana';
import { cardsToShed } from './hand';
import { spellAbilityOf } from './source';
import { isMain, type Window } from './windows';

/** The cards over the maximum hand size the bot would hold at its cleanup step after casting `spell` and drawing `draws` (0 when it can't tell). */
export function handOverflow(ctx: Ctx, spell: ObjectId, draws: number, w: Window): number {
  if (!isMyTurn(ctx) || !isMain(w) || multi(ctx) || draws <= 0) return 0;
  const mine = ctx.view.zones.battlefield.filter((p) => controller(ctx, p) === ctx.me);
  if (mine.some((p) => /maximum hand size/i.test(ctx.view.defs[ctx.view.objects[p]?.defId ?? '']?.faces.map((f) => f.oracleText ?? '').join('\n') ?? ''))) return 0;
  const cards = hand(ctx, ctx.me).filter((h) => h !== spell);
  const isLand = (h: ObjectId): boolean => ctx.chars(h)?.types.includes('Land') ?? false;
  const drop = cards.some(isLand) && (ctx.state.players.find((p) => p.id === ctx.me)?.landsPlayedThisTurn ?? 1) === 0;
  // the mana left once this spell is paid, with the land still to play: the other spells the bot can cast this turn leave the hand too
  const left = availableMana(ctx, ctx.me) - (ctx.chars(spell)?.manaValue ?? 0) + (drop ? 1 : 0);
  const units = manaUnits(ctx);
  // a counterspell waits for the opponent's turn, another draw spell waits by this same rule: neither leaves the hand this turn
  const waits = (h: ObjectId): boolean => summaryOf(ctx, h).uses.some((u) => u.kind === 'counter') || drawSpell(ctx, h);
  let budget = left;
  let cast = 0;
  for (const h of [...cards].filter((x) => !isLand(x) && !waits(x)).sort((a, b) => (ctx.chars(a)?.manaValue ?? 0) - (ctx.chars(b)?.manaValue ?? 0))) {
    const c = ctx.chars(h);
    if (!c || c.manaValue > budget || !payable(units, c.manaCost ?? [])) continue;
    budget -= c.manaValue;
    cast++;
  }
  return Math.max(0, cards.length + draws - (drop ? 1 : 0) - cast - 7);
}

function summaryOf(ctx: Ctx, h: ObjectId): Summary {
  const ab = spellAbilityOf(ctx.view.defs[ctx.view.objects[h]?.defId ?? ''], 0);
  return summarize(ab && ab.kind !== 'manual' ? programOf(ab) : undefined);
}

/** A card in hand whose spell only draws cards. */
const drawSpell = (ctx: Ctx, h: ObjectId): boolean => !(ctx.chars(h)?.types.includes('Creature') ?? true) && onlyDraws(summaryOf(ctx, h));

/** An effect that only draws cards, maybe for life (Sign in Blood, Night's Whisper, Divination). */
function onlyDraws(s: Summary): boolean {
  if (possibleDraws(s) <= 0 || s.tokens > 0 || s.oppDamage > 0 || s.sweepDamage > 0 || s.sweeps.length > 0 || s.lifeGain > 0) return false;
  return s.uses.every((u) => u.kind === 'draw' || u.kind === 'loseLife');
}

/**
 * The spell only draws the bot cards (and costs it life: Sign in Blood, Night's Whisper, Read the Bones' scry aside), and after the discard at cleanup it
 * would leave the bot no more cards than it has now: it waits.
 */
export function drawsShed(ctx: Ctx, spell: ObjectId, s: Summary, w: Window): boolean {
  if (!onlyDraws(s)) return false;
  const draws = possibleDraws(s);
  const over = handOverflow(ctx, spell, draws, w);
  if (over <= 0 || draws - over > 1) return false;
  // only a real spell lost to the discard is a loss: a spare land or another draw spell going is what drawing is for (a hand of Swamps and Sign in Blood)
  const rest = hand(ctx, ctx.me).filter((h) => h !== spell);
  return cardsToShed(ctx, rest, Math.min(over, rest.length), true).some((h) => !(ctx.chars(h)?.types.includes('Land') ?? false) && !drawSpell(ctx, h));
}
