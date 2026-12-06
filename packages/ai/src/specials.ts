/**
 * Plays the general scoring gives nothing: the special actions that move a card from the hand to exile now to be cast later (foretell, CR 702.143a, 116.2h;
 * suspend, CR 702.62a, 116.2f; plot, CR 702.170a, 116.2k), ninjutsu (CR 702.49a, an activated ability of a card in the hand), and a vote among objects
 * that has nothing to vote for (CR 701.38a), and unlocking a Room's door (CR 709.5e).
 */
import { faceChars, findAbility, ptNumbers, type AbilityDef, type LegalAction, type ManaSymbol, type ObjectId } from '@openmtg/engine';
import { availableMana, controller, isMyTurn, LETHAL, pt, stackTop, step, type Ctx } from './context';
import { programOf, summarize } from './intent';
import { spellAbilityOf, stackAbility } from './source';
import { matches } from './targets';
import { cardValue, value } from './value';
import type { Window } from './windows';

type Program = ReturnType<typeof programOf>;
type CastScore = (id: ObjectId, face: number, w: Window) => number;

/** The mana value of a mana cost (CR 202.3): one for each symbol, a generic symbol its amount, {X} nothing. */
function manaValueOf(cost: readonly ManaSymbol[] | undefined): number {
  let n = 0;
  for (const m of cost ?? []) {
    if (m.kind === 'generic') n += m.amount;
    else if (m.kind !== 'variable') n += 1;
  }
  return n;
}

/** The printed keyword ability of a card's front face (its parameters: `cost`, the suspend count). */
function printedKeyword(ctx: Ctx, id: ObjectId, keyword: string): Extract<AbilityDef, { kind: 'keyword' }> | undefined {
  const d = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  const ab = d?.faces[0]?.abilities.find((a) => a.kind === 'keyword' && a.keyword === keyword);
  return ab?.kind === 'keyword' ? ab : undefined;
}

const isInstantSpeed = (ctx: Ctx, id: ObjectId): boolean => {
  const c = ctx.chars(id);
  return !!c && (c.types.includes('Instant') || c.keywords.some((k) => k.keyword === 'flash'));
};

/** "When you unlock this door" (CR 709.5h): it triggers as the door is unlocked, also as the Room enters with that door cast. */
export const unlocksThisDoor = (e: unknown): boolean => { const x = e as { ev?: string; what?: string; object?: { self?: boolean }; door?: string }; return x.ev === 'becomes' && x.what === 'unlocked' && x.object?.self === true && x.door === 'this'; };

/** The bot's own cards in its graveyard that "return all <filter> cards from your graveyard to the battlefield" steps of the program would return. */
export function graveyardReturns(ctx: Ctx, program: Program): number {
  let n = 0;
  for (const st of program?.steps ?? []) {
    const m = st as { op?: string; what?: { ref?: string; filter?: { zone?: string; owner?: string; types?: string[] } }; to?: { zone?: string } };
    if (m.op !== 'move' || m.what?.ref !== 'each' || m.what.filter?.zone !== 'graveyard' || m.what.filter.owner !== 'you' || m.to?.zone !== 'battlefield') continue;
    const types = m.what.filter.types ?? [];
    n += (ctx.view.zones.graveyard[ctx.me] ?? []).filter((id) => { const c = ctx.chars(id); return !!c && types.every((t) => (c.types as readonly string[]).includes(t)); }).length;
  }
  return n;
}

/** A door whose only abilities are "when you unlock this door" triggers that would do nothing now (no target, nothing drawn, made, gained or returned). */
function doorDoesNothing(ctx: Ctx, object: ObjectId, door: number): boolean {
  const abilities = ctx.view.defs[ctx.view.objects[object]?.defId ?? '']?.faces[door]?.abilities ?? [];
  return abilities.every((ab) => {
    if (ab.kind !== 'triggered' || !ab.trigger.on.every((e) => unlocksThisDoor(e))) return false;
    const program = programOf(ab);
    const s = summarize(program);
    return s.uses.length === 0 && s.sweeps.length === 0 && s.draws === 0 && s.tokens === 0 && s.lifeGain === 0 && s.oppDamage === 0 && !s.manual && graveyardReturns(ctx, program) === 0;
  });
}

