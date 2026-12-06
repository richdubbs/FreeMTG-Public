/**
 * The `move` op (CR 400.7, 401.4, 610.3, 614.12; design 2.3 `Destination`): "exile target creature", "return it to its owner's hand", "put that card onto the
 * battlefield tapped under your control", "put them on the bottom of their owner's library in any order". Owner: WP14.
 *
 * Stages (design 8.6): the objects that can still be acted on; the destination evaluated once (controller, counters, position, what an entering Aura enchants);
 * the order of cards going to a library (CR 401.4: their owner arranges them); one `zoneChange` proposal per object (the performer calls `moveObject`); bindings
 * re-based onto the new objects (CR 400.7j); `link` stored on the source (CR 607.2a); `as` bound to the new objects.
 *
 * Forms this build does not run are resolved by hand, never approximated: a destination on the stack (that is casting or copying), and an `until` other
 * than the one below. The capability walker names them (`op:move.until.other`, `op:move.stack`) so a card that needs them is not classified as automated.
 * FAST4 MX1: "exile ... until ~ leaves the battlefield" (CR 610.3, `op:move.until`, OP_FORMS): if the source has already left the battlefield since the
 * ability triggered or was put onto the stack, nothing moves (CR 610.3a-b); otherwise the objects are exiled and a `GameState.untilMoves` record waits for
 * the source to leave (core/durations.ts), when they return (effects/until-return.ts, CR 610.3c-d). A source exiling itself is resolved by hand.
 * M6-3: face down (CR 406.3 exiled face down, CR 708.3 put onto the battlefield face down) is run; its capability is `layer:1b`.
 * Put onto the battlefield attacking: CR 508.4 (zones-util.ts).
 */
import { whoseTarget } from '../../rules/whose';
import { leavingTogether, renewedHandle } from '../../core/zones';
import { ceaseTokenInLibrary } from '../../core/sba-objects';
import { cardLine, seenPublicly, seersOf } from '../../core/view';
import type { Destination, Duration, EffectStep, KeywordAbilityDef, ObjectFilter, ObjRef } from '../../types/ability';
import type { ObjectId, PlayerId } from '../../types/ids';
import type { GameObject, LastKnown, ObjHandle, ZoneKind } from '../../types/state';
import { auraCanEnchantObject, auraCanEnchantPlayer, auraRestriction, enchantRestriction, graveyardEnchantRestriction, isAura, isEquipment, isFortification } from '../../rules/attachment';
import { faceChars, isPermanentCard, type Chars } from '../../rules/characteristics';
import { randomOrder } from '../../rules/random';
import type { DestinationFacts, ExecCtx, StepHandler, StepResult } from '../api';
import { performArrangeLibrary, performLink, performRenewLibrary } from '../perform';
import { readLink } from '../../statics/links';
import { commanderCardOf } from '../../statics/commander';
import { performExiledSeers, performLookedAtExiled, performUntilMove } from '../perform-direct';
import { attachable } from './zones-status';
import { proposeMeasured } from './lifedamage';
import { closeEnteringGroup, ENTERING_TOGETHER } from '../entering-together';
import { evalCond } from '../eval';
import { filterCtxOf, isCurrent, resolveObjs, resolvePlayers } from '../refs';
import { interchangeableCards } from './cards-util';
import { notesOf } from '../manual';
import { matchesFilter } from '../../rules/filter';
import {
  actOn, addToLink, bindAs, bindMoved, byHand, enterAttacking, enterBlocking, enteringAttacking, exiledLeavingStack, firstPlayer, libraryPosition, movedHandles, NOTHING, did, proposeMove, PUBLIC_ZONES, wholeNumber, type Moved,
} from './zones-util';

type Move = Extract<EffectStep, { op: 'move' }>;

/** FAST4 MX1: the value forms of `move` this handler runs (model/capabilities.ts; the walker names them, model/cap-walk.ts). */
export const OP_FORMS: readonly string[] = ['op:move.countersLastKnown' /* edh-m-21: CR 122.1, 608.2h */, 'op:move.flipped' /* edh-j-387: CR 710.4 */, 'op:move.until', 'op:move.remember', 'op:move.remember.name' /* edh-j-742: CR 607.2d, 201.3 (Magar of the Magic Strings) */, 'op:move.attackingAsReturned', 'op:move.statusIf', 'op:move.countersIf.when' /* edh-c-6: CR 614.1c, 608.2c */, 'op:move.countersIf' /* edh-perms-10: CR 614.1c */, 'op:move.arrangedBy' /* p2-dig-1: CR 401.4 */, 'op:move.ownerChoosesEnd' /* edh-zones-21: CR 401.4, 400.3 */, 'op:move.endChosenBy' /* edh-c-107: CR 401.4, 400.3 */, 'op:move.attackingOrPlaneswalkers' /* edh-zones-22: CR 508.4 */, 'op:move.enchantOnly' /* edh-perms-21: CR 303.4f */, 'op:move.attachedToPlayer' /* edh-d-29: CR 303.4f */, 'op:move.faceUpOrDown' /* edh-next-80: CR 708.3 */, 'op:move.becomes' /* edh-next-125: CR 614.1c, 613.4b */, 'op:move.asNonAura' /* edh-j-721: CR 614.1c, 303.4, 613.1f */, 'op:move.asAura' /* edh-next-140: CR 303.4f, 614.1c, 613.1d */, 'op:move.by' /* trek-23: CR 608.2c, 406.3 */, 'op:move.blocking' /* edh-j-357: CR 506.3e, 509.3a */, 'op:move.returnCounters' /* edh-j-616: CR 610.3c, 122.1 */]; // FAST5X E13: `remember` (craft, CR 702.167c); std-typechange-1: ninjutsu (CR 702.49c); std-typechange-2: `to.statusIf` (CR 608.2c, 508.4)

/**
 * FAST4 MX1 (CR 610.3): the one `until` a move runs: exiled until the source leaves the battlefield (`{d:'until', event:{ev:'zoneChange', subject:{self:true},
 * from:'battlefield'}}`, nothing else in the pattern). The capability walker uses the same test (model/cap-walk.ts#moveUntilForm), so a card with any
 * other form is never classified automated.
 */
/**
 * edh-perms-22 (CR 608.2c, 903.9; Flood of Tears, ruling 2019-07-12): `StepResult.attempted`, set only when a replacement effect put an object somewhere else than the destination (a commander
 * put into the command zone instead of the hand): every object the move was applied to as it last existed. Without such an object `before` says it all and nothing is added.
 */
function attemptedMore(moved: readonly Moved[], zone: string): { attempted?: LastKnown[] } {
  const all = moved.flatMap((m) => (m.before !== undefined ? [m.before] : []));
  const there = moved.filter((m) => m.before !== undefined && m.to?.zone === zone).length;
  return all.length > there ? { attempted: all } : {};
}

export function untilSourceLeaves(until: unknown, to: unknown): boolean {
  const u = (typeof until === 'object' && until !== null ? until : {}) as Record<string, unknown>;
  const e = (typeof u['event'] === 'object' && u['event'] !== null ? u['event'] : {}) as Record<string, unknown>;
  const subj = (typeof e['subject'] === 'object' && e['subject'] !== null ? e['subject'] : {}) as Record<string, unknown>;
  const dest = (typeof to === 'object' && to !== null ? to : {}) as Record<string, unknown>;
  return u['d'] === 'until' && Object.keys(u).length === 2 && e['ev'] === 'zoneChange' && e['from'] === 'battlefield' && Object.keys(e).sort().join() === 'ev,from,subject'
    && subj['self'] === true && Object.keys(subj).length === 1 && dest['zone'] === 'exile' && Object.keys(dest).length === 1;
}

/**
 * edh-next-136 (CR 610.3, 610.3a-b, 608.2b; Calix, Destiny's Hand, ruling 2020-01-24): exiled until ANOTHER object leaves the battlefield ("until target enchantment you
 * control leaves the battlefield"): `{d:'until', event:{ev:'zoneChange', subject:{is:<ObjRef>}, from:'battlefield'}}`, nothing else in the pattern. The object is read
 * as the move resolves: exactly one object on the battlefield (an illegal target is none, CR 608.2b); else the event has already happened and nothing is exiled (the
 * ruling). The record then waits for THAT object (as the source of an "until ~ leaves" record). The capability walker uses the same test (model/cap-walk.ts#moveUntilForm).
 */
