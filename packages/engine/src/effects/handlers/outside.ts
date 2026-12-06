/**
 * Cloud r3-mech: a card a player owns from outside the game put into their hand (CR 400.11b), the "wish" effects: "You may reveal a creature card you own from
 * outside the game and put it into your hand." (`reveal`) and "you may put a card you own from outside the game into your hand." Op: fromOutside.
 *
 * The cards a player owns outside the game are their sideboard (CR 400.11a, 100.4): `GameState.outside`, given by the game config (`PlayerConfig.sideboard`), as
 * learn reads them (effects/handlers/learn.ts). Outside the game a card has its front face's characteristics (CR 712.8a), a split card both halves combined (CR 709.4), so `filter` is matched against those:
 * card types (`types`: any of them, `allTypes`, `notTypes`, `anyOf` of such filters), colors, `multicolored: true` (edh-f-2) and name, the fields OUTSIDE_FILTER_FIELDS lists (model/cap-walk.ts refuses any other).
 * The player chooses one matching card, or none when the instruction is optional (the `may` around it says so: here "none" is only offered with nothing to
 * pick); a revealed card is shown to every player (CR 701.20a), an unrevealed one only to its owner (CR 400.2).
 */
import { Game } from '../../core/game';
import { cloneState } from '../../util/clone';
import type { ObjHandle } from '../../types/state';
import { resolutionCaster } from '../cast-hook';
import { uncancellable } from './tokens-cast';
import { outsideForEffects, returnToOutside, showCards, stageFromOutside, zoneArray } from '../../core/zones';
import { combinedChars, faceChars } from '../../rules/characteristics';
import { isNonCreatureSubtype } from '../../statics/subtypes';
import type { EffectStep, ObjectFilter } from '../../types/ability';
import type { DefId, PlayerId } from '../../types/ids';
import type { OpHandlers, StepHandler } from '../api';
import { performAction, performShuffle } from '../perform';
import { performBringIntoGame } from '../perform-direct';
import { bindAs, did, firstPlayer, NOTHING } from './zones-util';

type Step = Extract<EffectStep, { op: 'fromOutside' }>;

/** The ObjectFilter fields a card outside the game is matched on (anything else: model/cap-walk.ts makes the step an unregistered form). */
export const OUTSIDE_FILTER_FIELDS: readonly string[] = ['types', 'allTypes', 'notTypes', 'anyOf', 'colors', 'name', 'multicolored'];

/** edh-f-7 (CR 205.3, 400.11b): one more field a card outside the game is matched on, `subtypes` (any of them; a list of its own so two rounds do not edit one line). */
export const OUTSIDE_FILTER_FIELDS_F7: readonly string[] = ['subtypes'];

/** Does this card definition, by its front face (CR 712.8a) or both halves of a split card (CR 709.4), match `f`? Only OUTSIDE_FILTER_FIELDS; another field matches nothing (fail closed). */
export function outsideMatches(g: Game, defId: DefId, f: ObjectFilter | undefined): boolean {
  const def = g.s.defs[defId];
  if (def === undefined || def.isToken) return false;
  if (f === undefined) return true;
  const c = def.layout === 'split' && def.faces.length > 1 ? combinedChars(def) : faceChars(def, 0); // CR 709.4: a split card outside the stack has both halves combined
  const rec = f as unknown as Record<string, unknown>;
  if (Object.keys(rec).some((k) => rec[k] !== undefined && !OUTSIDE_FILTER_FIELDS.includes(k) && !OUTSIDE_FILTER_FIELDS_F7.includes(k))) return false;
  const types: readonly string[] = c.types;
  if (f.types && !f.types.some((t) => types.includes(t))) return false; // any of them ("a creature or land card")
  if (f.allTypes && !f.allTypes.every((t) => types.includes(t))) return false;
  // review: changeling is a characteristic-defining ability that works outside the game too (CR 702.73a, 604.3): such a creature or kindred card has every creature type
  const everyCreatureType = (types.includes('Creature') || types.includes('Kindred')) && c.keywords.some((k) => k.keyword === 'changeling');
  if (f.subtypes && !f.subtypes.some((t) => c.subtypes.includes(t) || (everyCreatureType && !isNonCreatureSubtype(t)))) return false; // edh-f-7 (CR 205.3; Coax from the Blind Eternities): "an Eldrazi card", any of the listed subtypes
  if (f.notTypes && f.notTypes.some((t) => types.includes(t))) return false;
  if (f.colors && !f.colors.some((x) => c.colors.includes(x))) return false;
  // edh-f-2 (CR 105.2b, 202.2; Glittering Wish): "a multicolored card" has two or more colors (a hybrid or gold card); `multicolored: true` only (anything else matches nothing)
  if (f.multicolored !== undefined && (f.multicolored !== true || c.colors.length < 2)) return false;
  if (f.name !== undefined && c.name !== f.name && def.name !== f.name) return false;
  if (f.anyOf && !f.anyOf.some((x) => outsideMatches(g, defId, x))) return false;
  return true;
}

