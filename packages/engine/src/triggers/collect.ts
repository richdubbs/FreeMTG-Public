/** Trigger collection: candidates, intervening if (CR 603.4), additional triggers (603.2d), limits (603.2h) (design 8.4). Owner: WP8. Contract: triggers/api.ts#CollectTriggers. */
import type { Game } from '../core/game';
import { diesCause, isMixedActionList, isEnterLeaveCause, leavingOf, type ChapterAbilityDef, type EventPattern, type ObjectFilter, type StaticEffect, type TriggerModDef, type TriggeredAbilityDef } from '../types/ability';
import type { ObjectId, PlayerId } from '../types/ids';
import type { AbilityRef, GameObject, GameState, PendingTrigger, SemEvent, ZoneKind } from '../types/state';
import { abilitiesFromChars, type AbilityInfo } from '../rules/abilities';
import { grantorName } from '../rules/ability-label';
import { charsOfObject, readingStable, shownName, type Chars } from '../rules/characteristics';
import type { CollectTriggers } from './api';
import { holds, type CondEnv } from './cond';
import { contextOf } from './context';
import { collectDelayed } from './delayed';
import { objectMatches } from './filters';
import { lookBackApplies, lookBackKinds } from './lookback';
import { boardBefore } from './lookback-board'; // edh-b-31
import { isManaActivationPattern, isTriggeredManaAbility } from './forms';
import { historyMatches, type FactsEnv } from '../rules/history';
import { matchEvent } from './match';
import { batchOccurrences, byAttackedCount, byPlayerTotal, bySourceController, byOccurrenceAmount, isMixedAttackList, mixedActionOccurrences, mixedAttackOccurrences, occurrences, perEventPattern } from './occurrences';
import { triggersPossible } from './possible';
import { finalChapter, hasReadAhead } from '../statics/levels';
import { roman } from '../util/number-words';
import { keywordRegistry } from '../keywords/registry';
import { instructionStarts, startBetween } from './instructions';
import { withOwnNameQuoted } from '../util/own-name';

/** An object whose abilities are looked at for a batch: a living object, or one that left a zone during the batch (last known information, CR 603.10). */
export interface Candidate {
  id: ObjectId;
  obj: GameObject;
  chars: Chars;
  /** The zone its abilities are judged in: where it is, or where it was. */
  zone: ZoneKind;
  snapshot: boolean;
  /** CR 603.3a: the controller of a permanent or spell; objects in other zones have no controller, their owner controls the ability. */
  controller: PlayerId;
  /** edh-zones-3 (CR 111.7): a token that was put into a graveyard and is gone again: it triggers only for the event that put it there. */
  onlyEvent?: SemEvent;
  /** edh-d-39 (CR 603.10b, 702.26b; Teferi's Imp): a permanent that phased out in this batch: it triggers only for its own phasing out (look back at the state just before it, when it still existed), never for anything else. */
  phasedNow?: true;
}

/** The layered controller (layer 2, WP9: `Chars.controller`) when the characteristics function reports one, else the object's own. */
const controllerFor = (o: GameObject, zone: ZoneKind, c: Chars): PlayerId => (zone === 'battlefield' || zone === 'stack' ? (c as Chars & { controller?: PlayerId }).controller ?? o.controller : o.owner);


/**
 * The text of a triggered ability for its "triggers:" log line: the source's own self-reference ("~") is its name (CR 201.5), but a "~" inside a quoted
 * ability is the object that ability is granted to (a token it creates, a creature it equips), so it reads as the card's Oracle text words it ("this token"),
 * found in the Oracle text of the source's card or of the card it is a copy of; when no Oracle text holds the quote, it stays "this object". In an ability
 * another object grants, the mark "¤" (with the spaces before it) is that object's name (core/legal.ts#grantorName), when it is known.
 */
export function triggerLineText(g: Game, text: string, name: string, grantor: string | undefined): string {
  const oracle = Object.values(g.s.defs).filter((def) => def.name === name || def.faces.some((f) => f.name === name)).flatMap((def) => def.faces.map((f) => f.oracleText));
  const named = withOwnNameQuoted(text, name, oracle);
  // the mark of a name: the granting object's, or the card's own when the ability is its own (a quoted ability's own name, CR 201.5a)
  const marked = grantor ?? name;
  // the parser's normalized "--" is the em dash the card prints ("I, II -- Prevent all damage ...", as rules/ability-label.ts shows it)
  return named.replace(/ *¤/g, (m) => `${m.startsWith(' ') ? ' ' : ''}${marked}`).replace(/--/g, '—');
}

/**
 * CR 603.4: an ability whose intervening "if" is false as its trigger event happens does not trigger. The log says so and quotes the clause, so the player sees
 * why nothing happened. Not for a source in a hidden zone or face down (CR 400.2, 708.2).
 */
function logNotTriggered(g: Game, hidden: boolean, name: string, text: string, solved = false): void {
  if (hidden) return;
  // A Case's "To solve" ability (CR 720.3a): say the Case stays unsolved and quote its condition.
  const solve = /^To solve\s*(?:--|—)\s*(.+?)\.?\s*$/.exec(text.trim())?.[1];
  if (solve && solved) return; // already solved: nothing to check (CR 720.3a)
  if (solve) return void g.log(`${name} is not solved: "${solve}" is not true at the beginning of the end step.`, { rules: ['CR 720.3a'], level: 'info' });
  // Optional/alternative-cost abilities ("if its evoke cost was paid", impending, offspring, squad, etc.) on a permanent cast or put in without paying that cost: nothing to report.
  if (/\b(?:impending|evoke|offspring|squad|gift|casualty|conspire|replicate|sticker kicker) cost was paid\b/i.test(text)) return;
  // a name with a comma ("Katara, Bending Prodigy") is masked so the clause does not stop at it
  const mask = '\u0000';
  const clause = name ? /(?:^|,\s*)(if\b[^,.]*)/i.exec(text.split(name).join(mask))?.[1]?.trim().split(mask).join(name) : /(?:^|,\s*)(if\b[^,.]*)/i.exec(text)?.[1]?.trim();
  g.log(`${name}'s ability doesn't trigger: ${clause ? `"${clause}" is not true` : 'its "if" condition is not true'}.`, { rules: ['CR 603.4'], level: 'info' });
}

/**
 * A Room's door (CR 709.5): "this door" in a door's own ability is that door, not the whole Room, so once both doors are unlocked the trigger line reads
 * "When you unlock Drowned Diner, ..." rather than the Room's combined name. Undefined for anything that is not a door's printed ability.
 */
function doorName(g: Game, o: GameObject, chars: Chars, face: number | undefined): string | undefined {
  if (face === undefined || !((chars.subtypes as readonly string[] | undefined) ?? []).includes('Room')) return undefined;
  const def = g.s.defs[o.defId];
  return def && def.faces.length === 2 ? def.faces[face]?.name : undefined;
}

/** The zones an ability functions in (CR 113.6): the battlefield unless it says otherwise. */
const zonesOf = (def: { zone?: ZoneKind[] }): ZoneKind[] => def.zone ?? ['battlefield'];

/** Cheap test on the printed definition: does this card have a triggered ability that works in `zone`? (Objects outside the battlefield and the stack are only worth enumerating if so.) */
function printedTriggerIn(g: Game, o: GameObject, zone: ZoneKind): boolean {
  const def = g.s.defs[o.defId];
  return def !== undefined && def.faces.some((f) => f.abilities.some((a) => ((a.kind === 'triggered' || a.kind === 'chapter') && (a.kind === 'triggered' ? zonesOf(a) : ['battlefield' as ZoneKind]).includes(zone))
    || (a.kind === 'keyword' && keywordTriggerZones(a.keyword).includes(zone))));
}

/**
 * std-rx22 (CR 113.6, 702.62a): the zones in which a keyword's expansion has a triggered ability (suspend's two abilities work in exile), from the keyword
 * library's data, memoized. A printed keyword is not a printed triggered ability, so without this a card in exile with suspend would never be looked at.
 */
const KEYWORD_TRIGGER_ZONES = new Map<string, readonly ZoneKind[]>();
function keywordTriggerZones(keyword: string): readonly ZoneKind[] {
  const known = KEYWORD_TRIGGER_ZONES.get(keyword);
  if (known) return known;
  const d = keywordRegistry.get(keyword);
  const zones = d?.status !== 'implemented' ? [] : [...new Set(((d.expand ?? []) as unknown[]).flatMap((e) => {
    const t = e as { kind?: unknown; zone?: unknown };
    return t.kind === 'triggered' && Array.isArray(t.zone) ? (t.zone as ZoneKind[]) : [];
  }))];
  KEYWORD_TRIGGER_ZONES.set(keyword, zones);
  return zones;
}

