/**
 * Legal priority actions (CR 117.1): what a player who holds priority may do right now.
 *
 * Used by the UI (buttons), by bots and by Arena-style auto-pass (`hasPriorityActions`, which ignores
 * passing and mana abilities). The list is conservative: an action is listed only if the action
 * handler accepts it as a starting point (timing, zone, targets exist, the cost can be paid at X = 0).
 * Later decisions (modes, targets, payment) are answered through the decision model.
 */
import { abilityLabel, grantorName, oracleTextsOf } from '../rules/ability-label';
import type { Action } from '../types/actions';
import type { ObjectId, PlayerId } from '../types/ids';
import type { GameObject, GameState } from '../types/state';
import { activationDenial, activationManaNow, manualManaDenial } from '../actions/activate';
import { adventurerOf, castCheck, castMethods, fusedGrantedMethods } from '../actions/cast';
import { landCheck } from '../actions/land';
import '../actions/play-outside'; // trek-11: installs the playOutside special action's checker and performer (core/special/play-outside.ts, CR 400.11)
import { activatedAbilities, activatesFrom, enumerateAbilities, findAbility } from '../rules/abilities';
import { charsOfObject, faceChars, readingStable } from '../rules/characteristics';
import { assumingManaPayable, canonicalManaSymbols, costText, planFromCostDef } from '../rules/cost';
import type { AbilityDef, CostDef } from '../types/ability';
import { extraManaModes } from '../rules/sources';
import { HIDDEN_ZONES } from '../types/state';
import { byHandAbilities, byHandUser, type ByHandKind } from '../rules/by-hand';
import { Game } from './game';
import { SPECIAL_ACTION_HANDLERS } from './registries';
import { gameOf, hookpoints } from '../rules/hookpoints';
import { permittedObjects, type GraveyardUse } from '../statics/play-permits';
import { commanderOfCard, isCommander, isCommanderGame } from '../statics/commander';
import { commanderTaxCost } from '../actions/cast-costs';
import { decidingPlayer } from './player-control';


const BY_HAND_KINDS: readonly ByHandKind[] = ['manualTrigger', 'manualStatic'];

/** The name an ability's label starts with: its source's name after the layers, or what the source is when it has none (CR 708.2a, 707.2). */
const labelName = (s: GameState, o: GameObject): string => charsOfObject(s, o).name || (o.faceDown ? 'Face-down permanent' : o.kind === 'token' ? 'Nameless token' : 'Nameless permanent');

/** MRE: the by-hand tools (manual triggered and static abilities), which never count as something to do for auto-pass. */
export const isByHandKind = (kind: LegalAction['kind']): boolean => kind === 'manualTrigger' || kind === 'manualStatic';

export interface LegalAction {
  /** The action to pass to applyAction. */
  action: Action;
  /**
   * `special` (M6-0, m6 design 2.3, D8): a special action (CR 116.2), listed through core/registries.ts#SPECIAL_ACTION_HANDLERS.
   * MRE (C6 gap 7): `manualTrigger` / `manualStatic` are the by-hand tools for manual triggered and static abilities (core/by-hand.ts). Always available while
   * such a permanent is around, so, like mana abilities, they never count as "something to do" for auto-pass (`hasPriorityActions`), and bots skip them.
   */
  kind: 'pass' | 'playLand' | 'cast' | 'activate' | 'special' | 'manualTrigger' | 'manualStatic';
  label: string;
  /** True for mana abilities: they never count as "something to do" for auto-pass (CR 605.3a, Arena-style). */
  isMana: boolean;
  /** The card or permanent the action is about. */
  object?: ObjectId;
  /**
   * INTERFACE CHANGE (additive), CR 118.9: for a cast with an alternative cost (evoke, overload, flashback, ...), what that way costs ("{2}{U}"), before any cost
   * change (CR 601.2f), so an app can show the price of each way to cast the card. Absent for the other actions.
   */
  cost?: string;
  /**
   * A cast from the graveyard (CR 601.3, 118.9): what it costs, in words the menu shows beside the label ("{2}{U}" for flashback, "{3}{B}, Exile 5 cards from
   * your graveyard" for escape, "its mana cost, and discard a land card" for retrace), so the player knows the total before choosing. Not part of the label.
   * Also a commander's cast from the command zone once it owes commander tax (CR 903.8): "{2} commander tax: cast once before from the command zone".
   * And an activated ability whose mana cost other objects change (CR 601.2f, 602.2b): "costs {0} now", "costs {4} now".
   */
  costNote?: string;
}

/**
 * The cast actions that use an alternative cost (CR 118.9: flashback, evoke, escape, ...): one per method of the face that `castCheck` accepts. The method is the
 * name of the card's `alternativeCost` effect (actions/cast-options.ts).
 */
