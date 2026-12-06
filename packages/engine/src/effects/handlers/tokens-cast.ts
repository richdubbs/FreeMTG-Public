/**
 * The `cast` op (CR 701.5, 608.2g, 400.7h): "you may cast that card without paying its mana cost", "cast it". Owner: WP14.
 *
 * The player casts the card while the effect resolves, following CR 601.2a-i (modes, X, targets, costs and payment are the normal casting decisions), and no
 * player receives priority afterwards: the spell is the topmost object of the stack and the resolution continues (CR 608.2g). Casting itself is actions/cast.ts,
 * reached through effects/cast-hook.ts (design 5.4: the interpreter does not import actions). Each card is a separate cast; with `optional` the player chooses
 * for each one (CR 707.12a, 608.2d). A cast that is impossible now (no legal target, a "can't cast" effect, CR 101.2) doesn't happen and is logged. Other parts of
 * the effect can find the new spell (CR 400.7h): bindings are re-based onto it.
 *
 * M6-12 (`op:cast.costChange`): "cast it by paying [cost] rather than paying its mana cost" (`costChange: {kind: 'set', cost, name}`, madness CR 702.35a-b):
 * the cost is an alternative cost (CR 118.9) named `name`, paid as in CR 601.2b, 601.2f-h.
 *
 * Resolved by hand: any other changed cost (a reduction, an increase, a set mana amount: `op:cast.costChange.<kind>`, never registered), and any cast when the
 * casting module is not loaded.
 */
import type { Game } from '../../core/game';
import type { CostDef, EffectStep } from '../../types/ability';
import type { ManaCost } from '../../types/mana';
import type { CardDef } from '../../types/card';
import type { PlayerId } from '../../types/ids';
import type { ObjHandle } from '../../types/state';
import { resolutionCaster, resolutionLandPlayer } from '../cast-hook';
import type { StepHandler } from '../api';
import { linkValue, readInfo, rebase, resolveObjs, resolvePlayers } from '../refs';
import { performCreateCardCopy } from '../perform-direct';
import { runNested } from '../nested';
import { actOn, bindAs, byHand, did, firstPlayer, NOTHING } from './zones-util';
import { evalQty } from '../eval';
import { groupStat } from '../../rules/targets';
import { canSee, cardLine, seenPublicly, seersOf } from '../../core/view';
import { realName } from '../../core/move-parts/face-down';
import { costText, manaCostText, planFromCostDef } from '../../rules/cost';
import { aboutThem } from '../../util/own-name';

/**
 * The line for a card the step could not cast or play (CR 608.2g). The card may still be in a hidden zone (a library card looked at, a card found in a
 * search, a card chosen from a hand): it is named, with the reason, only to the player who tried to cast it and the players who can see it; the others
 * learn only that a card was not cast or played, in the same words whichever it was (CR 400.2, 401.2, 402.3).
 */
function uncastLine(g: Game, who: PlayerId, id: string, named: string): { text: string; privateText?: { players: PlayerId[]; text: string } } {
  const o = g.s.objects[id];
  return cardLine(g.s, [who, ...(o ? seersOf(g.s, o) : [])], named, `${g.player(who).name} can't cast or play a card now.`, o !== undefined && seenPublicly(g.s, o));
}

type Cast = Extract<EffectStep, { op: 'cast' }>;

/**
 * The game as the casting rules see it during a resolution: every decision they raise (targets, kicker, X, payment) is NOT cancellable. CR 734.1 lets a player
 * take back a spell they are casting by their own choice; one cast because a resolving spell or ability says so is part of that resolution, and cancelling it
 * would undo the whole resolution (core/apply.ts restores the state before the priority pass) and show the other players the state from before it
 * (core/view.ts). The same wrapper as triggers/stack.ts#uncancellable (CR 603.3d choices, not exported there).
 */
export function uncancellable(g: Game): Game {
  return new Proxy(g, {
    get(target, prop) {
      if (prop === 'choose') return (input: Parameters<Game['choose']>[0]) => target.choose({ ...input, cancellable: false });
      const v = Reflect.get(target, prop, target) as unknown;
      return typeof v === 'function' ? (v as (...a: unknown[]) => unknown).bind(target) : v;
    },
    set: (target, prop, value) => Reflect.set(target, prop, value, target),
  });
}

