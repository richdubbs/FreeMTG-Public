/**
 * Choices whose prompt alone does not say what is at stake, read from the card text of the object that asks:
 *  - tribute (CR 702.104a-b): the counters the opponent's creature keeps for ever against its "if tribute wasn't paid" effect;
 *  - clash (CR 701.30a): the revealed card stays on top when the bot wants to draw it;
 *  - "put or remove" a counter (CR 608.2d): a counter that hurts the permanent's controller is removed from the bot's own permanent;
 *  - "chooses a creature type" (CR 205.3m, 608.2d): the type the effect spares or returns for the bot;
 *  - "chooses a card name, then reveals the top card of their library" (CR 201.3): a name the bot's own library is likely to show.
 */
import { faceChars, type ChooseNameDecision, type CostDef, type ObjectFilter, type ObjectId, type ObjRef, type Quantity } from '@openmtg/engine';
import { availableMana, battlefield, controller, creatures, hand, kw, life, pt, stackTop, type Ctx } from './context';
import { survives } from './life';
import { chosenTargets, stackAbility, stackSummary } from './source';
import { estimatePool, matches } from './targets';
import { matchesFor } from './stakes';
import { keepValue } from './hand';
import { extraCostMana } from './own';
import { cardValue, value } from './value';

const NUMBER_WORDS: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const amount = (w: string | undefined): number => (w === undefined ? 1 : NUMBER_WORDS[w.toLowerCase()] ?? (Number(w) || 1));

/** The Oracle text of a card the game knows by name. */
function textNamed(ctx: Ctx, name: string | undefined): string {
  if (name === undefined) return '';
  const def = Object.values(ctx.view.defs).find((d) => d?.name === name);
  return def ? def.faces.map((f) => f.oracleText ?? '').join('\n') : '';
}

/** The Oracle text of the object on top of the stack (the resolving spell, or the source of the resolving ability). */
function topText(ctx: Ctx): string {
  const top = stackTop(ctx);
  const o = top !== null ? ctx.view.objects[top] : undefined;
  if (!o) return '';
  const own = ctx.view.defs[o.defId]?.faces[o.stack?.face ?? 0]?.oracleText;
  if (own) return own;
  const src = o.stack?.sourceId !== undefined ? ctx.view.objects[o.stack.sourceId] : undefined;
  return src ? ctx.view.defs[src.defId]?.faces.map((f) => f.oracleText ?? '').join('\n') ?? '' : '';
}

/**
 * Tribute N (CR 702.104a-b): the bot, an opponent of the creature's controller, pays only when the "if tribute wasn't paid" effect would cost it more
 * than N +1/+1 counters that the creature keeps. The effect is read from its sentence: life gained, haste or a bonus until end of turn are worth little;
 * cards, damage to the bot, a fight, a destruction or a sacrifice are weighed by what they take. An effect it can't read is paid for, as before.
 */