function methodActions(s: GameState, player: PlayerId, id: ObjectId, face: number, where = ''): LegalAction[] {
  const out: LegalAction[] = [];
  const methods = castMethods(s, id, face, player);
  const twoFlashbacks = methods.some((m) => /^flashback:\d+$/.test(m)); // CR 702.34a: each flashback is named by its cost
  const checks = methods.map((method) => [method, castCheck(s, player, id, face, method)] as const);
  // CR 601.3: graveyard ways that differ only in the card type their once-each-turn permission counts ("a permanent spell of each permanent type") are named by that type
  const slots = new Set(checks.flatMap(([, r]) => ('info' in r && r.info.gyPermit?.slot !== undefined ? [r.info.gyPermit.slot] : [])));
  const slotWords = (slot: string | undefined): string => (slot !== undefined && slots.size > 1 ? ` as ${/^[AEIOU]/.test(slot) ? 'an' : 'a'} ${slot.toLowerCase()}` : '');
  const fromGraveyard = s.objects[id]?.zone === 'graveyard';
  for (const [method, r] of checks) {
    if ('info' in r) {
      // CR 118.9: the alternative cost of a way from the graveyard (flashback, escape, disturb), unless the label already names it
      const note = fromGraveyard && r.info.alt !== undefined && !(twoFlashbacks && /^flashback/.test(method)) && !/[a-z][A-Z]/.test(method) && r.info.grantedAlt === undefined ? costWords(r.info.alt.cost) : undefined;
      out.push({
        ...(note !== undefined ? { costNote: note } : {}),
        action: { type: 'cast', player, card: id, ...(face > 0 ? { face } : {}), method }, kind: 'cast',
        label: method === 'flashback' || /^flashback:\d+$/.test(method) ? `Cast ${r.info.chars.name} with flashback${twoFlashbacks && r.info.alt !== undefined ? ` (${costWords(r.info.alt.cost)})` : ''}`
          // C10 (CR 601.3): one of several graveyard permissions, named by its source
          : r.info.gyPermit !== undefined ? `Cast ${r.info.chars.name} from your graveyard${slotWords(r.info.gyPermit.slot)} (${r.info.gyPermit.source})`
          // CR 601.3: one of two top-card permissions, for its mana cost or for life
          : s.objects[id]?.zone === 'library' && (method === 'permission:1' || method === 'permission:2') ? `Cast ${r.info.chars.name}${where} (${method === 'permission:2' ? 'pay life' : 'pay mana'})`
          // r3-cost (CR 118.9): an alternative cost another object's static ability gives the spell, named by its source
          : r.info.grantedAlt !== undefined ? `Cast ${r.info.chars.name}${where} (${r.info.grantedAlt.source}: ${costWords(r.info.grantedAlt.cost)})`
          : `Cast ${r.info.chars.name || 'face down'} (${/[a-z][A-Z]/.test(method) && r.info.alt !== undefined ? `pay ${costWords(r.info.alt.cost)}` : method.replace(/:\d+$/, '')})${where}`, // FAST5X E2: `warp:2` is warp from the graveyard; an internal name of an unnamed cost is said as its cost
        isMana: false, object: id, // AF2: a face-down spell has no name (CR 708.2a)
        ...(r.info.alt !== undefined ? { cost: `${costWords(r.info.alt.cost)}${/^emerge/.test(method) ? " (the mana is reduced by the sacrificed creature's mana value)" : /^offering/.test(method) ? " (the mana is reduced by the sacrificed permanent's mana cost)" : ''}` } : {}), // CR 702.119a, 702.48a
      });
    }
  }
  return out;
}

/** A way to cast a card in the hand for an alternative cost (CR 118.9) that `castCheck` refuses now, with the reason (`wayDenials`). */
export interface WayDenial {
  /** The method (`Action.cast.method`): "evoke", "surge", "alternative", ... */
  method: string;
  /** How the way is named to a player: "evoke", "its alternative cost". */
  name: string;
  message: string;
  rules: string[];
}

/**
 * CR 118.9, 601.2b, 601.3: the alternative-cost ways to cast a card in `player`'s own hand that can't be used now, each with the reason (Fireblast with one
 * Mountain: "Sacrifice 2 Mountains"; Force of Negation on its owner's turn; surge with no other spell cast this turn), so an app can say why a way the card
 * prints is not offered. Ways another object grants and ways from other zones are left out.
 */
