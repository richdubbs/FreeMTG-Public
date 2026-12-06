/**
 * edh-h-13 (group F, round edh-h-13): the folds of its templates (parser/templates/zz-cloud/edh-h-13.json), called from render/fold.ts#foldAtPlain. Every fold compares the
 * whole step JSON, so the card's words are printed for that program only.
 */
import type { EffectStep } from '../types/ability';
import { plain } from './clause';
import type { Folded } from './fold';
import { K } from './kernel';
import type { RenderState } from './state';

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
type EffectOp = Extract<EffectStep, { op: 'effect' }>;
type Replace = EffectOp['effects'][number] & { s: 'replace' };

/**
 * `preventNextInstead` (CR 614.15, 615.7, 608.2c; Elvish Healer, rid.edhh13.instead.prevent.next.ifCond): the `if` step the rider makes of a prevention shield with a budget: the same
 * shield on the same recipients for the same duration, its amount the one the condition's branch states, else the first sentence's. "Prevent the next 1 damage that would be dealt to
 * any target this turn. If it's a green creature, prevent the next 2 damage instead." Not the divided shield of a kicked spell (render/fold-edhe68.ts says that one).
 */
function preventNextInstead(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const s = list[i];
  if (s?.op !== 'if' || s.guard !== undefined || s.as !== undefined || s.intervening !== undefined || s.then.length !== 1 || s.else === undefined || s.else.length !== 1) return null;
  const a = s.then[0]!;
  const b = s.else[0]!;
  if (a.op !== 'effect' || b.op !== 'effect' || a.divided !== undefined || a.effects.length !== 1 || b.effects.length !== 1 || a.guard !== undefined || a.as !== undefined) return null;
  const ra = a.effects[0] as Replace;
  const rb = b.effects[0] as Replace;
  if (ra.s !== 'replace' || rb.s !== 'replace' || ra.body.b !== 'prevent' || rb.body.b !== 'prevent' || typeof ra.body.amount !== 'number' || typeof rb.body.amount !== 'number' || ra.body.amount === rb.body.amount) return null;
  if (!same(ra.shield, { uses: 'all' }) || ra.condition !== undefined || ra.optional !== undefined || Object.keys(ra.body).length !== 2) return null;
  // the two branches are the same shield but for the amount
  const swap = { ...a, effects: [{ ...ra, body: { ...ra.body, amount: rb.body.amount } }] };
  if (!same(swap, b)) return null;
  // one target (any target) whose damage is prevented this turn, and a condition that describes that target ("it")
  const rec = rb.replaces.ev === 'damage' ? rb.replaces.recipient : undefined;
  const t = rec?.player;
  if (typeof t !== 'object' || t.ref !== 'target' || !same(rb.replaces, { ev: 'damage', recipient: { object: { is: t }, player: t } }) || !same(b.duration, { d: 'endOfTurn' })) return null;
  const c = s.cond;
  if (c.cond !== 'matches' || !same(c.object, t) || Object.keys(c).length !== 3) return null;
  const to = K.obj(t as never, st, 'object').text;
  return { clauses: [plain(`prevent the next ${rb.body.amount} damage that would be dealt to ${to} this turn. If it's ${K.np(c.filter, st, { det: 'a' })}, prevent the next ${ra.body.amount} damage instead`, { standalone: true })], consumed: 1 };
}

/**
 * `revealTopLandDestroyElsePump` (CR 701.20a, 608.2c, 701.8a; Paroxysm, eff.edhh13.player.revealsTop.ifLand.destroy.otherwise.pump): the player of the trigger's event (the enchanted
 * creature's controller, whose upkeep it is) reveals the top card of their library; a land card destroys the enchanted creature, any other card (or no card) gives it +N/+M until end
 * of turn. Only with exactly those two references, which the trigger clause in front has named ("that player", "that creature").
 */