/**
 * std-copy-6 (CR 113.6, 611.2c, 702.62a-b): the objects outside the battlefield and the stack that a continuous effect grants abilities to (layer 6 `add`, a fixed
 * set naming the object in its zone: "If it doesn't have suspend, it gains suspend." on a card in exile). A granted ability is not printed, so printedTriggerIn
 * never finds it; such an object is a candidate, and triggeredAbilitiesOf keeps the abilities of its characteristics that work in its zone.
 */
function grantedAway(s: GameState): ReadonlySet<ObjectId> {
  const out = new Set<ObjectId>();
  for (const r of s.continuousEffects) {
    const e = r.effect;
    if (e.s !== 'continuous' || !e.mods.some((m) => m.layer === 6 && m.add !== undefined && m.add.length > 0)) continue;
    const a = e.affects;
    if (a.ref !== 'fixed' || !('objects' in a)) continue;
    for (const h of a.objects) if (h.zone !== 'battlefield' && h.zone !== 'stack' && s.objects[h.id]?.zone === h.zone) out.add(h.id);
  }
  return out;
}

/**
 * CR 603.2, 603.6a, 603.10: every object whose triggered abilities may care about this batch. Living objects are the permanents, the spells on the stack, the
 * emblems and the objects in other zones with an ability that works there; snapshots are the objects that left a zone during the batch (they can still trigger
 * from where they were when the pattern looks back).
 */
export function candidatesFor(g: Game, batch: readonly SemEvent[]): Candidate[] {
  return readingStable(g.s, () => candidatesIn(g, batch)); // reads every object of a state it does not change: one cache check (WP30)
}

function candidatesIn(g: Game, batch: readonly SemEvent[]): Candidate[] {
  const s = g.s;
  const out: Candidate[] = [];
  const granted = grantedAway(s);
  const living = (ids: readonly ObjectId[], always: boolean): void => {
    for (const id of ids) {
      const o = s.objects[id];
      if (!o || o.kind === 'ability' || o.phasedOut) continue;
      const zone = o.zone;
      if (o.kind === 'token' && zone === 'graveyard') continue; // edh-zones-3 (CR 111.7, 704.5d): a token there is looked at as the `onlyEvent` candidate below, once
      if (!always && !printedTriggerIn(g, o, zone) && !granted.has(id)) continue;
      const chars = charsOfObject(s, o);
      out.push({ id, obj: o, chars, zone, snapshot: false, controller: controllerFor(o, zone, chars) });
    }
  };
  living(s.zones.battlefield, true);
  living(s.zones.stack, true);
  living(s.zones.command, true);
  for (const p of s.players) {
    living(s.zones.hand[p.id] ?? [], false);
    living(s.zones.graveyard[p.id] ?? [], false);
  }
  living(s.zones.exile, false);
  // edh-d-39 (CR 603.10b, 702.26b; ruling 2023-10-13 of The War Doctor): a permanent that phased out in this batch looks back at its own phasing out ("Whenever this creature phases out"):
  // it is treated as though it does not exist from then on, so it is a candidate for that event alone (`hitsPattern` below), whatever else the batch holds
  for (const e of batch) {
    if (e.ev !== 'becomes' || e.data['what'] !== 'phasedOut') continue;
    const r = e.roles.subject;
    for (const h of r !== undefined && 'objects' in r ? r.objects : []) {
      const o = s.objects[h.id];
      if (!o || o.kind === 'ability' || !o.phasedOut || o.zone !== 'battlefield' || out.some((c) => c.id === h.id)) continue;
      const chars = charsOfObject(s, o);
      out.push({ id: h.id, obj: o, chars, zone: 'battlefield', snapshot: false, controller: controllerFor(o, 'battlefield', chars), phasedNow: true });
    }
  }
  // CR 603.10a: only what left a zone IN THIS WINDOW looks back: the old ids of the batch's zone changes. The `before` of other events also holds objects that
  // are long gone (the source of damage dealt by its own "when this dies" ability), and those are not simultaneous leavers.
  const leftNow = new Set<ObjectId>();
  for (const e of batch) if (e.ev === 'zoneChange' && typeof e.data['oldId'] === 'string') leftNow.add(e.data['oldId']);
  const seen = new Set<ObjectId>();
  for (const e of batch) {
    for (const [id, lk] of Object.entries(e.before)) {
      if (seen.has(id) || !leftNow.has(id) || s.objects[id] || lk.object.kind === 'ability') continue;
      seen.add(id);
      const zone = lk.leftZone;
      const chars = lk.chars ?? charsOfObject(s, lk.object);
      out.push({ id, obj: lk.object, chars, zone, snapshot: true, controller: controllerFor(lk.object, zone, chars) });
    }
  }
  // edh-zones-3 (CR 111.7, 603.6c, 113.6k): a token put into a graveyard is there when the abilities its move triggers are collected (state-based action 704.5d has not yet
  // taken it away, but a token has no record to find its ability by afterwards, so it is looked at once, by the old id): it is a candidate in the graveyard it was put into (its owner's), for the event that put it there only (as last known)
  for (const e of batch) {
    const oldId = e.ev === 'zoneChange' ? e.data['oldId'] : undefined;
    if (typeof oldId !== 'string' || e.data['to'] !== 'graveyard' || s.objects[oldId]) continue;
    const lk = e.before[oldId];
    if (lk === undefined || lk.object.kind !== 'token' || seen.has(`${oldId}:graveyard`)) continue;
    seen.add(`${oldId}:graveyard`);
    const chars = lk.chars ?? charsOfObject(s, lk.object);
    out.push({ id: oldId, obj: lk.object, chars, zone: 'graveyard', snapshot: false, controller: lk.object.owner, onlyEvent: e });
  }
  return out;
}

export interface TriggeredAbility {
  info: AbilityInfo;
  def: TriggeredAbilityDef | ChapterAbilityDef;
}

/** The triggered abilities of a candidate that work in the zone it is judged in (CR 113.6). Saga chapters are triggered abilities (CR 715.2). */
export function triggeredAbilitiesOf(c: Candidate): TriggeredAbility[] {
  const out: TriggeredAbility[] = [];
  for (const info of abilitiesFromChars(c.chars)) {
    const d = info.def;
    if (d.kind === 'triggered' && (zonesOf(d).includes(c.zone) || c.obj.kind === 'emblem')) out.push({ info, def: d });
    else if (d.kind === 'chapter' && c.zone === 'battlefield') out.push({ info, def: d });
  }
  return out;
}

/** CR 715.2: chapter abilities trigger when lore counters are put on the Saga so that the count reaches a chapter number. */
const LORE: EventPattern = { ev: 'counters', change: 'put', kind: 'lore', on: { self: true } };
function patternsOf(ab: TriggeredAbility): EventPattern[] {
  return ab.def.kind === 'chapter' ? [LORE] : ab.def.trigger.on;
}

/**
 * Which triggers a collection looks for (WP32). `stack`: the ordinary ones, put on the stack the next time a player would receive priority (CR 603.3). `mana`:
 * only triggered mana abilities triggering from the activation of a mana ability (CR 605.1b), which resolve at once without the stack (CR 605.4a,
 * triggers/mana-now.ts); the `stack` collection leaves exactly those out, so each is handled once.
 */
export type CollectMode = 'stack' | 'mana';

/** The patterns of an ability that a collection of this mode matches: the mana-activation patterns of a triggered mana ability belong to the `mana` mode only. */
function patternsFor(ab: TriggeredAbility, mode: CollectMode): EventPattern[] {
  const all = patternsOf(ab);
  if (ab.def.kind !== 'triggered' || !isTriggeredManaAbility(ab.def)) return mode === 'stack' ? all : [];
  return all.filter((p) => isManaActivationPattern(p) === (mode === 'mana'));
}
/** How many of the ability's chapter numbers this event reaches (CR 715.2b-c: "I, II --" is two chapter abilities, so one event adding two counters triggers it twice). */
function chapterHits(def: ChapterAbilityDef, e: SemEvent, exactOnly = false): number {
  return chaptersReached(def, e, exactOnly).length;
}
/** edhn78 (CR 715.2b-c, 715.2d): the chapter numbers of the ability this event reaches, ascending. */
function chaptersReached(def: ChapterAbilityDef, e: SemEvent, exactOnly = false): number[] {
  const total = e.data['total'];
  const amount = e.data['amount'];
  if (typeof total !== 'number' || typeof amount !== 'number') return [];
  // M6-6, CR 702.155a: read ahead: the turn the Saga entered, a chapter ability triggers only if the Saga has exactly its chapter number of lore counters
  return [...new Set(def.chapters)].filter((n) => total - amount < n && n <= total && (!exactOnly || n === total)).sort((a, b) => a - b);
}