export function wayDenials(s: GameState, player: PlayerId, id: ObjectId): WayDenial[] {
  const o = s.objects[id];
  if (!o || o.zone !== 'hand' || o.owner !== player) return [];
  const out: WayDenial[] = [];
  try {
    for (const method of castMethods(s, id, 0, player)) {
      if (/^(grantedCost|permission|graveyard)/.test(method) || /^flashback/.test(method)) continue;
      const r = castCheck(s, player, id, 0, method);
      if ('denial' in r) out.push({ method, name: method === 'alternative' ? 'its alternative cost' : method.replace(/:\d+$/, ''), message: r.denial.message, rules: r.denial.rules });
    }
  } catch {
    return out;
  }
  return out;
}

/**
 * CR 601.3, 601.2f: the cost note of a card cast from the graveyard by a permission (retrace, jump-start, an effect): it is cast from there for its mana cost,
 * plus the cost the permission adds ("discard a land card"), so the menu is not read as a cast from the hand.
 */
function graveyardCastNote(use: GraveyardUse | undefined): string | undefined {
  if (use === undefined) return undefined;
  if (use.lifeCost === true) return 'from your graveyard, paying life equal to its mana value';
  const add = use.addCost !== undefined && Object.keys(use.addCost).length > 0 ? costWords(use.addCost) : '';
  return `from your graveyard: its mana cost${add ? `, and ${add.charAt(0).toLowerCase()}${add.slice(1)}` : ''}`;
}

/** r3-cost: the words of an alternative cost in a label: "without paying its mana cost" for none, else the cost ("{W}{U}{B}{R}{G}"). */
const costWords = (c: CostDef): string => {
  if (Object.keys(c).length === 0) return 'without paying its mana cost';
  const plan = planFromCostDef(c, 0);
  // CR 107.3: before X is announced the cost is written with its X ("{X}{R}{W}", Lantern Flare's cleave cost), not as if X were 0
  const xs = (c.mana ?? []).filter((m) => m.kind === 'variable');
  return costText(xs.length > 0 ? { ...plan, mana: canonicalManaSymbols([...xs, ...plan.mana]) } : plan);
};

/**
 * CR 903.8, 702.124d: the commander tax a cast from the command zone adds, in words the menu shows beside the label ("{4} commander tax: cast 2 times before
 * from the command zone"), so the player sees the total before choosing. Undefined for the first cast.
 */
function commanderTaxNote(s: GameState, o: GameObject): string | undefined {
  const tax = commanderTaxCost(s, o);
  const casts = commanderOfCard(s, o.cardId)?.rec.casts ?? 0;
  if (tax === null || casts <= 0) return undefined;
  return `${costWords(tax)} commander tax: cast ${casts === 1 ? 'once' : `${casts} times`} before from the command zone`;
}


/** Every priority action `player` could take if they had priority in `s`. Pass is always first. */
export function listLegalActions(s: GameState, player: PlayerId): LegalAction[] {
  return readingStable(s, () => [...listIn(s, player)]); // pure: every check reads `s` and none changes it, so the characteristics cache is checked once (WP30)
}

/**
 * The priority actions in the order they are listed, produced one at a time (WP32: `hasPriorityActions` stops at the first one that counts, so a player who
 * can do something is not checked for everything else; the soak test's auto-pass asks this before every priority, and checking a cast is the costly part).
 */