/** The different cards `player` owns outside the game that match `filter`, in the order they were listed. */
function candidates(g: Game, player: PlayerId, filter: ObjectFilter | undefined): DefId[] {
  return [...new Set(outsideForEffects(g.s, player).filter((d) => outsideMatches(g, d, filter)))];
}

/** The value forms of the fromOutside op this module runs (model/cap-walk.ts emits them; model/capabilities.ts registers them). */
export const OP_FORMS: readonly string[] = ['op:fromOutside.chosenAmong', 'op:fromOutside.cast', 'op:fromOutside.shuffleIn' /* edh-j-507 */];

/**
 * std-rx30 (CR 400.11b, 201.2, 701.20a, 608.2d): "You may reveal exactly two cards you own with different names from outside the game. An opponent chooses one of them.
 * You put that card into your hand." The revealing player picks exactly `exactly` cards of different names (nothing when they own fewer such cards: "exactly" can't be
 * done in part), every player sees them, the chooser picks one, and that one is put into the revealing player's hand; the others stay outside the game.
 */
function revealChosenAmong(cx: Parameters<StepHandler<Step>>[0], st: Step, player: PlayerId): ReturnType<StepHandler<Step>> {
  const g = cx.g;
  const name = g.player(player).name;
  const n = st.exactly!;
  const options = candidates(g, player, st.filter);
  const names = new Set(options.map((d) => g.s.defs[d]!.name));
  if (names.size < n) {
    g.log(`${name} can't reveal ${n} cards with different names from outside the game.`, { rules: ['CR 400.11b', 'CR 201.2'], level: 'info' });
    return NOTHING;
  }
  let picked: DefId[] = [];
  for (let guard = 0; guard < 8; guard++) {
    const ans = g.choose({
      kind: 'chooseOption', player, min: n, max: n, rules: ['CR 400.11b', 'CR 201.2'],
      prompt: `Choose exactly ${n} cards you own with different names from outside the game to reveal.`,
      options: options.map((d) => ({ id: `card:${d}`, label: g.s.defs[d]!.name })),
    });
    picked = [...new Set(ans.ids.filter((x) => x.startsWith('card:')).map((x) => x.slice('card:'.length)).filter((d) => options.includes(d)))];
    if (picked.length === n && new Set(picked.map((d) => g.s.defs[d]!.name)).size === n) break;
    picked = [];
  }
  if (picked.length !== n) return NOTHING;
  g.log(`${name} reveals ${picked.map((d) => g.s.defs[d]!.name).join(', ')} from outside the game.`, { rules: ['CR 400.11b', 'CR 701.20a'], level: 'action' });
  const chooser = st.chooser !== undefined ? firstPlayer(cx, st.chooser) ?? player : player;
  const pick = g.choose({
    kind: 'chooseOption', player: chooser, min: 1, max: 1, rules: ['CR 608.2d'],
    prompt: `Choose one of the cards ${name} revealed; ${name} puts it into their hand.`,
    options: picked.map((d) => ({ id: `card:${d}`, label: g.s.defs[d]!.name })),
  }).ids[0];
  const chosen = pick !== undefined && pick.startsWith('card:') && picked.includes(pick.slice('card:'.length)) ? pick.slice('card:'.length) : picked[0]!;
  const id = performBringIntoGame(g, player, chosen);
  if (id === null) return NOTHING;
  showCards(g, [id], g.s.players.map((p) => p.id));
  performAction(g, { verb: 'reveal', actor: player, objectId: id });
  g.log(`${g.player(chooser).name} chooses ${g.nameOf(id)}; ${name} puts it into their hand.`, { rules: ['CR 400.11b', 'CR 608.2d'], level: 'action' });
  bindAs(cx, st.as, [{ id, zone: 'hand' }]);
  return did(1);
}