/**
 * The score of a special action or ninjutsu activation, or undefined for any other action (the general scoring decides). `castScore` is what casting the
 * card would score in a window (plays.ts).
 */
export function specialScore(ctx: Ctx, la: LegalAction, w: Window, castScore: CastScore): number | undefined {
  const a = la.action;
  if (a.type === 'special' && a.object !== undefined && ctx.view.objects[a.object]?.zone === 'hand') {
    if (a.kind === 'foretell') return foretellScore(ctx, a.object, w);
    if (a.kind === 'suspend') return suspendScore(ctx, a.object, w, castScore);
    if (a.kind === 'plot') return plotScore(ctx, a.object, w, castScore);
    return undefined;
  }
  // unlocking a Room's locked door (CR 709.5e, 116.2m): worth what casting that half would be, its "when you unlock this door" included (CR 709.5h), and a
  // little more, as no card is spent
  if (a.type === 'special' && a.kind === 'unlock' && a.object !== undefined && a.door !== undefined && ctx.view.objects[a.object]?.zone === 'battlefield') {
    if (doorDoesNothing(ctx, a.object, a.door)) return 0;
    const n = castScore(a.object, a.door, w);
    return n > 0 ? n + 2 : 0;
  }
  if (a.type === 'activate') return ninjutsuScore(ctx, a.source, a.ability);
  if (a.type === 'cast' && a.method === 'sneak') return sneakScore(ctx, a.card, a.face ?? 0, castScore);
  return undefined;
}

/**
 * Foretell (CR 702.143a): {2} now, the foretell cost on a later turn. Taken in the bot's postcombat main phase, after its other plays (the lowest score),
 * when the mana left after the {2} still casts the card for its foretell cost on the opponent's turn if it is an instant (a counterspell the bot holds up);
 * never when the foretell cost is not less than the mana cost (nothing is saved).
 */
function foretellScore(ctx: Ctx, id: ObjectId, w: Window): number {
  if (w !== 'myMain2') return 0;
  const kw = printedKeyword(ctx, id, 'foretell');
  const cost = (kw as { cost?: { mana?: readonly ManaSymbol[] } } | undefined)?.cost?.mana;
  if (cost === undefined) return 0;
  const later = manaValueOf(cost);
  if (later >= (ctx.chars(id)?.manaValue ?? 0)) return 0;
  const need = isInstantSpeed(ctx, id) ? later : 0;
  return availableMana(ctx, ctx.me) - 2 >= need ? 1 : 0;
}

/**
 * Suspend (CR 702.62a): the card is cast for free once its last time counter is removed. Worth it for a card the bot would cast now (`castScore`) and does
 * not need at once (not a lethal play): with one time counter, when the suspend cost is less than the mana value or the card can't be cast now, ahead of the
 * plain cast; with more counters, only with the mana its other plays leave in the postcombat main phase (the lowest score).
 */
function suspendScore(ctx: Ctx, id: ObjectId, w: Window, castScore: CastScore): number {
  if (w !== 'myMain1' && w !== 'myMain2') return 0;
  const kw = printedKeyword(ctx, id, 'suspend') as { amount?: unknown; cost?: { mana?: readonly ManaSymbol[]; other?: readonly unknown[] } } | undefined;
  const count = typeof kw?.amount === 'number' ? kw.amount : undefined;
  if (kw === undefined || count === undefined || count < 1 || (kw.cost?.other ?? []).length > 0) return 0;
  const now = castScore(id, 0, w === 'myMain1' ? 'myMain2' : w);
  if (now <= 0 || now >= LETHAL) return 0;
  const mv = ctx.chars(id)?.manaValue ?? 0;
  if (count === 1 && manaValueOf(kw.cost?.mana) < mv) return now + 0.5;
  return w === 'myMain2' ? 1 : 0;
}

/**
 * Plot (CR 702.170a): pay the plot cost now, cast the card free as a sorcery on a later turn. In the postcombat main phase: a creature with haste ahead of
 * casting it now (it attacks next turn either way, and next turn's mana stays free); a spell with targets it would not cast now for want of one, with the
 * mana its other plays leave (the lowest score).
 */