function* listIn(s: GameState, player: PlayerId, publicOnly = false): Generator<LegalAction> {
  yield { action: { type: 'pass', player }, kind: 'pass', label: 'Pass priority', isMana: false };
  const z = s.zones;

  for (const id of publicOnly ? [] : z.hand[player] ?? []) {
    const o = s.objects[id];
    const def = o && s.defs[o.defId];
    if (!o || !def) continue;
    // Lands (a modal double-faced card may offer each land face).
    const faces = def.layout === 'modal_dfc' ? def.faces.map((_, i) => i) : [0];
    for (const face of faces) {
      const r = landCheck(s, player, id, face);
      if ('face' in r) {
        const name = faceChars(def, face).name;
        yield { action: { type: 'playLand', player, card: id, ...(face > 0 ? { face } : {}) }, kind: 'playLand', label: `Play ${name}`, isMana: false, object: id };
      }
    }
    for (let face = 0; face < def.faces.length; face++) {
      const r = castCheck(s, player, id, face);
      if ('info' in r) {
        yield { action: { type: 'cast', player, card: id, ...(face > 0 ? { face } : {}) }, kind: 'cast', label: `Cast ${r.info.chars.name}`, isMana: false, object: id };
      }
      yield* methodActions(s, player, id, face);
    }
    // Both halves of a split card with fuse (CR 702.102a).
    if (def.layout === 'split') {
      const r = castCheck(s, player, id, undefined, 'fuse');
      if ('info' in r) {
        yield { action: { type: 'cast', player, card: id, method: 'fuse' }, kind: 'cast', label: `Cast ${r.info.chars.name} (fused)`, isMana: false, object: id };
      }
      // CR 702.102a, 118.9: and fused for an alternative cost another object gives the spell (Omniscience: without paying its mana cost)
      for (const method of fusedGrantedMethods(s, player, id)) {
        const f = castCheck(s, player, id, undefined, method);
        if ('info' in f && f.info.grantedAlt !== undefined) {
          yield { action: { type: 'cast', player, card: id, method }, kind: 'cast', label: `Cast ${f.info.chars.name} (fused, ${f.info.grantedAlt.source}: ${costWords(f.info.grantedAlt.cost)})`, isMana: false, object: id };
        }
      }
    }
  }

  // Flashback (CR 702.34a) and aftermath halves (CR 702.127a) from the graveyard.
  for (const id of z.graveyard[player] ?? []) {
    const o = s.objects[id];
    const def = o && s.defs[o.defId];
    if (!o || !def) continue;
    for (let face = 0; face < def.faces.length; face++) {
      const after = castCheck(s, player, id, face);
      const ways = methodActions(s, player, id, face);
      // CR 601.3: when several graveyard permissions are offered one by one, each named by its source (`permission:<n>`), the plain cast is one of them and is not
      // listed again without a name
      const several = ways.some((w) => w.action.type === 'cast' && typeof w.action.method === 'string' && w.action.method.startsWith('permission:'));
      if ('info' in after && !(after.info.gyPermit !== undefined && several)) {
        const note = graveyardCastNote(after.info.gyPermit);
        yield { action: { type: 'cast', player, card: id, ...(face > 0 ? { face } : {}) }, kind: 'cast', label: `Cast ${after.info.chars.name}`, isMana: false, object: id, ...(note !== undefined ? { costNote: note } : {}) };
      }
      yield* ways;
    }
  }

  // A card on an adventure may be cast from exile (CR 716.3d), or played as a land when its other half is one (CR 716.3d, 305.1), by the player who cast
  // the Adventure, its owner or not.
  for (const id of z.exile) {
    const o = s.objects[id];
    if (!o || (publicOnly && o.faceDown)) continue;
    if (o.chosen?.onAdventure === true && adventurerOf(o) === player) {
      const r = castCheck(s, player, id, 0);
      if ('info' in r) yield { action: { type: 'cast', player, card: id }, kind: 'cast', label: `Cast ${r.info.chars.name} from exile`, isMana: false, object: id };
      const l = landCheck(s, player, id, 0);
      if ('face' in l) yield { action: { type: 'playLand', player, card: id }, kind: 'playLand', label: `Play ${faceChars(s.defs[o.defId]!, 0).name} from exile`, isMana: false, object: id };
    }
    if (o.owner === player || (o.chosen?.onAdventure === true && adventurerOf(o) === player)) yield* methodActions(s, player, id, 0); // an alternative cost that casts from exile
    // CR 712.8b, 702.143a (Dream Devourer ruling 2021-02-05): a foretold modal double-faced card may be cast as either face, for the foretell cost of that face
    const def = s.defs[o.defId];
    if (def?.layout === 'modal_dfc' && o.kind === 'card' && o.chosen?.foretold !== undefined) {
      for (let face = 1; face < def.faces.length; face++) yield* methodActions(s, player, id, face).filter((a) => a.action.type === 'cast' && (a.action.method ?? '').startsWith('foretell'));
    }
  }

  // M11-1, CR 903.8: a commander the player owns may be cast from the command zone (a public zone, CR 903.6), with its tax in the cost (actions/cast.ts)
  if (isCommanderGame(s)) {
    for (const id of z.command) {
      const o = s.objects[id];
      const def = o && s.defs[o.defId];
      if (!o || !def || o.owner !== player || !isCommander(s, o)) continue;
      for (let face = 0; face < def.faces.length; face++) {
        const r = castCheck(s, player, id, face);
        const note = commanderTaxNote(s, o);
        if ('info' in r) yield { action: { type: 'cast', player, card: id, ...(face > 0 ? { face } : {}) }, kind: 'cast', label: `Cast ${r.info.chars.name} from the command zone`, isMana: false, object: id, ...(note !== undefined ? { costNote: note } : {}) };
        yield* methodActions(s, player, id, face, ' from the command zone'); // CMDF: face down, mutate, prototype, converted (actions/cast-opt/zones.ts)
      }
    }
  }

  // FAST4 T31 (CR 601.2a, 305.1, 611.2): cards an effect lets this player play from where they are ("you may play that card this turn",
  // statics/play-permits.ts). A card in the player's own graveyard is cast through the graveyard listing above; a card on an adventure through the exile one.
  // They are public information unless face down (CR 400.2, 406.3).
  for (const id of permittedObjects(s, player, true)) {
    const o = s.objects[id];
    const def = o && s.defs[o.defId];
    if (!o || !def || (publicOnly && o.faceDown)) continue;
    const faces = def.layout === 'modal_dfc' ? def.faces.map((_, i) => i) : [0];
    for (const face of faces) {
      const r = landCheck(s, player, id, face);
      if ('face' in r) yield { action: { type: 'playLand', player, card: id, ...(face > 0 ? { face } : {}) }, kind: 'playLand', label: `Play ${faceChars(def, face).name} from ${o.zone}`, isMana: false, object: id };
    }
  }
  for (const id of permittedObjects(s, player, false)) {
    const o = s.objects[id];
    const def = o && s.defs[o.defId];
    if (!o || !def || (publicOnly && o.faceDown) || (o.zone === 'graveyard' && o.owner === player) || o.chosen?.onAdventure === true) continue;
    for (let face = 0; face < def.faces.length; face++) {
      const r = castCheck(s, player, id, face);
      if ('info' in r) yield { action: { type: 'cast', player, card: id, ...(face > 0 ? { face } : {}) }, kind: 'cast', label: `Cast ${r.info.chars.name} from ${o.zone}`, isMana: false, object: id };
      // r3-cost (CR 118.9): and with an alternative cost another object gives it (a card the player owns in exile is listed by the exile loop above)
      // the owner's own exile: no " from exile", as the exile listing above words its first face (a split card's two halves read alike)
      const ownExile = o.zone === 'exile' && o.owner === player;
      if (!(ownExile && face === 0)) yield* methodActions(s, player, id, face, ownExile ? '' : ` from ${o.zone}`);
    }
  }

  // Activated abilities: of permanents the player controls, and of cards in other zones that function there. M11-1 (`feature:zone.command`, CR 113.6,
  // 702.49d): the player's cards in the command zone (commander ninjutsu); emblems are not cards and keep their abilities out of this list.
  // edh-next-100 (CR 114.4, 113.6, 602.2; Ob Nixilis of the Black Oath): and the activated abilities of the player's emblems: an emblem is no card, but its abilities function in the
  // command zone (core/emblems.ts gives each the zone) and its controller activates them (CR 114.2)
  const commandCards = z.command.filter((id) => (s.objects[id]?.kind === 'card' && s.objects[id]?.owner === player) || (s.objects[id]?.kind === 'emblem' && s.objects[id]?.controller === player));
  // trek-12 (CR 113.6, 602.2, 108.3): an ability granted to a card in exile that says it functions there ("... Activate only during your turn and only if this card is
  // exiled.", Q, Stacking the Deck): its owner activates it (a card in exile has no controller); only a face-up card, its abilities being public (CR 406.3)
  const exileCards = z.exile.filter((id) => { const o = s.objects[id]; return o?.kind === 'card' && o.owner === player && !o.faceDown; });
  // edh-j-670 (CR 113.6, 602.2; Lightning Storm): the activated abilities of spells on the stack that function there (`zone: ['stack']`), for the players who may activate them
  const stackSpells = z.stack.filter((id) => { const o = s.objects[id]; return o !== undefined && o.kind !== 'ability'; });
  const holders: ObjectId[] = [...z.battlefield, ...stackSpells, ...(publicOnly ? [] : z.hand[player] ?? []), ...(z.graveyard[player] ?? []), ...commandCards, ...exileCards];
  for (const id of holders) {
    const o = s.objects[id];
    if (!o) continue;
    for (const info of activatedAbilities(s, o)) {
      if (!activatesFrom(info.def, o.zone)) continue;
      if (activationDenial(s, player, o, info)) continue;
      // CR 601.2f, 602.2b: what the activation costs now when another object changes it (a cycling cost made {0}, an ability taxed {2} more), beside the printed label
      const now = activationManaNow(s, player, o, info);
      yield { action: { type: 'activate', player, source: id, ability: info.key }, kind: 'activate', label: abilityLabel(labelName(s, o), info.def.text, info.origin === 'granted' ? grantorName(s, info.def) : undefined, oracleTextsOf(s, o.defId)), isMana: info.def.isMana === true, object: id, ...(now !== undefined ? { costNote: `costs ${now} now` } : {}) };
    }
  }
  // MRE (C6 gap 7): manual triggered abilities the player says triggered (CR 603.2, 603.3) and manual static abilities applied by hand (CR 604.1), of their
  // permanents and of their cards in other public zones where the ability functions (rules/by-hand.ts). Listed only when such an ability exists.
  for (const id of [...z.battlefield, ...(z.graveyard[player] ?? []), ...z.exile, ...z.command]) {
    const o = s.objects[id];
    if (!o || byHandUser(o) !== player) continue;
    for (const kind of BY_HAND_KINDS) {
      for (const info of byHandAbilities(s, o, kind)) {
        const what = kind === 'manualTrigger' ? 'it triggered: put it on the stack by hand' : 'apply it by hand';
        yield { action: { type: kind, player, source: id, ability: info.key }, kind, label: `${abilityLabel(labelName(s, o), info.def.text, info.origin === 'granted' ? grantorName(s, info.def) : undefined, oracleTextsOf(s, o.defId))} (${what})`, isMana: false, object: id };
      }
    }
  }
  // Mana abilities the recognizer rejected (painlands, Ancient Tomb, ...): activated by hand (CR 605.3b).
  for (const id of z.battlefield) {
    const o = s.objects[id];
    if (!o || o.controller !== player) continue;
    for (const info of enumerateAbilities(s, o)) {
      if (info.def.kind !== 'manual' || !info.def.mana || manualManaDenial(s, player, o, info.def, info.key)) continue;
      yield { action: { type: 'activate', player, source: id, ability: info.key }, kind: 'activate', label: `${abilityLabel(labelName(s, o), info.def.text, info.origin === 'granted' ? grantorName(s, info.def) : undefined, oracleTextsOf(s, o.defId))} (by hand)`, isMana: true, object: id };
    }
  }
  // M6-0 (m6 design D8, 2.6): special actions (CR 116.2), any time the player has priority. Each handler lists what it allows (none in M6-0: the keyword
  // stubs list nothing; turning face up arrives with M6-3). A special action on an object in a hidden zone is not public information (CR 400.2).
  if (SPECIAL_ACTION_HANDLERS.length > 0) {
    const g = new Game(s); // a reading view: listing changes nothing
    for (const h of SPECIAL_ACTION_HANDLERS) {
      if (publicOnly && h.hidden === true) continue; // trek-11: a card outside the game is in a hidden place (CR 400.11a)
      for (const x of h.list(g, player)) {
        const o = x.object !== undefined ? s.objects[x.object] : undefined;
        if (publicOnly && o !== undefined && HIDDEN_ZONES.includes(o.zone)) continue;
        const via = x.via as Extract<Action, { type: 'special' }>['via'] | undefined;
        // CMP1: an action about no object (the companion, CR 116.2g) is listed without one
        const at = x.object !== undefined ? { object: x.object } : {};
        yield { action: { type: 'special', player, kind: h.kind, ...at, ...(via !== undefined ? { via } : {}), ...(x.door !== undefined ? { door: x.door } : {}), ...(x.option !== undefined ? { option: x.option } : {}), ...(x.outside !== undefined ? { outside: x.outside } : {}) }, kind: 'special', label: x.label, isMana: x.isMana === true, ...at };
      }
    }
  }
}