/** M6-6, CR 702.155a: is this a read-ahead Saga (statics/levels.ts) in the turn it entered the battlefield (the history of this turn, triggers/history.ts)? */
function readAheadEnteredThisTurn(g: Game, cand: Candidate): boolean {
  if (!hasReadAhead(cand.chars.abilities)) return false;
  const turn = g.s.turn.number;
  return g.s.history.some((h) => h.turn === turn && h.ev === 'zoneChange' && h.subject === cand.id && h.facts['to'] === 'battlefield');
}

/**
 * M6-12 (m6 design 7): the capabilities of the "triggers an additional time" effects this collector applies exactly (model/capabilities.ts reads them; the walker
 * names every TriggerModDef by its cause, model/cap-walk.ts). Reviewed: a permanent entering the battlefield (CR 603.6a) causes the trigger, judged on the
 * event without looking back, and abilities of permanents on the battlefield trigger an additional fixed number of times (CR 603.2d: Panharmonicon). Not
 * registered: a cause that is a leave-the-battlefield event (CR 603.10a: the abilities of permanents that left with it are snapshots here and count once,
 * Teysa Karlov's "dying"), every other cause (attacking, damage, casting, life, drawing: not reviewed), and a computed number (`timesTriggered` skips it).
 * FAST5 T40 (CR 603.2d, 603.10a): `feature:triggerMod.any`, a mod with NO cause ("If a triggered ability of a Ninja creature you control triggers, that ability
 * triggers an additional time"): whatever event triggers the ability. It also applies to the abilities of a permanent that left the battlefield in this very
 * batch (its leaves-the-battlefield abilities look back, so it was a Ninja you controlled, and a doubler that left with it still applied), judged on the last
 * known information (`timesTriggered`, `triggerMods`).
 * std-rx2 (CR 508.1m, 603.2d; cites unverified): `feature:triggerMod.attacks`, a creature ATTACKING (Isshin, Two Heavens as One): the `attacks` events of a declaration
 * of attackers (triggers/normalize.ts, one per attacker; "whenever you attack" and "whenever one or more creatures attack" read the same events), matched against
 * the attacker filter without looking back, so an ability that triggers on such an event triggers once more for each mod that matches one of its events. A creature
 * put onto the battlefield attacking was never declared as an attacker (CR 508.4) and makes no such event.
 * trek-2 (CR 603.2d, 119.9; cites unverified): `feature:triggerMod.lifeGain`, YOU GAINING LIFE (Dr. Beverly Crusher): the `life` gain events of the doubler's
 * controller (one per gain, triggers/normalize.ts; a life total set higher is a gain too, CR 119.5), matched without looking back like entering: an ability of a
 * permanent you control that one of them triggers ("whenever you gain life", "whenever you gain or lose life") triggers once more per such doubler.
 * edh-d-93 (CR 603.2d, 121.1): `feature:triggerMod.draw`, A PLAYER DRAWING A CARD (Krang, the All-Powerful): the `draw` events of any player, matched without looking back like a life gain:
 * an ability of a permanent you control that one of them triggers ("whenever a player draws a card", "whenever you draw your second card each turn") triggers once more per such doubler.
 */
export const TRIGGER_MOD_CAPABILITIES: readonly string[] = ['static:triggerMod', 'feature:triggerMod.enters', 'feature:triggerMod.any', 'feature:triggerMod.suppress.enters' /* CLOUD std-misc: #suppressed */, 'feature:triggerMod.attacks' /* std-rx2 */, 'feature:triggerMod.suppress.keyword' /* std-rx32: #silencedKeywords */, 'feature:triggerMod.dies' /* std-typechange-2: diesCause */, 'feature:triggerMod.suppress.dies' /* p2-misc-1: #suppressed */, 'feature:triggerMod.lifeGain' /* trek-2: isLifeGainCause, CR 603.2d */, 'feature:triggerMod.cast' /* edh-cast-2: you casting or copying a spell, CR 603.2d */, 'feature:triggerMod.suppress.enters.scoped' /* edh-players-2: #suppressed, the abilities of the permanents abilitiesOf describes */, 'feature:triggerMod.enterLeave' /* edh-misc-5: isEnterLeaveCause, CR 603.2d */, 'feature:triggerMod.damage' /* edh-replace-6: a creature dealing combat damage to a player, CR 603.2d */, 'feature:triggerMod.damage.recipient' /* edh-d-45 */, 'feature:triggerMod.draw' /* edh-d-93: isAnyDrawCause, CR 603.2d */, 'feature:triggerMod.turnedFaceUp' /* edh-next-141: isTurnedFaceUpCause, CR 603.2d, 702.37e */];

/** std-typechange-2 (CR 114.4): does the description of whose abilities are affected name emblems (`emblem: true`, alone or in one of its `anyOf`)? */
const namesEmblems = (f: ObjectFilter): boolean => f.emblem === true || (f.anyOf ?? []).some((x) => x.emblem === true);

/** p2-misc-2 (CR 112.1): does the description of whose abilities are affected name spells on the stack (`zone: 'stack'`, alone or in one of its `anyOf`)? */
const namesSpells = (f: ObjectFilter): boolean => f.zone === 'stack' || (f.anyOf ?? []).some((x) => x.zone === 'stack');

/** CR 603.2d: the "triggers an additional time" effects currently in force, with the permanent each comes from. */
interface TriggerMod {
  def: TriggerModDef;
  source: ObjectId;
  controller: PlayerId;
}
function triggerMods(g: Game, cands: readonly Candidate[]): TriggerMod[] {
  const out: TriggerMod[] = [];
  for (const c of cands) {
    if (c.zone !== 'battlefield') continue;
    for (const info of abilitiesFromChars(c.chars)) {
      const d = info.def;
      if (d.kind !== 'static' || !zonesOf(d).includes('battlefield')) continue;
      // FAST5 T40 (CR 603.10a): a doubler that left the battlefield in this batch still applies to the abilities that trigger from the same event, but only a mod with no
      // cause (every other mod is for a permanent that is still there, as before)
      // std-typechange-2 (CR 603.10a): ... and a mod whose cause is a creature dying (diesCause), an event that looks back
      const mods = d.effects.filter((x: StaticEffect): x is TriggerModDef => x.s === 'triggerMod' && x.suppress !== true && (!c.snapshot || x.cause === undefined || diesCause(x.cause) || isEnterLeaveCause(x)));
      if (mods.length === 0) continue;
      if (c.snapshot) {
        // the "as long as ..." of a permanent that is gone can't be judged (rules/conditions read the state as it is now): the extra trigger is not guessed
        if (d.condition) {
          g.log(`${c.chars.name} left the battlefield with this event; the engine can't tell whether it still made abilities trigger an additional time, check it yourself.`, { rules: ['CR 603.2d', 'CR 603.10a'], level: 'manual' });
          continue;
        }
      } else if (d.condition && holds(g, d.condition, { source: { id: c.id, zone: c.zone }, controller: c.controller, event: null }) !== true) continue; // "as long as ..."
      for (const def of mods) out.push({ def, source: c.id, controller: c.controller });
    }
  }
  return out;
}

/**
 * CLOUD std-misc (Torpor Orb: "Creatures entering don't cause abilities to trigger"): the events of the batch that cause no ability to trigger, by the `suppress` trigger
 * modifications of permanents on the battlefield now (right after the event: a permanent that entered with it applies too, CR 603.2, 603.6a). Only a permanent entering
 * is such a cause (model/cap-walk.ts names every other one, never registered); an "as long as ..." the engine can't judge suppresses nothing and says so.
 */
