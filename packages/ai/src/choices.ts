/**
 * Choices whose plain reading would mislead the bot: a search of another player's library for a card the bot gets, a vote on its own permanents, an
 * alternative cost that spends cards while the mana cost is payable, an ability that sacrifices its source to take a turn, a face-down permanent that can
 * be turned face up, and an attack whose tax the bot's spare mana pays.
 */
import type { ChooseObjectsDecision, DeclareAttackersDecision, LegalAction, ManaSymbol, ObjectId, Quantity } from '@openmtg/engine';
import { attackTaxes, faceChars, findAbility, legalActions, manaSources, playerRestricted } from '@openmtg/engine';
import { controller, hand, kw, life, stackTop, type Ctx } from './context';
import { attackIsLethal } from './attack';
import { attackLifeCost, selfAttackLifeCost } from './selfharm';
import { qty } from './intent';
import { incomingDamage } from './source';
import { manaUnits, payable } from './mana';
import { cardValue, isEvasive, neverAttacks, value } from './value';
import type { Window } from './windows';

/** The text of the spell or ability on top of the stack (its own card's text, or its source's). */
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
 * "Search target opponent's library for a creature card and put that card onto the battlefield under your control" (Bribery, Acquire; CR 701.23a): the
 * card found becomes the bot's, so it takes the best ones it may. Undefined for any other search.
 */