/**
 * The legal priority actions of `player` in `state`. Empty unless the game is waiting for this player at priority.
 * Every action returned is accepted by applyAction (the engine's soak test checks this).
 * std-control-3 (CR 724.5): while `player` controls the player with priority, these are that player's actions (they name that player); the controlled player
 * themselves has none.
 */
export function legalActions(state: GameState, player: PlayerId): LegalAction[] {
  const d = state.pending;
  if (!d || d.kind !== 'priority' || decidingPlayer(d) !== player || state.suspended || state.result) return [];
  return listLegalActions(state, d.player);
}

/** Does this action count as "something to do" for auto-pass? Not passing, mana abilities (CR 605.3a) or the by-hand tools (MRE, always available). */
const counts = (a: LegalAction): boolean => a.kind !== 'pass' && !a.isMana && !isByHandKind(a.kind) && !(a.action.type === 'special' && quietSpecial(a.action.kind));
/**
 * A mana ability whose cost sacrifices a permanent other than its source (Phyrexian Altar, Ashnod's Altar: "Sacrifice a creature: Add ..."): activating it
 * kills a creature (death triggers, persist, undying, CR 701.21), so it counts as something to do for auto-pass, like a sacrifice outlet that is not a mana
 * ability. A mana ability that sacrifices only its own source (a Treasure) still does not count.
 */