export function payTribute(ctx: Ctx, prompt: string): boolean {
  const m = /^Tribute (\d+): have (.+) enter with \d+ \+1\/\+1 counters? on it\?(?: If you don't: [^]*)?$/.exec(prompt);
  if (m === null) return true;
  const n = Number(m[1]);
  const sentence = /if tribute wasn't paid,([^]*?)(?:\n|$)/i.exec(textNamed(ctx, m[2]))?.[1] ?? '';
  if (sentence === '') return true;
  const best = Math.max(0, ...creatures(ctx, ctx.me).map((id) => value(ctx, id)));
  let cost = 0;
  let read = false;
  const gain = /\bgains? (\w+) life\b/i.exec(sentence);
  if (gain) { cost += amount(gain[1]) * 0.3; read = true; }
  if (/\b(haste|until end of turn)\b/i.test(sentence)) { cost += 1; read = true; }
  const draw = /\bdraws? (a|an|one|two|three|four|five|\d+) cards?\b/i.exec(sentence);
  if (draw) { cost += amount(draw[1]) * 3; read = true; }
  // damage to the bot itself: never a tribute refused that it would not survive (CR 704.5a)
  const dmg = /\bdeals? (\w+) damage to ([^.]*)/i.exec(sentence);
  if (dmg) {
    const hit = amount(dmg[1]);
    read = true;
    if (/\b(you|each opponent|target opponent|target player|each player|any target)\b/i.test(dmg[2]!)) {
      if (!survives(ctx, hit)) return true;
      cost += hit * 0.6;
    } else if (/\bcreature/i.test(dmg[2]!)) cost += best;
  }
  // a sacrifice of the bot's choice costs its least creature; a fight, destruction or exile its best
  const worst = Math.min(...creatures(ctx, ctx.me).map((id) => value(ctx, id)), Infinity);
  if (/\bsacrifices?\b/i.test(sentence)) { cost += /\bof (their|his or her) choice\b|\b(opponent|player) sacrifices\b/i.test(sentence) ? (worst === Infinity ? 0 : worst) : best; read = true; }
  if (/\b(fight|destroy|exile|return target)\b/i.test(sentence)) { cost += best; read = true; }
  if (/\bdiscards?\b/i.test(sentence)) { cost += 3; read = true; }
  const tokens = /\bcreates? (a|an|one|two|three|four|five|\d+)\b[^.]*\btokens?\b/i.exec(sentence);
  if (tokens) { cost += amount(tokens[1]) * 2; read = true; }
  if (!read) return true;
  return cost > n * 2.5; // a +1/+1 counter: 1.5 for power, 1 for toughness (value.ts)
}

/** Clash (CR 701.30a): the bot puts its revealed card on the bottom unless it is a card it wants to draw (keepValue: a land it needs, a spell it can cast soon). */
export function clashBottom(ctx: Ctx, prompt: string): boolean {
  const name = /^Clash(?:\s*\(.*\))?: put (.+) on the bottom of your library\?$/.exec(prompt)?.[1];
  const top = (ctx.view.zones.library[ctx.me] ?? [])[0];
  const lands = battlefield(ctx, ctx.me, 'Land').length;
  if (top !== undefined && ctx.chars(top) && (name === undefined || ctx.chars(top)!.name === name)) return keepValue(ctx, top, lands) < 3;
  const def = Object.values(ctx.view.defs).find((d) => d?.name === name);
  if (!def) return true;
  const face = faceChars(def, 0);
  if (face.types.includes('Land')) return lands >= 5;
  return face.manaValue > lands + 1;
}

/**
 * "You may shuffle" of the bot's own library (CR 701.24a; Ponder): when the bot knows its top card (it put it back there, CR 401.4), it shuffles only when
 * that card is not one it wants to draw (keepValue, as for clash). Undefined when it does not know its top card.
 */
export function shuffleOwnLibrary(ctx: Ctx): boolean | undefined {
  const top = (ctx.view.zones.library[ctx.me] ?? [])[0];
  if (top === undefined || !ctx.chars(top)) return undefined;
  return keepValue(ctx, top, battlefield(ctx, ctx.me, 'Land').length) < 3;
}

/**
 * "Put a counter on this ... or remove one from it" (CR 608.2d; Jinxed Choker): a counter that makes the permanent deal damage to its controller, or
 * makes them lose life, is removed from the bot's own permanent and put on an opponent's. Undefined when the options or the text are not such a choice.
 */
export function putOrRemove(ctx: Ctx, options: readonly { id: string; label: string; disabled?: string }[]): string | undefined {
  const put = options.find((o) => !o.disabled && /^put\b/i.test(o.label));
  const remove = options.find((o) => !o.disabled && /^remove\b/i.test(o.label));
  if (!put || !remove) return undefined;
  const top = stackTop(ctx);
  const src = top !== null ? ctx.view.objects[top]?.stack?.sourceId : undefined;
  if (src === undefined || !ctx.view.objects[src]) return undefined;
  const text = topText(ctx);
  if (!/\b(deals damage to you|you lose life) equal to the number of \w+ counters on (it|this)/i.test(text)) return undefined;
  return controller(ctx, src) === ctx.me ? remove.id : put.id;
}

/**
 * "Chooses a creature type" for an effect that spares the chosen type ("Destroy all creatures that aren't of a type chosen this way", Harsh Mercy; "gain
 * control of target creature that isn't of the chosen type", Callous Oppressor) or returns it from a graveyard (Patriarch's Bidding, Grave Sifter): each
 * type weighed by the value of the bot's creatures it covers there. Undefined for any other choice of creature type (the bot's own lords and tribal cards).
 */
export function creatureTypeFor(ctx: Ctx, d: ChooseNameDecision): string | undefined {
  if (d.what !== 'creatureType') return undefined;
  const text = `${topText(ctx)}\n${textNamed(ctx, /^(?:As )?(.+?)(?: enters|: )/.exec(d.prompt)?.[1])}`;
  let pool: ObjectId[];
  if (/\b(aren't|isn't|not) of (a|the) (creature )?type chosen\b|\b(aren't|isn't|not) of the chosen (creature )?type\b/i.test(text)) pool = creatures(ctx, ctx.me);
  else if (/\bof (a|the|that) (creature )?type[^.]*\bfrom (their|your) graveyard\b|\bof that type from (their|your) graveyard\b/i.test(text)) {
    pool = (ctx.view.zones.graveyard[ctx.me] ?? []).filter((id) => ctx.chars(id)?.types.includes('Creature'));
  } else if (/\b(destroy|exile) all creatures of (that|the chosen) (creature )?type (that player|target player|target opponent) controls\b/i.test(text)) {
    // CR 608.2d (Tsabo's Decree): the type that takes most from the player its target names, the creatures that player controls
    const top = stackTop(ctx);
    const aimed = top === null ? [] : (ctx.view.objects[top]?.stack?.targets ?? []).flat().flatMap((t) => (t.kind === 'player' && t.id !== ctx.me ? [t.id] : []));
    pool = (aimed.length > 0 ? aimed : ctx.opps).flatMap((p) => creatures(ctx, p));
  } else return undefined;
  const tally = new Map<string, number>();
  for (const id of pool) {
    const c = ctx.chars(id);
    if (!c) continue;
    const v = ctx.view.objects[id]?.zone === 'battlefield' ? value(ctx, id) : cardValue(c);
    for (const t of c.subtypes) if (!d.options || d.options.includes(t)) tally.set(t, (tally.get(t) ?? 0) + v);
  }
  return [...tally].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
}

/**
 * "Chooses a card name, then reveals the top card of their library. If that card has the chosen name ..." (Vexing Arcanix, Petra Sphinx; CR 201.3): the
 * bot names for its own library, whose order it does not know: the card it owns most copies of among those it has seen, a basic land counting three
 * times (decks hold many). Undefined for any other card name.
 */
export function ownTopName(ctx: Ctx, d: ChooseNameDecision): string | undefined {
  if (d.what !== 'cardName') return undefined;
  if (!/\bcard name, then reveals? the top card of (their|his or her|your) library\b/i.test(topText(ctx))) return undefined;
  const tally = new Map<string, number>();
  for (const o of Object.values(ctx.view.objects)) {
    if (o.owner !== ctx.me || o.kind !== 'card' || o.zone === 'library') continue;
    const c = ctx.chars(o.id);
    if (!c) continue;
    const basic = c.types.includes('Land') && ((c as { supertypes?: readonly string[] }).supertypes ?? []).includes('Basic');
    // CR 201.4b, 709.4a: a split card (or a Room) is named by one of its names, never both together
    for (const name of c.names.length > 0 ? c.names : [c.name]) if (!d.options || d.options.includes(name)) tally.set(name, (tally.get(name) ?? 0) + (basic ? 3 : 1));
  }
  return [...tally].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0];
}