function suppressed(g: Game, cands: readonly Candidate[], batch: readonly SemEvent[]): { all: Map<SemEvent, string[]>; scoped: ScopedSuppression[] } {
  const out = new Map<SemEvent, string[]>(); // each silenced event, with the names of the permanents that silence it
  const scoped: ScopedSuppression[] = [];
  for (const c of cands) {
    if (c.zone !== 'battlefield') continue;
    for (const info of abilitiesFromChars(c.chars)) {
      const d = info.def;
      if (d.kind !== 'static' || !zonesOf(d).includes('battlefield')) continue;
      // p2-misc-1 (CR 603.10a, 603.2; unverified): a creature DYING looks back (Hushbringer: "Creatures entering or dying don't cause abilities to trigger"), so a
      // silencer that left the battlefield with the event still silences it (dying at the same time as the other creatures), judged on last known information
      const mods = d.effects.filter((x: StaticEffect): x is TriggerModDef => x.s === 'triggerMod' && x.suppress === true && x.cause !== undefined && (!c.snapshot || diesCause(x.cause)));
      if (mods.length === 0) continue;
      if (c.snapshot) {
        if (d.condition) {
          g.log(`${c.chars.name} left the battlefield with this event; the engine can't tell whether it still kept abilities from triggering, check it yourself.`, { rules: ['CR 603.2', 'CR 603.10a'], level: 'manual' });
          continue;
        }
      } else if (d.condition) {
        const ok = holds(g, d.condition, { source: { id: c.id, zone: c.zone }, controller: c.controller, event: null });
        if (ok === undefined) g.log(`${c.chars.name}: the engine can't tell whether its ability applies; abilities triggered now are put on the stack, check them yourself.`, { rules: ['CR 603.2'], level: 'manual' });
        if (ok !== true) continue;
      }
      for (const m of mods) {
        const cx = { g, source: c.id, controller: c.controller, lookBack: diesCause(m.cause) };
        // edh-players-2 (CR 603.2, 603.6a; Elesh Norn, Mother of Machines): "... don't cause abilities of permanents your opponents control to trigger" silences only the
        // abilities of the permanents `abilitiesOf` describes (judged from the silencer's controller); the event still causes everyone else's
        const scope = Object.keys(m.abilitiesOf).length > 0;
        for (const e of batch) {
          if (!matchEvent(m.cause!, e, cx)) continue;
          if (scope) scoped.push({ event: e, abilitiesOf: m.abilitiesOf, source: c.id, controller: c.controller });
          else {
            const by = out.get(e) ?? [];
            const name = shownName(c.chars, c.obj);
            if (!by.includes(name)) by.push(name);
            out.set(e, by);
          }
        }
      }
    }
  }
  return { all: out, scoped };
}

/**
 * CR 603.2: one log line per silencing permanent, naming it and the objects whose event triggered nothing
 * ("Elvish Visionary entering causes no abilities to trigger (Torpor Orb).").
 */
function logSilenced(g: Game, quiet: ReadonlyMap<SemEvent, readonly string[]>): void {
  const bySource = new Map<string, { names: string[]; events: number; dies: boolean }>();
  for (const [e, sources] of quiet) {
    const subject = subjectName(g, e);
    const dies = e.ev === 'zoneChange' && e.data['to'] === 'graveyard';
    for (const src of sources) {
      const row = bySource.get(src) ?? { names: [], events: 0, dies: false };
      row.events++;
      if (subject !== undefined) row.names.push(subject);
      if (dies) row.dies = true;
      bySource.set(src, row);
    }
  }
  for (const [src, row] of bySource) {
    const what = row.names.length === row.events
      ? `${joinNames(row.names)} ${row.dies ? 'dying' : 'entering'} causes no abilities to trigger`
      : `${row.events === 1 ? 'An event causes' : `${row.events} events cause`} no abilities to trigger`;
    g.log(`${what} (${src}).`, { rules: ['CR 603.2'], level: 'info' });
  }
}
const joinNames = (n: readonly string[]): string => (n.length <= 1 ? n.join('') : `${n.slice(0, -1).join(', ')} and ${n[n.length - 1]}`);
/** The name of the single object an event is about, as the players see it; undefined when the event is about no single object or the object is hidden. */
function subjectName(g: Game, e: SemEvent): string | undefined {
  const r = e.roles.subject;
  if (r === undefined || !('objects' in r) || r.objects.length !== 1) return undefined;
  const id = r.objects[0]!.id;
  const o = g.s.objects[id];
  if (o !== undefined) return o.faceDown === true ? undefined : shownName(charsOfObject(g.s, o), o);
  const lk = e.before[id] ?? g.s.lki[id];
  if (lk === undefined || lk.chars === null || lk.object.faceDown === true) return undefined;
  return shownName(lk.chars, lk.object);
}

/** Does a role of the pattern describe the ability's own object (`self`)? */
const aboutSelf = (p: EventPattern): boolean => Object.values(p).some((v) => typeof v === 'object' && v !== null && !Array.isArray(v) && (v as { self?: unknown }).self === true);

/** edh-players-2: an event that causes no ability of the permanents `abilitiesOf` describes to trigger (CR 603.2). */
/** edh-replace-7 (CR 108.4): "When you lose control of ~": a change of control of the object itself away from the controller of the ability, to whoever (triggers/match.ts#controlChange). */
const losesControlOfSelf = (p: EventPattern): boolean => p.ev === 'controlChange' && p.from === 'you' && p.to === undefined && p.object?.self === true && Object.keys(p.object).length === 1;

interface ScopedSuppression { event: SemEvent; abilitiesOf: ObjectFilter; source: ObjectId; controller: PlayerId }

/**
 * std-rx32 ("Ward abilities of those creatures don't trigger", CR 702.21a, 603.2): the `suppress` trigger modifications with a `keyword` of permanents on the battlefield
 * now, each with its source. An "as long as ..." the engine can't judge silences nothing and says so (as #suppressed).
 */
interface Silencer { def: TriggerModDef; source: ObjectId; controller: PlayerId }
function silencedKeywords(g: Game, cands: readonly Candidate[]): Silencer[] {
  const out: Silencer[] = [];
  for (const c of cands) {
    if (c.zone !== 'battlefield' || c.snapshot) continue;
    for (const info of abilitiesFromChars(c.chars)) {
      const d = info.def;
      if (d.kind !== 'static' || !zonesOf(d).includes('battlefield')) continue;
      const mods = d.effects.filter((x: StaticEffect): x is TriggerModDef => x.s === 'triggerMod' && x.suppress === true && x.keyword !== undefined && x.cause === undefined);
      if (mods.length === 0) continue;
      if (d.condition) {
        const ok = holds(g, d.condition, { source: { id: c.id, zone: c.zone }, controller: c.controller, event: null });
        if (ok === undefined) g.log(`${c.chars.name}: the engine can't tell whether its ability applies; abilities triggered now are put on the stack, check them yourself.`, { rules: ['CR 603.2'], level: 'manual' });
        if (ok !== true) continue;
      }
      for (const def of mods) out.push({ def, source: c.id, controller: c.controller });
    }
  }
  return out;
}

/** std-rx32: the keyword whose expansion this triggered ability of the candidate is (CR 702.1: printed, granted or copied), or undefined. */
function expandedFrom(cand: Candidate, key: string): string | undefined {
  const parent = cand.chars.abilities.find((a) => a.key === key)?.parent;
  const p = parent === undefined ? undefined : cand.chars.abilities.find((a) => a.key === parent)?.def;
  return p?.kind === 'keyword' ? p.keyword : undefined;
}

/**
 * edh-b-31 (CR 603.10a, 702.46a, 107.3; Kodama of the Center Tree, rulings 2005-02-01: "the gamestate is referenced immediately before the Soulshift trigger to determine the value of
 * X. Soulshift X includes Kodama of the Center Tree."): the soulshift ability of a permanent that just left the battlefield whose X is a count of permanents ("where X is the number
 * of Spirits you control") looks back: X is the number of matching permanents on the battlefield as it was immediately before the permanent left it (itself and everything that
 * left with it included, triggers/lookback-board.ts), fixed in the trigger's own copy of the ability (`PendingTrigger.inline`). Only that keyword and only a plain count of a
 * described group; when the old battlefield is not recorded, or the amount is any other quantity, the ability is left as it is (read as the trigger is put on the stack).
 */