/** A special action that never stops auto-pass (SpecialActionHandler.quiet). */
const quietSpecial = (kind: string): boolean => SPECIAL_ACTION_HANDLERS.some((h) => h.kind === kind && h.quiet === true);

/**
 * Whether a player has any priority action besides passing, mana abilities and the by-hand tools (drives Arena-style auto-pass).
 *
 * AP1 review: the payment check
 * counts only the mana abilities the engine runs (rules/sources.ts), so mana from an ability the player activates by hand (CR 605.3b: a painland's colored
 * ability, City of Brass, Ancient Tomb, Mana Confluence) is invisible to it. While the player can activate such an ability, an action that would be legal if its
 * mana could be paid counts too (`assumingManaPayable`): the engine can't tell whether that mana is enough, so it stops for the player instead of passing for
 * them silently. Timing, targets and the other cost parts are still checked (a creature card without flash does not stop them in response, CR 307.1).
 */
export function hasPriorityActions(g: Game, p: PlayerId): boolean {
  return readingStable(g.s, () => {
    for (const a of listIn(g.s, p)) if (counts(a) || sacrificesOther(g.s, a)) return true; // the same answer as the whole list, stopping at the first (WP32)
    if (!hasManualManaAbility(g.s, p)) return false;
    return assumingManaPayable(() => {
      for (const a of listIn(g.s, p)) if (counts(a)) return true;
      return false;
    });
  });
}

