/**
 * A storm kill (CR 702.40a): "When you cast this spell, copy it for each spell cast before it this turn." In the bot's own main phase, with a storm spell
 * in hand that hurts a player (Grapeshot, Tendrils of Agony) or mills one (Brain Freeze), the bot first casts the other spells it can afford while the
 * storm spell stays payable: rituals first (their mana pays the rest, CR 106.4), then the cheapest. When that chain ends with the storm spell's copies
 * killing an opponent, the chain pieces are cast first and the storm spell last; when it does not, the storm spell still waits for the spells the bot
 * casts this turn anyway, so their count adds copies. Spells the bot may cast from its graveyard this turn (Past in Flames) join the chain.
 */
import { faceChars, legalActions, type ManaSymbol, type ObjectId } from '@openmtg/engine';
import { castTax, hand, isMyTurn, libraryCount, type Ctx } from './context';
import { programOf } from './intent';
import { manaUnits, paidFrom, type Unit } from './mana';
import { spellAbilityOf } from './source';
import { isMain, type Window } from './windows';

/** Above any ordinary play (a land, 1000, still goes first: its mana joins the chain), below a play that wins at once (LETHAL). */
const PIECE = 600;
const FINISHER = 590;
/** Below any other play the bot wants (some score less than 1). */
const WAIT = 0.001;

type Score = (id: ObjectId, w: Window) => number;
interface Plan { finisher: ObjectId; pieces: Set<ObjectId>; lethal: boolean }

const plans = new WeakMap<object, Plan | null>();

/** The score for casting `card` when a storm chain changes it, else undefined. */
export function stormScore(ctx: Ctx, card: ObjectId, w: Window, score: Score, base: number): number | undefined {
  if (!isMain(w) || !isMyTurn(ctx)) return undefined;
  let plan = plans.get(ctx.state);
  if (plan === undefined) { plan = planOf(ctx, w, score); plans.set(ctx.state, plan); }
  if (!plan) return undefined;
  if (plan.lethal) {
    if (card === plan.finisher) return plan.pieces.size > 0 ? FINISHER : FINISHER + 20;
    if (plan.pieces.has(card)) return PIECE + made(ctx, card).length; // a ritual before the spells its mana pays for
    return undefined;
  }
  // not a kill: the storm spell waits while a spell the bot wants now can be cast before it
  return card === plan.finisher && base > 0 && plan.pieces.size > 0 ? WAIT : undefined;
}

/** The mana a spell that only adds mana makes for its caster ([] for any other spell). */
function made(ctx: Ctx, id: ObjectId): Unit[] {
  const steps = programOf(spellAbilityOf(ctx.view.defs[ctx.view.objects[id]?.defId ?? ''], 0))?.steps ?? [];
  if (steps.length === 0 || !steps.every((st) => st.op === 'addMana')) return [];
  return steps.flatMap((st) => (st.op === 'addMana' && st.who.ref === 'you' ? st.units ?? [] : []));
}

/** What one copy of a storm spell does to a player: damage or life loss it can aim at a player, cards it mills. */
function perCopy(ctx: Ctx, id: ObjectId): { hurt: number; mill: number } | null {
  const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  if (!def || !(def.faces[0]?.abilities ?? []).some((a) => a.kind === 'keyword' && (a as { keyword?: string }).keyword === 'storm')) return null;
  return toPlayer(ctx, id);
}

/** What a spell does to a player it targets: damage or life loss (Shock, Lightning Bolt), cards milled. */
export function toPlayer(ctx: Ctx, id: ObjectId): { hurt: number; mill: number } | null {
  const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  if (!def) return null;
  const program = programOf(spellAbilityOf(def, 0));
  if (!program) return null;
  const atPlayer = new Set(program.targets.filter((t) => t.kind === 'anyTarget' || t.kind === 'player').map((t) => t.id));
  let hurt = 0;
  let mill = 0;
  for (const st of program.steps as readonly { op: string; amount?: unknown; count?: unknown; to?: { ref?: string; id?: string }; who?: { ref?: string; id?: string } }[]) {
    const tgt = (r?: { ref?: string; id?: string }): boolean => r?.ref === 'target' && atPlayer.has(r.id ?? '');
    if ((st.op === 'damage' && tgt(st.to)) || (st.op === 'loseLife' && tgt(st.who))) hurt += typeof st.amount === 'number' ? st.amount : 0;
    if (st.op === 'mill' && tgt(st.who)) mill += typeof st.count === 'number' ? st.count : 0;
  }
  return hurt > 0 || mill > 0 ? { hurt, mill } : null;
}