/**
 * M6-12 (m6 design 7, `OP_FORMS`): the value form of `cast` this handler runs, as the walker writes it (model/cap-walk.ts): an alternative cost paid instead of
 * the mana cost (CR 118.9, 702.35b). Read by model/capabilities.ts.
 */
export const OP_FORMS: readonly string[] = ['op:cast.costChange', 'op:cast.lifeManaValue' /* edh-next-49: CR 118.9, 202.3 */, 'op:cast.copy' /* FAST5X E26: a copy of the card created in exile and cast (CR 707.12) */, 'op:cast.namedCard' /* edh-k-38: CR 707.12, 201.3 */, 'op:cast.play' /* FAST5X E26: a land is played (CR 305.9) */, 'op:cast.anyManaType' /* FAST5X E29: CR 609.4b */,
  'op:cast.graveyardInstead' /* Cloud r4-repl: "If that spell would be put into a graveyard, exile it instead", CR 614.1a */,
  'op:cast.maxManaValue' /* std-rq: "if that spell's mana value is 8 or less", CR 601.2, 202.3 */,
  'op:cast.exactManaValue' /* edh-cast-9: "if the two spells have the same mana value", CR 601.2, 202.3 */,
  'op:cast.dropUncast' /* trek-21: a chosen card that can't be cast leaves its binding, CR 601.2, 608.2g */,
  'op:cast.select' /* std-cardcopy-7: "cast up to three of the copies", "... with total mana value 6 or less from among the copies", CR 608.2d */,
  'op:cast.copyCount' /* trek-14: "Copy that card X times ... You may cast the copies", CR 707.12, 707.10 */,
  'op:cast.controlCaster' /* edh-k-42 */, 'op:cast.landsOnly' /* edh-k-42: the mana pays only from lands, CR 605.3, 609.4 */, 'op:cast.copyOrigin' /* edh-e-115: the copy of a card of another player's hand is created in and cast from that hand, CR 707.12, 601.2a */,
  'op:cast.from' /* edh-next-50: "you may cast ~ from your graveyard" (only a card still in that graveyard), CR 601.2, 113.6m */, 'op:cast.copy.hand' /* edh-next-132: CR 707.12, a copy created in the hand */, 'op:cast.costChange.reduce.copy' /* edh-next-132: CR 601.2f, the copy's own reduction */,
  'op:cast.energyManaValue' /* edh-d-100: CR 118.9, 202.3, 107.14 */, 'op:cast.suspendCost' /* edh-j-333: CR 118.9, 702.62a */, 'op:cast.addCost' /* edh-j-386: CR 601.2f, 118.8 */,
  'op:cast.faceDown' /* edh-j-675: CR 708.4 */, 'op:cast.turnUpWhenActive' /* edh-j-675: CR 614.1a, 708.8 */, 'op:cast.costChange.reduce.card' /* edh-j-603: CR 601.2f, the one card cast costs less */];

/**
 * FAST5X E26 (CR 707.12, 702.192a): "create a copy of [it] in exile. You may cast the copy without paying its mana cost": a copy of the card each handle stands
 * for (the object as it is, or as it last existed, CR 608.2h: paradigm's delayed trigger copies the spell that created it, which has left the stack) is created in
 * `zone`, owned and controlled by the caster, and is then the object the cast below casts. A copy of a card is never a card (`kind: 'spellCopy'`); one that is
 * not cast ceases to exist at the next state-based action check (CR 707.10a, 704.5e: core/sba-objects.ts). Returns the copies' handles.
 */
/** The faces a card may be played or cast with (CR 712.12: each face of a modal double-faced card; otherwise its front face, CR 709.3 split halves are spells). */
function playableFaces(g: Game, id: string): { types: readonly string[] }[] {
  const o = g.s.objects[id];
  const def = o ? g.s.defs[o.defId] : undefined;
  if (!def) return [];
  return def.layout === 'modal_dfc' ? def.faces : def.faces.slice(0, 1);
}
/** CR 305.9, 712.12: can this card be played as a land (a land face)? */
const hasLandFace = (g: Game, id: string): boolean => playableFaces(g, id).some((f) => f.types.includes('Land'));
/** CR 712.12: has this card a face that is not a land (a modal double-faced card that is a spell on one face)? */
const hasNonlandFace = (g: Game, id: string): boolean => playableFaces(g, id).some((f) => !f.types.includes('Land'));