/** StopSettings.manaOutlets: a mana ability whose cost sacrifices a permanent other than only its source ("Sacrifice a creature: Add {C}{C}."). */
function sacrificesOther(s: GameState, a: LegalAction): boolean {
  if (!a.isMana || a.action.type !== 'activate') return false;
  const ab = findAbility(s, a.action.source, a.action.ability);
  return ab !== undefined && ab.def.kind === 'activated' && (ab.def.cost.other ?? []).some((c) => c.kind === 'sacrifice' && c.self !== true);
}

/**
 * Whether a timing condition restricts an action to combat before blockers (`declareAttackers`, never `declareBlockers`):
 * a card restricted to `['beginCombat', 'declareAttackers']` (Panic, Blaze of Glory) needs the `declareAttackers` stop once attackers
 * have been declared (`attacked`), while a card restricted solely to `'declareAttackers'` always needs it.
 */
function needsDeclareAttackersStop(cond: unknown, attacked: boolean): boolean {
  if (!cond || typeof cond !== 'object') return false;
  const c = cond as { cond?: string; step?: string | readonly string[]; of?: readonly unknown[] };
  if (c.cond === 'all' && Array.isArray(c.of)) return c.of.some((x) => needsDeclareAttackersStop(x, attacked));
  if (c.cond !== 'turnOf' || c.step === undefined) return false;
  const steps = typeof c.step === 'string' ? [c.step] : c.step;
  return steps.includes('declareAttackers') && !steps.includes('declareBlockers') && (attacked || steps.length === 1);
}

function actionNeedsBeforeBlockersStop(s: GameState, a: LegalAction, attacked: boolean): boolean {
  if (!counts(a)) return false;
  if (a.action.type === 'activate') {
    const def = findAbility(s, a.action.source, a.action.ability)?.def as (AbilityDef & { keyword?: string; prov?: { by?: string; id?: string } }) | undefined;
    if (def === undefined) return false;
    if ((def.keyword ?? (def.prov?.by === 'keyword' ? def.prov.id : undefined)) === 'boast') return true;
    return def.kind === 'activated' && needsDeclareAttackersStop(def.onlyIf, attacked);
  }
  if (a.action.type === 'cast') {
    const o = s.objects[a.action.card];
    const cardDef = o ? s.defs[o.defId] : undefined;
    if (!cardDef) return false;
    const faces = a.action.method === 'fuse' ? [0, 1] : [a.action.face ?? 0];
    return faces.some((fi) =>
      (cardDef.faces[fi]?.abilities ?? []).some(
        (ab) => ab.kind === 'static' && ab.effects.some((e) => e.s === 'restrict' && e.mode === 'onlyIf' && e.action === 'cast' && needsDeclareAttackersStop(e.when, attacked)),
      ),
    );
  }
  return false;
}

/**
 * Whether `p` can now activate a boast ability (CR 702.142a) or cast/activate something restricted to combat before blockers (Panic, Blaze of Glory).
 * Auto-pass stops for the attacker in their declare attackers step while such an action can be taken, before blockers are declared (core/turn.ts).
 */
export function hasBoastAction(g: Game, p: PlayerId): boolean {
  const attacked = g.s.combat?.attacked !== false;
  return readingStable(g.s, () => {
    for (const a of listIn(g.s, p)) if (actionNeedsBeforeBlockersStop(g.s, a, attacked)) return true;
    if (!hasManualManaAbility(g.s, p)) return false;
    return assumingManaPayable(() => {
      for (const a of listIn(g.s, p)) if (actionNeedsBeforeBlockersStop(g.s, a, attacked)) return true;
      return false;
    });
  });
}

/**
 * Whether `p` can now activate an ability that can be activated only in the current step of their own turn ("Activate only during your upkeep": Magus
 * of the Mirror, CR 602.5b). Auto-pass stops for them in that step while it can be activated (core/turn.ts), as it does for boast in declare attackers.
 * Main phases are left out: they are stops already.
 */
