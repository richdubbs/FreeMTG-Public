/**
 * Foretell, the special action (CR 702.143a-b, 116.2h). Owner: cloud r3-mech.
 *
 * "Foretell [cost]" means "Any time you have priority during your turn, you may pay {2} and exile this card from your hand face down. Cast it on a later turn
 * for its foretell cost." (CR 702.143a); exiling the card this way is a special action (CR 702.143b, 116.2h: "any time they have priority during their own
 * turn"). Listed (core/legal.ts, for the player with priority) for each card with foretell in the player's hand during that player's own turn when {2} can be
 * paid now. Performing it pays {2} (cancellable decisions, CR 734.1), exiles the card face down and makes the exiled card foretold: `chosen.foretold` holds the
 * turn number it was foretold (the object in exile: a new object if it leaves exile, CR 400.7). Its owner may look at it (CR 406.3: `revealedTo`); nobody else
 * may. A foretold card is cast by actions/cast-opt/foretell.ts (CR 702.143a: "on a later turn", for its foretell cost).
 *
 * Not here (fail closed): effects that foretell a card or let a player foretell from another zone, "foretold cards cost less", and triggers on foretelling
 * ("whenever you foretell a card") are not implemented, so the cards that say so stay manual.
 *
 * The payment and the zone change are performed by effects/handlers/foretell-ops.ts, which installs itself here when it loads (an import cycle otherwise, as
 * core/special/plot.ts).
 */
import type { CostDef } from '../../types/ability';
import type { ObjectId, PlayerId } from '../../types/ids';
import type { GameObject, GameState } from '../../types/state';
import { charsOfObject } from '../../rules/characteristics';
import { IllegalAction, type Game } from '../game';
import type { SpecialActionHandler } from '../registries';
import { foretellEase, foretellFirstFree } from '../../statics/hooks';

/** The `chosen` key of the foretold designation: the turn number in which the card was foretold (CR 702.143a). */
export const FORETOLD_KEY = 'foretold';

/** CR 702.143a: the cost of the special action, {2}, whatever the card's foretell cost. */
export const FORETELL_ACTION_COST: CostDef = { mana: [{ kind: 'generic', amount: 2 }] };

/** edh-j-336: the key in `GameState.turnActivations` that counts the foretell actions a player took this turn. */
export const foretellTurnKey = (player: PlayerId): string => `foretell:${player}`;

/** edh-j-187 (CR 702.143a, 601.2f): the cost of the action for this player, {2} less what their `foretellEase` rule modifications take off (never below nothing). */
export function foretellActionCost(s: GameState, player: PlayerId): CostDef {
  if (foretellFirstFree(s, player) && (s.turnActivations[foretellTurnKey(player)] ?? 0) === 0) return { mana: [] }; // edh-j-336 (CR 118.7): the first foretell action of the turn costs {0}
  const less = foretellEase(s, player);
  if (less === null || less <= 0) return FORETELL_ACTION_COST;
  const amount = Math.max(0, 2 - less);
  return { mana: amount === 0 ? [] : [{ kind: 'generic', amount }] };
}

/** The turn in which this card in exile was foretold, or undefined when it is not a foretold card (CR 702.143a). Pure. */
export function foretoldTurn(o: GameObject): number | undefined {
  const t = o.zone === 'exile' && o.kind === 'card' ? o.chosen?.[FORETOLD_KEY] : undefined;
  return typeof t === 'number' ? t : undefined;
}

/** What performs the action (installed by effects/handlers/foretell-ops.ts, see the file comment). */
export interface ForetellImpl {
  /** Could `player` pay {2} now for this special action (CR 118.3)? */
  payable(s: GameState, player: PlayerId, id: ObjectId): boolean;
  /** Pay {2} (cancellable decisions, CR 734.1), exile the card from the hand face down and make it foretold (CR 702.143a). */
  perform(g: Game, player: PlayerId, id: ObjectId): void;
}
let impl: ForetellImpl | null = null;
export function installForetell(f: ForetellImpl | null): void {
  impl = f;
}

/**
 * Does the card, as it is in the hand (its characteristics), have foretell (CR 702.143a), and does its front face print a foretell cost? The foretold card
 * is cast for the printed cost (actions/cast-opt/foretell.ts#foretellCostOf); foretell granted by another object ("Each nonland card in your hand without
 * foretell has foretell. Its foretell cost is ...", Dream Devourer) has no printed cost to cast it for, so it is not offered (fail closed: never exile a card
 * that then can't be cast).
 */
