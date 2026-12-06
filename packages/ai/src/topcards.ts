/**
 * The cards the bot looks at on top of its own library and puts back, away or in order:
 *  - scry (CR 701.22a): the cards it does not want to draw soon go to the bottom (a land once it has enough, a spell it can't cast for a while);
 *  - surveil (CR 701.25a): the same cards go into the graveyard, and so does a card it can cast from there (flashback, escape: CR 702.34a, 702.138a);
 *  - the cards left on top, and cards put back in any order (Ponder, Sensei's Divining Top: CR 401.4): the one it wants most first;
 * What it wants is `keepValue` (hand.ts), with the lands kept so far counted as lands it will have.
 */
import type { ChooseObjectsDecision, ObjectId, OrderDecision } from '@openmtg/engine';
import { battlefield, hand, type Ctx } from './context';
import { keepValue } from './hand';

const WANT = 3; // a card worth drawing soon (the same mark as clash, readings.ts)
const FROM_GRAVEYARD = new Set(['escape', 'flashback', 'unearth', 'retrace', 'jump-start', 'embalm', 'eternalize', 'disturb', 'encore']);
const MIN_LIBRARY = 5; // a surveil never thins the library below this (CR 704.5b)

const isLand = (ctx: Ctx, id: ObjectId): boolean => ctx.chars(id)?.types.includes('Land') ?? false;
const known = (ctx: Ctx, ids: readonly ObjectId[]): boolean => ids.every((id) => ctx.view.objects[id]?.owner === ctx.me && ctx.chars(id) !== undefined);

/** The lands the bot has or will play: on its battlefield and in its hand. */
const landsHeld = (ctx: Ctx): number => battlefield(ctx, ctx.me, 'Land').length + hand(ctx, ctx.me).filter((id) => isLand(ctx, id)).length;

/** The cards in the order the bot wants to draw them, each with whether it wants it at all; a land kept counts for the cards after it. */
function ranked(ctx: Ctx, ids: readonly ObjectId[]): { id: ObjectId; wanted: boolean }[] {
  const pool = [...ids];
  const out: { id: ObjectId; wanted: boolean }[] = [];
  let lands = landsHeld(ctx);
  while (pool.length > 0) {
    let i = 0;
    pool.forEach((id, k) => { if (keepValue(ctx, id, lands) > keepValue(ctx, pool[i]!, lands)) i = k; });
    const id = pool.splice(i, 1)[0]!;
    const wanted = keepValue(ctx, id, lands) >= WANT;
    out.push({ id, wanted });
    if (wanted && isLand(ctx, id)) lands++;
  }
  return out;
}

/** The cards a scry puts on the bottom or a surveil puts into the graveyard, or undefined for any other choice. */
export function topCardsAway(ctx: Ctx, d: ChooseObjectsDecision): ObjectId[] | undefined {
  const rules = d.rules ?? [];
  const scry = rules.includes('CR 701.22a') && /^Scry \d+(?: \([^)]*\))?: choose the cards to put on the bottom of your library\b/.test(d.prompt);
  const surveil = rules.includes('CR 701.25a') && /^Surveil \d+(?: \([^)]*\))?: choose the cards to put into your graveyard\b/.test(d.prompt);
  if ((!scry && !surveil) || !known(ctx, d.options)) return undefined;
  if (scry) return ranked(ctx, d.options).filter((r) => !r.wanted).map((r) => r.id).slice(0, d.max);
  const fromGraveyard = (id: ObjectId): boolean => ctx.chars(id)?.keywords.some((k) => FROM_GRAVEYARD.has(k.keyword)) ?? false;
  const away = ranked(ctx, d.options).filter((r) => !r.wanted || fromGraveyard(r.id)).map((r) => r.id);
  const spare = Math.max(0, (ctx.view.zones.library[ctx.me] ?? []).length - MIN_LIBRARY);
  return away.sort((a, b) => Number(fromGraveyard(b)) - Number(fromGraveyard(a))).slice(0, Math.min(d.max, spare));
}

/** Cards put back on top of the bot's own library in any order: the one it wants most on top; undefined for any other order. */
export function topCardsOrder(ctx: Ctx, d: OrderDecision): string[] | undefined {
  if (!/^Put these cards on top of your library in any order\b|nearest the top of (?:the|your) library/.test(d.prompt)) return undefined;
  const ids = d.items.map((i) => i.id);
  if (!known(ctx, ids)) return undefined;
  return ranked(ctx, ids).map((r) => r.id);
}

/**
 * "Do you put <card> into your graveyard?" of a card on top of the bot's own library (explore, CR 701.44a): yes for a card it can still cast or use from
 * the graveyard (flashback, escape, ...), as for a surveil, while the library keeps enough cards; undefined otherwise (the generic answer stands).
 */
export function topCardToGraveyard(ctx: Ctx, prompt: string): boolean | undefined {
  const name = /: do you put (.+) into your graveyard\?$/.exec(prompt)?.[1];
  const top = (ctx.view.zones.library[ctx.me] ?? [])[0];
  if (name === undefined || top === undefined || !known(ctx, [top]) || ctx.view.defs[ctx.view.objects[top]?.defId ?? '']?.name !== name) return undefined;
  if (!(ctx.chars(top)?.keywords.some((k) => FROM_GRAVEYARD.has(k.keyword)) ?? false)) return undefined;
  return (ctx.view.zones.library[ctx.me] ?? []).length > MIN_LIBRARY;
}