export function untilObjectLeaves(until: unknown, to: unknown): boolean {
  const u = (typeof until === 'object' && until !== null ? until : {}) as Record<string, unknown>;
  const e = (typeof u['event'] === 'object' && u['event'] !== null ? u['event'] : {}) as Record<string, unknown>;
  const subj = (typeof e['subject'] === 'object' && e['subject'] !== null ? e['subject'] : {}) as Record<string, unknown>;
  const is = (typeof subj['is'] === 'object' && subj['is'] !== null ? subj['is'] : {}) as Record<string, unknown>;
  const dest = (typeof to === 'object' && to !== null ? to : {}) as Record<string, unknown>;
  return u['d'] === 'until' && Object.keys(u).length === 2 && e['ev'] === 'zoneChange' && e['from'] === 'battlefield' && Object.keys(e).sort().join() === 'ev,from,subject'
    && Object.keys(subj).length === 1 && (is['ref'] === 'target' || is['ref'] === 'bound') && dest['zone'] === 'exile' && Object.keys(dest).length === 1;
}

/**
 * edh-players-18 (CR 610.3, 726.3; Palace Jailer): the other `until` a move runs: exiled until a player becomes the monarch (`{d:'until', event:{ev:'monarch', player}}`,
 * nothing else in the pattern; the player an opponent of the controller or any player). The exile does not depend on the source (it may leave the battlefield; the objects
 * return when the next player becomes the monarch, not because one already is). The capability walker uses the same test (model/cap-walk.ts#moveUntilForm).
 */
export function untilMonarchBecomes(until: unknown, to: unknown): boolean {
  const u = (typeof until === 'object' && until !== null ? until : {}) as Record<string, unknown>;
  const e = (typeof u['event'] === 'object' && u['event'] !== null ? u['event'] : {}) as Record<string, unknown>;
  const dest = (typeof to === 'object' && to !== null ? to : {}) as Record<string, unknown>;
  return u['d'] === 'until' && Object.keys(u).length === 2 && e['ev'] === 'monarch' && Object.keys(e).length === 2 && (e['player'] === 'opponent' || e['player'] === 'any')
    && dest['zone'] === 'exile' && Object.keys(dest).length === 1;
}

/** The face a card enters the battlefield with (CR 712.13-712.14a): the face it had on the stack, its back face when put there "transformed", else the front. */
function enteringFace(g: ExecCtx['g'], o: GameObject, transformed: boolean): number | null {
  const def = g.s.defs[o.defId];
  if (!def) return null;
  if (transformed) {
    // CR 712.14a: only a double-faced card can enter transformed; any other card stays where it is.
    const dfc = def.faces.length === 2 && (def.layout === 'transform' || def.layout === 'modal_dfc' || def.layout === 'double_faced_token');
    return dfc ? 1 : null;
  }
  return o.zone === 'stack' ? o.stack?.face ?? o.face : o.zone === 'battlefield' ? o.face : 0;
}

/** CR 400.4a, 712.14b: an instant or sorcery (or a modal double-faced card whose entering face isn't a permanent) can't enter the battlefield. */
function canEnter(g: ExecCtx['g'], o: GameObject, face: number): Chars | null {
  const def = g.s.defs[o.defId];
  if (!def || face >= def.faces.length) return null;
  const c = faceChars(def, face);
  return isPermanentCard(c) ? c : null;
}

/**
 * Where the cards of one owner go in a library: `moves`, the order they are moved in (each move puts the card at `position`, so later moves end above
 * earlier ones), and `secret`, the order they must end in (first = highest) when nobody else may learn it. CR 401.4: the owner arranges them only when they
 * go to a specific position ("on top", "on the bottom", "second from the top") or the effect says "in any order"; cards put into a library at no particular
 * place ("shuffle ... into", the shuffle follows) or each at a random place are moved as listed, with no question.
 * H1 (CR 400.2, 401.4): an order chosen by the owner, or a random one, is not the order of the moves (the events and the log of each move are public): the
 * cards are moved as listed, then arranged (`core/zones.ts#arrangeInLibrary`).
 */
function libraryOrder(cx: ExecCtx, st: Move, owner: PlayerId, ids: ObjectId[]): { moves: ObjectId[]; secret: ObjectId[] | null; seer?: PlayerId } {
  const g = cx.g;
  if (ids.length < 2) return { moves: ids, secret: null };
  const specific = st.to.position !== undefined && st.to.position !== 'random';
  let topToBottom: ObjectId[];
  if (st.to.order === 'random') topToBottom = randomOrder(g, ids);
  else if (st.to.order === 'asBound' || (st.to.order === undefined && !specific)) {
    // To the bottom, the first card moved ends highest; to the top or an nth position, the last card moved ends highest.
    return { moves: st.to.position === 'bottom' ? ids : [...ids].reverse(), secret: null };
  } else {
    // CR 401.4: the owner of the cards may arrange them in any order (and doesn't reveal it); p2-dig-1: or the player the effect names (`arrangedBy`, the one who looked)
    const by = st.to.arrangedBy !== undefined ? resolvePlayers(cx, st.to.arrangedBy)[0] : owner;
    if (by === undefined) return { moves: ids, secret: null }; // nobody to arrange them (CR 101.3): as listed
    if (interchangeableCards(g, ids)) return { moves: ids, secret: null }; // copies of one card: every order is the same
    // CR 903.9b, 616.1: the command zone replacement is offered as each card moves, after this question; the question says so for a commander among them
    const commanders = ids.filter((id) => { const o = g.s.objects[id]; return o !== undefined && !o.faceDown && commanderCardOf(g.s, o) !== undefined; });
    const names = commanders.map((id) => g.nameOf(id)).join(' and ');
    const note = commanders.length === 0 ? ''
      : by === owner ? ` ${names} ${commanders.length === 1 ? 'is your commander' : 'are your commanders'}: next you may put ${commanders.length === 1 ? 'it' : 'them'} into the command zone instead, and the other cards keep this order.`
        : ` ${names} ${commanders.length === 1 ? 'is a commander' : 'are commanders'}: next ${g.player(owner).name} may put ${commanders.length === 1 ? 'it' : 'them'} into the command zone instead, and the other cards keep this order.`;
    const whose = by === owner ? 'your' : `${g.player(owner).name}'s`;
    // cards going to the bottom: the question says where they go, so "nearest the top" does not read as if they went on top
    const ask = st.to.position === 'bottom'
      ? `these cards go on the bottom of ${whose} library: put them in order, the first one nearest the top (the last one ends up at the very bottom).`
      : `put these cards in order, the first one nearest the top of ${whose} library.`;
    const ans = g.choose({
      kind: 'order', player: by, prompt: `${notesOf(cx).sourceName}: ${ask}${note}`,
      // edh-zones-14 (CR 406.3, 401.4; Scroll Rack): a card of theirs exiled face down that the arranging player looked at is named to them, not "a face-down card"
      items: ids.map((id) => {
        const o = g.s.objects[id];
        return { id, label: o !== undefined && o.faceDown && o.owner === by ? g.s.defs[o.defId]?.faces[o.face]?.name ?? g.nameOf(id) : g.nameOf(id) };
      }), rules: ['CR 401.4', ...(commanders.length > 0 ? ['CR 903.9b'] : [])],
    });
    topToBottom = ans.ids.filter((id) => ids.includes(id));
    // CR 401.4: the player who arranged the cards was shown them by name and knows which card is where; they keep seeing them (nobody else does) until the
    // library is shuffled
    return { moves: ids, secret: topToBottom, seer: by };
  }
  return { moves: ids, secret: topToBottom };
}

/**
 * CR 303.4f-g: an Aura put onto the battlefield without being cast is attached to an object chosen as it enters (not targeted) by the player putting it there;
 * with no legal object it stays where it is. Returns the object it will enchant, null when it stays, or 'manual' when this build can't tell what it may enchant.
 */