function revealTopLandDestroyElsePump(list: EffectStep[], i: number): Folded | null {
  const steps = list.slice(i, i + 2);
  const r = steps[0];
  const f = steps[1];
  if (steps.length !== 2 || r?.op !== 'reveal' || typeof r.as !== 'string' || f?.op !== 'if' || f.else === undefined || f.else.length !== 1) return null;
  const e = f.else[0]!;
  const mod = e.op === 'effect' && e.effects.length === 1 && e.effects[0]!.s === 'continuous' && e.effects[0]!.mods.length === 1 ? e.effects[0]!.mods[0] as { layer?: unknown; power?: unknown; toughness?: unknown } : undefined;
  if (mod === undefined || typeof mod.power !== 'number' || typeof mod.toughness !== 'number') return null;
  const P = { ref: 'event', role: 'player' };
  const O = { ref: 'attachedTo' };
  if (!same(steps, [
    { op: 'reveal', who: P, what: { ref: 'topCards', player: P, count: 1 }, as: r.as },
    { op: 'if', cond: { cond: 'matches', object: { ref: 'bound', name: r.as }, filter: { types: ['Land'], isCard: true } }, then: [{ op: 'destroy', what: O }], else: [
      { op: 'effect', duration: { d: 'endOfTurn' }, effects: [{ s: 'continuous', affects: O, mods: [{ layer: '7c', power: mod.power, toughness: mod.toughness }] }] },
    ] },
  ])) return null;
  const n = (v: number): string => (v < 0 ? `${v}` : `+${v}`);
  return { clauses: [plain(`that player reveals the top card of their library. If that card is a land card, destroy that creature. Otherwise, it gets ${n(mod.power)}/${n(mod.toughness)} until end of turn`, { standalone: true })], consumed: 2 };
}

/**
 * `drawsAdditionalThenDamage` (CR 121.1, 122.1, 608.2c, 608.2h; Malignant Growth, eff.edhh13.player.drawsAdditional.forEachCounterOnSelf.thenDamage.cardsDrewThisWay): the player of
 * the trigger's event draws a card for each counter of one kind on the source, then the source deals that player damage equal to the number of cards that draw drew.
 */
function drawsAdditionalThenDamage(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 2);
  const d = steps[0];
  if (steps.length !== 2 || d?.op !== 'draw' || typeof d.as !== 'string') return null;
  const c = d.count as { q?: string; kind?: unknown } | number;
  if (typeof c !== 'object' || c.q !== 'counters' || typeof c.kind !== 'string' || c.kind === 'any') return null;
  const P = { ref: 'event', role: 'player' };
  if (!same(steps, [
    { op: 'draw', who: P, count: { q: 'counters', on: { ref: 'self' }, kind: c.kind }, as: d.as },
    { op: 'damage', source: { ref: 'self' }, to: P, amount: { q: 'resultCount', step: d.as } },
  ])) return null;
  const self = K.obj({ ref: 'self' }, st, 'object').text;
  return { clauses: [plain(`that player draws an additional card for each ${c.kind} counter on ${self}, then ${self} deals damage to the player equal to the number of cards they drew this way`, { standalone: true })], consumed: 2 };
}

/**
 * `othersAttackingThatPlayerPump` (CR 611.2c, 506.2, 508.1b; Namor, Atlantean King, after trg.edhh13.self.attacks.playerWithMoreLifeThanYou): the other creatures you control that are
 * attacking the player of the trigger's attack ("that player") get +N/+M until end of turn. Only that description and a number each.
 */
function othersAttackingThatPlayerPump(list: EffectStep[], i: number): Folded | null {
  const e = list[i];
  const mod = e?.op === 'effect' && e.effects.length === 1 && e.effects[0]!.s === 'continuous' && e.effects[0]!.mods.length === 1 ? e.effects[0]!.mods[0] as { power?: unknown; toughness?: unknown } : undefined;
  if (mod === undefined || typeof mod.power !== 'number' || typeof mod.toughness !== 'number') return null;
  if (!same(e, { op: 'effect', duration: { d: 'endOfTurn' }, effects: [{ s: 'continuous', affects: { ref: 'each', filter: { other: true, types: ['Creature'], controller: 'you', attacking: { defender: { ref: 'event', role: 'defender' } } } }, mods: [{ layer: '7c', power: mod.power, toughness: mod.toughness }] }] })) return null;
  const n = (v: number): string => (v < 0 ? `${v}` : `+${v}`);
  return { clauses: [plain(`other creatures you control attacking that player get ${n(mod.power)}/${n(mod.toughness)} until end of turn`, { standalone: true })], consumed: 1 };
}

const COLOR_WORD: Readonly<Record<string, string>> = { W: 'white', U: 'blue', B: 'black', R: 'red', G: 'green' };
/**
 * `gainLifePerSymbolInThoseCards` (CR 107.4, 202.1, 608.2c; Phosphorescent Feast, rid.edhh13.gainLife.forEachColorSymbol.inThoseCardsCosts): right after you revealed cards, you gain N
 * life for each mana symbol of one color in the mana costs of the cards that reveal revealed ("those cards").
 */
