/**
 * Miracle (CR 702.94a): a card cast for its miracle cost as the first card its owner draws in a turn. What the bot does for it:
 *  - a card of its hand put back on top of its library (Brainstorm, Scroll Rack: CR 401.4) is never one whose own reveal trigger waits to cast it;
 *  - a miracle card it can pay for is put there, the first card nearest the top, so its next first draw reveals it;
 *  - "look at the top cards of your library, then put them back in any order" is used at the end of the turn before its own, to set up its draw step;
 *  - a card-neutral draw ("draw a card, then put ~ on top of its owner's library") is not made as its first draw of another player's turn: the top card is
 *    hidden from it (CR 401.2), and a miracle revealed with its mana tapped would be lost;
 *  - an instant or sorcery its own reveal trigger offers to cast (CR 702.94a, 608.2g) is cast only when its effect is worth something now.
 */
import type { AbilityDef, ChooseObjectsDecision, ManaSymbol, ObjectId, OrderDecision } from '@openmtg/engine';
import { availableMana, battlefield, controller, hand, isMyTurn, nextTurnIsMine, stackTop, type Ctx } from './context';
import { programOf, summarize } from './intent';
import { payable } from './mana';
import { colorsMade, massReturnGain, scoreCastAtX } from './plays';
import { massNet } from './own';
import { selfHarm } from './selfharm';
import { spellAbilityOf, stackAbility } from './source';
import { blinkScore, estimatePool, type Pool } from './targets';
import { value } from './value';
import type { Window } from './windows';

type Activated = Extract<AbilityDef, { kind: 'activated' }>;
type Program = Activated['effect'];
type Step = { op: string; as?: string; who?: { ref?: string }; at?: { ref?: string; player?: { ref?: string }; name?: string }; what?: { ref?: string; name?: string };
  from?: { ref?: string; filter?: { zone?: unknown; owner?: unknown } }; to?: { zone?: string; position?: string }; min?: number };

const steps = (p: Program | undefined): Step[] => ((p?.steps ?? []) as unknown as Step[]);
const toOwnTop = (st: Step, name: string): boolean => st.op === 'move' && st.what?.ref === 'bound' && st.what.name === name && st.to?.zone === 'library' && st.to.position === 'top';

/** "Look at the top N cards of your library, then put them back in any order" and nothing else. */
export function looksAndReorders(p: Program | undefined): boolean {
  const s = steps(p);
  return s.length === 2 && s[0]!.op === 'look' && s[0]!.who?.ref === 'you' && s[0]!.at?.ref === 'topCards' && s[0]!.at.player?.ref === 'you'
    && typeof s[0]!.as === 'string' && toOwnTop(s[1]!, s[0]!.as);
}

/** A draw of the bot's own that also puts something on top of its library ("draw a card, then put ~ on top of its owner's library"). */
function drawsThenPutsBack(p: Program | undefined): boolean {
  const s = steps(p);
  return s.some((st) => st.op === 'draw' && st.who?.ref === 'you') && s.some((st) => st.op === 'move' && st.to?.zone === 'library' && st.to.position === 'top');
}

/** The choice of cards from the bot's own hand that the program later puts on top of its library (Brainstorm, Scroll Rack), if it has one. */
export function handToTop(p: Program | undefined): Step | undefined {
  const s = steps(p);
  return s.find((st, i) => st.op === 'chooseObjects' && st.who?.ref === 'you' && st.from?.ref === 'each' && st.from.filter?.zone === 'hand' && st.from.filter.owner === 'you'
    && typeof st.as === 'string' && s.slice(i + 1).some((t) => toOwnTop(t, st.as!)));
}

/** The miracle cost of a card (mana only), from what the view shows of it. */
function miracleCost(ctx: Ctx, id: ObjectId): ManaSymbol[] | undefined {
  const o = ctx.view.objects[id];
  const defs = ctx.chars(id)?.abilities.map((a) => a.def) ?? ctx.view.defs[o?.defId ?? '']?.faces[0]?.abilities ?? [];
  for (const d of defs) {
    if (d.kind !== 'keyword' || d.keyword !== 'miracle') continue;
    const cost = (d as { cost?: { mana?: ManaSymbol[]; other?: unknown[] } }).cost;
    if (cost?.mana && (cost.other ?? []).length === 0) return cost.mana;
  }
  return undefined;
}

/** The largest X a cost's {X} symbols can take with `mana` units (CR 107.3: each {X} is paid in full), 0 without {X}. */
export function largestX(cost: readonly ManaSymbol[], mana: number): number {
  const xs = cost.filter((m) => m.kind === 'variable').length;
  if (xs === 0) return 0;
  const fixed = cost.reduce((n, m) => n + (m.kind === 'generic' ? m.amount : m.kind === 'variable' ? 0 : 1), 0);
  return Math.max(0, Math.floor((mana - fixed) / xs));
}

/** What casting the card's instant or sorcery spell is worth at X `x`, weighed as a cast from the hand (plays.ts); 0 for any other card. */
function spellWorth(ctx: Ctx, id: ObjectId, x: number, w: Window): number {
  if (!isSpellCard(ctx, id)) return 0;
  return scoreCastAtX(ctx, id, w, x);
}