/**
 * "Activated abilities of sources with the chosen name can't be activated unless they're mana abilities" (Pithing Needle, Sorcerous Spyglass; CR 201.3,
 * 602.5, 605.1a): the name of the opponents' best permanent with an activated ability that is not a mana ability (a planeswalker's loyalty abilities
 * count, CR 606), less what the same name would cost the bot's own permanents. Undefined when no such opponent's card is seen, or for any other card name.
 */
export function stopperName(ctx: Ctx, d: ChooseNameDecision): string | undefined {
  if (d.what !== 'cardName') return undefined;
  const text = `${topText(ctx)}\n${textNamed(ctx, /^(?:As )?(.+?)(?: enters|: )/.exec(d.prompt)?.[1])}`;
  if (!/\bactivated abilities of sources with the chosen name can't be activated\b/i.test(text)) return undefined;
  const exceptMana = /\bunless they're mana abilities\b/i.test(text);
  const tally = new Map<string, number>();
  for (const o of Object.values(ctx.view.objects)) {
    if (o.kind !== 'card' || (o.zone !== 'battlefield' && o.zone !== 'hand' && o.zone !== 'graveyard')) continue;
    const c = ctx.chars(o.id);
    if (!c || !c.abilities.some((a) => a.def.kind === 'activated' && !(exceptMana && a.def.isMana))) continue;
    const onField = o.zone === 'battlefield';
    const w = (onField ? value(ctx, o.id) : cardValue(c) * 0.5) * (controller(ctx, o.id) === ctx.me ? -1 : 1);
    for (const name of c.names.length > 0 ? c.names : [c.name]) if (!d.options || d.options.includes(name)) tally.set(name, (tally.get(name) ?? 0) + w);
  }
  const best = [...tally].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return best && best[1] > 0 ? best[0] : undefined;
}

/**
 * "Target creature of an opponent's choice" that fights (CR 701.14a; Arena): the bot chooses which of its own creatures fights the creature already
 * chosen for the other side of another player's ability. Each deals damage equal to its power to the other at once (no first strike in a fight): the
 * creature whose fight is best for the bot, what it kills less what it loses. Undefined when the other fighter is not known or a candidate isn't the bot's.
 */
export function ownFighter(ctx: Ctx, candidates: readonly ObjectId[], targetText: string): ObjectId | undefined {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) === ctx.me || candidates.length === 0 || !candidates.every((id) => controller(ctx, id) === ctx.me)) return undefined;
  const uses = stackSummary(ctx, top).uses;
  if (!uses.some((u) => u.kind === 'fight' && u.spec.text === targetText)) return undefined;
  const others = uses.filter((u) => u.kind === 'fight' && u.spec.text !== targetText);
  const chosen = others.flatMap((u) => chosenTargets(ctx, top, u.spec.id)).flatMap((t) => (t.kind === 'object' && ctx.view.objects[t.id] !== undefined ? [t.id] : []));
  // the other side is announced first but not yet on the stack: each creature of the ability's controller that fits it (estimatePool), weighed alike
  const caster = controller(ctx, top);
  const foes = chosen.length > 0 ? chosen : caster === null ? [] : others.flatMap((u) => estimatePool({ ...ctx, me: caster }, u.spec, top).objects).filter((id) => controller(ctx, id) === caster && creatures(ctx, caster!).includes(id));
  if (foes.length === 0) return undefined;
  const kills = (src: ObjectId, dst: ObjectId): boolean => {
    if (kw(ctx, dst, 'indestructible')) return false;
    const p = pt(ctx, src).power;
    return p > 0 && (kw(ctx, src, 'deathtouch') || p >= pt(ctx, dst).toughness - (ctx.view.objects[dst]?.damage ?? 0));
  };
  const worth = (id: ObjectId): number => foes.reduce((n, foe) => n + (kills(id, foe) ? value(ctx, foe) : 0) - (kills(foe, id) ? value(ctx, id) : 0), 0);
  return [...candidates].sort((a, b) => worth(b) - worth(a) || value(ctx, a) - value(ctx, b))[0];
}