/** edh-d-73 (CR 702.143a; Dream Devourer): the generic mana off the mana cost when the card has foretell granted with "its foretell cost is equal to its mana cost reduced by {2}"; undefined otherwise or when it prints foretell itself. */
export function grantedForetellLess(s: GameState, o: GameObject): number | undefined {
  const printed = (s.defs[o.defId]?.faces[0]?.abilities ?? []).some((a) => a.kind === 'keyword' && a.keyword === 'foretell' && a.cost !== undefined);
  if (printed) return undefined;
  const kw = charsOfObject(s, o).keywords.find((k) => k.keyword === 'foretell' && k.cost === undefined && typeof k.costIsManaCostLess === 'number');
  return kw?.costIsManaCostLess;
}

/** The `chosen` key of the generic mana a granted foretell took off the mana cost, kept on the foretold card (the granted keyword is gone once the card has left the hand, ruling 2021-02-05). */
export const FORETELL_LESS_KEY = 'foretellLess';

const hasForetell = (s: GameState, o: GameObject): boolean => charsOfObject(s, o).keywords.some((k) => k.keyword === 'foretell')
  && ((s.defs[o.defId]?.faces[0]?.abilities ?? []).some((a) => a.kind === 'keyword' && a.keyword === 'foretell' && a.cost !== undefined)
    || (grantedForetellLess(s, o) !== undefined && grantedCostWorks(s.defs[o.defId]))); // edh-d-73: granted, with a plain mana cost to take the generic mana off

/**
 * edh-d-73 (fail closed; review): the granted cost is worked out for a single-faced card or a modal double-faced card (the cost is that of the face cast, ruling 2021-02-05; actions/cast-opt/
 * foretell.ts#foretoldCostOf) whose front face has a plain mana cost (generic, colored, colorless or snow symbols). Other cards with several faces, a front face with {X} or a hybrid symbol, or
 * no mana cost are not offered, so no card is exiled that could not be cast for the right cost.
 */
function grantedCostWorks(def: GameState['defs'][string] | undefined): boolean {
  const mana = def?.faces[0]?.manaCost ?? null;
  return def !== undefined && (def.faces.length === 1 || def.layout === 'modal_dfc') && mana !== null && mana.every((x) => x.kind === 'generic' || x.kind === 'colored' || x.kind === 'colorless' || x.kind === 'snow');
}

const labelCost = (c: CostDef): string => ((c.mana ?? []).length === 0 ? '{0}' : `{${(c.mana ?? []).reduce((n, m) => n + (m.kind === 'generic' ? m.amount : 0), 0)}}`);

function listed(g: Game, player: PlayerId): { object: ObjectId; label: string; cost: CostDef }[] {
  if (!impl) return []; // fail closed: nothing to perform it with
  const s = g.s;
  if (s.turn.activePlayer !== player && foretellEase(s, player) === null) return []; // CR 702.143a, 116.2h: during your own turn (edh-j-187: or any player's turn with a `foretellEase` rule modification) (and you have priority: core/legal.ts lists for the player who has it)
  const out: { object: ObjectId; label: string; cost: CostDef }[] = [];
  for (const id of s.zones.hand[player] ?? []) {
    const o = s.objects[id];
    if (!o || o.kind !== 'card' || o.owner !== player || !hasForetell(s, o) || !impl.payable(s, player, id)) continue;
    out.push({ object: id, label: `Foretell ${charsOfObject(s, o).name} (${labelCost(foretellActionCost(s, player))})`, cost: foretellActionCost(s, player) });
  }
  return out;
}

export const FORETELL_HANDLERS: readonly SpecialActionHandler[] = [
  {
    kind: 'foretell',
    list: (g, player) => listed(g, player),
    perform: (g, action) => {
      const pick = action.object === undefined ? undefined : listed(g, action.player).find((x) => x.object === action.object);
      if (!pick) throw new IllegalAction("That card can't be foretold now.", ['CR 116.1', 'CR 116.2h', 'CR 702.143a']);
      impl!.perform(g, action.player, pick.object);
    },
  },
];