const isSpellCard = (ctx: Ctx, id: ObjectId): boolean => {
  const t = ctx.chars(id)?.types ?? ctx.view.defs[ctx.view.objects[id]?.defId ?? '']?.faces[0]?.types ?? [];
  return t.includes('Instant') || t.includes('Sorcery');
};

/**
 * A miracle card the bot could pay for with every mana source it has (each one untaps in its untap step, CR 502.3), {X} at 1 at least, and whose
 * instant or sorcery effect is worth something now: one to set up.
 */
function payableMiracle(ctx: Ctx, id: ObjectId): boolean {
  const cost = miracleCost(ctx, id);
  if (!cost || !isSpellCard(ctx, id)) return false;
  const units = battlefield(ctx, ctx.me).map((s) => ctx.chars(s)).filter((c) => c !== null && c.abilities.some((a) => a.def.kind === 'activated' && a.def.isMana)).map((c) => colorsMade(c!));
  const atLeastOne: ManaSymbol[] = cost.map((m) => (m.kind === 'variable' ? { kind: 'generic', amount: 1 } : m));
  if (!payable(units.filter((u) => u.length > 0), atLeastOne)) return false;
  return spellWorth(ctx, id, Math.max(1, largestX(cost, units.length)), 'myMain1') > 0;
}

/** The best miracle card to set up among `ids`, if any. */
function setUpCard(ctx: Ctx, ids: readonly ObjectId[]): ObjectId | undefined {
  return ids.filter((id) => payableMiracle(ctx, id)).sort((a, b) => value(ctx, b) - value(ctx, a))[0];
}

/** Cards of the bot's hand whose own triggered ability waits on the stack (a miracle reveal trigger, CR 702.94a): they must stay in the hand. */
function heldForTrigger(ctx: Ctx): Set<ObjectId> {
  const out = new Set<ObjectId>();
  const mine = new Set(hand(ctx, ctx.me));
  for (const id of ctx.view.zones.stack) {
    const st = ctx.view.objects[id]?.stack;
    if (st && st.kind !== 'spell' && st.sourceId !== undefined && mine.has(st.sourceId)) out.add(st.sourceId);
  }
  return out;
}

/**
 * The score of an activated ability that sets up or spends the bot's next first draw, or undefined for any other ability:
 *  - look and reorder: at the end step of the turn before the bot's own, once a turn;
 *  - cards from the hand put on top of the library with none required (Scroll Rack): there, once a turn, and only with a miracle card to set up;
 *  - a card-neutral draw that would be the bot's first draw of another player's turn: not made.
 */
export function setUpActivation(ctx: Ctx, def: Activated, w: Window, usedThisTurn: boolean): number | undefined {
  const p = def.effect;
  const atEnd = w === 'oppEnd' && !isMyTurn(ctx) && nextTurnIsMine(ctx) && !usedThisTurn;
  if (looksAndReorders(p)) return atEnd && availableMana(ctx, ctx.me) >= manaOf(def) ? 3 : 0;
  const pick = handToTop(p);
  if (pick !== undefined && (pick.min ?? 0) === 0) return atEnd && setUpCard(ctx, hand(ctx, ctx.me)) !== undefined ? 4 : 0;
  if (drawsThenPutsBack(p) && !isMyTurn(ctx) && drawnThisTurn(ctx) === 0) return 0;
  return undefined;
}

const manaOf = (def: Activated): number => (def.cost.mana ?? []).reduce((n, m) => n + (m.kind === 'generic' ? m.amount : m.kind === 'variable' ? 0 : 1), 0);
const drawnThisTurn = (ctx: Ctx): number => ctx.view.players.find((p) => p.id === ctx.me)?.turnStats.cardsDrawn ?? 0;

/**
 * The cards of the bot's hand to put on top of its library (`handToTop` of the resolving spell or ability), or undefined for any other choice: never a card
 * held for its own trigger; with none required, only the miracle card to set up.
 */
export function cardsToTop(ctx: Ctx, d: ChooseObjectsDecision, fallback: (d: ChooseObjectsDecision) => ObjectId[]): ObjectId[] | undefined {
  const top = stackTop(ctx);
  const pick = top !== null ? handToTop(programOf(stackAbility(ctx, top))) : undefined;
  if (pick === undefined || !d.options.every((id) => ctx.view.objects[id]?.zone === 'hand' && ctx.view.objects[id]?.owner === ctx.me)) return undefined;
  const held = heldForTrigger(ctx);
  const free = d.options.filter((id) => !held.has(id));
  if (d.min === 0) {
    const card = setUpCard(ctx, free);
    return card !== undefined && d.max >= 1 ? [card] : [];
  }
  return fallback(free.length < d.min ? d : { ...d, options: free });
}

