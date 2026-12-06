/**
 * The priority decision (CR 117): the best-scoring action among `legalActions`, or pass. Every listed action is accepted by the engine (ARCHITECTURE.md,
 * "legal actions"), so the bot never tries an illegal play. If the bot cancelled its last attempts (a target or payment turned out worse than estimated,
 * CR 734.1), the state is back where it was and the bot moves on to its next preference instead of trying the same thing again.
 */
import { decidingPlayer, hasKeyword, isByHandKind, legalActions, type Action, type Chars, type LegalAction, type ManaSymbol } from '@openmtg/engine';
import { availableMana, controller, hand, kw, multi, stackTop, tieKey, type Ctx, costChange, isMyTurn } from './context';
import { manaUnits, payable } from './mana';
import { programOf, summarize } from './intent';
import { activatedDef, manaOutletUseful, scoreAction } from './plays';
import { spellAbilityOf } from './source';
import { ownTriggerTakesSource } from './rescue';
import { windowOf, isMain } from './windows';
import { cannotWinLoop } from './answers';

export interface Scored { action: Action; label: string; score: number }

export function rankedPlays(ctx: Ctx): Scored[] {
  const w = windowOf(ctx);
  // The bot's own spell or ability is on top: let it resolve (CR 117.4), unless it can copy it (Twincast on its own spell, CR 707.10; targets.ts#copyGain).
  const top = stackTop(ctx);
  const own = top !== null && controller(ctx, top) === ctx.me;
  const out: (Scored & { tie: number })[] = [];
  // std-control-3 (CR 724.5): a bot that controls the player with priority is asked for that player's actions (they name `ctx.me`, the player who acts)
  for (const la of legalActions(ctx.state, decidingPlayer(ctx.decision))) {
    // MRE: the by-hand tools for manual triggered and static abilities are never used: the computer resolves nothing by hand (C6 gap 8), and an action it
    // could take at every priority would keep the game from moving on.
    if (la.kind === 'pass' || (la.isMana && !manaOutletUseful(ctx, la)) || isByHandKind(la.kind)) continue;
    // ... or a sacrifice outlet takes the permanent its own trigger is about to sacrifice (Ball Lightning at the end step: rescue.ts#ownTriggerTakesSource)
    if (own && !copiesSpells(ctx, la) && !(la.action.type === 'activate' && ownTriggerTakesSource(ctx))) continue;
    const score = scoreAction(ctx, la, w);
    if (score > 0) out.push({ action: la.action, label: la.label, score, tie: tieKey(ctx, JSON.stringify(la.action)) });
  }
  // Equally good plays (two copies of a card) are ordered by the seed; the order survives a cancel, so the planner skips the same plays.
  const sorted = out.sort((a, b) => b.score - a.score || a.tie - b.tie).map(({ action, label, score }) => ({ action, label, score }));
  const ranked = isMain(w) ? curveFirst(ctx, sorted) : sorted;
  return w === 'myMain1' || w === 'myMain2' ? baitFirst(ctx, ranked) : ranked;
}

/** Above this the top play is urgent (a win, a play that saves the bot): never put behind a cheaper one. */
const CURVE_URGENT = 300;
const PLAIN: readonly ManaSymbol['kind'][] = ['generic', 'colored', 'colorless', 'hybrid'];

/**
 * In its own main phase with an empty stack (CR 307.1), the bot's best play is a card that leaves mana unused while other cards it would cast fit its mana
 * together and use more of it (5 lands: Goblin Piker and Gray Ogre rather than Hill Giant alone; 4 Forests: two Grizzly Bears rather than Centaur Courser):
 * the most valuable card of that group goes first, and the rest follow as the bot asks again. Only plain casts from hand with a fixed mana cost (no X, no
 * cost change, CR 601.2f) take part, the mana is checked by color (CR 601.2g-h), and nothing changes while the bot holds an instant or flash card it may keep
 * mana for.
 */