export const costOf = (ctx: Ctx, id: ObjectId): readonly ManaSymbol[] | null => {
  const def = ctx.view.defs[ctx.view.objects[id]?.defId ?? ''];
  if (!def) return null;
  const cost = faceChars(def, 0).manaCost ?? [];
  if (cost.some((m) => m.kind === 'variable')) return null; // X spells are cast for their X, not as chain pieces
  const tax = castTax(ctx, id);
  return tax > 0 ? [...cost, { kind: 'generic', amount: tax }] : cost;
};

/**
 * The cards the chain can use: the hand, and the instants and sorceries of the graveyard the bot may cast now with a flashback it does not print (Past in
 * Flames, Yawgmoth's Will: their flashback cost is their mana cost, CR 702.34a).
 */
function chainCards(ctx: Ctx): ObjectId[] {
  const out = new Set(hand(ctx, ctx.me));
  try {
    for (const la of legalActions(ctx.state, ctx.me)) {
      const a = la.action;
      if (a.type !== 'cast' || a.method === undefined || ctx.view.objects[a.card]?.zone !== 'graveyard') continue;
      const def = ctx.view.defs[ctx.view.objects[a.card]?.defId ?? ''];
      if (def && !(def.faces[0]?.abilities ?? []).some((x) => x.kind === 'keyword' && (x as { keyword?: string }).keyword === a.method)) out.add(a.card);
    }
  } catch { /* a view the engine can't list: the hand only */ }
  return [...out];
}

function planOf(ctx: Ctx, w: Window, score: Score): Plan | null {
  const mine = [...hand(ctx, ctx.me), ...(ctx.view.zones.graveyard[ctx.me] ?? [])];
  if (!mine.some((id) => perCopy(ctx, id))) return null; // no storm spell: nothing to plan (and the legal actions are not listed)
  const cards = chainCards(ctx);
  const finishers = cards.map((id) => ({ id, per: perCopy(ctx, id), cost: costOf(ctx, id) })).filter((f) => f.per && f.cost);
  if (finishers.length === 0) return null;
  const before = ctx.state.players.reduce((n, p) => n + (p.turnStats?.spellsCast ?? 0), 0);
  const opponents = ctx.view.players.filter((p) => p.id !== ctx.me && !p.hasLost);
  if (opponents.length === 0) return null;
  let best: Plan | null = null;
  for (const f of finishers) {
    // chain pieces: instants and sorceries the bot would cast anyway, and rituals
    const pieces = cards.filter((id) => {
      if (id === f.id) return false;
      const c = ctx.chars(id);
      if (!c || !c.types.some((t) => t === 'Instant' || t === 'Sorcery') || !costOf(ctx, id)) return false;
      return made(ctx, id).length > 0 || (toPlayer(ctx, id)?.hurt ?? 0) > 0 || score(id, w) > 0 || score(id, 'oppEnd') > 0;
    });
    let units: Unit[] = manaUnits(ctx);
    if (!paidFrom(units, f.cost!)) continue;
    const cast = new Set<ObjectId>();
    // greedy: the ritual that makes the most mana beyond its cost, else the cheapest spell, always keeping the storm spell payable
    for (;;) {
      let next: { id: ObjectId; left: Unit[]; gain: number; mv: number } | null = null;
      for (const id of pieces) {
        if (cast.has(id)) continue;
        const rest = paidFrom(units, costOf(ctx, id)!);
        if (!rest) continue;
        const m = made(ctx, id);
        const left = [...rest, ...m];
        if (!paidFrom(left, f.cost!)) continue;
        const gain = m.length - (units.length - rest.length);
        const mv = units.length - rest.length;
        if (!next || gain > next.gain || (gain === next.gain && mv < next.mv)) next = { id, left, gain, mv };
      }
      if (!next) break;
      cast.add(next.id);
      units = next.left;
    }
    const copies = before + cast.size + 1;
    const burn = [...cast].reduce((n, id) => n + (toPlayer(ctx, id)?.hurt ?? 0), 0); // the chain's own burn at the same player
    const lethal = opponents.some((o) => (f.per!.hurt > 0 && f.per!.hurt * copies + burn >= o.life) || (f.per!.mill > 0 && f.per!.mill * copies >= libraryCount(ctx, o.id)));
    // only the spells the bot wants anyway delay a storm spell that does not kill (rituals then have nothing to pay for)
    const wanted = lethal ? cast : new Set([...cast].filter((id) => score(id, w) > 0 && made(ctx, id).length === 0));
    const plan = { finisher: f.id, pieces: wanted, lethal };
    if (!best || (lethal && !best.lethal)) best = plan;
  }
  return best;
}