function plotScore(ctx: Ctx, id: ObjectId, w: Window, castScore: CastScore): number {
  if (w !== 'myMain2') return 0;
  const d = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  if (!d) return 0;
  const c = faceChars(d, 0);
  const now = castScore(id, 0, w);
  if (now >= LETHAL) return 0;
  if (c.types.includes('Creature') && c.keywords.some((k) => k.keyword === 'haste')) return now > 0 ? now + 0.5 : 0;
  // any other card: a spell the bot reads in full that scores nothing now only for want of a target (cast free once one is there); never a card it
  // would never cast (text resolved by hand)
  if (now > 0 || c.types.some((t) => ['Creature', 'Artifact', 'Enchantment', 'Planeswalker', 'Battle', 'Land'].includes(t))) return 0;
  const ab = spellAbilityOf(d, 0);
  const program = ab && ab.kind !== 'manual' ? programOf(ab) : undefined;
  if (!program || program.targets.length === 0 || summarize(program).manual) return 0;
  return 1;
}

/** "{cost}, Return an unblocked attacker you control to hand" (ninjutsu, CR 702.49a): the return part of an activated ability's cost of a card in the hand. */
function returnsUnblocked(def: Extract<AbilityDef, { kind: 'activated' }>): boolean {
  return (def.cost.other ?? []).some((p) => {
    const r = p as { kind?: string; filter?: { attacking?: boolean; blocked?: boolean } };
    return r.kind === 'returnToHand' && r.filter?.attacking === true && r.filter.blocked === false;
  });
}

/** A creature's power as printed on its card (CR 208.1): the same measure for a Ninja in the hand and an attacker under an effect that changes power. */
function printedPower(ctx: Ctx, id: ObjectId): number {
  const o = ctx.view.objects[id];
  const d = o && !o.faceDown ? ctx.view.defs[o.defId] : undefined;
  return d ? Math.max(0, ptNumbers(faceChars(d, o!.face ?? 0)).power ?? 0) : pt(ctx, id).power;
}

/**
 * Ninjutsu (CR 702.49a-c, commander ninjutsu 702.49d): in the bot's own declare blockers step, a Ninja in the hand (or the command zone) takes the place of
 * the unblocked attacker the cost answer returns (the least valuable one, answers.ts) when the Ninja's printed power is greater, or equal on a better card;
 * never for a copy of itself (that swap would only spend the mana again and again). Later steps are left alone (the attacker's damage is dealt by then).
 */
function ninjutsuScore(ctx: Ctx, source: ObjectId, ability: string): number | undefined {
  const o = ctx.view.objects[source];
  if (o?.zone !== 'hand' && o?.zone !== 'command') return undefined;
  const d = ctx.view.defs[o.defId];
  let act: AbilityDef | undefined;
  try { act = findAbility(ctx.state, source, ability)?.def; } catch { return undefined; }
  if (act?.kind !== 'activated' || !returnsUnblocked(act)) return undefined;
  if (!isMyTurn(ctx) || step(ctx) !== 'declareBlockers' || !d) return 0;
  const unblocked = (ctx.view.combat?.attackers ?? []).filter((x) => x.blockedBy.length === 0 && !(x as { blocked?: boolean }).blocked && ctx.view.objects[x.id]?.controller === ctx.me);
  const back = unblocked.map((x) => x.id).sort((p, q) => value(ctx, p) - value(ctx, q))[0];
  if (back === undefined) return 0;
  const bo = ctx.view.objects[back]!;
  if (!bo.faceDown && ctx.view.defs[bo.defId]?.name === d.name) return 0;
  const power = Math.max(0, ptNumbers(faceChars(d, 0)).power ?? 0);
  const behind = printedPower(ctx, back);
  const bd = !bo.faceDown ? ctx.view.defs[bo.defId] : undefined;
  const backWorth = bd ? cardValue(faceChars(bd, bo.face ?? 0)) : value(ctx, back);
  if (power < behind || (power === behind && cardValue(faceChars(d, 0)) <= backWorth)) return 0;
  return 10 + power - behind;
}