function lockedSoulshift(g: Game, cand: Candidate, ab: TriggeredAbility, group: readonly SemEvent[]): TriggeredAbilityDef | undefined {
  if (!cand.snapshot || cand.zone !== 'battlefield' || ab.def.kind !== 'triggered') return undefined;
  const parent = cand.chars.abilities.find((a) => a.key === ab.info.key)?.parent;
  const kw = parent === undefined ? undefined : cand.chars.abilities.find((a) => a.key === parent)?.def;
  if (kw?.kind !== 'keyword' || kw.keyword !== 'soulshift') return undefined;
  const q = kw.amount;
  if (typeof q !== 'object' || q === null || q.q !== 'count' || q.of.ref !== 'each' || !('filter' in q.of) || Object.keys(q).length !== 2 || Object.keys(q.of).length !== 2) return undefined;
  const lk = group.map((e) => e.before[cand.id]).find((x) => x !== undefined) ?? g.s.lki[cand.id];
  const before = boardBefore(g.s, lk);
  if (before === null) return undefined;
  const { zone: _zone, ...filter } = q.of.filter ?? {};
  let n = 0;
  for (const id of before.zones.battlefield) {
    const o = before.objects[id];
    if (o !== undefined && !o.phasedOut && objectMatches(before, filter, o, [id], { source: cand.id, controller: cand.controller })) n++;
  }
  const want = JSON.stringify(q);
  const lock = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(lock);
    if (v === null || typeof v !== 'object') return v;
    if (JSON.stringify(v) === want) return n;
    return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, lock(x)]));
  };
  const out = lock(ab.def) as TriggeredAbilityDef;
  return JSON.stringify(out) === JSON.stringify(ab.def) ? undefined : out;
}

/** CR 603.2d: how many times the ability triggers for this group of events. Only abilities of permanents (p2-misc-2: and of spells, for a mod that names them); never delayed or reflexive ones (those are not collected here). */
function timesTriggered(g: Game, cand: Candidate, group: readonly SemEvent[], mods: readonly TriggerMod[], by?: string[]): number {
  // std-typechange-2 (CR 114.4): an emblem's triggered abilities only for a mod that names emblems (no other mod reads abilities outside the battlefield)
  const emblem = cand.zone === 'command' && cand.obj.kind === 'emblem' && !cand.snapshot;
  // p2-misc-2 (CR 603.2d, 112.1; unverified): a SPELL's triggered abilities ("When you cast this spell, ...", functioning on the stack) only for a mod whose
  // description names spells (Echoes of Eternity: "a triggered ability of a colorless spell you control or another colorless permanent you control")
  const spell = cand.zone === 'stack' && !cand.snapshot;
  if (cand.zone !== 'battlefield' && !emblem && !spell) return 1;
  let n = 1;
  for (const m of mods) {
    if (emblem && !namesEmblems(m.def.abilitiesOf)) continue;
    if (spell && !namesSpells(m.def.abilitiesOf)) continue;
    const dies = diesCause(m.def.cause); // std-typechange-2 (CR 603.10a): the dying is judged on last known information
    const cx = { g, source: m.source, controller: m.controller, lookBack: dies };
    if (typeof m.def.additional !== 'number') continue; // a computed number of extra triggers needs the interpreter's evaluator
    const cause = m.def.cause;
    if (cause !== undefined && isEnterLeaveCause(m.def)) {
      // edh-misc-5 (CR 603.2d, 603.10a; Gandalf the White): entering is judged on the event as it is, leaving looks back at the permanent that left
      const leaving = leavingOf(cause);
      // a doubler that has left the battlefield only doubles what LEAVES with it (CR 603.10a): a permanent that enters after it is gone, in the same resolution, is
      // judged after that event (CR 603.2, 603.6a), when the doubler no longer applies
      const gone = g.s.objects[m.source]?.zone !== 'battlefield';
      // sacrificing, destroying and exiling a permanent from the battlefield is leaving it too (CR 701.17a, 701.8a, 701.13a): "whenever you sacrifice an artifact" is caused by it
      const subject = (cause as { subject?: ObjectFilter }).subject;
      const verbs = (['sacrifice', 'destroy', 'exile'] as const).map((verb) => ({ ev: 'action', verb, ...(subject !== undefined ? { subject } : {}) }) as unknown as EventPattern);
      const left = (e: (typeof group)[number]): boolean => matchEvent(leaving, e, { ...cx, lookBack: true }) || verbs.some((v) => matchEvent(v, e, { ...cx, lookBack: true }));
      if (!group.some((e) => (!gone && matchEvent(cause, e, { ...cx, lookBack: false })) || left(e))) continue;
    } else if (cause !== undefined) {
      if (cand.snapshot && !dies) continue; // a cause that is an event of its own (entering...): abilities of a permanent that left count once, as before
      if (!group.some((e) => matchEvent(cause, e, cx))) continue;
    } // FAST5 T40: no cause: whatever event it is, also for the abilities that look back at a permanent that left (CR 603.10a)
    if (!objectMatches(g.s, m.def.abilitiesOf, cand.obj, [cand.id], { source: m.source, controller: m.controller })) continue;
    n += m.def.additional;
    for (let k = 0; k < m.def.additional; k++) by?.push(g.nameOf(m.source)); // the permanent each additional triggering comes from
  }
  return n;
}

/**
 * CR 603.2d (Fractured Realm: "If a triggered ability of a permanent you control triggers, that ability triggers an additional time"): how many times an ability of the permanent
 * `id` triggers for this group of events when it is an intrinsic ability the rules give it (triggers/intrinsic.ts, the Siege defeat trigger, CR 310.12b), which no card prints:
 * the same "triggers an additional time" effects apply to it as to a printed one. 1 when the permanent is not a living candidate of the batch.
 */
export function timesIntrinsicTriggers(g: Game, id: ObjectId, group: readonly SemEvent[], batch: readonly SemEvent[]): number {
  const cands = candidatesFor(g, batch);
  const cand = cands.find((c) => c.id === id && !c.snapshot);
  return cand === undefined ? 1 : timesTriggered(g, cand, group, triggerMods(g, cands));
}

/** CR 603.2h: "Do this only once each turn" / "triggers only once": how many of `want` triggerings the limit still allows, and record them. */
/**
 * FAST5X E21 (CR 603.2h): the controller took the action of a "Do this only once each turn" ability (effects/run.ts): counted under the key `applyLimit` reads
 * (`<source id>|trigger:<ability key>`, cleared with the turn's other counts).
 */
export function noteLimitedAction(g: Game, key: string): void {
  g.s.turnActivations[key] = (g.s.turnActivations[key] ?? 0) + 1;
}

function applyLimit(g: Game, cand: Candidate, key: string, limit: TriggeredAbilityDef['limit'], want: number): number {
  if (!limit || cand.snapshot) return want;
  const id = `${cand.id}|trigger:${key}`;
  // FAST5X E21 (CR 603.2h): "Do this only once each turn": it triggers only while the action has been taken fewer times this turn; taking it is counted as the
  // ability resolves (effects/run.ts#countLimitedAction), never as it triggers
  if (limit.action === true) return (g.s.turnActivations[id] ?? 0) >= limit.max ? 0 : want;
  if (limit.per === 'turn') {
    const used = g.s.turnActivations[id] ?? 0;
    const n = Math.max(0, Math.min(want, limit.max - used));
    if (n > 0) g.s.turnActivations[id] = used + n;
    return n;
  }
  // per game: remembered on the object itself, so a new object (any zone change, CR 400.7) may trigger again.
  const live = g.s.objects[cand.id];
  if (!live) return want;
  const chosen = (live.chosen ??= {});
  const used = typeof chosen[`trig:${key}`] === 'number' ? (chosen[`trig:${key}`] as number) : 0;
  const n = Math.max(0, Math.min(want, limit.max - used));
  if (n > 0) chosen[`trig:${key}`] = used + n;
  return n;
}

/**
 * FAST4 T27 (`TriggerDef.first`, "for the first time each turn"; CR 603.2, 603.2c): did an event matching one of the patterns, as this ability sees it
 * ("you" its controller, "~" its source), happen this turn BEFORE this batch? Read from the game history (triggers/history.ts writes it before the batch is
 * collected; `historyStart` is where this batch's own entries begin), so an event that happened before the source was on the battlefield counts too.
 * `undefined` when the history cannot answer the question (rules/history.ts throws for facts it does not have): the caller then lets the player check.
 */
function happenedEarlierThisTurn(g: Game, patterns: readonly EventPattern[], cand: Candidate, historyStart: number, ownTurnOnly = false): boolean | undefined {
  const env: FactsEnv = { you: cand.controller, sourceId: cand.id };
  const turn = g.s.turn.number;
  const h = g.s.history;
  try {
    for (let i = Math.min(historyStart, h.length) - 1; i >= 0; i--) {
      const e = h[i]!;
      // edh-players-1, ported from the stopped p2-trigger-events-2 (CR 603.2, 500.1): "for the first time during each of their turns" counts only that player's own
      // events of the turn (the active player's)
      if (ownTurnOnly && e.actor !== g.s.turn.activePlayer) continue;
      if (e.turn === turn && patterns.some((p) => historyMatches(e, p, env))) return true;
    }
  } catch {
    return undefined;
  }
  return false;
}