/**
 * edh-k-38 (CR 707.12, 201.3; Garth One-Eye): the card whose name the link holds last: `null` when no name was ever chosen under the link or the choice left none (every name used
 * up: nothing to copy); `def` is missing when the game does not have its definition (a game built without the definitions that come with the card).
 */
function namedCardOf(cx: Parameters<StepHandler<Cast>>[0], link: string): { name: string; def: CardDef | undefined } | null {
  const names = linkValue(cx, link)?.values;
  const name = names?.[names.length - 1];
  if (name === undefined) return null;
  return { name, def: Object.values(cx.g.s.defs).find((d) => !d.isToken && d.name === name) };
}

function copiesIn(cx: Parameters<StepHandler<Cast>>[0], st: Cast, zone: 'exile' | 'hand', who: PlayerId, reduce?: ManaCost): ObjHandle[] {
  const g = cx.g;
  const out: ObjHandle[] = [];
  // edh-k-38 (CR 707.12, 201.3; Garth One-Eye): the card copied is the one whose name was chosen last under the link (a copy of a card that is in no zone: its definition came with the card
  // that names it, CardDef.named); a choice that left no name (every name used up) copies nothing
  if (st.namedCard !== undefined) {
    const named = namedCardOf(cx, st.namedCard);
    if (named === null || named.def === undefined) return out;
    const copy = performCreateCardCopy(g, { defId: named.def.id, face: 0 }, who, zone, reduce);
    g.log(`${g.player(who).name} creates a copy of ${g.nameOf(copy)} in exile.`, { rules: ['CR 707.12'], level: 'action' });
    out.push({ id: copy, zone });
    return out;
  }
  for (const h of resolveObjs(cx, st.what)) {
    const info = readInfo(cx, h);
    const o = info?.object;
    if (!o || o.kind === 'ability' || o.kind === 'emblem' || !g.s.defs[o.defId]) continue;
    // trek-14 (CR 707.12, 707.10): several copies of each card ("Copy that card X times"); an amount that fails to determine creates none (CR 608.2b)
    const n = st.count === undefined ? 1 : Math.floor(evalQty(cx, st.count) ?? 0);
    for (let i = 0; i < n; i++) {
      // edh-e-115 (CR 707.12, 400.3, 601.2a; Reversal of Fortune ruling 2004-12-01): `copyOrigin: 'theirHand'`: the copy is created in the hand of the player who owns the card copied, and is cast from there
      const theirs = st.copyOrigin === 'theirHand' && o.owner !== undefined;
      const copy = theirs ? performCreateCardCopy(g, o, who, 'hand', reduce, o.owner) : performCreateCardCopy(g, o, who, zone, reduce);
      g.log(`${g.player(who).name} creates a copy of ${g.nameOf(copy)} in ${theirs ? 'the hand of its owner' : zone === 'hand' ? 'their hand' : 'exile'}.`, { rules: ['CR 707.12', 'CR 702.192a'], level: 'action' });
      out.push({ id: copy, zone: theirs ? 'hand' : zone });
    }
  }
  return out;
}

/** An alternative cost with nothing in it (CR 702.62a: suspend's cast "without paying its mana cost" is written as an empty cost named "suspend"). */
function noCost(cost: object): boolean {
  return Object.values(cost).every((v) => v === undefined || (Array.isArray(v) && v.length === 0));
}

/** CR 118.9, 601.2f: the words of an alternative cost in the cast question ("{R}"), X kept as X; empty when the cost can't be written before it is paid. */
function altCostWords(cost: CostDef): string {
  const keys = Object.keys(cost).filter((k) => (cost as Record<string, unknown>)[k] !== undefined);
  if (keys.length === 1 && keys[0] === 'mana' && (cost.mana ?? []).length > 0) return manaCostText(cost.mana!);
  if ((cost.mana ?? []).some((m) => m.kind === 'variable')) return '';
  return costText(planFromCostDef(cost, 0));
}