/**
 * edh-j-359 (CR 400.11b, 601.2, 118.9a, 608.2g; Spawnsire of Ulamog): "Cast any number of Eldrazi spells from among cards you own outside the game without paying
 * their mana costs." The player picks one matching card at a time (or stops); a card is offered only when it can be cast now (checked on a copy of the state in which
 * it is staged, as the playOutside special action does), is staged as a card marked `fromOutside` (core/zones.ts#stageFromOutside) and is cast at once, free, as part of
 * this resolution. Fails closed: a card that is not offered is never staged; a staged card the cast refuses goes back outside the game.
 */
function castFromOutside(cx: Parameters<StepHandler<Step>>[0], st: Step, player: PlayerId): ReturnType<StepHandler<Step>> {
  const g = cx.g;
  const caster = resolutionCaster();
  if (!caster || st.reveal || st.exactly !== undefined || st.top === true) return NOTHING;
  const name = g.player(player).name;
  const opts = { free: true } as const;
  const spells: ObjHandle[] = [];
  for (;;) {
    const options = candidates(g, player, st.filter).filter((d) => {
      const copy = cloneState(g.s);
      const probe = new Game(copy);
      const id = stageFromOutside(probe, player, d);
      return id !== null && caster.check(probe, player, id, opts) === null;
    });
    if (options.length === 0) break;
    const ans = g.choose({
      kind: 'chooseOption', player, min: 0, max: 1, cancellable: false, rules: ['CR 400.11b', 'CR 601.2', 'CR 118.9a'],
      prompt: 'Choose a card you own from outside the game to cast without paying its mana cost (or none to stop).',
      options: options.map((d) => ({ id: `card:${d}`, label: g.s.defs[d]!.name })),
    });
    const defId = (ans.ids[0] ?? '').startsWith('card:') ? ans.ids[0]!.slice('card:'.length) : null;
    if (defId === null || !options.includes(defId)) break;
    const id = stageFromOutside(g, player, defId);
    if (id === null) break;
    const spell = caster.cast(uncancellable(g), player, id, opts);
    if (spell === null) {
      // the cast was refused after staging: the card goes back outside the game (CR 400.11a)
      returnToOutside(g, player, id, defId);
      break;
    }
    spells.push({ id: spell, zone: 'stack' });
    g.log(`${name} casts ${g.nameOf(spell)} from outside the game without paying its mana cost.`, { rules: ['CR 400.11b', 'CR 118.9a'], level: 'action' });
    if (st.anyNumber !== true) break;
  }
  bindAs(cx, st.as, spells);
  return spells.length > 0 ? did(spells.length) : NOTHING;
}