function auraHost(cx: ExecCtx, o: GameObject, c: Chars, controller: PlayerId, given: ObjHandle | undefined, only?: ObjectFilter): ObjectId | null | 'manual' {
  const kw = auraRestriction(c);
  if (kw?.player !== undefined && (only !== undefined || given !== undefined)) return null; // edh-c-68 (CR 303.4g; Iridescent Drake): an Aura that enchants a player cannot be attached to the named object either; edh-perms-21 (CR 303.4g): "Only creatures can be enchanted this way": an Aura that enchants a player has no legal object, it stays
  if (!kw) return 'manual'; // an enchant restriction the compiler did not read
  const s = cx.g.s;
  const entering: GameObject = { ...o, controller, zone: 'battlefield' }; // "you" of the enchant filter is the player it enters under (CR 303.4f)
  // CR 303.4f, 303.4g: "Enchant player" / "Enchant opponent": its controller chooses a player it can enchant (not targeted); with none it stays where it is
  if (kw.player !== undefined) {
    const players = cx.g.apnap().filter((p) => auraCanEnchantPlayer(s, entering, kw, p));
    if (players.length === 0) return null;
    if (players.length === 1) return players[0]!; // one player it can enchant is no choice
    const pick = cx.g.choose({
      kind: 'chooseOption', player: controller, prompt: `Choose the player ${cx.g.nameOf(o.id)} enchants as it enters the battlefield.`, min: 1, max: 1,
      options: players.map((p) => ({ id: p, label: cx.g.player(p).name })), rules: ['CR 303.4f'],
    });
    return players.find((p) => p === pick.ids[0]) ?? null;
  }
  // CR 303.4f, 702.5a: "Enchant creature card in a graveyard" (Animate Dead): its controller chooses such a card in any graveyard as it enters
  if (graveyardEnchantRestriction(c) === kw) {
    if (only !== undefined) return null; // an effect's own description ("only creatures can be enchanted this way") is of permanents
    const cards = s.players.flatMap((p) => s.zones.graveyard[p.id] ?? []).filter((id) => { const t = s.objects[id]; return t !== undefined && auraCanEnchantObject(s, entering, c, kw, t); });
    if (given) return cards.includes(given.id) ? given.id : null;
    if (cards.length === 0) return null;
    if (cards.length === 1) return cards[0]!; // CR 303.4f: one card it can enchant is no choice (no question, so a loop of such entries stays a loop of mandatory actions, CR 104.4b)
    const pick = cx.g.choose({ kind: 'chooseObjects', player: controller, prompt: `Choose what ${cx.g.nameOf(o.id)} enchants as it enters the battlefield.`, options: cards, min: 1, max: 1, rules: ['CR 303.4f'] });
    return pick.ids[0] ?? null;
  }
  // edh-perms-21 (CR 303.4f, 303.4g; Retether): "Only creatures can be enchanted this way": besides what the Aura can enchant, the object must match the effect's own description (`to.enchantOnly`)
  const legal = (t: GameObject | undefined): boolean => t !== undefined && t.zone === 'battlefield' && !t.phasedOut && auraCanEnchantObject(s, entering, c, kw, t)
    && (only === undefined || matchesFilter(s, t, only, filterCtxOf(cx)));
  if (given) return legal(s.objects[given.id]) ? given.id : null; // "attached to that creature": that one, or nothing (CR 303.4g)
  const options = s.zones.battlefield.filter((id) => legal(s.objects[id]));
  if (options.length === 0) return null;
  if (options.length === 1) return options[0]!; // CR 303.4f: one object it can enchant is no choice
  const ans = cx.g.choose({
    kind: 'chooseObjects', player: controller, prompt: `Choose what ${cx.g.nameOf(o.id)} enchants as it enters the battlefield.`,
    options, min: 1, max: 1, rules: ['CR 303.4f'],
  });
  return ans.ids[0] ?? null;
}

/**
 * edh-next-140 (CR 303.4f, 205.1a, 613.1d, 613.1f): the enchant keyword ability "Enchant <filter>" an object entering as an Aura gets (effects/perform-events.ts#applyEnterFacts adds it).
 */
export function asAuraEnchant(enchant: ObjectFilter): KeywordAbilityDef {
  return { kind: 'keyword', keyword: 'enchant', filter: enchant, text: 'Enchant' } as KeywordAbilityDef;
}

/** edh-next-140: the characteristics an object entering as an Aura will have (its card types and subtypes Enchantment and Aura only; its own abilities kept unless it loses the others). */
function asAuraChars(c: Chars, a: NonNullable<Destination['asAura']>): Chars {
  const kw = asAuraEnchant(a.enchant);
  const own = a.losesOthers === true ? [] : c.abilities;
  const added = [kw, ...a.abilities].map((def, i) => ({ key: `asAura:${i}`, def }));
  return { ...c, types: ['Enchantment'], subtypes: ['Aura'], abilities: [...own, ...added] as Chars['abilities'], keywords: [...(a.losesOthers === true ? [] : c.keywords.filter((k) => k.keyword !== 'enchant')), kw] };
}

const zoneWords: Record<ZoneKind, string> = {
  battlefield: 'onto the battlefield', graveyard: "into its owner's graveyard", hand: "into its owner's hand", library: "into its owner's library",
  exile: 'into exile', stack: 'onto the stack', command: 'into the command zone',
};