function curveFirst(ctx: Ctx, ranked: Scored[]): Scored[] {
  const top = ranked[0];
  if (!top || top.action.type !== 'cast' || top.score >= CURVE_URGENT || !isMyTurn(ctx) || ctx.view.zones.stack.length > 0) return ranked;
  const mine = hand(ctx, ctx.me);
  type Cand = { i: number; id: string; cost: readonly ManaSymbol[]; mv: number; score: number };
  const cands: Cand[] = [];
  const ids = new Set<string>();
  ranked.forEach((p, i) => {
    const a = p.action;
    if (a.type !== 'cast' || a.method !== undefined || (a.face ?? 0) !== 0 || !mine.includes(a.card) || ids.has(a.card) || cands.length >= 8) return;
    const c = ctx.chars(a.card);
    if (!c?.manaCost || c.manaCost.some((m) => !PLAIN.includes(m.kind) || 'xOnly' in m || 'xDistinct' in m) || costChange(ctx, a.card) !== 0) return;
    ids.add(a.card);
    cands.push({ i, id: a.card, cost: c.manaCost, mv: c.manaValue, score: p.score });
  });
  const topCand = cands.find((c) => c.i === 0);
  if (!topCand || cands.length < 2) return ranked;
  // a mana source (Sol Ring, a mana creature) goes first for the mana it adds (CR 605.1a)
  if (ctx.chars(topCand.id)?.abilities.some(({ def }) => def.kind === 'activated' && def.isMana === true)) return ranked;
  // an instant or flash card in hand the bot is not casting now may be what it keeps mana open for (CR 702.8a)
  if (mine.some((id) => !ids.has(id) && (ctx.chars(id)?.types.includes('Instant') || (ctx.chars(id) && hasKeyword(ctx.chars(id)!, 'flash'))))) return ranked;
  const units = manaUnits(ctx);
  let best: { set: Cand[]; mv: number; score: number } | undefined;
  for (let m = 1; m < 1 << cands.length; m++) {
    const set = cands.filter((_, j) => (m >> j) & 1);
    const mv = set.reduce((n, c) => n + c.mv, 0);
    if (mv > units.length) continue;
    const score = set.reduce((n, c) => n + c.score, 0);
    if (best && (mv < best.mv || (mv === best.mv && score <= best.score))) continue;
    if (!payable(units, set.flatMap((c) => c.cost))) continue;
    best = { set, mv, score };
  }
  if (!best || best.set.includes(topCand)) return ranked;
  // the top play's own best group: only a group that uses more mana and is worth more takes its place (a play ranked first for a reason of its own, a
  // blocker at low life, a cost reducer, stays first)
  let topBest = { mv: 0, score: 0 };
  for (let m = 1; m < 1 << cands.length; m++) {
    const set = cands.filter((_, j) => (m >> j) & 1);
    if (!set.includes(topCand)) continue;
    const mv = set.reduce((n, c) => n + c.mv, 0);
    if (mv > units.length || (mv < topBest.mv || (mv === topBest.mv && set.reduce((n, c) => n + c.score, 0) <= topBest.score))) continue;
    if (payable(units, set.flatMap((c) => c.cost))) topBest = { mv, score: set.reduce((n, c) => n + c.score, 0) };
  }
  if (best.mv <= topBest.mv || best.score <= topBest.score) return ranked;
  const lead = best.set.reduce((a, b) => (b.score > a.score ? b : a));
  return [ranked[lead.i]!, ...ranked.filter((_, i) => i !== lead.i)];
}

type SpellFilter = { types?: readonly string[]; notTypes?: readonly string[] } | undefined;

/**
 * The counterspells the bot has seen in the opponent's hand (CR 402.3: its view shows only those) that they could cast now: an instant or a flash card
 * (CR 304.1, 702.8a) whose mana value their untapped mana covers, by count; each as the filter of the spell it may target (CR 701.6a).
 */
function knownCounters(ctx: Ctx): SpellFilter[] {
  const open = availableMana(ctx, ctx.opp);
  const out: SpellFilter[] = [];
  for (const id of hand(ctx, ctx.opp)) {
    const c = ctx.chars(id);
    if (!c || c.manaValue > open || !(c.types.includes('Instant') || kw(ctx, id, 'flash'))) continue;
    const ab = spellAbilityOf(ctx.view.defs[ctx.view.objects[id]?.defId ?? ''], 0);
    if (!ab || ab.kind === 'manual') continue;
    for (const u of summarize(programOf(ab)).uses) if (u.kind === 'counter' && u.spec.kind === 'spell') out.push(u.spec.filter as SpellFilter);
  }
  return out;
}

const hitBy = (f: SpellFilter, c: Chars): boolean =>
  (f?.types === undefined || f.types.some((t) => c.types.includes(t as never))) && (f?.notTypes === undefined || !f.notTypes.some((t) => c.types.includes(t as never)));

/**
 * Into a counterspell the bot has seen in the opponent's hand (two players, its own main phase): when its best play is a spell that counter can hit, and
 * a lesser spell the same counter can hit could be cast first with the best one still paid for after it (colors included, CR 601.2g-h), the lesser spell
 * goes first. If it draws the counter the best one resolves; if not, nothing is lost.
 */