/** The bot's unblocked attacker a cost of "return an unblocked attacker you control to hand" gives back: the least valuable one (answers.ts). */
function returnedAttacker(ctx: Ctx): ObjectId | undefined {
  const unblocked = (ctx.view.combat?.attackers ?? []).filter((x) => x.blockedBy.length === 0 && !(x as { blocked?: boolean }).blocked && ctx.view.objects[x.id]?.controller === ctx.me);
  return unblocked.map((x) => x.id).sort((p, q) => value(ctx, p) - value(ctx, q))[0];
}

/**
 * Sneak (CR 702.190a-b): in the bot's own declare blockers step, the card is cast for its sneak cost by returning an unblocked attacker to the hand. Worth
 * what the card would be in the second main phase, when that is something: a creature (it enters tapped and attacking) when its printed power is at least the
 * returned attacker's, as for ninjutsu; any other spell when the returned attacker is a card (a token would be gone) with power 2 or less (little damage lost).
 */
function sneakScore(ctx: Ctx, id: ObjectId, face: number, castScore: CastScore): number {
  if (!isMyTurn(ctx) || step(ctx) !== 'declareBlockers') return 0;
  const o = ctx.view.objects[id];
  const d = o ? ctx.view.defs[o.defId] : undefined;
  const back = returnedAttacker(ctx);
  if (!d || back === undefined) return 0;
  const now = castScore(id, face, 'myMain2');
  if (now <= 0 || now >= LETHAL) return 0;
  const c = faceChars(d, face);
  const behind = printedPower(ctx, back);
  if (c.types.includes('Creature')) {
    const power = Math.max(0, ptNumbers(c).power ?? 0);
    const bo = ctx.view.objects[back]!;
    if (power < behind || (!bo.faceDown && ctx.view.defs[bo.defId]?.name === d.name)) return 0;
    return now + 1 + power - behind;
  }
  const token = ctx.view.objects[back]?.kind === 'token';
  return token || behind > 2 ? 0 : now + 1;
}

/**
 * "Each player votes for a nonland permanent you don't control. Exile each permanent with the most votes" (Council's Judgment, CR 701.38a): with no object
 * the vote could name, the vote and every instruction that acts on what was voted for do nothing.
 */
export function emptyVote(ctx: Ctx, program: Program): boolean {
  const steps = program?.steps ?? [];
  const vote = steps.find((st) => st.op === 'action' && (st as { action?: string }).action === 'vote');
  if (vote === undefined) return false;
  const v = vote as { subject?: { ref?: string; filter?: Parameters<typeof matches>[2] }; as?: string };
  if (v.subject?.ref !== 'each' || typeof v.as !== 'string') return false;
  const zone = (v.subject.filter as { zone?: unknown } | undefined)?.zone;
  if (zone !== undefined && zone !== 'battlefield') return false; // a vote among cards in another zone: not read here
  const bound = `"ref":"bound","name":${JSON.stringify(v.as)}`;
  if (!steps.every((st) => st === vote || JSON.stringify(st).includes(bound))) return false;
  return !ctx.view.zones.battlefield.some((id) => matches(ctx, id, v.subject!.filter));
}

/**
 * A tempting offer ("Each opponent may create X 1/1 tokens. For each opponent who does, create X 1/1 tokens": Tempt with Vengeance, Tempt with Discovery;
 * CR 608.2d): what an opponent gets by accepting, the caster gets again for each one who accepts, so accepting never gains on the caster and with
 * several acceptors puts the caster ahead of every one of them. The bot, asked as an opponent, declines: false. Undefined for any other offer.
 */
export function temptingOffer(ctx: Ctx): boolean | undefined {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) === ctx.me) return undefined;
  const steps = (programOf(stackAbility(ctx, top))?.steps ?? []) as readonly { op?: string; who?: { ref?: string; who?: string }; as?: string; times?: { q?: string; step?: string } }[];
  const offer = steps.find((st) => st.op === 'may' && st.who?.ref === 'each' && st.who.who === 'opponent' && typeof st.as === 'string');
  if (offer === undefined) return undefined;
  return steps.some((st) => st.op === 'repeat' && st.times?.q === 'resultCount' && st.times.step === offer.as) ? false : undefined;
}