/** An order of cards put on top of the bot's library (CR 401.4): the miracle card to set up first, the rest as given; undefined when there is none. */
export function topOrder(ctx: Ctx, d: OrderDecision): string[] | undefined {
  if (!/nearest the top of (?:the|your) library/.test(d.prompt)) return undefined;
  const ids = d.items.map((i) => i.id);
  if (!ids.every((id) => ctx.view.objects[id]?.owner === ctx.me)) return undefined;
  const card = setUpCard(ctx, ids);
  return card === undefined ? undefined : [card, ...ids.filter((id) => id !== card)];
}

/**
 * "Cast <card> for its miracle cost?" (CR 702.94a, 608.2g), asked by the card's own trigger with the card in the bot's hand: false for an instant or sorcery
 * whose effect is worth nothing now (Terminus with no creature to move), undefined otherwise.
 */
export function declinesOwnCast(ctx: Ctx, prompt: string): boolean | undefined {
  if (!/^Cast .+\?$/.test(prompt)) return undefined;
  const top = stackTop(ctx);
  const st = top !== null ? ctx.view.objects[top]?.stack : undefined;
  const id = st && st.kind !== 'spell' ? st.sourceId : undefined;
  if (id === undefined || ctx.view.objects[id]?.zone !== 'hand' || ctx.view.objects[id]?.owner !== ctx.me || !isSpellCard(ctx, id)) return undefined;
  const cost = miracleCost(ctx, id);
  if (cost === undefined) return undefined;
  return spellWorth(ctx, id, largestX(cost, availableMana(ctx, ctx.me)), 'myMain1') <= 0 ? false : undefined;
}

/**
 * "Cast <card> without paying its mana cost?" of an effect that offers a card outside the bot's hand (cascade CR 702.85a, discover CR 701.57a, an exiled or
 * revealed card; CR 608.2g), or "Cast <card>?" for such a card the bot pays for (Chandra, Torch of Defiance's +1: declined, she deals 2 damage): false for an instant or sorcery worth nothing now whose effect would land on the bot's own side, undefined otherwise. That is
 * a removal spell or "target player" harm with no opposing target to choose (Doom Blade with only the bot's creatures), a sweeper or "each player" loss
 * that takes more from the bot than from its opponents (Pyroclasm against its own board), or a step that only hurts it by the numbers. A spell held only
 * because it is worth more later (Lightning Bolt with no creature to kill still hits a player) is cast: a declined card goes to the library's bottom.
 */
export function declinesFreeCast(ctx: Ctx, prompt: string): boolean | undefined {
  const free = /^Cast (.+) without paying its mana cost\?(?: X is 0\.)?$/.exec(prompt)?.[1];
  // "You may cast that card" paid for while the effect resolves (Chandra, Torch of Defiance's +1, CR 608.2g): the same test, for a card outside the hand
  const paid = free === undefined ? /^Cast (.+)\?$/.exec(prompt)?.[1] : undefined;
  const name = free ?? paid;
  if (name === undefined) return undefined;
  const zones = paid !== undefined ? ['exile', 'library', 'graveyard'] : ['exile', 'library', 'graveyard', 'hand'];
  const id = Object.values(ctx.view.objects)
    .filter((o) => o.owner === ctx.me && o.kind === 'card' && zones.includes(o.zone) && ctx.view.defs[o.defId]?.name === name)
    .sort((a, b) => zones.indexOf(a.zone) - zones.indexOf(b.zone))[0]?.id;
  if (id === undefined || !isSpellCard(ctx, id) || spellWorth(ctx, id, 0, 'myMain1') > 0) return undefined;
  const program = programOf(spellAbilityOf(ctx.view.defs[ctx.view.objects[id]!.defId], 0));
  if (!program) return undefined;
  // Living End that gives the opponents more than the bot (CR 608.2c): its worth above is 0 then
  if (massReturnGain(ctx, program) !== undefined) return false;
  const s = summarize(program);
  const opposing = (pool: Pool): boolean => pool.players.some((p) => p !== ctx.me) || pool.objects.some((o) => (controller(ctx, o) ?? ctx.view.objects[o]?.owner) !== ctx.me);
  const ownTargetsOnly = s.uses.some((u) => u.polarity === 'harm' && !u.optional && !opposing(estimatePool(ctx, u.spec, id)));
  // a blink whose every possible target loses by it (its own "enters" trigger would have to hit the bot's own creature, Ephemerate's rebound on a lone
  // Flametongue Kavu; or its own token, CR 111.7): nothing is gained
  const blinkLoses = s.uses.some((u) => u.keywords?.includes('blink') && !u.optional && estimatePool(ctx, u.spec, id).objects.every((o) => blinkScore(ctx, o, u.keywords!.includes('blink:owner')) < 0));
  // a helpful target use (Giant Growth's "target creature gets +3/+3") with nothing of its own to choose would help only an opponent
  const own = (pool: Pool): boolean => pool.players.includes(ctx.me) || pool.objects.some((o) => (controller(ctx, o) ?? ctx.view.objects[o]?.owner) === ctx.me);
  const opposingTargetsOnly = s.uses.some((u) => u.polarity === 'help' && !u.optional && !own(estimatePool(ctx, u.spec, id)));
  return ownTargetsOnly || opposingTargetsOnly || blinkLoses || massNet(ctx, s) < 0 || selfHarm(ctx, program, id) ? false : undefined;
}