function baitFirst(ctx: Ctx, ranked: Scored[]): Scored[] {
  const best = ranked[0]?.action;
  if (multi(ctx) || best?.type !== 'cast' || ctx.view.zones.stack.length > 0) return ranked;
  const counters = knownCounters(ctx);
  if (counters.length === 0) return ranked;
  const top = ctx.chars(best.card);
  const fixed = (c: Chars) => (c.manaCost ?? []).filter((m) => m.kind !== 'variable');
  if (!top || top.types.includes('Land') || !counters.some((f) => hitBy(f, top))) return ranked;
  const units = manaUnits(ctx);
  const i = ranked.findIndex((r, k) => {
    if (k === 0 || r.action.type !== 'cast' || r.action.card === best.card) return false;
    const c = ctx.chars(r.action.card);
    return c != null && !c.types.includes('Land') && counters.some((f) => hitBy(f, c) && hitBy(f, top)) && payable(units, [...fixed(c), ...fixed(top)]);
  });
  return i <= 0 ? ranked : [ranked[i]!, ...ranked.filter((_, k) => k !== i)];
}

/**
 * A cast of a spell that copies a target spell ("Copy target instant or sorcery spell", Twincast, Reverberate; CR 707.10), or an activation that copies
 * a target spell or ability ("Copy target triggered ability you control", Strionic Resonator, Lithoform Engine).
 */
function copiesSpells(ctx: Ctx, la: LegalAction): boolean {
  if (la.action.type === 'activate') {
    const def = activatedDef(ctx, la.action.source, la.action.ability);
    return def !== undefined && summarize(def.effect).uses.some((u) => u.kind === 'copySpell');
  }
  return la.action.type === 'cast' && copiesCard(ctx, la.action.card, la.action.face ?? 0);
}

/**
 * A card in the bot's hand that copies a spell and that its mana could pay for along with the spell `card` (by mana value; it is weighed for real once
 * the spell is on the stack: with no spell there it has no target, so it is not a legal action yet, CR 601.2c).
 */
function holdsCopy(ctx: Ctx, card: string): boolean {
  const mv = (id: string): number => ctx.chars(id)?.manaValue ?? Infinity;
  const left = availableMana(ctx, ctx.me) - mv(card);
  return (ctx.view.zones.hand[ctx.me] ?? []).some((h) => h !== card && copiesCard(ctx, h, 0) && mv(h) <= left);
}

/**
 * The engine passes for a player right after they cast a spell (Arena, CR 117.3c) unless they hold priority (`StopSettings.holdPriority`, until the turn
 * ends). The bot holds it before it casts an instant or sorcery while it has a spell-copy card it could cast too, so it can copy its own spell, and lets
 * go again once its own spell is on top and it has nothing to add, so the rest of the turn passes as before.
 */
export function choosePriority(ctx: Ctx): Action {
  const ranked = rankedPlays(ctx);
  const play = ranked[ctx.cancels]?.action;
  const stops = ctx.view.players.find((p) => p.id === ctx.me)?.stops;
  const holding = stops?.holdPriority === true;
  if (stops && !stops.fullControl) {
    const top = stackTop(ctx);
    if (!holding && play?.type === 'cast' && castsInstantOrSorcery(ctx, play.card, play.face ?? 0) && !copiesCard(ctx, play.card, play.face ?? 0) && holdsCopy(ctx, play.card)) {
      return { type: 'setStops', player: ctx.me, stops: { ...stops, holdPriority: true } };
    }
    if (holding && play === undefined && (top === null || controller(ctx, top) === ctx.me)) {
      const { holdPriority: _, ...rest } = stops;
      return { type: 'setStops', player: ctx.me, stops: rest };
    }
  }
  if (play === undefined && proposesDraw(ctx)) return { type: 'proposeDraw', player: ctx.me };
  return play ?? { type: 'pass', player: ctx.me };
}

/**
 * CR 733.4, 104.4b: the bot has nothing to do but pass, in a position the game was already in at an earlier priority of this loop (`loopRepeated`), and the
 * loop can't win it the game: it proposes a draw by loop, once a turn (the engine refuses a second proposal), never while another player decides for it.
 */
function proposesDraw(ctx: Ctx): boolean {
  if (ctx.view.loopRepeated !== true || ctx.decision.kind !== 'priority' || ctx.decision.player !== ctx.me || ctx.decision.decidedBy !== undefined) return false;
  const me = ctx.view.players.find((p) => p.id === ctx.me);
  if (me === undefined || me.turnStats.drawOffered === true) return false;
  if (!ctx.view.players.some((p) => p.id !== ctx.me && !p.hasLost)) return false;
  return cannotWinLoop(ctx);
}

function castsInstantOrSorcery(ctx: Ctx, card: string, face: number): boolean {
  const types = ctx.view.defs[ctx.view.objects[card]?.defId ?? '']?.faces[face]?.types ?? [];
  return types.includes('Instant') || types.includes('Sorcery');
}

function copiesCard(ctx: Ctx, card: string, face: number): boolean {
  const ab = spellAbilityOf(ctx.view.defs[ctx.view.objects[card]?.defId ?? ''], face);
  return ab !== undefined && ab.kind !== 'manual' && summarize(programOf(ab)).uses.some((u) => u.kind === 'copySpell');
}