export function searchGains(ctx: Ctx, d: ChooseObjectsDecision): ObjectId[] | undefined {
  if (!/^Search .+'s library\b/.test(d.prompt) || d.options.length === 0) return undefined;
  if (!d.options.every((id) => { const o = ctx.view.objects[id]; return o !== undefined && o.owner !== ctx.me; })) return undefined;
  if (!/\bsearch [^.]*\blibrary for\b[^.]*(\.[^.]*)?\b(onto the battlefield under your control|into your hand|you may (play|cast) (it|that card|them|those cards))/i.test(topText(ctx))) return undefined;
  const worth = (id: ObjectId): number => { const c = ctx.chars(id); return c ? cardValue(c) : 0; };
  return [...d.options].sort((a, b) => worth(b) - worth(a)).slice(0, Math.max(d.min, d.max));
}

const VOTE_HARM = /\b(exile|destroy|sacrifice|return [^.]* to (its|their) owners?'? hand|gain control)/i;

/**
 * A vote among permanents that are all the bot's own, where what happens to the ones with the most votes harms them (Council's Judgment cast by an
 * opponent, CR 701.38a): a vote for a permanent that has fewer votes than the leader adds nothing; a vote for a different one that ties adds a second
 * loss. The bot votes for its permanent that already has the most votes, the least valuable among equals; with no votes cast yet, its least valuable one.
 */
export function ownVote(ctx: Ctx, d: ChooseObjectsDecision): ObjectId[] | undefined {
  if (!(d.rules ?? []).includes('CR 701.38a') || !/(?:^|: )[Vv]ote for one of these\b/.test(d.prompt) || d.options.length < 2) return undefined;
  if (!d.options.every((id) => controller(ctx, id) === ctx.me)) return undefined;
  const sentence = topText(ctx).split(/(?<=\.)\s+/).filter((x) => /most votes/i.test(x)).join(' ');
  if (!VOTE_HARM.test(sentence)) return undefined;
  const nameOf = (id: ObjectId): string | undefined => ctx.chars(id)?.name ?? ctx.view.defs[ctx.view.objects[id]?.defId ?? '']?.name;
  // the votes cast so far in this vote: the "<player> votes for <names>." lines since the spell or ability began to resolve
  // (a name with " and " in it, "Borborygmos and Fblthp", is matched whole). Two options of the same name can't be told apart by the log: either one is taken.
  const ballots: string[] = [];
  for (let i = ctx.view.log.length - 1; i >= 0; i--) {
    const m = / votes for (.+)\.$/.exec(ctx.view.log[i]!.text);
    if (!m) break;
    ballots.push(` and ${m[1]!} and `);
  }
  const count = (id: ObjectId): number => { const n = nameOf(id); return n === undefined ? 0 : ballots.reduce((k, b) => k + (b.split(` and ${n} and `).length - 1), 0); };
  const pick = [...d.options].sort((a, b) => count(b) - count(a) || value(ctx, a) - value(ctx, b))[0]!;
  return d.max >= 1 ? [pick] : [];
}

/** The mana the bot can make now: its pool and one activation of each untapped source (a source that sacrifices itself is left out). */
function spareMana(ctx: Ctx, without: ReadonlySet<ObjectId> = new Set()): number {
  let have = ctx.view.players.find((p) => p.id === ctx.me)?.manaPool.length ?? 0;
  try {
    for (const src of manaSources(ctx.state, ctx.me)) {
      if (without.has(src.objectId)) continue;
      const modes = src.modes.filter((m) => !m.sacrifices);
      if (modes.length > 0) have += Math.max(...modes.map((m) => m.units.length));
    }
  } catch { return 0; }
  return have;
}

/** The highest mana value among the spells in the bot's hand that its mana could pay for now (what an attack tax would take mana from). */
function handReserve(ctx: Ctx, have: number): number {
  let n = 0;
  for (const h of hand(ctx, ctx.me)) {
    const c = ctx.chars(h);
    if (!c || c.types.includes('Land') || c.manaValue > have) continue;
    n = Math.max(n, c.manaValue);
  }
  return n;
}

/**
 * CR 508.1h with several opponents: the taxed players each candidate may attack besides its free ones (Propaganda on one player only), and whether a set of
 * such attacks fits the spare mana `taxedAttacks` pays from (every candidate without vigilance counted as tapped, the hand's reserve kept; mana only).
 */
export function taxedFinish(ctx: Ctx, d: DeclareAttackersDecision): { players: Map<ObjectId, string[]>; fits: (attacks: readonly { attacker: ObjectId; defender: string }[]) => boolean } {
  const players = new Map<ObjectId, string[]>();
  for (const c of d.candidates) {
    if (!c.taxed || c.taxedDefenders === undefined || !c.defenders.some((x) => !c.taxedDefenders!.includes(x))) continue;
    players.set(c.id, c.defenders.filter((x) => c.taxedDefenders!.includes(x)));
  }
  const tapped = new Set(d.candidates.map((c) => c.id).filter((id) => !kw(ctx, id, 'vigilance')));
  const have = spareMana(ctx, tapped);
  const budget = have - handReserve(ctx, have);
  const fits = (attacks: readonly { attacker: ObjectId; defender: string }[]): boolean => {
    let mana = 0;
    for (const a of attacks) {
      let pay;
      try { pay = taxPayment(attackTaxes(ctx.state, [a])); } catch { return false; }
      if (pay === null || pay.life > 0) return false;
      mana += pay.mana;
    }
    return mana <= budget;
  };
  return { players, fits };
}

/**
 * CR 508.1h, 508.1i-j: the attacks the bot chose as if no creature had an attack cost, kept as far as its spare mana pays their taxes (Propaganda,
 * Ghostly Prison): mana only, the attackers it taps left out of the payment, and the mana its hand's costliest castable spell needs kept back. The
 * attacks are taken in the order chosen; one whose tax doesn't fit is dropped, and the rest is chosen again among themselves (`rechoose`). Undefined when no chosen attack is taxed or a tax isn't mana alone.
 */
export function taxedAttacks(ctx: Ctx, d: DeclareAttackersDecision, chosen: readonly { attacker: ObjectId; defender: string }[],
  rechoose?: (keep: ReadonlySet<ObjectId>) => readonly { attacker: ObjectId; defender: string }[]): { attacker: ObjectId; defender: string }[] | undefined {
  if (!chosen.some((a) => d.candidates.find((c) => c.id === a.attacker)?.taxed)) return undefined;
  const taxOf = (a: { attacker: ObjectId; defender: string }): { mana: number; life: number } | null => {
    let taxes;
    try { taxes = attackTaxes(ctx.state, [a]); } catch { return null; }
    return taxPayment(taxes);
  };
  const tapped = new Set(chosen.map((a) => a.attacker).filter((id) => !kw(ctx, id, 'vigilance')));
  const have = spareMana(ctx, tapped);
  let budget = have - handReserve(ctx, have);
  // life (a Phyrexian symbol, CR 107.4f) only while the bot stays above 0 (CR 119.4, 704.5a) with the life its attackers' triggers take before combat
  // damage too (Revenge of Ravens, CR 508.1, 603.2; and their own, Caustic Bronco), never when it can't lose life (CR 119.8), and only for an attack that is lethal (below)
  const lifeLeft = playerRestricted(ctx.state, ctx.me, 'cantLoseLife') ? 0 : life(ctx, ctx.me);
  const lifeTaken = (list: readonly { attacker: ObjectId; defender: string }[]): number =>
    list.reduce((n, a) => n + (taxOf(a)?.life ?? 0) + attackLifeCost(ctx, a.defender) + selfAttackLifeCost(ctx, a.attacker), 0);
  let out: { attacker: ObjectId; defender: string }[] = [];
  const byLife = new Set<ObjectId>();
  for (const a of chosen) {
    const tax = taxOf(a);
    if (tax === null) return undefined;
    if (tax.mana > budget) continue;
    if (tax.life > 0) {
      byLife.add(a.attacker);
      if (lifeLeft - lifeTaken([...out, a]) <= 0) { byLife.delete(a.attacker); continue; }
    }
    budget -= tax.mana;
    out.push(a);
  }
  // the life is paid only for a lethal attack (the opponent's gain from the attack triggers counted as much as the bot's loss), and only as much of it as
  // the lethal attack needs (the life-paid attackers it can do without stay home)
  const lethal = (list: readonly { attacker: ObjectId; defender: string }[]): boolean => {
    const at = list.filter((a) => a.defender === ctx.opp);
    return attackIsLethal(ctx, at.map((a) => a.attacker), at.reduce((n, a) => n + attackLifeCost(ctx, a.defender), 0));
  };
  const lifePaid = (list: readonly { attacker: ObjectId }[]): boolean => list.some((a) => byLife.has(a.attacker));
  if (lifePaid(out) && !lethal(out)) out = out.filter((a) => !byLife.has(a.attacker));
  for (const id of [...byLife].reverse()) {
    const fewer = out.filter((a) => a.attacker !== id);
    if (fewer.length < out.length && lethal(fewer)) out = fewer;
  }
  // with attackers left out, the rest is judged again on its own (an attack safe as a group may not be safe smaller); never more than was paid for, and
  // life is still paid only when what is chosen again is lethal
  if (out.length < chosen.length && out.length > 0 && rechoose) {
    const kept = out;
    let again = rechoose(new Set(kept.map((x) => x.attacker))).filter((x) => kept.some((y) => y.attacker === x.attacker && y.defender === x.defender));
    if (lifePaid(again) && !lethal(again)) again = again.filter((a) => !byLife.has(a.attacker));
    return again;
  }
  return out;
}

/**
 * What these attack taxes take (CR 508.1h): the mana symbols' count, and 2 life for each Phyrexian symbol (CR 107.4f; Norn's Annex), paid with life
 * whatever mana the bot has. Null when a tax is not mana alone (a tap, a sacrifice, loyalty) or has a symbol the bot does not count (hybrid, snow, X).
 */
export function taxPayment(taxes: ReturnType<typeof attackTaxes>): { mana: number; life: number } | null {
  let mana = 0;
  let lifePaid = 0;
  for (const t of taxes) {
    const c = t.cost;
    if (c === null || c.tap || c.untap || (c.other ?? []).length > 0 || c.loyalty !== undefined) return null;
    for (const m of c.mana ?? []) {
      if (m.kind === 'generic') mana += m.amount;
      else if (m.kind === 'colored' || m.kind === 'colorless') mana += 1;
      else if (m.kind === 'phyrexian') lifePaid += 2;
      else return null;
    }
  }
  return { mana, life: lifePaid };
}

/** "{T}, Sacrifice ~" with mana and nothing else (Mindslaver): the parts the bot pays for an ability worth more than its source. */
function sacrificeSelfCost(def: Extract<import('@openmtg/engine').AbilityDef, { kind: 'activated' }>): boolean {
  const c = def.cost;
  if (c.untap || c.loyalty !== undefined) return false;
  const other = c.other ?? [];
  return other.some((p) => p.kind === 'sacrifice' && p.self === true) && other.every((p) => p.kind === 'sacrifice' && p.self === true);
}

/**
 * Plays the general scoring gives nothing:
 *  - "You control target player during that player's next turn" (Mindslaver; CR 724.1) at the cost of the source itself: at an opponent's end step, or
 *    in the bot's second main phase with the mana its other plays left (the lowest score) (the target is an opponent, chooseTargets);
 *  - turning a face-down permanent face up (morph, disguise; CR 702.37e, 116.2b) when the face-up permanent is worth more than the 2/2: in the bot's
 *    first main phase (before it attacks), at an opponent's end step, or when it is in combat.
 * Undefined for every other action.
 */
export function extraScore(ctx: Ctx, la: LegalAction, w: Window): number | undefined {
  const a = la.action;
  if (a.type === 'activate') {
    let def;
    try { def = findAbility(ctx.state, a.source, a.ability)?.def; } catch { return undefined; }
    if (def?.kind !== 'activated' || def.isMana || !sacrificeSelfCost(def)) return undefined;
    const steps = def.effect?.steps ?? [];
    if (steps.length !== 1 || steps[0]!.op !== 'controlPlayer' || steps[0]!.during !== 'turn') return undefined;
    // one such turn at a time: not while the bot already will control an opponent's next turn
    if ((ctx.state.playerControl ?? []).some((r) => r.controller === ctx.me && r.during === 'turn' && r.player !== ctx.me)) return undefined;
    return w === 'oppEnd' ? 30 : w === 'myMain2' ? 1 : undefined;
  }
  if (a.type === 'special' && a.kind === 'turnFaceUp') {
    const id = a.object;
    const o = id !== undefined ? ctx.view.objects[id] : undefined;
    const d = o ? ctx.view.defs[o.defId] : undefined;
    if (id === undefined || !o || !d || o.controller !== ctx.me) return undefined;
    // only a morph cost of mana: life, discards and returned lands are left to the player's judgement the bot doesn't make (CR 702.37e, 119.4)
    const kws = d.faces.flatMap((f) => f.abilities).filter((ab) => ab.kind === 'keyword' && ['morph', 'megamorph', 'disguise'].includes(ab.keyword));
    const costs = kws.map((ab) => (ab as { cost?: { other?: readonly unknown[]; tap?: boolean } }).cost);
    if (costs.some((c) => c === undefined || (c.other ?? []).length > 0 || c.tap)) return undefined;
    const up = faceChars(d, o.face ?? 0);
    // an opponent's spell or ability on the stack would kill the 2/2 but not the face-up creature (Lightning Bolt at a face-down Exalted Angel): turning
    // it face up now saves it, whatever the window (CR 116.2b: a special action whenever the bot has priority; damage marked stays, CR 708.8)
    const hit = incomingDamage(ctx, id);
    if (hit > 0 && hit < 1000) {
      const kept = (o.counters['+1/+1'] ?? 0) - (o.counters['-1/-1'] ?? 0) - (o.damage ?? 0);
      const toughness = Number(up.toughness ?? NaN) + (a.via === 'megamorph' ? 1 : 0) + kept;
      if (Number.isFinite(toughness) && toughness > hit && 2 + kept <= hit) return 3 + Math.min(cardValue(up), 20);
    }
    const gain = cardValue(up) - value(ctx, id);
    if (gain <= 0) return undefined;
    const fighting = (ctx.view.combat?.attackers ?? []).some((x) => x.id === id || x.blockedBy.includes(id)) || (ctx.view.combat?.blockers ?? []).some((b) => b.id === id);
    if (w === 'myMain1' || w === 'oppEnd' || fighting) return 3 + Math.min(gain, 20);
    return undefined;
  }
  return undefined;
}

type AltCost = { mana?: readonly ManaSymbol[]; other?: readonly { kind: string; amount?: Quantity }[] };

/** The alternative cost a cast from the hand names (CR 118.9): a keyword's (evoke, dash, ...) or a static "rather than pay this spell's mana cost" one. */
export function handAlternative(ctx: Ctx, la: LegalAction): { method: string; cost: AltCost; mana: readonly ManaSymbol[] } | undefined {
  const a = la.action;
  if (a.type !== 'cast' || a.method === undefined) return undefined;
  const o = ctx.view.objects[a.card];
  if (o?.zone !== 'hand') return undefined; // a normal cast is open from the hand only
  const d = o ? ctx.view.defs[o.defId] : undefined;
  const face = d?.faces[a.face ?? 0];
  if (!face) return undefined;
  const kwCost = face.abilities.find((ab) => ab.kind === 'keyword' && ab.keyword === a.method) as { cost?: AltCost } | undefined;
  const statics = face.abilities.flatMap((ab) => (ab.kind === 'static' ? ab.effects : [])) as { s?: string; name?: string; cost?: AltCost }[];
  const cost = kwCost?.cost ?? statics.find((e) => e.s === 'alternativeCost' && e.name === a.method)?.cost;
  return cost ? { method: a.method, cost, mana: face.manaCost ?? [] } : undefined;
}

/**
 * CR 118.9, 601.2b: a cast for an alternative cost that takes cards or life instead of mana (Force of Will: exile a blue card, pay 1 life) while the
 * mana cost is payable now: the normal cast comes first (a lower score for the same play). So does an evoked one (CR 702.74a: the permanent is
 * sacrificed as it enters) while the mana cost is payable. False for any other cast.
 */
export function costlyAlternative(ctx: Ctx, la: LegalAction): boolean {
  const alt = handAlternative(ctx, la);
  if (!alt) return false;
  const { cost, mana } = alt;
  if (alt.method !== 'evoke' && ((cost.mana ?? []).length > 0 || (cost.other ?? []).length === 0)) return false;
  if (mana.length > 0 && payable(manaUnits(ctx), mana)) return true;
  if (alt.method === 'evoke' || la.action.type !== 'cast') return false;
  // the cards of the hand the cost could take ("exile a blue card from your hand", "discard a card"), by the colors its filter names: one of them that can be cast now
  const takes = (cost.other ?? []).filter((c) => c.kind === 'discard' || (c.kind === 'exileFrom' && (c as { zone?: string }).zone === 'hand')) as { filter?: { colors?: string[] } }[];
  if (takes.length === 0) return false;
  const couldTake = (id: ObjectId): boolean => takes.some((c) => {
    const want = c.filter?.colors;
    return !want || want.length === 0 || (ctx.chars(id)?.colors ?? []).some((x) => want.includes(x));
  });
  const self = la.action.card;
  try {
    return legalActions(ctx.state, ctx.me).some((x) => x.action.type === 'cast' && x.action.method === undefined && x.action.card !== self && ctx.view.objects[x.action.card]?.zone === 'hand' && couldTake(x.action.card));
  } catch {
    return false;
  }
}

/**
 * CR 118.9, 119.4: life paid instead of the mana cost (Snuff Out: "you may pay 4 life rather than pay this spell's mana cost"): the life an alternative
 * cost of no mana asks for, 0 for any other cast.
 */
export function lifeInsteadOfMana(ctx: Ctx, la: LegalAction): number {
  const alt = handAlternative(ctx, la);
  if (!alt || (alt.cost.mana ?? []).length > 0) return 0;
  return (alt.cost.other ?? []).reduce((n, p) => n + (p.kind === 'payLife' && p.amount !== undefined ? qty(p.amount) : 0), 0);
}


/**
 * CR 118.9: the cards of the hand an alternative cost of no mana takes ("exile a blue card from your hand", "discard a card"; Force of Will), 0 for any
 * other cast: what such a cast costs in cards besides the spell itself.
 */
export function cardsInsteadOfMana(ctx: Ctx, la: LegalAction): number {
  const alt = handAlternative(ctx, la);
  if (!alt || alt.method === 'evoke' || (alt.cost.mana ?? []).length > 0) return 0;
  return (alt.cost.other ?? []).reduce((n, c) => {
    const takes = c.kind === 'discard' || (c.kind === 'exileFrom' && (c as { zone?: string }).zone === 'hand');
    const count = (c as { count?: Quantity }).count ?? c.amount;
    return takes ? n + (count !== undefined ? Math.max(1, qty(count)) : 1) : n;
  }, 0);
}

// ---- losses the bot chooses: "unless" payments of another player's effect, its own permanents and cards ---------------------------------------------

type Step = { op?: string; do?: Step[]; else?: Step[]; then?: Step[]; cost?: { other?: { kind: string; count?: unknown; filter?: { notTypes?: string[]; types?: string[] } }[] }; amount?: unknown };

/** "When ~ leaves the battlefield, you lose the game" (Lich's Mastery, Phage-like riders; CR 603.6c, 104.3e). */
export function losesOnLeave(ctx: Ctx, id: ObjectId): boolean {
  return (ctx.chars(id)?.abilities ?? []).some((a) => a.def.kind === 'triggered' && a.def.trigger.on.some((e) => {
    const r = e as unknown as { ev?: string; from?: string; subject?: { self?: boolean } };
    return r.ev === 'zoneChange' && r.from === 'battlefield' && r.subject?.self === true;
  }) && a.def.effect.steps.some((st) => st.op === 'loseGame'));
}

/** The bot can't lose the game (Platinum Angel, Lich's Mastery: "You can't lose the game", CR 104.3). */
function cantLose(ctx: Ctx): boolean {
  return ctx.view.zones.battlefield.some((id) => controller(ctx, id) === ctx.me && /\bYou can't lose the game\b/.test(ctx.view.defs[ctx.view.objects[id]?.defId ?? '']?.faces.map((f) => f.oracleText ?? '').join('\n') ?? ''));
}

/** What losing one of the bot's own objects costs it: a permanent its value and a little more (a land is mana), a card in hand its value, a card in the graveyard little; a permanent whose leaving loses the game, everything. */
function ownLoss(ctx: Ctx, id: ObjectId): number {
  const o = ctx.view.objects[id];
  if (o?.zone === 'battlefield') return losesOnLeave(ctx, id) ? 1000 : value(ctx, id) + 1;
  const c = ctx.chars(id);
  if (o?.zone === 'graveyard') return 0.5;
  return c ? cardValue(c) : 2;
}

const cheapest = (ctx: Ctx, ids: readonly ObjectId[], n: number): number => {
  if (ids.length < n) return Infinity;
  return [...ids].map((id) => ownLoss(ctx, id)).sort((a, b) => a - b).slice(0, n).reduce((s, x) => s + x, 0);
};

/** Losing `n` life: nothing the bot can't afford when it can't lose the game (Lich's Mastery then exiles that many of its cheapest objects), else more as life runs low. */
export function lifeLoss(ctx: Ctx, n: number): number {
  if (n <= 0) return 0;
  const left = (ctx.view.players.find((p) => p.id === ctx.me)?.life ?? 0) - n;
  const mastery = ctx.view.zones.battlefield.find((id) => controller(ctx, id) === ctx.me && /for each 1 life you lost, exile/i.test(ctx.view.defs[ctx.view.objects[id]?.defId ?? '']?.faces[0]?.oracleText ?? ''));
  if (mastery !== undefined) {
    const pool = [...ctx.view.zones.battlefield.filter((id) => controller(ctx, id) === ctx.me), ...hand(ctx, ctx.me), ...(ctx.view.zones.graveyard[ctx.me] ?? [])];
    return cheapest(ctx, pool, n);
  }
  if (left <= 0 && !cantLose(ctx)) return Infinity;
  return n * (left >= 10 ? 0.5 : left >= 5 ? 1 : 2);
}

/** The loss of paying a cost of sacrifices and discards (Infinity for a part the bot can't read). */
function payLoss(ctx: Ctx, cost: NonNullable<Step['cost']>): number {
  let n = 0;
  for (const p of cost.other ?? []) {
    const count = typeof p.count === 'number' ? p.count : 1;
    if (p.kind === 'discard') n += cheapest(ctx, hand(ctx, ctx.me), count);
    else if (p.kind === 'sacrifice') {
      const ids = ctx.view.zones.battlefield.filter((id) => {
        const c = ctx.chars(id);
        return controller(ctx, id) === ctx.me && c && !(p.filter?.notTypes ?? []).some((t) => c.types.includes(t as never)) && (!p.filter?.types || p.filter.types.some((t) => c.types.includes(t as never)));
      });
      n += cheapest(ctx, ids, count);
    } else return Infinity;
  }
  return n;
}

/** What happens when the payment is not made: the next payment offered or the life lost, whichever the bot would choose. */
function elseLoss(ctx: Ctx, steps: readonly Step[] | undefined): number {
  let n = 0;
  for (const st of steps ?? []) {
    if (st.op === 'pay' && st.cost) n += Math.min(payLoss(ctx, st.cost), elseLoss(ctx, st.else));
    else if (st.op === 'loseLife') n += typeof st.amount === 'number' ? lifeLoss(ctx, st.amount) : Infinity;
    else return Infinity;
  }
  return n;
}

function paySteps(steps: readonly Step[] | undefined, out: Step[] = []): Step[] {
  for (const st of steps ?? []) {
    if (st.op === 'pay') out.push(st);
    paySteps(st.do, out); paySteps(st.then, out); paySteps(st.else, out);
  }
  return out;
}

/**
 * "Each opponent loses 3 life unless that player sacrifices a nonland permanent or discards a card" (Torment of Hailfire; CR 118.12, 608.2d): whether
 * the bot makes the payment the decision offers ("Sacrifice 1 permanent?", "Discard 1 card?"), comparing its cheapest way to pay with what happens
 * otherwise. Undefined when the resolving object is the bot's own or the payment isn't one of sacrifices and discards.
 */
export function unlessPay(ctx: Ctx, prompt: string, program: { steps?: readonly unknown[] } | undefined): boolean | undefined {
  const top = stackTop(ctx);
  if (top === null || controller(ctx, top) === ctx.me) return undefined;
  // the prompt may end with the effect's own words in parentheses after the "?" (effects/handlers/pay.ts)
  const kind = /: Sacrifice \d+ [^?]*\?(?: \(.*\))?$/.test(prompt) ? 'sacrifice' : /: Discard \d+ cards?(?: \(for [^)]*\))?\?(?: \(.*\))?$/.test(prompt) ? 'discard' : undefined;
  if (kind === undefined) return undefined;
  const pay = paySteps(program?.steps as Step[] | undefined).find((st) => (st.cost?.other ?? []).length === 1 && st.cost!.other![0]!.kind === kind);
  if (!pay?.cost) return undefined;
  const cost = payLoss(ctx, pay.cost);
  const otherwise = elseLoss(ctx, pay.else);
  if (cost === Infinity && otherwise === Infinity) return undefined;
  return cost < otherwise;
}

/**
 * The bot's own permanents and cards it must give up (sacrifice, exile; Lich's Mastery's "exile a permanent you control or a card from your hand or
 * graveyard"): the cheapest by `ownLoss`, never a permanent whose leaving loses the game while others can be chosen. Undefined unless the choice spans
 * several zones or holds such a permanent (the general rule decides the rest).
 */
export function ownLosses(ctx: Ctx, d: ChooseObjectsDecision, harmful: boolean): ObjectId[] | undefined {
  if (!harmful || d.min < 1 || d.options.length <= d.min) return undefined;
  if (!d.options.every((id) => (controller(ctx, id) ?? ctx.view.objects[id]?.owner) === ctx.me)) return undefined;
  const zones = new Set(d.options.map((id) => ctx.view.objects[id]?.zone));
  if (zones.size < 2 && !d.options.some((id) => losesOnLeave(ctx, id))) return undefined;
  return [...d.options].sort((a, b) => ownLoss(ctx, a) - ownLoss(ctx, b)).slice(0, d.min);
}

/**
 * The Ring tempts the bot (CR 701.54a): every ability of the Ring is about its bearer attacking (CR 701.54c), so the bearer is a creature that can attack,
 * an evasive one (flying, menace, trample) a little ahead, then the most valuable. Undefined for any other choice.
 */
export function ringBearer(ctx: Ctx, d: ChooseObjectsDecision): ObjectId[] | undefined {
  if (!(d.rules ?? []).includes('CR 701.54a') || d.max < 1 || d.options.length === 0 || !d.options.every((id) => controller(ctx, id) === ctx.me)) return undefined;
  const score = (id: ObjectId): number => {
    const c = ctx.chars(id);
    return (neverAttacks(ctx, id) ? -100 : 0) + (c && isEvasive(c) ? 3 : 0) + value(ctx, id);
  };
  return [[...d.options].sort((a, b) => score(b) - score(a))[0]!];
}