export const cast: StepHandler<Cast> = (cx, st) => {
  const ch = st.costChange;
  const alternative = ch && ch.kind === 'set' && ch.cost !== undefined && ch.mana === undefined && ch.generic === undefined && !st.free ? { name: ch.name ?? 'alternative', cost: ch.cost } : undefined;
  // edh-next-49 (CR 118.9, 202.3): "by paying life equal to its mana value rather than paying its mana cost" (`costChange: {kind: 'set', life: 'manaValue'}`)
  const lifeMV = ch !== undefined && ch.kind === 'set' && ch.life === 'manaValue' && ch.energy === undefined && ch.cost === undefined && ch.mana === undefined && ch.generic === undefined && !st.free;
  // edh-next-132 (CR 601.2f, 707.12): a copy created to be cast with a reduction of its own ("That copy costs {2} less to cast"): the copy carries the reduction (GameObject.castReduce)
  const copyReduce = ch !== undefined && ch.kind === 'reduce' && ch.mana !== undefined && ch.generic === undefined && ch.cost === undefined && st.copyIn === 'hand' && !st.free ? ch.mana : undefined;
  // edh-d-100 (CR 118.9, 202.3, 107.14; Amped Raptor): "by paying an amount of {E} equal to its mana value rather than paying its mana cost" (`costChange: {kind: 'set', energy: 'manaValue'}`)
  const energyMV = ch !== undefined && JSON.stringify(ch) === '{"kind":"set","energy":"manaValue"}' && !st.free;
  // edh-j-333 (CR 118.9, 702.62a; The Face of Boe): "pay its suspend cost rather than its mana cost" (`costChange: {kind: 'set', suspendCost: true}`)
  const suspendCost = ch !== undefined && JSON.stringify(ch) === '{"kind":"set","suspendCost":true}' && !st.free;
  // edh-j-603 (CR 601.2f; Uvilda, Dean of Perfection): "you may cast it. It costs {4} less to cast this way.": the card carries the reduction while it is cast (GameObject.castReduce), of its own cost only
  const cardReduce = ch !== undefined && ch.kind === 'reduce' && ch.mana !== undefined && ch.generic === undefined && ch.cost === undefined && Object.keys(ch).every((k) => k === 'kind' || k === 'mana') && st.copyIn === undefined && st.select === undefined && st.play !== true && !st.free ? ch.mana : undefined;
  if (ch && !alternative && !lifeMV && copyReduce === undefined && cardReduce === undefined && !energyMV && !suspendCost) return byHand(cx, st, 'casting with a changed cost during a resolution is not automated yet (CR 601.2f)');
  if (st.turnUpWhenActive === true && st.faceDown !== true) return byHand(cx, st, 'the turn-face-up rule belongs to a spell cast face down (CR 708.4)'); // edh-j-675
  if (st.faceDown === true && (st.copyIn !== undefined || st.transformed === true || st.play === true || st.costChange !== undefined)) return byHand(cx, st, 'a copy, a transformed card or a changed cost cast face down is not automated yet (CR 708.4, 707.12)'); // edh-j-675
  const caster = resolutionCaster();
  if (!caster) return byHand(cx, st, 'the casting rules are not loaded in this module graph (CR 608.2g)');
  const g = cx.g;
  const who = firstPlayer(cx, st.who);
  if (who === undefined) return NOTHING;
  const freeAlt = alternative !== undefined && noCost(alternative.cost); // CR 702.62a: an empty alternative cost is a cast without paying the mana cost
  const opts = {
    free: st.free === true, ...(st.transformed === true ? { transformed: true } : {}), ...(alternative ? { alternative } : {}), ...(lifeMV ? { lifeManaValue: true as const } : {}), ...(energyMV ? { energyManaValue: true as const } : {}), ...(suspendCost ? { suspendCost: true as const } : {}), // CR 712.11a; M6-12: CR 118.9; edh-d-100
    ...(st.addCost !== undefined ? { addCost: st.addCost } : {}), // edh-j-386 (CR 601.2f, 118.8): an additional cost paid with the spell
    ...(st.copyIn !== undefined ? { copy: true as const } : {}), // FAST5X E26
    ...(st.anyManaType === true ? { anyManaType: true } : {}), // FAST5X E29: CR 609.4b
    ...(st.landsOnly === true ? { landsOnly: true as const } : {}), // edh-k-42: CR 605.3, 609.4 (Word of Command)
    ...(st.faceDown === true ? { faceDown: true as const, ...(st.turnUpWhenActive === true ? { mask: true as const } : {}) } : {}), // edh-j-675: CR 708.4
    // std-rq: only a resulting spell of at most that mana value (CR 601.2, 202.3); std-rx31: a quantity is read as the step runs (CR 608.2h)
    ...(st.maxManaValue !== undefined ? { maxManaValue: evalQty(cx, st.maxManaValue) ?? -1 } /* an unknown amount casts nothing */ : {}),
    ...(st.exactManaValue !== undefined ? { exactManaValue: evalQty(cx, st.exactManaValue) ?? -1 } /* edh-cast-9: an unknown amount casts nothing */ : {}),
  };
  // edh-k-38: a name chosen whose definition this game does not have (a deck built without the definitions that come with the card) or no choice under the link at all: by hand, never a silent nothing
  if (st.namedCard !== undefined) {
    const named = namedCardOf(cx, st.namedCard);
    if (linkValue(cx, st.namedCard) === undefined) return byHand(cx, st, 'the card to copy was never chosen (CR 707.12)');
    if (named !== null && named.def === undefined) return byHand(cx, st, `${named.name} is not in this game: create a copy of it and cast it by hand (CR 707.12)`);
  }
  const spells: ObjHandle[] = [];
  let objects = st.copyIn !== undefined ? copiesIn(cx, st, st.copyIn, who, copyReduce) : actOn(cx, st.what); // FAST5X E26: cast a copy (CR 707.12)
  // edh-zones-12 (CR 608.2g, 707.12; Scryfall ruling of Arcane Bombardment/Mizzix's Mastery: "you choose the order of copies as you cast them"): several copies to cast one by one
  // (no choice among them): the caster orders them first, as a loop over objects does (CR 608.2f)
  if (st.copyIn !== undefined && st.select === undefined && objects.length > 1) {
    const byId = new Map(objects.map((h) => [h.id, h]));
    const ids = g.choose({
      kind: 'order', player: who, prompt: 'Choose the order in which to cast the copies.',
      items: objects.map((h) => ({ id: h.id, label: g.nameOf(h.id) })), rules: ['CR 608.2g'],
    }).ids;
    objects = ids.flatMap((id) => { const h = byId.get(id); return h ? [h] : []; });
  }
  // std-cardcopy-7 (CR 608.2d, 202.3): "cast up to three of the copies", "any number of spells with total mana value 6 or less from among the copies": one choice of
  // the objects to cast among those that can be cast now, with the limits read once (CR 608.2h); each chosen one is then cast without asking again
  let chosenAll = false;
  if (st.select !== undefined && st.play !== true) {
    const castable = objects.filter((h) => { const o = g.s.objects[h.id]; return o !== undefined && caster.check(g, who, o.id, opts) === null; });
    const ids = castable.map((h) => h.id);
    const max = st.select.max === undefined ? ids.length : Math.max(0, Math.min(ids.length, Math.floor(evalQty(cx, st.select.max) ?? 0)));
    const total = st.select.totalManaValue === undefined ? undefined : evalQty(cx, st.select.totalManaValue);
    if (st.select.totalManaValue !== undefined && total === undefined) return NOTHING; // CR 608.2b: an amount that fails to determine casts nothing
    const limit = total === undefined ? undefined : { stat: 'manaValue' as const, op: '<=' as const, value: total, values: Object.fromEntries(ids.map((id) => [id, groupStat(g.s, { kind: 'object', id }, 'manaValue')])) };
    const picked = max === 0 ? [] : g.choose({
      kind: 'chooseObjects', player: who, prompt: `Choose the spells to cast${opts.free || freeAlt ? ' without paying their mana costs' : ''}${total !== undefined ? ` (total mana value ${total} or less)` : ''}.`,
      options: ids, min: st.optional === false ? max : 0, max, ...(limit !== undefined ? { limit } : {}), ...(st.copyIn === undefined ? { ordered: true } : {}), rules: ['CR 608.2d', 'CR 608.2g'],
    }).ids;
    objects = picked.map((id) => castable.find((h) => h.id === id)!);
    chosenAll = true;
  }
  let landsPlayed = 0;
  const reduced: ObjHandle[] = [];
  if (cardReduce !== undefined) for (const h of objects) { const c = g.s.objects[h.id]; if (c !== undefined && c.kind === 'card' && c.zone !== 'stack' && c.zone !== 'battlefield' && c.castReduce === undefined) { c.castReduce = cardReduce; reduced.push(h); } }
  try {
  for (const h of objects) {
    const o = g.s.objects[h.id];
    // only cards that aren't spells or permanents can be cast (CR 601.2a); FAST5X E26: or the copy of a card this step just created (CR 707.12)
    if (!o || (o.kind !== 'card' && !(st.copyIn !== undefined && o.kind === 'spellCopy')) || o.zone === 'stack' || o.zone === 'battlefield') continue;
    if (st.from !== undefined && o.zone !== st.from) continue; // edh-next-50 (CR 601.2, 400.7): "cast ~ from your graveyard": a card that is no longer there is not cast
    const name = g.nameOf(o.id);
    // CR 406.3, 702.75a: a question goes to `who` only (core/view.ts#redactDecision): a face-down card that player may look at is named in it
    const asked = o.faceDown && g.player(who).hasLost !== true && canSee(g.s, o, who) ? realName(g, o) : name; // a player who left: the question goes to another (CR 800.4g)
    // FAST5X E26 (CR 305.9, 702.75a): "play" a land card: it is played as a land (never cast) as part of this resolution, if the player can play one now
    if (st.play === true && hasLandFace(g, o.id)) {
      const lands = resolutionLandPlayer();
      if (!lands) return byHand(cx, st, 'the land rules are not loaded in this module graph (CR 305.1)');
      const no = lands.check(g, who, o.id);
      // CR 712.12: a modal double-faced card with a spell face may instead be cast (its spell face); otherwise a land card is only played (CR 305.9)
      const castable = hasNonlandFace(g, o.id) && caster.check(g, who, o.id, opts) === null;
      if (no && !castable) {
        const line = uncastLine(g, who, o.id, `${g.player(who).name} can't play ${name} now: ${no.message}`);
        g.log(line.text, { ...(line.privateText ? { privateText: line.privateText } : {}), rules: ['CR 608.2g', ...no.rules], level: 'info' });
        continue;
      }
      if (!no) {
        const choice = g.choose({
          kind: 'chooseOption', player: who, prompt: `Play ${asked}?`, min: st.optional ? 0 : 1, max: 1, rules: ['CR 608.2d', 'CR 305.2a', 'CR 712.12'],
          options: [{ id: 'land', label: 'Play it as a land' }, ...(castable ? [{ id: 'cast', label: `Cast it${opts.free || freeAlt ? ' without paying its mana cost' : ''}` }] : [])],
        }).ids[0];
        if (choice === undefined) continue;
        if (choice === 'land') {
          const id = lands.play(g, who, o.id);
          if (id) { rebase(cx, h.id, { id, zone: 'battlefield' }); landsPlayed++; } // CR 400.7h; edh-c-114 (CR 608.2c, 305.1): a land played this way is "done" for "If you don't, ..." (Djinn of Wishes)
          continue;
        }
        // 'cast': below, without asking again
        const id = caster.cast(uncancellable(g), who, o.id, opts);
        if (!id) continue;
        const spell: ObjHandle = { id, zone: 'stack' };
        rebase(cx, h.id, spell);
        spells.push(spell);
        continue;
      }
    }
    const denial = caster.check(g, who, o.id, opts);
    if (denial) {
      const line = uncastLine(g, who, o.id, `${g.player(who).name} can't cast ${name} now: ${aboutThem(denial.message)}`);
      g.log(line.text, { ...(line.privateText ? { privateText: line.privateText } : {}), rules: ['CR 608.2g', ...denial.rules], level: 'info' });
      // trek-21 (CR 601.2, 608.2g; Lieutenant Nyota Uhura review): a card that could not be cast is not cast: a later "the rest" counts it (the binding keeps only the spells cast)
      if (st.dropUncast === true && st.what.ref === 'bound') { const own = cx.bindings.get(st.what.name); if (own) own.objects = own.objects.filter((x) => x.id !== h.id); } // (only the choice's own binding: the group it was chosen from keeps the card)
      continue;
    }
    if (st.optional && !chosenAll) {
      // an alternative cost of nothing is a cast without paying the mana cost (suspend's last time counter, CR 702.62a): no cost to name
      const nothing = alternative !== undefined && JSON.stringify(alternative.cost) === '{}';
      // CR 712.11a: "cast it transformed" casts its back face: the question names that face (a Siege's back face, CR 310.12b)
      const back = opts.transformed && (!o.faceDown || canSee(g.s, o, who)) ? g.s.defs[o.defId]?.faces[1]?.name : undefined;
      const yes = g.choose({
        kind: 'yesNo', player: who, prompt: `Cast ${asked}${opts.transformed ? ' transformed' : ''}${opts.free || nothing || freeAlt ? ' without paying its mana cost' : ''}${alternative && !freeAlt ? (nothing ? ` (${alternative.name})` : ` for its ${alternative.name} cost${altCostWords(alternative.cost) ? ` ${altCostWords(alternative.cost)}` : ''}`) : ''}?${back && back !== asked ? ` It is cast as ${back}.` : ''}`, yesLabel: 'Cast it', noLabel: "Don't cast it", rules: ['CR 608.2d', 'CR 608.2g'],
      }).yes;
      if (!yes) continue;
    }
    const id = caster.cast(uncancellable(g), who, o.id, opts); // CR 608.2g: part of the resolution, never taken back alone
    if (!id) continue;
    const spell: ObjHandle = { id, zone: 'stack' };
    rebase(cx, h.id, spell); // CR 400.7h
    spells.push(spell);
  }
  // edh-k-42 (CR 724.1, 608.2; Word of Command): "If the chosen card is cast as a spell, you control the player while that spell is resolving."
  if (st.controlCaster !== undefined && spells.length > 0 && who !== cx.controller && resolvePlayers(cx, st.controlCaster).includes(who) && g.player(cx.controller).hasLost !== true) {
    for (const h of spells) { const o = g.s.objects[h.id]; if (o?.stack !== undefined) { o.stack.controlCaster = cx.controller; o.stack.controlOf = who; } }
  }
  } finally {
    // the reduction belongs to this one cast: a card that was not cast keeps none (CR 601.2f, 400.7)
    for (const h of reduced) { const c = g.s.objects[h.id]; if (c !== undefined && c.zone !== 'stack') delete c.castReduce; }
  }
  bindAs(cx, st.as, spells);
  // Cloud r4-repl (CR 614.1a, 400.7, 611.2c): "If that spell would be put into a graveyard, exile it instead": a replacement effect of this resolution for each spell
  // just cast, about that object on the stack only (a fixed handle: once it resolves or leaves the stack it is a new object the effect no longer sees); std-rw7
  // (CR 614.1a, 205.2a): with `types`, only a spell of one of those card types ("If an instant or sorcery spell cast this way would be put into your graveyard")
  if (st.graveyardInstead !== undefined && spells.length > 0) {
    const gi = st.graveyardInstead;
    runNested(cx, spells.map((h): EffectStep => ({
      op: 'effect', duration: { d: 'permanent' },
      effects: [{ s: 'replace', replaces: { ev: 'zoneChange', subject: { is: { ref: 'fixed', objects: [{ id: h.id, zone: h.zone }] }, ...(gi.yours === true ? { owner: 'you' } : {}), ...(gi.types !== undefined ? { types: [...gi.types] } : {}) }, from: 'stack', to: 'graveyard' }, body: { b: 'modify', destination: gi.to } }],
    })));
  }
  return did(spells.length + landsPlayed);
};