/**
 * Collect the triggers caused by one batch (design 8.4). The returned triggers are NOT added to `g.s.pendingTriggers`: `triggers/stack.ts` does that, so a test
 * (or a replacement-effect check) can ask what a batch would trigger. FAST4 T27: `historyStart` is the index of `g.s.history` where the batch's own entries
 * begin (what is before it happened earlier: `TriggerDef.first`); by default the batch is not in the history yet.
 */
export const collectTriggers: CollectTriggers = (g, batch, historyStart) => collectWith(g, batch, 'stack', historyStart ?? g.s.history.length);

/** CR 605.1b, 605.4a (WP32): the triggered mana abilities (and delayed ones, CR 603.7) a batch of mana activations triggers; they resolve at once (mana-now.ts). */
export const collectManaTriggers = (g: Game, batch: readonly SemEvent[]): PendingTrigger[] => collectWith(g, batch, 'mana', g.s.history.length);

function collectWith(g: Game, all: readonly SemEvent[], mode: CollectMode, historyStart: number, meta = false): PendingTrigger[] {
  if (all.length === 0) return [];
  const out: PendingTrigger[] = [];
  const triggered: { t: PendingTrigger; cand: Candidate; group: readonly SemEvent[] }[] = []; // std-copy-6: what triggered, for metaEvents
  const cands = triggersPossible(g.s) ? candidatesFor(g, all) : []; // WP32: no definition of the game has a triggered ability: no object can trigger (possible.ts)
  // CLOUD std-misc: the events a "don't cause abilities to trigger" effect silences trigger nothing, delayed abilities included
  const { all: quiet, scoped: quietScoped } = suppressed(g, cands, all);
  const batch = quiet.size === 0 ? all : all.filter((e) => !quiet.has(e));
  if (quiet.size > 0) logSilenced(g, quiet);
  const mods = triggerMods(g, cands);
  const silencers = silencedKeywords(g, cands); // std-rx32
  // std-sos review (CR 603.10a, 400.7): the new objects the batch's zone changes made, with the event that made each. A look-back event is judged with the abilities
  // that existed immediately before it: an object that arrived in its zone at the same time as that event or later had no ability there then ("Whenever another
  // creature dies, return this card from your graveyard ..." does not trigger for a creature that died at the same time as this card)
  const arrived = new Map<ObjectId, SemEvent>();
  for (const e of batch) {
    const oldId = e.ev === 'zoneChange' ? e.data['oldId'] : undefined;
    const newId = typeof oldId === 'string' ? g.s.lki[oldId]?.newId : undefined;
    if (newId !== undefined && newId !== oldId) arrived.set(newId, e);
  }
  // ... and the tokens the batch created, with the event that created each: a token created after a look-back event of the same resolution (Saw in Half: the
  // creature dies, then its two token copies are created) was not on the battlefield just before that event (CR 603.10a, 111.1)
  const created = new Map<ObjectId, SemEvent>();
  for (const e of batch) {
    const id = e.ev === 'createToken' ? e.data['newId'] : undefined;
    if (typeof id === 'string' && !created.has(id)) created.set(id, e);
  }
  // ... and the event that moved the object there is no exception, unless the pattern is about the object itself ("When ~ is put into a graveyard from the battlefield"): recover's
  // "When a creature is put into your graveyard from the battlefield" does not see the card's own death (CR 702.59a, 603.10a)
  const arrivedNotBefore = (cand: Candidate, e: SemEvent, p: EventPattern): boolean => {
    const a = cand.snapshot ? undefined : arrived.get(cand.id);
    if (a === undefined) { const c = cand.snapshot ? undefined : created.get(cand.id); return c !== undefined && c.seq > e.seq; }
    if (a === e) return !aboutSelf(p);
    return a.batch === e.batch || a.seq > e.seq;
  };
  // CR 603.2, 603.10a: the event with which each permanent that left in this batch left its zone (its old id); `instructionStarts` tells the events of an earlier instruction of the same
  // resolution (it was still there then) from those of its own and of later ones
  const leftBy = new Map<ObjectId, SemEvent>();
  for (const e of batch) if (e.ev === 'zoneChange' && typeof e.data['oldId'] === 'string' && !leftBy.has(e.data['oldId'])) leftBy.set(e.data['oldId'], e);
  const starts = instructionStarts(g);
  const apart = (a: number, b: number): boolean => startBetween(starts, Math.min(a, b), Math.max(a, b));
  /** For a snapshot candidate: did `e` happen before it left (an earlier instruction), with its leaving (the same instruction), or after it (a later one)? */
  const whenLeft = (cand: Candidate, e: SemEvent): 'before' | 'with' | 'after' => {
    const l = leftBy.get(cand.id);
    if (l === undefined || e === l || !apart(e.seq, l.seq)) return 'with';
    return e.seq < l.seq ? 'before' : 'after';
  };
  // the event with which each permanent that phased out in this batch phased out (its first)
  const phasedBy = new Map<ObjectId, SemEvent>();
  for (const e of batch) {
    const r = e.roles.subject;
    if (e.ev !== 'becomes' || e.data['what'] !== 'phasedOut' || r === undefined || !('objects' in r)) continue;
    for (const h of r.objects) if (!phasedBy.has(h.id)) phasedBy.set(h.id, e);
  }
  for (const cand of cands) {
    if (g.player(cand.controller).hasLost) continue;
    const cx = { g, source: cand.id, controller: cand.controller, lookBack: cand.snapshot };
    let exact: boolean | undefined; // CR 702.155a (read ahead), worked out once per candidate when a chapter ability needs it
    for (const ab of triggeredAbilitiesOf(cand)) {
      const patterns = patternsFor(ab, mode);
      if (patterns.length === 0) continue;
      // std-rx32 (CR 702.21a, 603.2): "Ward abilities of those creatures don't trigger"
      if (silencers.length > 0 && cand.zone === 'battlefield' && !cand.snapshot) {
        const kw = expandedFrom(cand, ab.info.key);
        if (kw !== undefined && silencers.some((m) => m.def.keyword === kw && objectMatches(g.s, m.def.abilitiesOf, cand.obj, [cand.id], { source: m.source, controller: m.controller }))) continue;
      }
      // FAST5X E8 (CR 709.5j): the half a printed or copied ability is on, for "When you unlock this door" (a copy of a Room has the copied halves, CR 709.5b)
      const acx = ab.info.origin === 'printed' || ab.info.origin === 'copied' ? { ...cx, face: ab.info.face } : cx;
      const matched: SemEvent[] = [];
      // edh-players-8 (CR 603.2c; triggers/occurrences.ts#isMixedAttackList): a batch list of an attack declaration beside single events judges each pattern alone
      const mixedList = ab.def.kind === 'triggered' && ab.def.trigger.batch === true && ab.def.trigger.wholeBatch !== true && isMixedAttackList(patterns);
      // edh-d-112 (CR 603.2c; triggers/occurrences.ts#mixedActionOccurrences): single action events beside "one or more" ones in one batch trigger, each pattern judged alone too
      const mixedActions = ab.def.kind === 'triggered' && ab.def.trigger.batch === true && ab.def.trigger.wholeBatch !== true && !mixedList && isMixedActionList(patterns);
      const hitsOf = new Map<SemEvent, readonly EventPattern[]>();
      const lookedBack = new Set<SemEvent>(); // AF2: the events that a pattern which matched them looks back at (CR 603.10a), for the effect (contextOf)
      for (const e of batch) {
        // edh-players-2 (CR 603.2): an event that causes no ability of this permanent to trigger (scoped silencers, #suppressed)
        if (quietScoped.length > 0 && cand.zone === 'battlefield' && quietScoped.some((q) => q.event === e && objectMatches(g.s, q.abilitiesOf, cand.obj, [cand.id], { source: q.source, controller: q.controller }))) continue;
        if (cand.onlyEvent !== undefined && e !== cand.onlyEvent) continue; // edh-zones-3: a token in the graveyard it was put into
        const hits = patterns.filter((p) => {
          // edh-d-39 (CR 603.10b, 702.26b): a permanent that phased out in this batch triggers only on its OWN phasing out (not on the other permanents that phased out with it)
          if (cand.phasedNow === true) {
            const r = e.roles.subject;
            if (p.ev === 'becomes' && p.what === 'phasedOut' && p.object.self === true && e.data['what'] === 'phasedOut' && r !== undefined && 'objects' in r && r.objects.some((h) => h.id === cand.id)) {
              return matchEvent(perEventPattern(p, patterns), e, acx);
            }
            // CR 603.2, 702.26b: an event of an earlier instruction of the resolution happened while it was still phased in (Ripples of Potential: the lore counter
            // proliferate put on a Saga, then the Saga phases out): it triggers on it as any permanent would
            const out = phasedBy.get(cand.id);
            return out !== undefined && e.seq < out.seq && apart(e.seq, out.seq) && matchEvent(perEventPattern(p, mixedList || mixedActions ? [p] : patterns), e, acx);
          }
          // edhe28 (CR 603.10a, 113.6k; Esper Sojourners: "When you cycle ~ and when ~ dies"): an ability that works on the battlefield AND in the graveyard sees the card's own death once, looking back from
          // the battlefield (the snapshot candidate); the card now in the graveyard is not a second candidate for the very event that put it there
          if (!cand.snapshot && cand.zone === 'graveyard' && (arrived.get(cand.id) === e || cand.onlyEvent === e) && ab.def.kind === 'triggered' && zonesOf(ab.def).includes('battlefield')
            && p.ev === 'zoneChange' && p.subject.self === true && [p.from ?? []].flat().includes('battlefield')) return false;
          // A thing that left a zone triggers only from where it was and only for events CR 603.10 lets look back.
          // wave 6 refs review (CR 603.2, 603.6a, 400.7): a permanent that entered and left again within the batch (exiled and returned twice by one resolution,
          // Another Round) triggered on its own entering, judged right after that event while it was on the battlefield: its snapshot sees that event too
          // CR 603.2, 603.10a: an event of an earlier instruction of the resolution happened while it was still there (it triggers as any permanent would, judged as the event is), one
          // of a later instruction happened after it was gone (nothing looks back to it); only the events of its own instruction are judged by the rule above
          const when = cand.snapshot ? whenLeft(cand, e) : 'with';
          if (when === 'after') return false;
          if (when === 'before') {
            const a = arrived.get(cand.id);
            if (a !== undefined && a !== e && a.seq > e.seq) return false; // it was not there yet
            if (a === e && lookBackApplies(p, e) && !aboutSelf(p)) return false; // CR 603.10a: the event that moved it there is no exception (recover, as arrivedNotBefore)
            return matchEvent(perEventPattern(p, mixedList || mixedActions ? [p] : patterns), e, { ...acx, lookBack: false });
          }
          if (cand.snapshot && !(lookBackKinds(p).length > 0 && lookBackApplies(p, e)) && !(cand.zone === 'battlefield' && arrived.get(cand.id) === e)) return false;
          if (lookBackApplies(p, e) && arrivedNotBefore(cand, e, p)) return false; // CR 603.10a: it was not there just before the event
          // edh-replace-7 (CR 108.4, 603.2, 603.3a; Khârn the Betrayer, ruling 2022-10-07): "When you lose control of ~" is judged for the player who lost control, though another player controls ~ now
          const former = losesControlOfSelf(p) && typeof e.data['from'] === 'string' ? (e.data['from'] as PlayerId) : undefined;
          return matchEvent(perEventPattern(p, mixedList || mixedActions ? [p] : patterns), e, former !== undefined ? { ...acx, controller: former } : acx); // std-mkm: a one-sided damage amount is the occurrence's (triggers/occurrences.ts)
        });
        const hit = hits.length > 0;
        if ((mixedList || mixedActions) && hit) hitsOf.set(e, hits);
        if (hits.some((p) => lookBackApplies(p, e))) lookedBack.add(e);
        if (hit &&(ab.def.kind !== 'chapter' || chapterHits(ab.def, e, (exact ??= readAheadEnteredThisTurn(g, cand))) > 0)) matched.push(e);
      }
      // edh-players-20 (CR 119.3, 603.2c): "one or more opponents each lose exactly 1 life": the players whose total for the batch is the amount
      const kept = byPlayerTotal(patterns, matched, g.s.turn.step === 'combatDamage');
      if (kept.length !== matched.length) matched.splice(0, matched.length, ...kept);
      if (matched.length === 0) continue;
      // CR 603.2c; PUSH1 T2: the combat damage of a step is one event for a damage trigger that names one side of it (CR 510.2, triggers/occurrences.ts)
      // ... and the counters put on ONE creature are one occurrence of "one or more counters are put on a creature" (triggers/occurrences.ts#batchOccurrences)
      // CLOUD std-misc (CR 603.2c): "one or more players discard one or more cards" is the whole batch, once (TriggerDef.wholeBatch)
      let groups = mixedList ? mixedAttackOccurrences(patterns, matched, hitsOf) : mixedActions ? mixedActionOccurrences(patterns, matched, hitsOf) ?? [matched] : ab.def.kind === 'triggered' && ab.def.trigger.batch ? (ab.def.trigger.wholeBatch === true ? bySourceController(patterns, matched, (e) => { const v = e.roles.source; const id = v && 'objects' in v ? v.objects[0]?.id : undefined; return id === undefined ? undefined : (g.s.objects[id] ?? e.before[id]?.object)?.controller; }) ?? [matched] : byAttackedCount(patterns, batchOccurrences(patterns, matched, starts))) : byOccurrenceAmount(patterns, occurrences(patterns, matched));
      const trig = ab.def.kind === 'triggered' ? ab.def.trigger : undefined;
      // FAST4 T27 (CR 603.2, 603.2c): "for the first time each turn": only the first occurrence of the turn, and none when one happened before this batch
      let firstUnknown = false;
      if (trig?.first === 'turn') {
        // edh-players-1 (ported from p2-trigger-events-2; CR 603.2, 500.1): "for the first time during each of their turns" (a `while` of the event player's turn)
        const w = trig.while as { cond?: string; whose?: { ref?: string; role?: string }; step?: unknown } | undefined;
        const ownTurnOnly = w?.cond === 'turnOf' && w.step === undefined && typeof w.whose === 'object' && w.whose?.ref === 'event' && w.whose.role === 'player';
        const earlier = happenedEarlierThisTurn(g, patterns, cand, historyStart, ownTurnOnly);
        if (earlier === true) continue;
        firstUnknown = earlier === undefined;
        // (with "during each of their turns", only the turn player's own occurrences of this batch can be its first: another player's is never counted)
        if (ownTurnOnly) groups = groups.filter((gr) => gr.some((e) => { const r = e.roles['player']; return r !== undefined && 'players' in r && r.players.includes(g.s.turn.activePlayer); }));
        groups = groups.slice(0, 1);
      }
      for (const group of groups) {
        const context = contextOf(group, cand.snapshot ? { [cand.id]: { object: cand.obj, chars: cand.chars, leftZone: cand.zone } } : {}, (e) => lookedBack.has(e));
        if (firstUnknown) g.log(`${cand.chars.name}: the engine can't tell whether this is the first time this turn; it is put on the stack, check it yourself.`, { rules: ['CR 603.2'], level: 'manual' });
        // FAST4 T27 (CR 603.1, 603.2): a "while" / "during" condition of the trigger event is judged now, with the event, and never again (unlike CR 603.4)
        if (trig?.while !== undefined) {
          const ok = holds(g, trig.while, { source: { id: cand.id, zone: cand.zone }, controller: cand.controller, event: context });
          if (ok === false) continue;
          if (ok === undefined) g.log(`${cand.chars.name}: the engine can't check the condition of its trigger event; it is put on the stack, check the condition yourself.`, { rules: ['CR 603.2'], level: 'manual' });
        }
        const interveningIf = ab.def.kind === 'triggered' ? ab.def.interveningIf : undefined;
        if (interveningIf) {
          const env: CondEnv = { source: { id: cand.id, zone: cand.zone }, controller: cand.controller, event: context };
          const ok = holds(g, interveningIf, env);
          if (ok === false) { logNotTriggered(g, cand.zone === 'hand' || cand.zone === 'library' || cand.obj.faceDown === true, shownName(cand.chars, cand.obj), triggerLineText(g, ab.def.text, shownName(cand.chars, cand.obj), grantorName(g.s, ab.def)), cand.obj.solved === true); continue; } // CR 603.4: it does not trigger
          if (ok === undefined) g.log(`${cand.chars.name}: the engine can't check "if ..." of its triggered ability; it is put on the stack, check the condition when it resolves.`, { rules: ['CR 603.4'], level: 'manual' });
        }
        const limit = ab.def.kind === 'triggered' ? ab.def.limit : undefined;
        const chapters = ab.def.kind === 'chapter' ? chapterHits(ab.def, group[0]!, exact === true) : 1; // CR 715.2c: one trigger per chapter number reached
        const extraBy: string[] = []; // CR 603.2d: the permanents that made it trigger an additional time, one name per additional triggering
        const times = applyLimit(g, cand, ab.info.key, limit, chapters * timesTriggered(g, cand, group, mods, extraBy));
        for (let i = 0; i < times; i++) {
          const ref: AbilityRef = { source: ab.info.origin, face: ab.info.face, index: ab.info.index, key: ab.info.key };
          // ... and the ability is the former controller's (they draw the cards), whoever controls the source now
          const lostBy = patterns.some(losesControlOfSelf) && group.every((e) => e.ev === 'controlChange' && typeof e.data['from'] === 'string') ? (group[0]!.data['from'] as PlayerId) : undefined;
          // edhn78 (CR 715.2d): the trigger of the chapter ability's greatest chapter number when that is the Saga's final one (the triggers of one event go in ascending order of chapter number)
          let isFinal = false;
          let chapter: number | undefined; // CR 715.2c: the chapter number this trigger is for
          if (ab.def.kind === 'chapter') {
            const reached = chaptersReached(ab.def, group[0]!, exact === true);
            chapter = reached[Math.min(reached.length - 1, Math.floor((i * reached.length) / times))];
            isFinal = reached.length > 0 && chapter === finalChapter(cand.chars.abilities);
          }
          const locked = lockedSoulshift(g, cand, ab, group); // edh-b-31 (CR 603.10a, 702.46a)
          const t: PendingTrigger = { id: `t${g.s.counters.effect++}`, sourceId: cand.id, sourceName: shownName(cand.chars, cand.obj), controller: lostBy ?? cand.controller, abilityRef: ref, context, ...(isFinal ? { finalChapter: true as const } : {}), ...(chapter !== undefined ? { chapter } : {}), ...(locked !== undefined ? { inline: locked } : {}) };
          const extra = ab.def.kind !== 'chapter' && i > 0 ? extraBy[i - 1] : undefined;
          if (extra !== undefined) t.extraBy = extra;
          out.push(t);
          triggered.push({ t, cand, group });
          const triggerLine = `${shownName(cand.chars, cand.obj)} triggers${chapter !== undefined && ab.def.kind === 'chapter' && new Set(ab.def.chapters).size > 1 ? ` (chapter ${roman(chapter)})` : ''}: ${triggerLineText(g, ab.def.text, doorName(g, cand.obj, cand.chars, ab.info.origin === 'printed' ? ab.info.face : undefined) ?? shownName(cand.chars, cand.obj), grantorName(g.s, ab.def))}`; // the card's own name, as every log line names it
          t.logSeq = joinTriggerLine(g, triggerLine, `${shownName(cand.chars, cand.obj)} triggers`, t.controller, out.find((x) => x !== t && x.logSeq !== undefined && x.logSeq === g.s.log.at(-1)?.seq)?.controller) ?? g.s.counters.log;
          if (t.logSeq === g.s.counters.log) g.log(triggerLine, { rules: ['CR 603.2'], level: 'info' });
          if (extra !== undefined) g.log(`${shownName(cand.chars, cand.obj)}'s ability triggers an additional time because of ${extra}.`, { rules: ['CR 603.2d'], level: 'info' });
        }
      }
    }
  }
  const delayedGroups = new Map<string, readonly SemEvent[]>();
  const delayed = collectDelayed(g, batch, mode, delayedGroups);
  out.push(...delayed);
  // std-copy-6 (CR 603.2, 603.3b): the triggering of those abilities is an event of its own ("Whenever a triggered ability of ... triggers"); what it triggers
  // triggers at the same time and is put on the stack with them. One level: the abilities that trigger on it make no such event again
  // edh-b-41 review (CR 603.7, 603.6a; Strict Proctor): a delayed triggered ability is a triggered ability too; one that a permanent entering made trigger is an event for
  // "a permanent entering causes a triggered ability to trigger" alone (`delayed`: no other pattern of this event reads it, triggers/match.ts)
  const metas = mode === 'stack' && !meta ? [...metaEvents(triggered), ...delayedMetaEvents(g, delayed, delayedGroups)] : [];
  if (metas.length > 0) out.push(...collectWith(g, metas, mode, historyStart, true));
  return out;
}