/** CR 400.11b: put a card the player owns from outside the game into their hand (revealed when the instruction says so). */
const fromOutside: StepHandler<Step> = (cx, st) => {
  const g = cx.g;
  bindAs(cx, st.as, []);
  const player = firstPlayer(cx, st.who);
  if (player === undefined) return NOTHING;
  if (st.exactly !== undefined && st.reveal) return revealChosenAmong(cx, st, player); // std-rx30
  if (st.castFree === true) return castFromOutside(cx, st, player); // edh-j-359
  // edh-j-507 (CR 400.11b, 701.24a; Research // Development): up to `shuffleIn` cards the player owns outside the game go into their library, which is then shuffled
  if (st.shuffleIn !== undefined) {
    if (st.reveal || st.top === true || st.castFree === true || !(st.shuffleIn >= 1)) return NOTHING; // fail closed: no wording for those mixes
    const pname = g.player(player).name;
    let moved = 0;
    for (let k = 0; k < st.shuffleIn; k++) {
      const options = candidates(g, player, st.filter);
      if (options.length === 0) break;
      const ans = g.choose({
        kind: 'chooseOption', player, min: 0, max: 1, cancellable: false, rules: ['CR 400.11b', 'CR 701.24a'],
        prompt: `Choose a card you own from outside the game to shuffle into your library (${moved} of up to ${st.shuffleIn} so far; none to stop).`,
        options: options.map((d) => ({ id: `card:${d}`, label: g.s.defs[d]!.name })),
      });
      const picked = (ans.ids[0] ?? '').startsWith('card:') ? ans.ids[0]!.slice('card:'.length) : null;
      if (picked === null || !options.includes(picked)) break;
      if (performBringIntoGame(g, player, picked, 'library') === null) break;
      moved++;
    }
    // the instruction shuffles the library whatever number of cards went in (even none)
    performShuffle(g, player);
    if (moved > 0) {
      g.log(`${pname} shuffles ${moved} card${moved === 1 ? '' : 's'} from outside the game into their library.`, { rules: ['CR 400.11b', 'CR 701.24a'], level: 'action' });
    }
    return moved > 0 ? did(moved) : NOTHING;
  }
  const name = g.player(player).name;
  const options = candidates(g, player, st.filter);
  if (options.length === 0) {
    g.log(`${name} has no such card outside the game.`, { rules: ['CR 400.11b'], level: 'info' });
    return NOTHING;
  }
  const ans = g.choose({
    kind: 'chooseOption', player, min: 1, max: 1, rules: ['CR 400.11b'],
    prompt: st.reveal ? 'Choose a card you own from outside the game to reveal and put into your hand.' : st.top === true ? 'Choose a card you own from outside the game to put on top of your library.' : 'Choose a card you own from outside the game to put into your hand.',
    options: options.map((d) => ({ id: `card:${d}`, label: g.s.defs[d]!.name })),
  });
  const defId = (ans.ids[0] ?? '').startsWith('card:') ? ans.ids[0]!.slice('card:'.length) : null;
  if (defId === null || !options.includes(defId)) return NOTHING;
  // edh-e-41 (CR 400.11b, 401.4; The Raven's Warning): "on top of your library" instead of the hand; nobody sees the card
  if (st.top === true) {
    if (st.reveal) return NOTHING; // fail closed: a revealed card put on top has no wording
    const topId = performBringIntoGame(g, player, defId, 'library');
    if (topId === null) return NOTHING;
    showCards(g, [topId], [player]); // the owner chose it and knows the card on top (CR 400.2); nobody else sees it
    g.log(`${name} puts a card from outside the game on top of their library.`, { rules: ['CR 400.11b', 'CR 401.4'], level: 'action', privateText: { players: [player], text: `${name} puts ${g.nameOf(topId)} from outside the game on top of their library.` } });
    return did(1);
  }
  const id = performBringIntoGame(g, player, defId);
  if (id === null) return NOTHING;
  if (st.reveal) {
    showCards(g, [id], g.s.players.map((p) => p.id)); // CR 701.20a: every player sees the revealed card
    performAction(g, { verb: 'reveal', actor: player, objectId: id });
    g.log(`${name} reveals ${g.nameOf(id)} from outside the game and puts it into their hand.`, { rules: ['CR 400.11b', 'CR 701.20a'], level: 'action' });
  } else {
    g.log(`${name} puts a card from outside the game into their hand.`, { rules: ['CR 400.11b'], level: 'action', privateText: { players: [player], text: `${name} puts ${g.nameOf(id)} from outside the game into their hand.` } });
  }
  return did(1);
};

export const OUTSIDE_HANDLERS: OpHandlers = { fromOutside };