export function hasStepOnlyAction(g: Game, p: PlayerId): boolean {
  const step = g.s.turn.step;
  if (step === 'main1' || step === 'main2' || g.s.turn.activePlayer !== p) return false;
  // listing the legal actions is costly and this runs at every step the player would pass: first look for a permanent of theirs with such an ability
  const stepOnly = (def: unknown): boolean => {
    const c = (def as { kind?: string; onlyIf?: { cond?: string; whose?: string; step?: unknown } }).onlyIf;
    return (def as { kind?: string }).kind === 'activated' && c?.cond === 'turnOf' && c.whose === 'you' && (c.step === step || (Array.isArray(c.step) && c.step.length === 1 && c.step[0] === step));
  };
  const has = g.s.zones.battlefield.some((id) => {
    const o = g.s.objects[id];
    return o !== undefined && o.controller === p && charsOfObject(g.s, o).abilities.some((a) => stepOnly(a.def));
  });
  if (!has) return false;
  const only = (a: LegalAction): boolean => {
    if (!counts(a) || a.action.type !== 'activate') return false;
    const def = findAbility(g.s, a.action.source, a.action.ability)?.def;
    if (def === undefined || def.kind !== 'activated') return false;
    const c = def.onlyIf as { cond?: string; whose?: string; step?: string | readonly string[] } | undefined;
    if (c?.cond !== 'turnOf' || c.whose !== 'you' || c.step === undefined) return false;
    const steps = typeof c.step === 'string' ? [c.step] : c.step;
    return steps.length === 1 && steps[0] === step;
  };
  return readingStable(g.s, () => {
    for (const a of listIn(g.s, p)) if (only(a)) return true;
    if (!hasManualManaAbility(g.s, p)) return false;
    return assumingManaPayable(() => {
      for (const a of listIn(g.s, p)) if (only(a)) return true;
      return false;
    });
  });
}

/** A mana ability that only taps or untaps its source, pays mana and adds mana: activating it changes nothing that lasts beyond the payment it serves. */
function plainManaAbility(def: AbilityDef): boolean {
  if (def.kind !== 'activated' || def.isMana !== true) return false;
  if (Object.keys(def.cost).some((k) => k !== 'mana' && k !== 'tap' && k !== 'untap')) return false;
  const steps = (def as { effect?: { steps?: readonly { op?: string }[] } }).effect?.steps;
  return steps !== undefined && steps.every((st) => st.op === 'addMana');
}

/**
 * core/turn.ts (CR 104.4b): could `p` do anything now that might change how the game goes? Any action but passing counts: also the by-hand tools, and a
 * mana ability with any cost or effect besides tapping, paying and adding mana (sacrificing Abyssal Persecutor to an Altar ends the game). Only a player for
 * whom this is false is passed for without a choice in a loop of mandatory actions.
 */
export function mayActInLoop(g: Game, p: PlayerId): boolean {
  return readingStable(g.s, () => {
    for (const a of listIn(g.s, p)) {
      if (a.kind === 'pass') continue;
      if (!a.isMana || a.action.type !== 'activate') return true;
      const ab = findAbility(g.s, a.action.source, a.action.ability);
      if (ab === undefined || !plainManaAbility(ab.def)) return true;
    }
    return false;
  });
}

/** Whether `p` can activate now a mana ability the engine leaves to the player (CR 605.3b; the "(by hand)" mana actions of `listIn`). */
function hasManualManaAbility(s: GameState, p: PlayerId): boolean {
  for (const id of s.zones.battlefield) {
    const o = s.objects[id];
    if (!o || o.controller !== p) continue;
    for (const info of enumerateAbilities(s, o)) {
      if (info.def.kind === 'manual' && info.def.mana && !manualManaDenial(s, p, o, info.def, info.key)) return true;
    }
  }
  // FAST5X E5: a mana ability the automatic payer never activates ("{T}, Pay 1 life: Add one mana of any color", "Tap an untapped creature you control: ..."):
  // the player can make that mana, which the payment check does not count either (CR 605.3a)
  // edh-j-508 (CR 605.1a; Channel): the player's own "pay N life: add {C}" is a mana the payment check does not count either, so a spell it could pay for stops them
  if (hookpoints.lifeForColorless(gameOf(s), p) !== null && s.players.find((x) => x.id === p)!.life >= 1) return true;
  return extraManaModes(s, p).byHand.length > 0;
}

/**
 * M2 (audit 2026-10-12; CR 400.2): whether a player has a priority action besides passing and mana abilities that every player can know about: the cards in
 * their hand are left out (and so is a face-down card in exile), so the answer reads only public information. Auto-pass uses it (core/turn.ts).
 */
export function hasPublicPriorityActions(g: Game, p: PlayerId): boolean {
  return readingStable(g.s, () => {
    for (const a of listIn(g.s, p, true)) if (counts(a) || sacrificesOther(g.s, a)) return true;
    return false;
  });
}