/** edh-b-41 review: the `abilityTriggered` events of the delayed triggered abilities a permanent entering the battlefield made trigger (see collectWith). */
function delayedMetaEvents(g: Game, delayed: readonly PendingTrigger[], groups: ReadonlyMap<string, readonly SemEvent[]>): SemEvent[] {
  return delayed.flatMap((t) => {
    const group = groups.get(t.id) ?? [];
    const first = group[0];
    if (first === undefined || !group.some((e) => e.ev === 'zoneChange' && e.data['to'] === 'battlefield')) return [];
    const src = g.s.objects[t.sourceId];
    return [{
      ev: 'abilityTriggered', seq: first.seq, batch: first.batch, before: {},
      roles: { ...(src !== undefined ? { subject: { objects: [{ id: src.id, zone: src.zone }] } } : {}), spell: { objects: [{ id: `pending:${t.id}`, zone: 'stack' }] } },
      data: { byAttacking: false, byEntering: false, byAnyEntering: true, delayed: true },
    } as SemEvent];
  });
}

/**
 * std-copy-6 (CR 603.2, 603.3b, 508.1m): one `abilityTriggered` event per triggered ability of an object that triggered in a batch: the object as `subject`, the
 * ability as `spell` (the pending trigger, `pending:<id>`, which effects/refs.ts finds on the stack by StackInfo.pendingId once it is put there), and whether that
 * object attacking caused it (`byAttacking`: one of the events that triggered it is an `attacks` event of that object).
 */