function gainLifePerSymbolInThoseCards(list: EffectStep[], i: number): Folded | null {
  const r = list[i - 1];
  const g = list[i];
  if (r?.op !== 'reveal' || typeof r.as !== 'string' || g?.op !== 'gainLife') return null;
  const a = g.amount as { q?: string; args?: unknown[] } | number;
  const sym = typeof a === 'object' && a.q === 'math' && Array.isArray(a.args) && a.args.length === 2 ? a.args[1] as { color?: string } : undefined;
  const n = typeof a === 'object' && Array.isArray(a.args) ? a.args[0] : undefined;
  if (sym === undefined || typeof n !== 'number' || typeof sym.color !== 'string' || COLOR_WORD[sym.color] === undefined) return null;
  if (!same(g, { op: 'gainLife', who: { ref: 'you' }, amount: { q: 'math', op: '*', args: [n, { q: 'symbolsAmong', color: sym.color, of: { ref: 'bound', name: r.as } }] } })) return null;
  return { clauses: [plain(`you gain ${n} life for each ${COLOR_WORD[sym.color]} mana symbol in those cards' mana costs`, { standalone: true })], consumed: 1 };
}

/**
 * `revealChooseExileThenSameName` (CR 701.20a, 608.2c, 701.23a, 201.2; Pick the Brain, eff.edhh13.search.playersGraveyardHandLibrary.sameName.exileThose.thenShuffles): the target
 * player reveals their hand, you choose one card of a description from it and exile it; then, if a condition holds, you search that player's graveyard, hand and library for any number
 * of cards with the exiled card's name, exile them, and that player shuffles. The whole program, said in Oracle's three sentences.
 */
function revealChooseExileThenSameName(list: EffectStep[], i: number, st: RenderState): Folded | null {
  const steps = list.slice(i, i + 4);
  const [r, c, , f] = steps;
  if (steps.length !== 4 || r?.op !== 'reveal' || typeof r.as !== 'string' || c?.op !== 'chooseObjects' || typeof c.as !== 'string' || f?.op !== 'if' || f.else !== undefined || f.then.length !== 3) return null;
  const t = r.who as { ref?: string; id?: string };
  const from = c.from as { filter?: { anyOf?: unknown[] } };
  const search = f.then[0]!;
  if (t.ref !== 'target' || typeof t.id !== 'string' || !Array.isArray(from.filter?.anyOf) || from.filter.anyOf.length !== 1 || search.op !== 'search' || typeof search.as !== 'string') return null;
  const spec = st.specs.get(t.id);
  if (spec === undefined || spec.kind !== 'player' || spec.min !== 1 || spec.max !== 1) return null;
  const kind = from.filter.anyOf[0] as Record<string, unknown>;
  if (kind['isCard'] !== true) return null;
  if (!same(steps, [
    { op: 'reveal', who: t, what: { ref: 'each', filter: { zone: 'hand', owner: t } }, as: r.as },
    { op: 'chooseObjects', who: { ref: 'you' }, from: { ref: 'each', filter: { anyOf: [kind], is: { ref: 'bound', name: r.as }, zone: 'any' } }, min: 1, max: 1, as: c.as },
    { op: 'move', what: { ref: 'bound', name: c.as }, to: { zone: 'exile' } },
    { op: 'if', cond: f.cond, then: [
      { op: 'search', who: { ref: 'you' }, owner: t, zone: 'graveyard', alsoZones: ['hand', 'library'], allZones: true, filter: { sharesWith: { with: { ref: 'bound', name: c.as }, quality: 'name' } }, min: 0, max: 'any', as: search.as },
      { op: 'move', what: { ref: 'bound', name: search.as }, to: { zone: 'exile' } },
      { op: 'shuffle', who: t },
    ] },
  ])) return null;
  const who = K.player(t as never, st, 'subject').text;
  const { isCard: _isCard, ...rest } = kind;
  const card = K.np(rest as never, st, { det: 'a', head: 'card' });
  const delirium = same(f.cond, { cond: 'compare', left: { q: 'distinct', what: 'cardTypes', among: { ref: 'each', filter: { zone: 'graveyard', owner: 'you', isCard: true } } }, op: '>=', right: 4 });
  const cond = delirium ? 'there are four or more card types among cards in your graveyard' : K.cond(f.cond, st);
  return { clauses: [plain(`${who} reveals their hand. You choose ${card} from it and exile that card. If ${cond}, search that player's graveyard, hand, and library for any number of cards with the same name as the exiled card, exile those cards, then that player shuffles`, { standalone: true })], consumed: 4 };
}

export function foldEdhH13(list: EffectStep[], i: number, st: RenderState): Folded | null {
  return preventNextInstead(list, i, st) ?? revealTopLandDestroyElsePump(list, i) ?? drawsAdditionalThenDamage(list, i, st) ?? othersAttackingThatPlayerPump(list, i) ?? gainLifePerSymbolInThoseCards(list, i)
    ?? revealChooseExileThenSameName(list, i, st);
}