const NTH_WORDS = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
/** CR 401.4: where in its owner's library a moved card went ("on top of", "on the bottom of", "into ... third from the top"); a random place keeps the plain words. */
function libraryWords(position: DestinationFacts['position']): string {
  if (position === 'top' || position === 0) return "on top of its owner's library";
  if (position === 'bottom') return "on the bottom of its owner's library";
  if (typeof position !== 'number') return zoneWords.library; // not determined
  const n = position + 1;
  return `into its owner's library ${NTH_WORDS[n - 1] ?? `${n}${n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th'}`} from the top`;
}

/**
 * "... can't be put onto the battlefield and stays where it is" (CR 400.4a, 303.4g, 712.14a). C3 (audit 2026-10-12, CR 400.2): cards every player can see are
 * named in one line; a card some player can't see (it stays in a hand or a library) gets a line of its own that names it only to those who can.
 */
function logStayed(g: ExecCtx['g'], ids: readonly ObjectId[]): void {
  if (ids.length === 0) return;
  const opts = { rules: ['CR 400.4a', 'CR 303.4g', 'CR 712.14a'], level: 'info' as const };
  const stays = (names: string[]) => `${names.join(', ')} can't be put onto the battlefield and stay${names.length === 1 ? 's' : ''} where ${names.length === 1 ? 'it is' : 'they are'}.`;
  const seen = ids.map((id) => ({ id, seers: seersOf(g.s, g.s.objects[id]!), open: seenPublicly(g.s, g.s.objects[id]!) }));
  const open = seen.filter((x) => x.open);
  if (open.length > 0) g.log(stays(open.map((x) => g.nameOf(x.id))), opts);
  for (const x of seen) {
    if (x.open) continue;
    const line = cardLine(g.s, x.seers, stays([g.nameOf(x.id)]), stays(['A card']));
    g.log(line.text, { ...opts, ...(line.privateText ? { privateText: line.privateText } : {}) });
  }
}

/**
 * edh-perms-10 (CR 614.1c, 613.1d; Teferi's Time Twist ruling of 2019-05-03: "consider any effects that will modify that permanent's characteristics once it's on the battlefield, including
 * that permanent's own abilities that affect only itself"): does the card have an ability of its own that changes its own card types (a Theros god that isn't a creature below its
 * devotion, a Vehicle, a land that becomes a creature)? Then whether it enters as a creature is not its printed types, and a `countersIf` entry judged on types is left to the players.
 * Read from the words of the card's static abilities, automated or not (an ability the engine does not understand is still a possible type change); triggered and activated abilities
 * are not working as it enters.
 */
const OWN_TYPE_CHANGE = /\b(?:isn't|is not|aren't|are not) (?:a|an) [\w -]*?(?:creature|artifact|enchantment|land|planeswalker)\b|\b(?:is|are|becomes?|become) (?:a|an) [\w/ -]*?(?:creature|artifact|enchantment|land)\b/i;
// (review: also a card that enters as a copy or with a choice of its own, "as ~ enters", and one that is a creature only away from the battlefield, "as long as ~ isn't on the battlefield, it's a 1/1 ...")
const OWN_ENTERS_CHOICE = /\benters? as (?:a|an) (?:copy|clone)\b|\bas (?:this|~|it)\b[^.]*\benters?\b|isn't on the battlefield|\bit's an? [^,.]*\bcreature\b/i;
function changesOwnTypes(g: { s: { defs: Record<string, { faces: { abilities?: { text?: string; kind?: string }[] }[] }>; objects: Record<string, GameObject> } }, o: GameObject): boolean {
  const def = g.s.defs[o.defId];
  if (def === undefined) return false;
  return def.faces.some((f) => (f.abilities ?? []).some((a) => (a.kind === 'static' || a.kind === 'manual' || a.kind === 'replacement') && (OWN_TYPE_CHANGE.test(a.text ?? '') || OWN_ENTERS_CHOICE.test(a.text ?? ''))));
}

/**
 * edh-next-32 review (CR 614.12, 613.1d; Recommission ruling 2022-10-14): another permanent on the battlefield whose static ability makes a whole group of permanents creatures or other types
 * ("Each noncreature artifact is an artifact creature", Opalescence) changes what enters. The cards entering are judged on their printed types here, so such a battlefield is left to the player.
 */
function groupTypeChangerOnBattlefield(g: { s: { defs: Record<string, { faces: { abilities?: { text?: string; kind?: string }[] }[] }>; objects: Record<string, GameObject> } }): boolean {
  return Object.values(g.s.objects).some((x) => x.zone === 'battlefield' && (g.s.defs[x.defId]?.faces ?? []).some((f) => (f.abilities ?? []).some((a) => (a.kind === 'static' || a.kind === 'manual' || a.kind === 'replacement') && OWN_TYPE_CHANGE.test(a.text ?? '') && /\b(?:each|all|every|other)\b/i.test(a.text ?? ''))));
}

/** edh-perms-10 (CR 614.1c, 608.2c): `to.countersIf`: the counters the move gives, plus those of every entry whose description the card matches before it moves, added kind by kind. */
function withCountersIf(cx: ExecCtx, o: GameObject, base: { kind: string; count: number }[], extra: Destination['countersIf']): { kind: string; count: number }[] {
  const out = base.map((x) => ({ ...x }));
  for (const e of extra ?? []) {
    if (!matchesFilter(cx.g.s, o, e.if, filterCtxOf(cx))) continue;
    if (e.when !== undefined && !evalCond(cx, e.when)) continue; // edh-c-6 (CR 608.2c): a condition of the resolving ability
    for (const c of e.counters) {
      const n = wholeNumber(cx, c.count);
      if (n === undefined || n <= 0) continue;
      const hit = out.find((x) => x.kind === c.kind);
      if (hit) hit.count += n; else out.push({ kind: c.kind, count: n });
    }
  }
  return out;
}

export const move: StepHandler<Move> = (cx, st) => enteringAttacking(cx, st.to.attacking, () => moveStep(cx, st)); // trek-8 review (CR 508.4): see zones-util.ts#enteringAttacking
const moveStep: StepHandler<Move> = (cx, st) => {
  const to: Destination = st.to;
  // Forms of the step this build does not run (named by the capability walker; never approximated).
  if (st.until && !untilSourceLeaves(st.until, to) && !untilMonarchBecomes(st.until, to) && !untilObjectLeaves(st.until, to)) return byHand(cx, st, 'a move that lasts until this event happens (CR 610.3) is not automated yet');
  if (to.zone === 'stack') return byHand(cx, st, 'putting an object onto the stack is casting or copying it (CR 601.2a, 707.10), not a move');

  const g = cx.g;
  if (st.until && untilSourceLeaves(st.until, to) && !(isCurrent(cx, cx.source) && cx.source.zone === 'battlefield')) {
    // CR 610.3a-b: the source left the battlefield after the ability triggered or was put onto the stack: the event has happened, the object doesn't move
    g.log(`${g.nameOf(cx.source.id)} has already left the battlefield: nothing is exiled.`, { rules: ['CR 610.3a', 'CR 610.3b'], level: 'info' });
    bindAs(cx, st.as, []);
    return NOTHING;
  }
  // edh-players-18 (CR 610.3a-b, 726.3; Palace Jailer): the event the exile lasts until (a player becomes the monarch) already happened after this ability was put onto the stack: the
  // object doesn't move. A stack object's timestamp is older than every later monarch change (core/designations.ts#setMonarch writes the counter as it stands then)
  if (st.until && untilMonarchBecomes(st.until, to) && cx.stackTimestamp !== undefined) {
    const who = ((st.until as { event: { player: string } }).event.player);
    const already = (g.s.designations.monarchLog ?? []).some((e) => e.timestamp > cx.stackTimestamp! && (who === 'any' || e.player !== cx.controller));
    if (already) {
      g.log(`A player has already become the monarch: ${g.nameOf(cx.source.id)} exiles nothing.`, { rules: ['CR 610.3a', 'CR 610.3b'], level: 'info' });
      bindAs(cx, st.as, []);
      return NOTHING;
    }
  }
  // edh-next-136 (CR 610.3a-b, 608.2b; Calix, ruling 2020-01-24): the object the exile lasts until is read now; when it is not one object on the battlefield (it left, or
  // the target is illegal) the event has already happened: nothing is exiled
  let watched: ObjHandle | undefined;
  if (st.until && untilObjectLeaves(st.until, to)) {
    const ws = resolveObjs(cx, (st.until as { event: { subject: { is: ObjRef } } }).event.subject.is).filter((h) => isCurrent(cx, h) && g.s.objects[h.id]?.zone === 'battlefield');
    if (ws.length !== 1) {
      g.log(`The permanent ${g.nameOf(cx.source.id)}'s exile lasts until is not on the battlefield: nothing is exiled.`, { rules: ['CR 610.3a', 'CR 610.3b', 'CR 608.2b'], level: 'info' });
      bindAs(cx, st.as, []);
      return NOTHING;
    }
    watched = { id: ws[0]!.id, zone: 'battlefield' };
  }
  // trek-23 re-review (CR 608.2b, 608.2c): the player the instruction names as the one who moves (`by`) does not exist ("up to one target opponent looks at the top card of your
  // library, then exiles it face down" with no opponent chosen, or the target became illegal): nobody performs the move, so nothing moves
  if (st.by !== undefined && resolvePlayers(cx, st.by).length === 0) {
    bindAs(cx, st.as, []);
    return NOTHING;
  }
  // edh-e-146 (CR 608.2b, 115.1; Witness the Future ruling 2021-11-19: "if the player is an illegal target as it resolves, the library won't be shuffled and any targeted cards
  // remain in the graveyard"): the destination's owner is a target player who is no longer a legal target (hexproof or shroud granted in response, or left the game): the instruction
  // names a player who does not exist now, so nothing moves
  if (to.owner?.ref === 'target' && resolvePlayers(cx, to.owner).length === 0) {
    bindAs(cx, st.as, []);
    return NOTHING;
  }
  const objs = actOn(cx, st.what).filter((h) => {
    const o = g.s.objects[h.id]!;
    if (o.kind === 'ability') return false; // an ability on the stack is not a card: it can't be moved, only countered (CR 113.7)
    if (o.kind === 'token' && o.zone !== 'battlefield') return false; // CR 111.8: a token that left the battlefield can't move again
    return o.zone !== to.zone || to.zone === 'library'; // an object isn't moved to the zone it's in (a library card can be moved within it)
  });
  if (objs.length === 0) {
    // edh-e-124 review (CR 701.24a; Gomazoa ruling 2009-10-01): nothing was put into a library, so "then those players shuffle" has no owner to shuffle (not even the source's)
    if (to.zone === 'library' && st.what.ref === 'union') {
      cx.libraryShuffled = new Set();
      if (to.position === 'top') for (const r of [st.what, ...st.what.of]) (cx.libraryOwners ??= new Map()).set(JSON.stringify(r), []);
    }
    bindAs(cx, st.as, []);
    return NOTHING;
  }
  // FAST4 MX1: the source exiling itself "until it leaves the battlefield" (a source that is also one of the objects: "exile all creatures ..." on a creature,
  // a permanent targeting itself) ends the duration in the same event; the engine does not decide what returns then: resolved by hand, never guessed. No
  // printed card does this in normal play (Temporary Lockdown and Pinnacle Starcage have mana value 3; Aligned Hedron Network is not a creature), so the
  // walker does not mark it; this is the run-time backstop (G11).
  if (st.until && untilSourceLeaves(st.until, to) && objs.some((h) => h.id === cx.source.id)) return byHand(cx, st, 'the source would exile itself until it leaves the battlefield (CR 610.3)');
  if (watched !== undefined && objs.some((h) => h.id === watched!.id)) return byHand(cx, st, 'the permanent would be exiled until it leaves the battlefield itself (CR 610.3)');

  // The destination, evaluated once (CR 608.2h). CR 400.3: an object goes to its OWNER's library, hand or graveyard whatever `owner` says.
  let controller: PlayerId | 'owner' = 'owner';
  if (to.zone === 'battlefield' && to.controller !== 'owner') {
    const p = firstPlayer(cx, to.controller);
    if (p === undefined) return NOTHING; // the player fails to determine (CR 608.2b)
    controller = p;
    // edh-next-143 (CR 110.2a, 608.2c; Pir's Whim): a group of players who each put the card they found onto the battlefield ("Each friend searches their library for a land
    // card, puts it onto the battlefield tapped"): each object enters under the control of the player of the group who owns it (they searched their own library). Only when every
    // object's owner is one of those players; otherwise the first player of the group, as before
    const group = resolvePlayers(cx, to.controller);
    if (group.length > 1 && objs.every((h) => group.includes(g.s.objects[h.id]?.owner ?? ''))) controller = 'owner';
  }
  const counters: { kind: string; count: number }[] = [];
  for (const c of to.counters ?? []) {
    const n = wholeNumber(cx, c.count);
    if (n !== undefined && n > 0) counters.push({ kind: c.kind, count: n });
  }
  // "Attached to that creature": the host as it is now, if it is still a permanent (actOn drops a phased-out one, CR 702.26b). When it is gone, only an Aura
  // depends on it (CR 303.4i: it stays where it is); an Equipment or Fortification enters unattached (CR 301.5e), any other permanent ignores it (CR 303.4h).
  const givenHost = to.attachedTo ? actOn(cx, to.attachedTo).find((h) => h.zone === 'battlefield') : undefined;
  const hostGone = to.attachedTo !== undefined && givenHost === undefined;
  // edh-d-29 (CR 303.4f, 303.4g; Bitterheart Witch): "attached to target player": that player as it is now (a player who left the game is no host: the Aura stays)
  const givenPlayer = to.attachedToPlayer !== undefined ? firstPlayer(cx, to.attachedToPlayer) : undefined;

  // CR 401.4: cards going to a library together are ordered by their owner (one decision per owner, APNAP order, CR 101.4).
  let ordered = objs;
  // edh-j-742 (CR 607.2d, 201.3; Magar of the Magic Strings): the name each card has before it moves (the permanent it becomes remembers it under the link)
  const namesBefore = new Map<ObjectId, string>(st.remember?.nameOfMoved === true ? objs.map((h) => [h.id, g.nameOf(h.id)] as [ObjectId, string]) : []);
  const secret: { order: ObjectId[]; seer?: PlayerId }[] = [];
  const shownTo = new Map<ObjectId, PlayerId>(); // CR 400.2, 401.4: the player who arranged the cards saw them (the order question names them), so their log names them too
  const endOf = new Map<ObjectId, 'top' | 'bottom'>(); // edh-zones-21: the end of the library each card goes to, chosen by its owner (`to.ownerChoosesEnd`)
  if (to.zone === 'library') {
    ordered = [];
    if (to.ownerChoosesEnd === true || to.endChosenBy !== undefined) {
      // CR 608.2d, 101.4: the decisions in APNAP order of the owners, each owner deciding for their cards one at a time, before anything moves (CR 401.4: simultaneously)
      for (const owner of g.apnap()) {
        for (const h of objs) {
          if (g.s.objects[h.id]!.owner !== owner) continue;
          // edh-c-107 (Not Forgotten): the player the effect names chooses the end of the owner's library, not the owner (CR 401.4: "unless the effect says otherwise")
          const chooser = to.endChosenBy !== undefined ? resolvePlayers(cx, to.endChosenBy)[0] ?? owner : owner;
          const pick = g.choose({
            kind: 'chooseOption', player: chooser, min: 1, max: 1, prompt: chooser === owner ? `Put ${g.nameOf(h.id)} on the top or the bottom of your library?` : `Put ${g.nameOf(h.id)} on the top or the bottom of its owner's library?`,
            options: [{ id: 'top', label: 'the top' }, { id: 'bottom', label: 'the bottom' }], rules: ['CR 401.4', 'CR 608.2d'],
          }).ids[0];
          endOf.set(h.id, pick === 'bottom' ? 'bottom' : 'top');
        }
      }
    }
    for (const owner of g.apnap()) {
      const mine = objs.filter((h) => g.s.objects[h.id]!.owner === owner).map((h) => h.id);
      if (to.ownerChoosesEnd === true || to.endChosenBy !== undefined) {
        // edh-zones-21 (CR 401.4, 400.3; Aetherspouts): the owner picks the top or the bottom of their library for each of their cards, then arranges the ones for each end
        for (const end of ['top', 'bottom'] as const) {
          const here = mine.filter((id) => endOf.get(id) === end);
          const plan = libraryOrder(cx, { ...st, to: { ...st.to, position: end, order: 'chosen' } }, owner, here);
          for (const id of plan.moves) ordered.push(objs.find((h) => h.id === id)!);
          if (plan.secret) secret.push({ order: plan.secret, ...(plan.seer !== undefined ? { seer: plan.seer } : {}) });
          if (plan.seer !== undefined) for (const id of plan.moves) shownTo.set(id, plan.seer);
        }
        continue;
      }
      const plan = libraryOrder(cx, st, owner, mine);
      for (const id of plan.moves) ordered.push(objs.find((h) => h.id === id)!);
      if (plan.secret) secret.push({ order: plan.secret, ...(plan.seer !== undefined ? { seer: plan.seer } : {}) });
      if (plan.seer !== undefined) for (const id of plan.moves) shownTo.set(id, plan.seer);
    }
  }

  // edh-perms-10: counters that depend on the card types of what enters are not judged for a card whose own ability changes its types (see changesOwnTypes)
  if (to.zone === 'battlefield' && (to.countersIf ?? []).some((e) => e.if.types !== undefined || e.if.notTypes !== undefined)) {
    const odd = ordered.find((h) => changesOwnTypes(g, g.s.objects[h.id]!));
    if (odd === undefined && groupTypeChangerOnBattlefield(g)) return byHand(cx, st, 'a permanent on the battlefield changes the card types of a whole group, so whether the card enters as a creature is not its printed types (CR 614.12, 613.1d)');
    if (odd !== undefined) return byHand(cx, st, `${g.nameOf(odd.id)} has an ability of its own that changes its card types, so whether it enters as a creature is not its printed types (CR 614.1c, 613.1d)`);
  }
  // Stage 3 (design 8.6): every decision before anything moves. Where each object goes and how it enters; an Aura's object is chosen now (CR 303.4f: the
  // objects entering together are not on the battlefield yet, so it can't enchant one of them).
  const plans: { h: ObjHandle; dest: ZoneKind; facts: DestinationFacts }[] = [];
  const stayed: ObjectId[] = [];
  const ungated = new Set<ObjectId>(); // std-typechange-2: objects `to.statusIf` does not match (they enter untapped and not attacking)
  for (const h of ordered) {
    const o = g.s.objects[h.id]!;
    let dest: ZoneKind = to.zone;
    if (o.zone === 'stack' && exiledLeavingStack(g, o)) dest = 'exile'; // CR 702.34a, 702.127a
    const facts: DestinationFacts = { cause: dest === 'exile' ? 'exile' : 'effect' };
    if (dest === 'battlefield') facts.viaSource = cx.source.id; // edh-perms-9 (CR 608.2): "put onto the battlefield with this ability"
    if (dest === 'battlefield' && st.remember !== undefined) facts.remembered = resolveObjs(cx, st.remember.what).map((r) => r.id); // edh-k-35 (CR 702.167a): what it will remember, readable as it enters
    // edh-next-80 (CR 708.3, 400.7; Deathmist Raptor): "face up or face down": the player who moves it chooses, for each object, whether it enters face down
    const down = to.faceDown === true || (to.faceUpOrDown === true && to.faceDown === undefined && dest === 'battlefield'
      && g.choose({ kind: 'yesNo', player: cx.controller, prompt: `Put ${g.nameOf(o.id)} onto the battlefield face down?`, yesLabel: 'Face down', noLabel: 'Face up', rules: ['CR 708.3'] }).yes);
    if (down) facts.faceDown = true; // M6-3: CR 406.3 (exiled face down), 708.3 (put onto the battlefield face down)
    if (dest === 'battlefield' && down) {
      // M6-3, CR 708.3, 708.2a: turned face down before it enters, so it enters as a face-down 2/2 creature whatever the card is (its own "as enters" effects
      // don't apply, effects/replacements.ts#involved; an Aura enchants nothing: it is a creature, CR 303.4)
      facts.controller = controller === 'owner' ? o.owner : controller; // CR 110.2
      facts.faceDownInfo = { by: 'effect', profile: to.faceDownAs ?? 'plain' }; // edh-mana-keywords-12: or with set characteristics ("It's a Forest land.")
      if (to.tapped) { facts.tapped = true; facts.tappedByMove = true; }
      if (counters.length > 0) facts.counters = counters.map((x) => ({ ...x }));
    } else if (dest === 'battlefield') {
      const ctl = controller === 'owner' ? o.owner : controller; // CR 110.2
      const face = enteringFace(g, o, to.transformed === true);
      const c = face === null ? null : canEnter(g, o, face);
      if (face === null || !c) { stayed.push(o.id); continue; } // CR 400.4a, 712.14a-b: it stays in its zone
      if (to.asNonAura !== undefined) {
        // edh-j-721 (CR 614.1c, 303.4, 613.1d, 613.1f, 607.2d; Takklemaggot): an Aura card enters as an enchantment that is not an Aura, so it needs nothing to enchant; it loses its enchant
        // ability(ies) and gains the given abilities, and remembers the player the effect names (read by those abilities as the linked player)
        const asNon = to.asNonAura;
        const who = asNon.link === undefined ? undefined : resolvePlayers(cx, asNon.link.player)[0];
        facts.asNonAura = { abilities: asNon.abilities, enchants: c.keywords.filter((k) => k.keyword === 'enchant' && k.filter !== undefined).map((k) => k.filter!), ...(asNon.link !== undefined && who !== undefined ? { linkPlayer: { link: asNon.link.link, player: who } } : {}) };
      } else if (to.asAura !== undefined) {
        // edh-next-140 (CR 303.4f, 303.4g, 614.1c; Harold and Bob, rulings 2024-03-08): it enters as an Aura enchantment whose enchant ability the effect gives: its host is chosen with the
        // characteristics it will have (only Enchantment and Aura, the new abilities), and with nothing it could enchant it stays where it is
        const aura = asAuraChars(c, to.asAura);
        const host = hostGone ? null : auraHost(cx, o, aura, ctl, givenHost, to.enchantOnly);
        if (host === 'manual') return byHand(cx, st, `the engine can't tell what ${g.nameOf(o.id)} may enchant as it enters (CR 303.4f)`);
        if (host === null) { stayed.push(o.id); continue; } // CR 303.4g
        facts.attachTo = host;
        facts.asAura = { enchant: to.asAura.enchant, abilities: to.asAura.abilities, ...(to.asAura.losesOthers === true ? { losesOthers: true as const } : {}) };
      } else if (isAura(c) && to.attachedToPlayer !== undefined) {
        // edh-d-29 (CR 303.4f-g; Bitterheart Witch, Radiant Grace): an Aura that enchants players enters attached to the named player if it may; any other Aura, or a player
        // it can't enchant (protection from the Aura, an opponent-only Aura on yourself, a player who left), leaves it where it is
        const kw = enchantRestriction(c);
        if (!kw) return byHand(cx, st, `the engine can't tell what ${g.nameOf(o.id)} may enchant as it enters (CR 303.4f)`);
        const entering: GameObject = { ...o, controller: ctl, zone: 'battlefield' };
        if (givenPlayer === undefined || kw.player === undefined || !auraCanEnchantPlayer(g.s, entering, kw, givenPlayer)) { stayed.push(o.id); continue; }
        facts.attachTo = givenPlayer;
      } else if (isAura(c)) {
        const host = hostGone ? null : auraHost(cx, o, c, ctl, givenHost, to.enchantOnly);
        if (host === 'manual') return byHand(cx, st, `the engine can't tell what ${g.nameOf(o.id)} may enchant as it enters (CR 303.4f)`);
        if (host === null) { stayed.push(o.id); continue; } // CR 303.4g, 303.4i
        facts.attachTo = host;
      } else if (givenHost && (isEquipment(c) || isFortification(c))) {
        // CR 301.5e: attached only to an object it can legally equip (or fortify); otherwise it enters unattached. CR 303.4h: other permanents never attach.
        if (attachable(cx, o, g.s.objects[givenHost.id]!) === true) facts.attachTo = givenHost.id;
      }
      facts.controller = ctl;
      facts.face = face;
      if (to.flipped === true) facts.flipped = true; // edh-j-387 (CR 710.4)
      // std-typechange-2 (CR 608.2c): "If that card is an enchantment card, it enters tapped and attacking": the card as it is before it moves
      const gated = to.statusIf === undefined || matchesFilter(g.s, o, to.statusIf, filterCtxOf(cx));
      if (!gated) ungated.add(o.id);
      if (to.tapped && gated) { facts.tapped = true; facts.tappedByMove = true; }
      // edh-perms-10 (CR 614.1c, 608.2c): the extra counters of the entries whose description this card matches, as it is before it moves, added kind by kind
      const own = withCountersIf(cx, o, counters, to.countersIf);
      if (to.countersLastKnown === true) { // edh-m-21 (CR 122.1, 400.7, 608.2h): the counters the card had as it left the battlefield, from its last known information
        const lk = Object.values(g.s.lki).find((l) => l.newId === o.id && l.leftZone === 'battlefield');
        for (const [kind, n] of Object.entries(lk?.object.counters ?? {})) {
          if (n <= 0) continue;
          const hit = own.find((x) => x.kind === kind);
          if (hit) hit.count += n; else own.push({ kind, count: n });
        }
      }
      if (own.length > 0) facts.counters = own;
      // edh-next-125 (CR 614.1c, 613.1d, 613.4b, 608.2c; Dance of the Manse ruling 2019-10-04): "If X is 6 or more, those permanents are 4/4 creatures in addition to their other
      // types": each one ENTERS as a 4/4 creature (layers 4 and 7b on the new object from the moment it enters), when the resolving ability's condition holds as it moves
      if (to.becomes !== undefined && (to.becomes.when === undefined || evalCond(cx, to.becomes.when))) {
        const { when: _when, ...bc } = to.becomes;
        facts.becomes = bc;
      }
    }
    plans.push({ h, dest, facts });
  }

  // edh-e-124 (CR 701.24a, 400.3, 400.7): what each reference of this move (the whole group, each part of a union) names now, to remember its owners once the cards are in the library
  const groupToLibrary = to.zone === 'library' && st.what.ref === 'union';
  // only "put ~ and X on top of their owners' libraries, THEN those players shuffle": the players are the owners of the cards really put there. "Shuffle ~ and X into their owners' libraries" (no position)
  // is one instruction that shuffles the libraries even when the objects are not there (CR 701.24c-d), so it keeps reading the owners as last known
  const libraryRefs: { key: string; ids: ObjectId[] }[] = !groupToLibrary || to.position !== 'top' ? [] : [st.what, ...(st.what as Extract<ObjRef, { ref: 'union' }>).of]
    .map((r) => ({ key: JSON.stringify(r), ids: resolveObjs(cx, r).map((h) => h.id) }));
  // CR 400.2, 401.5: who could see each card before the group moves (as each card leaves a library the next one becomes its top card, which a "look at the
  // top card of your library any time" permission shows; the cards still to move were not seen that way)
  const sawBefore = new Map(plans.map((p) => [p.h.id, g.s.objects[p.h.id] ? seersOf(g.s, g.s.objects[p.h.id]!) : []] as const));
  // CR 401.2, 701.20: a card that is the top card of a library only for a moment as the group arrives (several cards into one library) is not revealed by
  // "play with the top card revealed"; only the card that ends on top is, and the board shows it
  const intoOneLibrary = new Map<PlayerId, number>();
  for (const p of plans) if (p.dest === 'library' && g.s.objects[p.h.id]) intoOneLibrary.set(g.s.objects[p.h.id]!.owner, (intoOneLibrary.get(g.s.objects[p.h.id]!.owner) ?? 0) + 1);
  const openBefore = new Set(plans.flatMap((p) => (g.s.objects[p.h.id] && seenPublicly(g.s, g.s.objects[p.h.id]!) ? [p.h.id] : [])));
  // Stage 4: one proposal per object, in order (CR 608.2f: they move together, as one batch of events).
  const moved: Moved[] = [];
  const intoLibrary = new Map<ObjectId, ObjectId>(); // H1: the object each card became in a library (for the secret arrangement below)
  const randomPlaces = new Set<PlayerId>();
  // FAST5X E28 review (CR 603.10a): permanents that leave together are each as they were before the first one left (a persist granted by another one moved)
  const previousGroup = ENTERING_TOGETHER.get(g);
  if (plans.filter((p) => p.dest === 'battlefield').length > 1) ENTERING_TOGETHER.set(g, new Set()); // pc-counters-1 (CR 614.12): the new objects join as they arrive; restored below
  try {
  leavingTogether(g, plans.flatMap((p) => (p.h.zone === 'battlefield' ? [p.h.id] : [])), () => {
    for (const plan of plans) {
      const { dest, facts } = plan;
      const h = renewedHandle(g, plan.h); // H1: a library card a shuffle renewed meanwhile (a replacement of an earlier move, CR 614.1a) is still that card
      const o = g.s.objects[h.id];
      if (!o || o.zone !== h.zone) continue; // a replacement of an earlier move took it meanwhile
      if (dest === 'library') {
        const position = to.ownerChoosesEnd === true || to.endChosenBy !== undefined ? endOf.get(plan.h.id) ?? 'top' : libraryPosition(cx, st.to.position, o.owner); // "at random" is drawn as the card moves (design 8.8 rule 2)
        if (position === undefined) continue; // the position fails to determine (CR 608.2b)
        facts.position = position;
        // CR 401.4, 701.24a: no named place ("shuffles it into their library", the shuffle a later step): the commander question says only "into your library"
        if (st.to.position === undefined && to.ownerChoosesEnd !== true && to.endChosenBy === undefined) facts.unplaced = true;
      }
      const from = o.zone;
      const name = g.nameOf(o.id);
      const owner = g.player(o.owner).name;
      let sawIt = (o.id === plan.h.id ? sawBefore.get(o.id) : undefined) ?? seersOf(g.s, o); // CR 400.2: who could see the card before it moved (a searched card: the searcher; a revealed one: everybody)
      const arranger = shownTo.get(plan.h.id);
      if (arranger !== undefined && !sawIt.includes(arranger)) sawIt = [...sawIt, arranger];
      const openIt = o.id === plan.h.id ? openBefore.has(o.id) : seenPublicly(g.s, o);
      const whose = whoseTarget(g, o.id); // read before the move: a permanent or spell, in a game of three or more players or beside a twin
      const logAt = g.s.log.length;
      const m = proposeMove(cx, h, dest, facts);
      if (!m.ok) continue;
      moved.push(m);
      // CR 614.1a, 614.6: a replacement that sent the card elsewhere wrote where it went ("is put into exile instead (Rest in Peace)."): the event was replaced, so
      // no second line says it again
      const toldInstead = g.s.log.slice(logAt).some((e) => (e.text.startsWith(`${name} is put `) || e.text.startsWith('A card is put ')) && e.text.includes(' instead ('));
      if (m.to?.zone === 'battlefield') ENTERING_TOGETHER.get(g)?.add(m.to.id); // the new object (CR 400.7) enters with the others
      if (m.to?.zone === 'library') {
        intoLibrary.set(plan.h.id, m.to.id);
        if (st.to.position === 'random') randomPlaces.add(g.s.objects[m.to.id]!.owner);
      }
      // FAST5X E25 (CR 406.3): a card exiled face down can be looked at only by the players who could see it as it was exiled ("search your library for a card,
      // exile it face down": the searcher; "look at the top two cards of your library and exile them face down": the player who looked), until it leaves exile
      if (m.to && m.to.zone === 'exile' && to.faceDown === true) performExiledSeers(g, [m.to.id], sawIt);
      if (m.to && !toldInstead) {
        // C3 (audit 2026-10-12; CR 400.2, 701.23e): a card that goes from a hidden zone into a hidden zone (a tutor's "put that card into your hand") is named only
        // to the players who saw it before or see it now; the others read "a card".
        const after = g.s.objects[m.to.id];
        // CR 401.4: a named place in the library ("on the bottom", "second from the top", or the end a player chose); no position ("shuffle it into") and "at random" keep the plain words
        const placed = (st.to.position !== undefined && st.to.position !== 'random') || to.ownerChoosesEnd === true || to.endChosenBy !== undefined;
        const where = m.to.zone === 'library' && dest === 'library' && placed ? libraryWords(facts.position) : zoneWords[m.to.zone];
        // a double-faced card put onto the battlefield with its back face up (CR 712.14) is named as what it becomes: "Fable of the Mirror-Breaker is put onto the battlefield with its back face up: Reflection of Kiki-Jiki."
        const backUp = after !== undefined && after.zone === 'battlefield' && !after.faceDown && after.face === 1 && g.nameOf(after.id) !== name ? `with its back face up: ${g.nameOf(after.id)}` : '';
        // CR 406.3, 402.3: a card exiled face down that is put into a hand is named in its own line to the players who see it there (its owner): it is no
        // longer face down, and the hand shows it (Necropotence: "Put that card into your hand at the beginning of your next end step.")
        const shownName = o.faceDown && after !== undefined && after.zone === 'hand' && !after.faceDown ? g.nameOf(after.id) : name;
        // CR 400.3, 404.1: a card leaving a graveyard for the battlefield, a hand or exile names whose graveyard it left (a reanimation from another player's,
        // graveyard hate), and a permanent that enters under another player's control than its owner names that player (CR 110.2a)
        const fromGraveyard = from === 'graveyard' && (m.to.zone === 'battlefield' || m.to.zone === 'hand' || m.to.zone === 'exile') ? ` from ${owner}'s graveyard`
          // CR 400.3, 101.4: a card another player puts onto the battlefield from their own hand ("each other player may put a creature card from their hand onto the
          // battlefield") names whose hand it came from
          : from === 'hand' && m.to.zone === 'battlefield' && o.owner !== cx.controller ? ` from ${owner}'s hand`
          // CR 406: a card leaving exile for a graveyard (a processor's "put a card an opponent owns from exile into that player's graveyard") says it came from exile,
          // so it is not read as a permanent of that name dying
          : from === 'exile' && m.to.zone === 'graveyard' ? ' from exile' : '';
        const enteredUnder =
          after?.zone === 'battlefield' && after.controller !== undefined
            ? after.controller !== o.owner
              ? ` under ${g.player(after.controller).name}'s control`
              : from === 'exile' && to.controller === 'owner' && !backUp
                ? " under its owner's control"
                : ''
            : '';
        // CR 614.1c: "put it onto the battlefield tapped" is said in this line (perform-events.ts#applyEnterFacts logs no separate "enters tapped" line for it)
        const tappedWord = facts.tappedByMove === true && facts.tappedWhy === undefined && after?.zone === 'battlefield' && after.tapped === true ? ' tapped' : '';
        const named = `${shownName}${whose} is put ${where}${tappedWord}${fromGraveyard}${enteredUnder}${backUp ? ` ${backUp}` : ''}${from === 'stack' && dest === 'exile' && to.zone !== 'exile' ? ' instead (it would leave the stack)' : ''}.`;
              const seenAfter = after !== undefined && !(after.zone === 'library' && (intoOneLibrary.get(after.owner) ?? 0) > 1); // not a moment's top card
        const line = cardLine(g.s, [...sawIt, ...(seenAfter ? seersOf(g.s, after) : [])], named, `A card is put ${where.replace("its owner's", `${owner}'s`)}.`, openIt || (seenAfter && seenPublicly(g.s, after)));
        g.log(line.text, {
          rules: [...(m.to.zone === 'exile' ? ['CR 701.13a'] : []), ...(dest !== to.zone ? ['CR 702.34a'] : []), 'CR 400.7', 'CR 608.2c'], level: 'action',
          ...(line.privateText ? { privateText: line.privateText } : {}),
        });
      }
    }
  });
  } finally { closeEnteringGroup(g, ENTERING_TOGETHER.get(g) === previousGroup ? undefined : ENTERING_TOGETHER.get(g)) /* edh-next-122 */; if (previousGroup) ENTERING_TOGETHER.set(g, previousGroup); else ENTERING_TOGETHER.delete(g); }
  // H1 (CR 400.2, 401.4): the order nobody else may learn, once every card is in its library; cards each put at a random place make the whole library new.
  for (const { order, seer } of secret) performArrangeLibrary(g, order.flatMap((id) => intoLibrary.get(id) ?? []), seer);
  for (const p of randomPlaces) performRenewLibrary(g, p);
  for (const m of moved) if (m.to?.zone === 'library') ceaseTokenInLibrary(g, g.renewedId(m.to.id)); // edh-next-66 (CR 111.7, 704.5d): a token put into a library is gone at once, counted by this step
  logStayed(g, stayed);
  // edh-perms-17 (CR 608.2c, 303.4g; Armored Skyhunter ruling): a chosen card that could not enter (an Aura that can't enchant anything) was not put onto the battlefield: it is no longer
  // among "the chosen cards", so "the rest" of the group it was chosen from (put on the bottom) includes it
  if (stayed.length > 0 && to.zone === 'battlefield' && st.what.ref === 'bound') {
    const b = cx.bindings.get(st.what.name);
    if (b !== undefined) cx.bindings.set(st.what.name, { ...b, objects: b.objects.filter((h) => !stayed.includes(h.id)) });
  }
  // std-rx27 (CR 122.1, 400.7): "exile it ... with a stash counter on it": the counters go on the card it became in exile (a counter put on a card, as a time
  // counter in exile; the counters a permanent enters with are its entering facts above)
  if (to.zone === 'exile' && counters.length > 0) {
    for (const h of moved.flatMap(movedHandles)) {
      if (h.zone !== 'exile') continue;
      for (const c of counters) proposeMeasured(cx, { ev: 'counters', change: 'put', on: { id: h.id, zone: 'exile' }, kind: c.kind, count: c.count });
    }
  }

  // CR 607.2a: the linked ability remembers the objects this one put somewhere everyone can see, added to what earlier resolutions put there (zones-util.ts).
  addToLink(cx, st.link, moved.flatMap(movedHandles).filter((h) => PUBLIC_ZONES.includes(h.zone))); // CR 712.21c: each card a melded permanent became
  // edh-next-62 (CR 406.3, 607.2a; rulings of Colfenor's Plans 2013-04-15, Kheru Mind-Eater 2017-08-25): a face-down card a static "you may look at the cards exiled with ~" lets its controller look at has been looked at
  if (st.remember) {
    // FAST5X E13 (CR 702.167c, 607.2a): each permanent put onto the battlefield remembers these objects in its own link store ("the exiled cards used to
    // craft it"); nothing else moved here, so they are read now
    const remembered = resolveObjs(cx, st.remember.what);
    // edhe103 (CR 702.55a, 607.2a; haunt): "exile it haunting target creature": the card put into exile remembers that creature in its own link store (`haunting`), which its triggered
    // ability that works in exile reads ("the creature it haunts"); only for a move to exile, so no earlier use of `remember` (craft's, to the battlefield) changes
    if (st.remember.nameOfMoved === true) {
      // edh-j-742 (CR 607.2d, 201.3): each permanent a card became remembers that card's name (before it moved) in its own link store
      for (const m of moved) {
        const name = m.before === undefined ? undefined : namesBefore.get(m.before.object.id);
        if (name === undefined) continue;
        for (const h of movedHandles(m)) if (h.zone === 'battlefield') performLink(g, h, st.remember.link, { values: [name] });
      }
    } else
    for (const h of moved.flatMap(movedHandles)) if (h.zone === 'battlefield' || (h.zone === 'exile' && to.zone === 'exile')) performLink(g, h, st.remember.link, { objects: remembered });
    // CR 702.55a: the log names the creature a card now haunts (the move line names only where the card went)
    if (st.remember.link === 'haunting' && to.zone === 'exile') {
      for (const h of moved.flatMap(movedHandles)) {
        if (h.zone !== 'exile') continue;
        for (const r of remembered) if (r.zone === 'battlefield') g.log(`${g.nameOf(h.id)} haunts ${g.nameOf(r.id)}${whoseTarget(g, r.id)}.`, { rules: ['CR 702.55a'], level: 'info' });
      }
    }
  }
  // CR 508.4: put onto the battlefield attacking.
  if (to.attacking !== undefined && to.attacking !== false) {
    const gatedIds = moved.flatMap((m) => (m.before !== undefined && ungated.has(m.before.object.id) ? [] : movedHandles(m))).flatMap((h) => (h.zone === 'battlefield' ? [h.id] : []));
    enterAttacking(cx, gatedIds, to.attacking);
  }
  // edh-j-357 (CR 506.3e, 509.3a; Aetherplasm): put onto the battlefield blocking this attacking creature, if it is still attacking its controller
  if (to.blocking !== undefined) {
    const attacker = actOn(cx, to.blocking).find((h) => h.zone === 'battlefield');
    if (attacker) {
      const ids = moved.flatMap((m) => (m.before !== undefined && ungated.has(m.before.object.id) ? [] : movedHandles(m))).flatMap((h) => (h.zone === 'battlefield' ? [h.id] : []));
      enterBlocking(cx, ids, attacker.id);
    }
  }
  if (st.until && (untilSourceLeaves(st.until, to) || untilMonarchBecomes(st.until, to) || watched !== undefined)) {
    // CR 610.3: the objects exiled this way wait for the source (or, edh-players-18, for a player to become the monarch) to leave the battlefield (only those that ended in exile: a commander put into the command zone
    // instead, CR 903.9a, was not exiled and doesn't return). Their previous zone is where each was when the move began.
    const objects = moved.flatMap((m) => (m.to && m.to.zone === 'exile' && m.before ? [{ object: { id: m.to.id, zone: m.to.zone }, back: m.before.leftZone }] : []));
    if (objects.length > 0) {
      performUntilMove(g, {
        // edh-next-136: a record that waits for another object has that object as its source, the event "it leaves the battlefield" (CR 610.3)
        id: g.newEffectId(), source: watched ?? { id: cx.source.id, zone: 'battlefield' }, controller: cx.controller,
        duration: watched !== undefined ? { d: 'until', event: { ev: 'zoneChange', subject: { self: true }, from: 'battlefield' } } : st.until as Extract<Duration, { d: 'until' }>,
        objects, sourceName: g.nameOf((watched ?? cx.source).id),
        ...(st.returnCounters !== undefined && untilSourceLeaves(st.until, to) ? { returnCounters: { ...st.returnCounters } } : {}),
      });
    }
  }
  bindMoved(cx, st.as, moved, to.zone);
  // edh-k-30 (CR 406.3, 400.7, 113.1; Evelyn, the Covetous): a card an ability (not a spell) put into exile is marked with the player who controlled that ability (filter `exiledByAbility`); it is a new object once it leaves exile
  if (to.zone === 'exile' && cx.stack !== null && cx.stack.kind !== 'spell') {
    for (const h of moved.flatMap(movedHandles)) {
      const o = h.zone === 'exile' ? cx.g.s.objects[h.id] : undefined;
      if (o !== undefined && o.kind === 'card') o.chosen = { ...(o.chosen ?? {}), exiledByAbility: cx.controller };
    }
  }
  // edh-e-124 (CR 701.24a, 400.3, 400.7; Void Stalker, Gomazoa): the owners of the cards this move really put into a library (a token too: it was put there, CR 111.7), per reference named
  if (groupToLibrary) cx.libraryShuffled = new Set(); // one shuffle per owner for the shuffle steps that follow (CR 701.24f)
  if (libraryRefs.length > 0) {
    const ownerOfOld = new Map<ObjectId, PlayerId>();
    for (const m of moved) if (m.to?.zone === 'library' && m.before !== undefined) ownerOfOld.set(m.before.object.id, m.before.object.owner);
    const memo = (cx.libraryOwners ??= new Map());
    for (const r of libraryRefs) memo.set(r.key, [...new Set(r.ids.flatMap((id) => (ownerOfOld.has(id) ? [ownerOfOld.get(id)!] : [])))]);
  }
  // trek-23 (CR 608.2c, 406.3; Vulcan Mind-Meld): the player the instruction names as the one who exiles (`by`) is remembered, for the rest of this resolution, as the exiler of each card
  // this move really put into exile (a card a replacement sent elsewhere was not exiled); one player only (none or several: nobody is remembered, so no permission reads one)
  if (st.by !== undefined && to.zone === 'exile') {
    const by = [...new Set(resolvePlayers(cx, st.by))];
    if (by.length === 1) for (const h of moved.flatMap(movedHandles)) if (h.zone === 'exile') (cx.exiledBy ??= new Map()).set(h.id, by[0]!);
    // edh-j-320 (CR 406.3, 607.2a; Shared Fate): with a `link`, the linked ability also remembers who exiled each card, for the static permission that reads "cards they exiled with ~"
    const src = cx.g.s.objects[cx.source.id];
    if (by.length === 1 && st.link && src && src.zone === cx.source.zone) {
      const prev = readLink(src, st.link);
      const mine = moved.flatMap(movedHandles).filter((h) => h.zone === 'exile' && prev?.objects?.some((o) => o.id === h.id));
      if (prev && mine.length > 0) performLink(cx.g, cx.source, st.link, { ...prev, exiledBy: { ...prev.exiledBy, ...Object.fromEntries(mine.map((h) => [h.id, by[0]!])) } });
    }
  }
  // edh-next-62 (CR 406.3, 607.2a): a face-down card a static "you may look at the cards exiled with ~" lets its controller look at has been looked at; edh-j-320: the exiler, when one is named, looks
  if (st.link) performLookedAtExiled(g, cx.source.id, moved.flatMap(movedHandles).map((h) => h.id), cx.exiledBy);
  // FAST5 T75 (CR 608.2c, 608.2h, 400.7): what a move to the hand really put there, as each card was before it moved ("if you put a Town card into your hand this way",
  // `{cond:'did', which, to:'hand'}`); only for a named step (only a named step's result can be read), only the cards that ended in the hand (a replacement may have put
  // one elsewhere); Cloud std-fin: the same for a move to exile ("if a creature card was exiled this way")
  // Cloud C7 (CR 608.2c, 608.2h, 400.7): every destination reports the same way ("if a creature card was exiled this way", "for each card put into a graveyard this
  // way", "if you put an artifact onto the battlefield this way"): only the objects that ended in the destination (a commander put into the command zone instead
  // of exile, CR 903.9a, was not exiled), as each was before it moved
  // edh-perms-22 (CR 608.2c, 903.9; Flood of Tears, ruling 2019-07-12): `attempted` is every object the move was applied to as it last existed, one a replacement effect put in the command zone instead too
  return st.as === undefined ? did(moved.length) : { ...did(moved.length), before: moved.flatMap((m) => (m.before !== undefined && m.to?.zone === to.zone ? [m.before] : [])), ...attemptedMore(moved, to.zone) };
};

