/**
 * Graveyard plans: whether the bot's own graveyard is open to it (an opponent's Rest in Peace or Leyline of the Void exiles what would go there, CR 614.1a;
 * Grafdigger's Cage keeps creature cards there from entering the battlefield), which cards put cards into its own graveyard (Entomb, Faithless Looting,
 * self-mill), and whether a reanimation spell should wait for a better creature card than the one it could bring back now.
 */
import type { AbilityDef, EffectProgram, ObjectId } from '@openmtg/engine';
import { controller, hand, type Ctx } from './context';
import { programOf, reanimatingAura, summarize } from './intent';
import { manaUnits, payable } from './mana';
import { cardValue } from './value';

type Eff = { s?: string; [k: string]: unknown };

const defsOf = (ctx: Ctx, id: ObjectId): AbilityDef[] => ctx.chars(id)?.abilities.map((a) => a.def) ?? [];
const staticEffects = (ctx: Ctx, id: ObjectId): Eff[] => defsOf(ctx, id).flatMap((a) => (a.kind === 'static' ? (a.effects as unknown as Eff[]) : []));

/**
 * A permanent on the battlefield replaces "put into a graveyard" with exile for the bot's cards (Rest in Peace: every card; Leyline of the Void: its
 * controller's opponents' cards; CR 614.1a): whatever the bot discards, mills or puts into its graveyard is exiled instead.
 */
export function ownGraveyardSealed(ctx: Ctx): boolean {
  return ctx.view.zones.battlefield.some((id) => staticEffects(ctx, id).some((e) => {
    const r = e['replaces'] as { ev?: string; to?: string; subject?: { owner?: string } } | undefined;
    if (e.s !== 'replace' || r?.ev !== 'zoneChange' || r.to !== 'graveyard') return false;
    if ((e['body'] as { destination?: { zone?: string } } | undefined)?.destination?.zone !== 'exile') return false;
    const owner = r.subject?.owner;
    const mine = controller(ctx, id) === ctx.me;
    return owner === undefined || (owner === 'opponent' && !mine) || (owner === 'you' && mine);
  }));
}

/** Creature cards in graveyards can't enter the battlefield (Grafdigger's Cage, CR 101.2), or the bot's graveyard is sealed: reanimation can't work. */
export function reanimationBlocked(ctx: Ctx): boolean {
  if (ownGraveyardSealed(ctx)) return true;
  return ctx.view.zones.battlefield.some((id) => staticEffects(ctx, id).some((e) => {
    if (e.s !== 'restrict' || e['mode'] !== 'cant' || e['action'] !== 'enter') return false;
    const f = (e['subject'] as { filter?: { zone?: string | string[] } } | undefined)?.filter;
    const z = f?.zone;
    return z === 'graveyard' || (Array.isArray(z) && z.includes('graveyard'));
  }));
}

/** Steps that put cards into the bot's own graveyard: it discards or mills itself, or searches its library for a card put into its graveyard (Entomb). */
function fillSteps(p: EffectProgram | undefined): boolean {
  const steps = p?.steps ?? [];
  return steps.some((st, i) => {
    const who = (st as { who?: { ref?: string } }).who?.ref;
    if ((st.op === 'discard' || st.op === 'mill') && who === 'you') return true;
    if (st.op !== 'search' || st.zone !== 'library' || who !== 'you') return false;
    const next = steps[i + 1];
    return next?.op === 'move' && next.to.zone === 'graveyard';
  });
}

/**
 * A spell whose whole effect is to put library cards into the bot's own graveyard ("Search your library for a card, put that card into your graveyard",
 * Entomb, Buried Alive; "Mill three cards"): nothing else comes of it but the shuffle.
 */
export function onlyFillsOwnGraveyard(p: EffectProgram | undefined): boolean {
  const steps = p?.steps ?? [];
  if (!fillSteps(p) || steps.some((st) => st.op === 'discard' || st.op === 'draw')) return false;
  return steps.every((st) => st.op === 'search' || st.op === 'move' || st.op === 'shuffle' || st.op === 'mill');
}

/** A card in hand whose spell puts cards into the bot's own graveyard (Entomb, Buried Alive, Faithless Looting, Careful Study, a self-mill spell). */
export function fillsOwnGraveyard(ctx: Ctx, id: ObjectId): boolean {
  return defsOf(ctx, id).some((a) => a.kind === 'spell' && fillSteps(programOf(a)));
}

/** A card in hand that puts a creature card from a graveyard onto the battlefield under the bot's control (Reanimate, Animate Dead, Exhume; CR 110.2a). */
export function reanimates(ctx: Ctx, id: ObjectId): boolean {
  const defs = defsOf(ctx, id);
  if (reanimatingAura(defs)) return true;
  return defs.some((a) => a.kind === 'spell' && summarize(programOf(a)).uses.some((u) => u.polarity === 'help' && u.kind === 'reanimate'));
}

/**
 * A big creature card in the bot's hand (mana value 5 or more) that another card in its hand would bring back from its graveyard (Reanimate, Animate Dead,
 * Exhume) while nothing blocks that: discarded, it is the card the plan wants there, not a loss (CR 701.9a, 110.2a).
 */
export function reanimationFodder(ctx: Ctx, id: ObjectId): boolean {
  const c = ctx.chars(id);
  if (!c || !c.types.includes('Creature') || c.manaValue < 5 || reanimationBlocked(ctx)) return false;
  return hand(ctx, ctx.me).some((h) => h !== id && h !== ctx.casting && reanimates(ctx, h));
}

/** Below this card value (a 3/3 is 8.5: cardValue) a creature card is a poor use of a reanimation spell while a better one can still be found. */
const SMALL_REANIMATION = 8;

/**
 * A reanimation spell about to bring back only a small creature card (an opponent's 2/1) while the bot also holds a card it can cast now that puts cards
 * into its own graveyard (Faithless Looting, Entomb): that card goes first, and the reanimation waits for what it finds.
 */
export function reanimationWaits(ctx: Ctx, spell: ObjectId | null, target: ObjectId | undefined): boolean {
  if (target === undefined) return false;
  const c = ctx.chars(target);
  if (!c || cardValue(c) >= SMALL_REANIMATION || ownGraveyardSealed(ctx)) return false;
  const units = manaUnits(ctx);
  return hand(ctx, ctx.me).some((h) => h !== spell && fillsOwnGraveyard(ctx, h) && payable(units, ctx.chars(h)?.manaCost ?? []));
}