function metaEvents(triggered: readonly { t: PendingTrigger; cand: Candidate; group: readonly SemEvent[] }[]): SemEvent[] {
  return triggered.map(({ t, cand, group }) => {
    const first = group[0]!;
    const byAttacking = group.some((e) => { const a = e.ev === 'attacks' ? e.roles.attacker : undefined; return a !== undefined && 'objects' in a && a.objects.some((h) => h.id === cand.id); });
    // edh-next-74 (CR 603.2, 603.6a; Aboleth Spawn): ... or that object entering the battlefield (a `zoneChange` to the battlefield whose subject it is)
    const byEntering = group.some((e) => e.ev === 'zoneChange' && e.data['to'] === 'battlefield' && e.roles.subject !== undefined && 'objects' in e.roles.subject && e.roles.subject.objects.some((h) => h.id === cand.id));
    return {
      ev: 'abilityTriggered', seq: first.seq, batch: first.batch, before: {},
      roles: { subject: { objects: [{ id: cand.id, zone: cand.zone }] }, spell: { objects: [{ id: `pending:${t.id}`, zone: 'stack' }] } },
      // edh-b-41 (CR 603.2, 603.6a; Strict Proctor): ... or ANY permanent entering the battlefield (the ability may be another object's: "Whenever another creature enters")
      data: { byAttacking, byEntering, ...(group.some((e) => e.ev === 'zoneChange' && e.data['to'] === 'battlefield') ? { byAnyEntering: true } : {}), ...(t.finalChapter === true ? { finalChapter: true } : {}) },
    } as SemEvent;
  });
}

/**
 * CR 603.2: the same trigger line again right after itself (two Soul Wardens seeing one creature enter, Blood Artist seeing four creatures die) is one
 * line, "Soul Warden triggers 2 times: Whenever another creature enters, you gain 1 life.". Returns the number of that line, or undefined when the line is
 * not the newest one. The newest log entry is replaced by a new object (entries are shared between copies of a state).
 */
function joinTriggerLine(g: Game, line: string, head: string, controller: PlayerId, lastController: PlayerId | undefined): number | undefined {
  const last = g.s.log.at(-1);
  if (last === undefined || last.privateText !== undefined || last.turn !== g.s.turn.number || !/^[A-Z0-9]/.test(line)) return undefined;
  const one = last.trig?.one ?? last.text;
  if (one !== line || (last.trig !== undefined && last.trig.stacked > 0) || !one.startsWith(head)) return undefined;
  const count = (last.trig?.count ?? 1) + 1;
  g.s.log[g.s.log.length - 1] = { ...last, text: `${head} ${count} times${one.slice(head.length)}`, trig: { one, head, count, stacked: 0, controller: last.trig === undefined ? (lastController === controller ? controller : null) : last.trig.controller === controller ? controller : null } };
  return last.seq;
}