/**
 * "Search target player's library for up to three cards, exile them" (Sadistic Sacrament, Jester's Cap; CR 701.19a): the bot searching another player's
 * library for cards that are then exiled or put into a graveyard takes as many as it may, the most valuable first. Undefined for any other search.
 */
export function searchTakes(ctx: Ctx, d: { prompt: string; options: readonly ObjectId[]; max: number }): ObjectId[] | undefined {
  if (!/^Search .+'s library\b/.test(d.prompt) || d.options.length === 0 || !d.options.every((id) => { const o = ctx.view.objects[id]; return o !== undefined && o.owner !== ctx.me; })) return undefined;
  if (!/\bsearch [^.]*\blibrary for [^.]*\b(exile (them|those cards|it)|and exile them|put (them|those cards|it) into (its|their) owner'?s'? graveyards?)/i.test(topText(ctx))) return undefined;
  const worth = (id: ObjectId): number => { const c = ctx.chars(id); return c ? cardValue(c) : 0; };
  return [...d.options].sort((a, b) => worth(b) - worth(a)).slice(0, d.max);
}

/**
 * The number of objects "each <filter>" names, from the bot's seat ("the number of Swamps you control", "creature cards in your graveyard"): the
 * permanents on the battlefield, or the cards of one graveyard, that match. Undefined for any other set (the reader then counts 1).
 */
export function countOf(ctx: Ctx, of: ObjRef): number | undefined {
  if (of.ref !== 'each' || !('filter' in of) || of.filter === undefined) return undefined;
  const f = of.filter;
  const zones: readonly unknown[] = f.zone === undefined ? ['battlefield'] : Array.isArray(f.zone) ? f.zone : [f.zone];
  if (zones.length !== 1) return undefined;
  const zone = zones[0];
  if (zone === 'battlefield') return ctx.view.zones.battlefield.filter((id) => !ctx.view.objects[id]?.phasedOut && matches(ctx, id, f)).length;
  if (zone === 'graveyard' && f.owner === 'you') return (ctx.view.zones.graveyard[ctx.me] ?? []).filter((id) => matches(ctx, id, { ...f, owner: undefined })).length;
  return undefined;
}

/**
 * "Your life total becomes N", "each player's life total becomes the number of creatures they control" (CR 119.5): what the new life totals are worth to the
 * bot, its own change against the opponents' (0.3 a life, as life gained is weighed). `'loses'` when its own total becomes 0 or less (CR 704.5a), `'wins'`
 * when every opponent's does; 0 for a number it can't read.
 */
export function lifeSetsNet(ctx: Ctx, sets: readonly { who: 'you' | 'each'; value: Quantity }[]): number | 'loses' | 'wins' {
  let net = 0;
  const players = ctx.view.players.filter((p) => !p.hasLost).map((p) => p.id);
  for (const set of sets) {
    const whom = set.who === 'you' ? [ctx.me] : players;
    const after = new Map<string, number>();
    for (const p of whom) {
      const v = setValue(ctx, set.value, p);
      if (v !== undefined) after.set(p, v);
    }
    if ((after.get(ctx.me) ?? 1) <= 0) return 'loses';
    const opps = ctx.opps.filter((p) => after.has(p));
    if (opps.length > 0 && opps.length === ctx.opps.length && opps.every((p) => after.get(p)! <= 0)) return 'wins';
    for (const [p, v] of after) {
      const delta = v - life(ctx, p);
      net += p === ctx.me ? delta * 0.3 : (-delta * 0.3) / Math.max(1, ctx.opps.length);
    }
  }
  return net;
}

/** The number a life total becomes for player `p`: a plain number, or a count of permanents "they control" (the iterated player) or the bot controls. */
function setValue(ctx: Ctx, q: Quantity, p: string): number | undefined {
  if (typeof q === 'number') return q;
  if (typeof q !== 'object' || q.q !== 'count') return undefined;
  const of = q.of as { ref?: string; filter?: ObjectFilter };
  if (of.ref !== 'each' || of.filter === undefined) return undefined;
  const whose = of.filter.controller as unknown;
  if (typeof whose === 'object' && whose !== null && (whose as { ref?: string }).ref === 'iterating') {
    const { controller: _c, ...rest } = of.filter;
    return ctx.view.zones.battlefield.filter((id) => controller(ctx, id) === p && matches(ctx, id, rest)).length;
  }
  return p === ctx.me ? countOf(ctx, q.of) : undefined;
}

/**
 * A ward-like trigger that is not the keyword (Frost Titan: "Whenever this creature becomes the target of a spell or ability an opponent controls, counter
 * that spell or ability unless its controller pays {2}", CR 603.2): the cost to pay, read as a ward cost.
 */
function targetTaxes(ctx: Ctx, id: ObjectId): { cost?: CostDef }[] {
  const out: { cost?: CostDef }[] = [];
  for (const { def: ab, origin } of ctx.chars(id)?.abilities ?? []) {
    if (ab.kind !== 'triggered' || origin === 'keyword') continue; // the trigger ward itself stands for (CR 702.21a) is counted from the keyword
    const on = (ab as { trigger?: { on?: { ev?: string; what?: string; object?: { self?: boolean } }[] } }).trigger?.on ?? [];
    if (!on.some((e) => e.ev === 'becomes' && e.what === 'targeted' && e.object?.self === true)) continue;
    const steps = (ab as { effect?: { steps?: { op?: string; cost?: CostDef; else?: { op?: string }[] }[] } }).effect?.steps ?? [];
    const pay = steps.find((st) => st.op === 'pay' && st.else?.some((e) => e.op === 'counter'));
    if (pay?.cost) out.push({ cost: pay.cost });
  }
  return out;
}

/**
 * "Whenever this creature becomes the target of a spell or ability for the first time each turn, counter that spell or ability" (Glyph Keeper, the ability
 * Kira, Great Glass-Spinner gives, CR 603.2): a permanent with such a trigger that nothing has targeted yet this turn (the public history, CR 400.2) counters
 * the next spell or ability aimed at it, whoever controls either.
 */
function firstTargetCounters(ctx: Ctx, id: ObjectId): boolean {
  for (const { def: ab } of ctx.chars(id)?.abilities ?? []) {
    if (ab.kind !== 'triggered') continue;
    const trig = ab.trigger as { first?: string; on?: { ev?: string; what?: string; object?: { self?: boolean }; by?: unknown }[] };
    if (trig.first !== 'turn' || !(trig.on ?? []).some((e) => e.ev === 'becomes' && e.what === 'targeted' && e.object?.self === true && e.by === undefined)) continue;
    const steps = (ab as { effect?: { steps?: { op?: string }[] } }).effect?.steps ?? [];
    if (!steps.some((st) => st.op === 'counter')) continue;
    const turn = ctx.view.turn.number;
    return !(ctx.view.history ?? []).some((h) => h.turn === turn && h.ev === 'becomes' && h.subject === id && h.facts['what'] === 'targeted');
  }
  return false;
}

/** The source is an activated ability (on the stack, or the activation being weighed): using it to take a "first time each turn" counter costs no card. */
function activatedSource(ctx: Ctx, sourceId: ObjectId | null): boolean {
  const src = sourceId !== null ? ctx.view.objects[sourceId] : undefined;
  if (src === undefined) return false;
  return src.stack?.kind === 'activated' || (src.zone === 'battlefield' && ctx.spend !== undefined && ctx.spend.card === undefined);
}

/**
 * Ward (CR 702.21a): a permanent of another player that the bot's spell or ability would target, whose ward cost the bot can't pay once the spell is
 * paid for: mana beyond what is left after the spell's own mana value (a spell in hand or being cast), or life it would not survive. Such a target only
 * gets the spell countered. A life cost the reader can't count ("life equal to its power", Phyrexian Fleshgorger) is taken as the permanent's power.
 */
export function wardBlocks(ctx: Ctx, id: ObjectId, sourceId: ObjectId | null): boolean {
  if (firstTargetCounters(ctx, id) && !activatedSource(ctx, sourceId)) return true;
  if (controller(ctx, id) === ctx.me) return false;
  const wards: { cost?: CostDef }[] = [...(ctx.chars(id)?.keywords ?? []).filter((k) => k.keyword === 'ward'), ...targetTaxes(ctx, id)];
  const tax = targetTax(ctx, id, sourceId);
  if (wards.length === 0 && tax === 0) return false;
  const manaOf = (ms: readonly { kind: string; amount?: number }[] | undefined): number =>
    (ms ?? []).reduce((n, m) => n + (m.kind === 'generic' ? m.amount ?? 0 : m.kind === 'variable' ? 0 : 1), 0);
  let mana = 0;
  let lifeCost = 0;
  let discard = 0;
  const sacrifices: { filter?: ObjectFilter; count: number }[] = [];
  for (const k of wards) {
    const cost = k.cost;
    mana += manaOf(cost?.mana);
    for (const p of cost?.other ?? []) {
      if (p.kind === 'payLife') lifeCost += typeof p.amount === 'number' ? p.amount : pt(ctx, id).power;
      const n = (p as { count?: unknown }).count;
      if (p.kind === 'discard') discard += typeof n === 'number' ? n : 1;
      if (p.kind === 'sacrifice') sacrifices.push({ filter: (p as { filter?: ObjectFilter }).filter, count: typeof n === 'number' ? n : 1 });
    }
  }
  // a target tax weighed while the bot plans a cast (no source named): the card being weighed (plays.ts#scoreCast) is that source
  if (sourceId === null && tax > 0) sourceId = ctx.casting ?? null;
  const src = sourceId !== null ? ctx.view.objects[sourceId] : undefined;
  // "Ward—Discard a card" with no other card in hand once the spell is cast, "Ward—Sacrifice a creature" with too few to sacrifice (CR 702.21a, 118.3)
  if (discard > 0 && (ctx.view.zones.hand[ctx.me] ?? []).filter((x) => x !== sourceId).length < discard) return true;
  for (const sac of sacrifices) {
    if (battlefield(ctx, ctx.me).filter((x) => x !== sourceId && matches(ctx, x, sac.filter)).length < sac.count) return true;
  }
  // the mana the spell or ability itself still takes: a spell's mana value; an activated ability's mana cost, unpaid while its targets are chosen
  // (CR 601.2c, 601.2h, 602.2b), or the cost of the activation being weighed (ctx.spend)
  const spent = src === undefined ? 0
    : (src.zone === 'hand' || src.zone === 'stack') && (src.stack === undefined || src.stack.kind === 'spell') ? (ctx.chars(sourceId!)?.manaValue ?? 0) + spellExtraMana(ctx, sourceId!, tax)
    : src.stack?.kind === 'activated' ? manaOf((stackAbility(ctx, sourceId!) as { cost?: CostDef } | undefined)?.cost?.mana)
    : src.zone !== 'stack' && ctx.spend !== undefined && ctx.spend.card === undefined ? manaOf(ctx.spend.cost) : 0;
  if (mana + tax > 0 && availableMana(ctx, ctx.me) - spent < mana + tax) return true;
  return lifeCost > 0 && !survives(ctx, lifeCost);
}

/**
 * CR 601.2c, 601.2f, 602.2b: the generic mana an opponent's permanent adds to the bot's spell or ability for choosing `id` as its target ("Spells your
 * opponents cast that target a Merfolk you control cost {2} more to cast", Kopala, Warden of Waves; "Spells your opponents cast that target ~ cost {2} more").
 * The targets are chosen before the total cost, so a cast that can't pay it is only started to be taken back (CR 734.1).
 */
export function targetTax(ctx: Ctx, id: ObjectId, sourceId: ObjectId | null): number {
  const sid = sourceId ?? ctx.casting ?? null;
  const src = sid !== null ? ctx.view.objects[sid] : undefined;
  if (src === undefined) return 0;
  const spell = (src.zone === 'hand' || src.zone === 'stack') && (src.stack === undefined || src.stack.kind === 'spell');
  const ability = !spell && (src.stack?.kind === 'activated' || (src.zone === 'battlefield' && ctx.spend !== undefined && ctx.spend.card === undefined));
  if (!spell && !ability) return 0;
  const onBattlefield = ctx.view.objects[id]?.zone === 'battlefield';
  let n = 0;
  for (const p of Object.values(ctx.view.objects)) {
    if (p.zone !== 'battlefield') continue;
    const owner = controller(ctx, p.id);
    if (owner === null || owner === ctx.me) continue;
    for (const a of ctx.chars(p.id)?.abilities ?? []) {
      if (a.def.kind !== 'static') continue;
      for (const e of a.def.effects as readonly { s?: string; applies?: CostModApplies; change?: { kind?: string; mana?: readonly { kind: string; amount?: number }[]; times?: unknown } }[]) {
        if (e.s !== 'costMod' || e.change?.kind !== 'increase' || e.applies === undefined) continue;
        if (e.applies.caster !== 'opponent' && e.applies.caster !== 'any') continue;
        const t = spell ? e.applies.spells?.targets : undefined;
        const filter = t?.ref === 'each' ? t.filter : ability && e.applies.abilities !== undefined ? targetCountFilter(e.change.times) : undefined;
        const hit = t?.ref === 'self' ? p.id === id : filter !== undefined && onBattlefield && matchesFor(ctx, id, filter, owner);
        if (!hit) continue;
        n += (e.change.mana ?? []).reduce((k, m) => k + (m.kind === 'generic' ? m.amount ?? 0 : m.kind === 'variable' ? 0 : 1), 0);
      }
    }
  }
  return n;
}

/**
 * The mana the additional costs of the bot's spell add (own.ts#extraCostMana), read from the face being cast, with `tax` more to pay for its target: a
 * choice of "discard a card or pay {5}" goes to the discard when the {5} and the tax don't both fit.
 */
function spellExtraMana(ctx: Ctx, id: ObjectId, tax: number): number {
  const o = ctx.view.objects[id];
  const face = ctx.view.defs[o?.defId ?? '']?.faces[o?.stack?.face ?? 0];
  if (!face) return 0;
  const before = ctx.casting;
  ctx.casting = id; // the card being cast is not a card to discard for its own cost
  try { return extraCostMana(ctx, face.abilities, (ctx.chars(id)?.manaValue ?? 0) + tax); } finally { ctx.casting = before; }
}

/** The most any opponent's permanent would add to the bot's spell for being its target (targetTax): the mana an additional-cost choice must leave for it. */
export function largestTargetTax(ctx: Ctx, sourceId: ObjectId): number {
  let most = 0;
  for (const o of Object.values(ctx.view.objects)) if (o.zone === 'battlefield' && controller(ctx, o.id) !== ctx.me) most = Math.max(most, targetTax(ctx, o.id, sourceId));
  return most;
}

interface CostModApplies { caster?: unknown; spells?: { targets?: { ref?: string; filter?: ObjectFilter } }; abilities?: unknown }

/** The filter of a `spellTargetCount` in a modifier's "times" ("that target a Merfolk you control": once when one of the targets matches). */
function targetCountFilter(q: unknown): ObjectFilter | undefined {
  if (q === null || typeof q !== 'object') return undefined;
  const o = q as { q?: string; filter?: ObjectFilter; args?: unknown[] };
  if (o.q === 'spellTargetCount') return o.filter;
  for (const x of o.args ?? []) { const f = targetCountFilter(x); if (f !== undefined) return f; }
  return undefined;
}
