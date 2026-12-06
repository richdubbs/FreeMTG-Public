/**
 * State-based actions on objects (CR 704.5d-z). The player-loss checks (704.5a-c) are in core/sba.ts.
 *
 * One call is one check (CR 704.3): every applicable action is determined from the state as it is now, then they are all performed as a
 * single event; the caller repeats the check until nothing happens. The legend rule is the one place a player decides (CR 704.5j).
 *
 * Not implemented because the objects don't exist yet: 704.5r (counter limits, needs static abilities), 704.5u (space sculptor).
 * See STATUS.md. M6-6: 704.5s (Sagas, CR 715.4). MX4: 704.5t (dungeons) is core/dungeons.ts, dungeonSbas. FAST5X-4: 704.5aa (start your engines!, a player SBA) is core/sba.ts#speedSba.
 */
import type { ObjectId } from '../types/ids';
import type { GameObject, GameState } from '../types/state';
import { abilityDefOnStack, pendingTriggerDef } from '../rules/abilities';
import { finalChapter } from '../statics/levels';
import { keptPreparedCopy, preparedCopiesToMake } from './prepare';
import { auraAttachedLegally, auraRestriction, equipmentAttachedLegally, isAura, isEquipment, isFortification } from '../rules/attachment';
import { charsOfObject, hasKeyword, ptNumbers, readingStable, type Chars } from '../rules/characteristics';
import { addCounters } from '../rules/counters';
import { hostFrom } from '../rules/status';
import { removeFromCombat } from '../rules/combat-state';
import { destroyMany } from '../rules/destroy';
import { lethalByPowerReader, lethalNeedsOneSourceReader, lethalThreshold, zeroLoyaltyKept } from '../statics/hooks';
import type { Game } from './game';
import { chooseSiegeProtector, leavingTogether, moveObject, zoneArray } from './zones';
import { legendRuleExempt } from '../statics/hooks';
import { sectorSba } from './sectors'; // edh-j-667
import { apartName } from './apart-name';
import { sbaCauses } from './sba-why';
import { isTokenCopy, whoseTarget } from '../rules/whose';

interface Item {
  o: GameObject;
  c: Chars;
}

/** CR 506.4: creatures that left the battlefield, changed controller or stopped being creatures are no longer in combat. */
function pruneCombat(g: Game): void {
  const combat = g.s.combat;
  if (!combat) return;
  const ap = g.s.turn.activePlayer;
  /** An attacker must still be a creature controlled by the active player; a blocker one controlled by the player who declared it (CR 506.4). */
  const stale = (id: ObjectId, controller: string): boolean => {
    const o = g.s.objects[id];
    if (!o || o.zone !== 'battlefield' || o.phasedOut) return true;
    if (!charsOfObject(g.s, o).types.includes('Creature')) return true;
    return o.controller !== controller;
  };
  /**
   * A planeswalker or battle that is no longer one, or no longer controlled / protected by the defending player, is removed from combat (CR 506.4); M12-2 (E18):
   * CR 800.4e, a player who left is attacked by nothing.
   */
  const defenderGone = (a: (typeof combat.attackers)[number]): boolean => {
    if (a.defender === null) return false;
    const d = g.s.objects[a.defender];
    if (d === undefined) return !g.s.players.some((p) => p.id === a.defender && !p.hasLost);
    const dc = charsOfObject(g.s, d);
    const walker = dc.types.includes('Planeswalker');
    const battle = dc.types.includes('Battle');
    const keeper = battle && d.protector !== undefined ? d.protector : d.controller;
    return d.zone !== 'battlefield' || d.phasedOut || !(walker || battle) || keeper !== a.defendingPlayer;
  };
  // Review 2026-10-26 (performance): almost always nothing changes. That is found in one pure read (one check of the characteristics cache, `readingStable`,
  // instead of one per creature in combat); only when something does is the combat pruned below, exactly as before (each removal seen by the next check).
  if (readingStable(g.s, () => !combat.attackers.some((a) => stale(a.id, ap) || defenderGone(a)) && !combat.blockers.some((b) => stale(b.id, b.defendingPlayer)))) return;
  for (const a of [...combat.attackers]) {
    if (stale(a.id, ap)) removeFromCombat(g.s, a.id);
    else if (defenderGone(a)) a.defender = null; // creatures that attacked it attack nothing (CR 506.4c)
  }
  for (const b of [...combat.blockers]) {
    if (stale(b.id, b.defendingPlayer)) removeFromCombat(g.s, b.id);
  }
}

/** An object ceases to exist (CR 704.5d, 704.5e): it is removed from its zone without going anywhere. */
function cease(g: Game, o: GameObject, why: string, rule: string): void {
  // a token copy has the name of the card it copies: "(token copy)" says it is not that card that is gone
  const name = why === 'token' && isTokenCopy(g, o) ? `${g.nameOf(o.id)} (token copy)` : g.nameOf(o.id);
  const arr = zoneArray(g, o.zone, o.owner);
  const i = arr.indexOf(o.id);
  if (i >= 0) arr.splice(i, 1);
  delete g.s.objects[o.id];
  // a token's name already says "Token" ("Soldier Token"), so the reason is said once, after the name
  const said = why === 'token' ? `${name} ceases to exist (a token can't stay outside the battlefield).` : `${name} (${why}) ceases to exist.`;
  g.log(said, { rules: [rule], level: 'info' });
}

/**
 * edh-next-66 (CR 111.7, 704.5d; Sway of the Stars, The Great Aurora rulings 2005-02-01, 2015-06-22): a token an effect has just put into a library ceases to exist at once, for
 * the rest of that effect: it is not shuffled with the library and can't be drawn, while the move still counted it ("Tokens shuffled into a library count toward the number of
 * cards drawn"). Only a token in a library; anything else is left to the state-based action pass.
 */
export function ceaseTokenInLibrary(g: Game, id: ObjectId): void {
  const o = g.s.objects[id];
  if (!o || o.kind !== 'token' || o.zone !== 'library') return;
  cease(g, o, 'token', 'CR 704.5d');
}

/**
 * Put a permanent into its owner's graveyard for a state-based action. WP11 INTERFACE CHANGE (review): the move goes through the proposal pipeline, which may
 * drop it (a "can't leave" effect, CR 614.17); then nothing happened, and false is returned so the pass does not count it (no endless loop of SBA passes).
 */
const toGraveyard = (g: Game, o: GameObject, why: string, rules: string[], named?: string, from?: string): boolean => {
  // which one it is beside a twin of the same name (" (copy)", " (Bob's)", rules/whose.ts), read before it moves, as the "is destroyed" line does
  const name = named ?? `${g.nameOf(o.id)}${whoseTarget(g, o.id)}`;
  const now = moveObject(g, o.id, 'graveyard', { cause: why });
  if (g.s.objects[o.id]?.zone === o.zone) return false;
  // CR 614.1a: a replacement may have put it elsewhere ("exile it instead"): the line says where it went
  const zone = now !== null ? g.s.objects[now]?.zone : undefined;
  const where = zone === undefined || zone === 'graveyard' ? "its owner's graveyard" : ZONE_PLACES[zone] ?? zone;
  g.log(`${name} is put into ${where} (${why}${from !== undefined ? ` from ${from}` : ''}).`, { rules, level: 'action' });
  return true;
};

const ZONE_PLACES: Partial<Record<string, string>> = { exile: 'exile', library: "its owner's library", hand: "its owner's hand", command: 'the command zone', battlefield: 'the battlefield' };

function unattach(g: Game, o: GameObject, why: string, rules: string[]): void {
  const from = o.attachedTo === undefined ? {} : hostFrom(g, o.attachedTo);
  delete o.attachedTo;
  g.emit({ type: 'attached', objectId: o.id, to: null, ...from }); // edh-perms-10 (CR 701.3d): "becomes unattached" by a state-based action too (704.5n, 704.5p)
  g.log(`${g.nameOf(o.id)} becomes unattached (${why}).`, { rules, level: 'action' });
}

/** True while the object is the source of an ability that has triggered but not yet left the stack (CR 704.5s, 704.5v). */
function isSourceOfPendingAbility(g: Game, id: ObjectId): boolean {
  return g.s.pendingTriggers.some((t) => t.sourceId === id) || g.s.zones.stack.some((sid) => g.s.objects[sid]?.stack?.kind === 'triggered' && g.s.objects[sid]?.stack?.sourceId === id);
}

/** M6-6, CR 704.5s, 715.4: is this Saga the source of a CHAPTER ability that has triggered but not yet left the stack (waiting to be put on it, or on it)? */
function isSourceOfPendingChapter(g: Game, id: ObjectId): boolean {
  const s = g.s;
  if (s.pendingTriggers.some((t) => t.sourceId === id && pendingTriggerDef(s, t)?.kind === 'chapter')) return true;
  return s.zones.stack.some((sid) => {
    const o = s.objects[sid];
    return o?.stack?.kind === 'triggered' && o.stack.sourceId === id && abilityDefOnStack(s, o)?.kind === 'chapter';
  });
}

/**
 * M6-6, CR 704.5s, 715.4: a Saga permanent with one or more chapter abilities whose lore counters are at least its final chapter number (CR 715.2d), and that
 * isn't the source of a chapter ability that has triggered but not yet left the stack: its controller sacrifices it.
 */
function finishedSagas(g: Game, bf: readonly Item[]): Item[] {
  return bf.filter(({ o, c }) => {
    if (!c.subtypes.includes('Saga')) return false;
    const final = finalChapter(c.abilities);
    return final > 0 && (o.counters['lore'] ?? 0) >= final && !isSourceOfPendingChapter(g, o.id);
  });
}

/** The reason a log line gives when the permanent an Aura or Equipment was attached to is no longer on the battlefield (CR 704.5m, 704.5n). */
const HOST_LEFT = 'the permanent it was attached to left the battlefield';

/** Whether `o` is attached to an object (not a player) that is gone or no longer on the battlefield. */
function hostLeft(s: GameState, o: GameObject): boolean {
  const id = o.attachedTo;
  if (id === undefined || s.players.some((p) => p.id === id)) return false;
  return s.objects[id]?.zone !== 'battlefield';
}

/**
 * The reason a log line gives for an Aura that is still attached to a permanent on the battlefield that its enchant ability no longer allows (CR 303.4c, 704.5m):
 * the host lost the card type the restriction asks for ("Heliod, Sun-Crowned is no longer a creature": an enchantment creature whose devotion fell, an animated
 * land that stopped being a creature). Any other cause (protection, a "can't be enchanted" effect, a controller or subtype restriction) keeps the general words.
 */
function auraIllegalWhy(g: Game, s: GameState, o: GameObject, c: Chars): string {
  const general = 'Aura attached to an illegal object or player';
  const host = o.attachedTo === undefined ? undefined : s.objects[o.attachedTo];
  if (host === undefined || host.zone !== 'battlefield') return general;
  const types = auraRestriction(c)?.filter?.types;
  if (!Array.isArray(types) || types.length === 0) return general;
  const hostTypes: readonly string[] = charsOfObject(s, host).types;
  if (types.some((t) => hostTypes.includes(t))) return general;
  const words = types.map((t) => t.toLowerCase());
  const article = /^[aeiou]/.test(words[0]!) ? 'an' : 'a';
  return `${g.nameOf(host.id)} is no longer ${article} ${words.join(' or ')}`;
}

/** CR 704.5m, 704.5n, 704.5p: the Auras that go to the graveyard and the attachments that become unattached, judged on the current state (it reads only). */
function attachmentLosers(s: GameState, bf: readonly Item[], auraLosers: { it: Item; unattachFirst: boolean }[], unattachs: { o: GameObject; why: string; rule: string }[]): void {
  for (const it of bf) {
    const { o, c } = it;
    if (isAura(c)) {
      if (c.types.includes('Creature')) { auraLosers.push({ it, unattachFirst: true }); continue; } // CR 303.4d
      if (auraAttachedLegally(s, o, c) === false) auraLosers.push({ it, unattachFirst: false });
    } else if (o.attachedTo !== undefined && (c.types.includes('Creature') || c.types.includes('Battle'))) {
      // CR 704.5p: a creature or battle can't be attached, even if it is also an Equipment (CR 301.5c).
      unattachs.push({ o, why: 'a creature or battle can not be attached', rule: 'CR 704.5p' });
    } else if (isEquipment(c) || isFortification(c)) {
      if (o.attachedTo !== undefined && !equipmentAttachedLegally(s, o, c)) unattachs.push({ o, why: hostLeft(s, o) ? HOST_LEFT : 'attached to an illegal permanent', rule: 'CR 704.5n' });
    } else if (o.attachedTo !== undefined) {
      unattachs.push({ o, why: c.types.includes('Creature') || c.types.includes('Battle') ? 'a creature or battle can not be attached' : 'it is neither an Aura, Equipment nor Fortification', rule: 'CR 704.5p' });
    }
  }
}

/** Everything one check finds (CR 704.3), worked out from the state as it is before any of it is performed. */
interface Found {
  ceasing: { o: GameObject; why: string; rule: string }[];
  zeroToughness: Item[];
  toDestroy: { it: Item; why: string; rule: string }[];
  walkersAtZero: Item[];
  battlesAtZero: Item[];
  /** Legendary permanents one player controls with the same name, two or more (CR 704.5j): the player chooses which one stays as it is performed. */
  legendGroups: (Item[] & { legendName: string })[];
  worldLosers: Item[];
  auraLosers: { it: Item; unattachFirst: boolean }[];
  unattachs: { o: GameObject; why: string; rule: string }[];
  roleLosers: Item[];
  sagaLosers: Item[];
  annihilate: Item[];
  protectorFixes: { it: Item; protector: string | null; siege?: true; rule: string }[];
}

/**
 * Review 2026-10-26 F33: the checks of one pass (CR 704.3), which only read the state: run in one `readingStable` scope by `performObjectSbas`, so the
 * characteristics cache of a layered state is checked once for all of them instead of once per characteristics call.
 */
function findObjectSbas(g: Game, bf: readonly Item[]): Found {
  const s = g.s;
  const ceasing: Found['ceasing'] = [];
  for (const id of Object.keys(s.objects)) {
    const o = s.objects[id]!;
    if (o.kind === 'token' && o.zone !== 'battlefield') ceasing.push({ o, why: 'token', rule: 'CR 704.5d' });
    else if (o.kind === 'spellCopy' && o.zone !== 'stack' && !keptPreparedCopy(s, o)) ceasing.push({ o, why: 'copy of a spell', rule: 'CR 704.5e' }); // M6-6: CR 723.3c exception
  }

  const zeroToughness: Item[] = [];
  const toDestroy: Found['toDestroy'] = [];
  const byPower = lethalByPowerReader(s); // edh-next-145: the rule sources gathered once for the pass
  const oneSource = lethalNeedsOneSourceReader(s); // edh-n-12: the same for "lethal damage dealt by a single source"
  for (const it of bf) {
    if (!it.c.types.includes('Creature')) continue;
    const t = ptNumbers(it.c).toughness; // null: a "*" toughness the engine can't evaluate yet (milestone 6), which is never judged by its value
    if (t !== null && t <= 0) { zeroToughness.push(it); continue; } // CR 704.5f
    if (hasKeyword(it.c, 'indestructible')) continue; // CR 702.12b: ignores lethal damage and deathtouch damage
    // edh-next-145 (CR 704.5g, 120.6; Zilortha, Strength Incarnate): the damage is checked against the power when a rule says so (statics/hooks.ts#lethalThreshold)
    const lethal = lethalThreshold(s, it.o.id, it.c, byPower);
    // edh-n-12 (CR 704.5g; Ogre Enforcer): with a single-source rule only the damage one source marked counts (nothing is marked by a source the engine did not record)
    const marked = lethal !== null && oneSource(it.o.id) ? Math.max(0, ...Object.values(it.o.damageFrom ?? {})) : it.o.damage;
    if (lethal !== null && marked >= lethal) toDestroy.push({ it, why: 'lethal damage', rule: 'CR 704.5g' });
    else if (it.o.deathtouchDamaged) toDestroy.push({ it, why: 'damage from a source with deathtouch', rule: 'CR 704.5h' }); // any amount is lethal, whatever the toughness (CR 704.5h)
  }
  const walkersAtZero = bf.filter(({ o, c }) => c.types.includes('Planeswalker') && (o.counters.loyalty ?? 0) <= 0 && !zeroLoyaltyKept(s, o.id)); // CR 704.5i (r4-mech: unless exempt)
  // CR 704.5v: a Siege waits while it is the source of an ability that has triggered but not yet left the stack; CR 704.5w: any other battle goes at once
  const battlesAtZero = bf.filter(({ o, c }) => c.types.includes('Battle') && (o.counters.defense ?? 0) <= 0 && (!c.subtypes.includes('Siege') || !isSourceOfPendingAbility(g, o.id)));

  // Legend rule (CR 704.5j) and world rule (CR 704.5k). The names compared are the names the permanents have now (CR 201.2, 613.1d: a rename counts; a face-down
  // permanent has none); objects with several names have the same name when they share one (CR 201.2a), so the permanents of one player linked by shared names form a group
  const groups: { name: string; items: Item[] }[] = [];
  for (const it of bf) {
    if (!it.c.supertypes.includes('Legendary')) continue;
    if (legendRuleExempt(s, it.o.id)) continue; // r3-static: "The "legend rule" doesn't apply to ..." (CR 704.5j)
    const names = it.c.names.filter((n) => n !== '');
    const joined = groups.filter((gr) => gr.items[0]!.o.controller === it.o.controller && gr.items.some((x) => x.c.names.some((n) => names.includes(n))));
    const name = joined[0]?.name ?? names.find((n) => bf.some((x) => x !== it && x.o.controller === it.o.controller && x.c.supertypes.includes('Legendary') && x.c.names.includes(n))) ?? names[0] ?? '';
    for (const gr of joined.slice(1)) groups.splice(groups.indexOf(gr), 1);
    const merged = [...joined.flatMap((gr) => gr.items), it];
    if (joined[0]) { joined[0].items = merged; } else if (names.length > 0) groups.push({ name, items: merged });
  }
  const legendGroups = groups.filter((gr) => gr.items.length >= 2).map((gr) => Object.assign(gr.items, { legendName: gr.name }));
  const worlds = bf.filter(({ c }) => c.supertypes.includes('World'));
  const worldLosers: Item[] = [];
  if (worlds.length >= 2) {
    // The permanent that has had the world supertype for the shortest time stays (its timestamp is the latest); a tie removes them all.
    const newest = Math.max(...worlds.map((w) => w.o.timestamp));
    const newestOnes = worlds.filter((w) => w.o.timestamp === newest);
    worldLosers.push(...(newestOnes.length === 1 ? worlds.filter((w) => w !== newestOnes[0]) : worlds));
  }

  // Attachments (CR 704.5m, 704.5n, 704.5p).
  const auraLosers: Found['auraLosers'] = [];
  const unattachs: Found['unattachs'] = [];
  attachmentLosers(s, bf, auraLosers, unattachs);
  // Roles (CR 704.5z): of several Roles one player controls on the same permanent, only the newest stays.
  const roleGroups = new Map<string, Item[]>();
  for (const it of bf) {
    if (it.c.subtypes.includes('Role') && it.o.attachedTo !== undefined) {
      const key = `${it.o.attachedTo}|${it.o.controller}`;
      roleGroups.set(key, [...(roleGroups.get(key) ?? []), it]);
    }
  }
  const roleLosers: Item[] = [];
  for (const grp of roleGroups.values()) {
    if (grp.length < 2) continue;
    const newest = Math.max(...grp.map((x) => x.o.timestamp));
    roleLosers.push(...grp.filter((x) => x.o.timestamp !== newest));
  }
  // Sagas (CR 704.5s, M6-6).
  const sagaLosers = finishedSagas(g, bf);
  // Counters (CR 704.5q).
  const annihilate = bf.filter(({ o }) => (o.counters['+1/+1'] ?? 0) > 0 && (o.counters['-1/-1'] ?? 0) > 0);
  // Battle protectors (CR 704.5x, 704.5y).
  const protectorFixes: Found['protectorFixes'] = [];
  for (const it of bf) {
    if (!it.c.types.includes('Battle')) continue;
    const { o, c } = it;
    const siege = c.subtypes.includes('Siege');
    const inGame = o.protector !== undefined && s.players.some((x) => x.id === o.protector && !x.hasLost);
    const siegeSelfProtected = siege && inGame && o.protector === o.controller; // CR 704.5y
    if (inGame && !siegeSelfProtected) continue;
    // CR 704.5x: a battle that has no protector gets one, but not while creatures are attacking it.
    if (!siegeSelfProtected && (s.combat?.attackers ?? []).some((a) => a.defender === o.id)) continue;
    // M12-2 (m12 design E20, D13): a Siege's controller chooses among their opponents as it is performed (asked only with two or more, CR 310.12a)
    protectorFixes.push({ it, protector: siege ? (g.opponents(o.controller)[0]?.id ?? null) : o.controller, ...(siege ? { siege: true as const } : {}), rule: siegeSelfProtected ? 'CR 704.5y' : 'CR 704.5x' });
  }
  return { ceasing, zeroToughness, toDestroy, walkersAtZero, battlesAtZero, legendGroups, worldLosers, auraLosers, unattachs, roleLosers, sagaLosers, annihilate, protectorFixes };
}

/**
 * Review 2026-10-26 F33 (CR 704.3, 603.10a): the permanents this pass may move, whose last known information is taken together before any of them moves: every
 * one an action of the pass puts into a graveyard, and what is attached to them (a replacement may move an Aura instead: umbra armor, CR 702.89c, cite unverified). Not the whole
 * battlefield: a pass that moves nothing works out no snapshot.
 */
function leaversOf(f: Found, legendLosers: readonly Item[], bf: readonly Item[]): ObjectId[] {
  const ids = new Set<ObjectId>();
  for (const list of [f.zeroToughness, f.walkersAtZero, f.battlesAtZero, legendLosers, f.worldLosers, f.roleLosers, f.sagaLosers]) for (const it of list) ids.add(it.o.id);
  for (const d of f.toDestroy) ids.add(d.it.o.id);
  for (const a of f.auraLosers) ids.add(a.it.o.id);
  for (const p of f.protectorFixes) if (p.protector === null) ids.add(p.it.o.id);
  if (ids.size === 0) return [];
  for (const it of bf) if (it.o.attachedTo !== undefined && ids.has(it.o.attachedTo)) ids.add(it.o.id);
  return bf.filter((it) => ids.has(it.o.id)).map((it) => it.o.id); // battlefield order, as before
}

/** Returns true if any state-based action was performed. */
export function performObjectSbas(g: Game): boolean {
  pruneCombat(g);
  const madeCopies = preparedCopiesToMake(g); // M6-6, CR 723.3c: a permanent that phased in prepared
  const s = g.s;
  // ---- Determine everything from the current state (CR 704.3: simultaneously) ----------------------------------------------------
  // Review 2026-10-26 F33: in one `readingStable` scope (pure reads); only the legend rule's choice (a decision) is made outside it
  const { bf, found } = readingStable(s, () => {
    // CR 702.26b (cite from memory, unverified): a phased-out permanent is treated as though it does not exist, so no state-based action applies to it
    const items: Item[] = s.zones.battlefield.map((id) => s.objects[id]!).filter((o) => o !== undefined && !o.phasedOut).map((o) => ({ o, c: charsOfObject(s, o) }));
    return { bf: items, found: findObjectSbas(g, items) };
  });
  const { ceasing, zeroToughness, toDestroy, walkersAtZero, battlesAtZero, worldLosers, auraLosers, unattachs, roleLosers, sagaLosers, annihilate, protectorFixes } = found;
  let any = madeCopies;
  const causes = readingStable(s, () => sbaCauses(g, zeroToughness, toDestroy)); // what lowered the toughness or dealt the damage, read before anything moves
  // the full reason of each death ("toughness 0 or less from Toxic Deluge"), for the log and the commander question (core/move-parts/commander.ts)
  const deathWhy = new Map<ObjectId, string>();
  for (const { o } of zeroToughness) deathWhy.set(o.id, `toughness 0 or less${causes.has(o.id) ? ` from ${causes.get(o.id)}` : ''}`);
  for (const d of toDestroy) deathWhy.set(d.it.o.id, causes.has(d.it.o.id) ? `${d.why === 'lethal damage' ? d.why : 'deathtouch damage'} from ${causes.get(d.it.o.id)}` : d.why);
  if (sectorSba(g)) any = true; // edh-j-667 (CR 702.158, rulings 2022-10-07): creatures in no sector are assigned to one; sectors are lost with the last space sculptor permanent
  const gone = new Set<ObjectId>();
  const moved = (o: GameObject): boolean => gone.has(o.id);

  const legendLosers: Item[] = [];
  const legendNames = new Map<ObjectId, string>(); // CR 704.5j: the permanents of one name, each named as what it is, before they move
  for (const group of found.legendGroups) {
    const keep = g.choose({
      kind: 'chooseObjects',
      player: group[0]!.o.controller,
      prompt: `Legend rule: you control more than one legendary permanent named ${group.legendName}. Choose one to keep; the rest are put into their owners' graveyards.`,
      options: group.map((x) => x.o.id),
      min: 1,
      max: 1,
      rules: ['CR 704.5j'],
    }).ids[0]!;
    if (group.some((x) => x.o.id === keep)) g.log(`${g.player(group[0]!.o.controller).name} keeps ${apartName(g, keep)} (legend rule).`, { rules: ['CR 704.5j'], level: 'action' });
    legendLosers.push(...group.filter((x) => x.o.id !== keep));
    for (const x of group) legendNames.set(x.o.id, apartName(g, x.o.id));
  }

  // Soulbond pairs (CR 702.95e): a paired creature becomes unpaired if another player gains control of it or its partner, if either stops being a creature or leaves the
  // battlefield. Not a state-based action of CR 704.5, but it takes effect the same way: before anyone gets priority.
  const unpairs: GameObject[] = [];
  for (const it of bf) {
    if (it.o.pairedWith === undefined) continue;
    // CR 702.26d, 702.95e (cite from memory, unverified): phasing out is neither a zone change nor a control change, so a pair whose mate is phased out holds until it phases in
    const mateObj = s.objects[it.o.pairedWith];
    if (mateObj !== undefined && mateObj.zone === 'battlefield' && mateObj.phasedOut && mateObj.pairedWith === it.o.id) continue;
    const mate = bf.find((x) => x.o.id === it.o.pairedWith);
    const holds = mate !== undefined && mate.o.pairedWith === it.o.id && it.c.types.includes('Creature') && mate.c.types.includes('Creature')
      && it.o.controller === it.o.pairedBy && mate.o.controller === it.o.pairedBy;
    if (!holds) unpairs.push(it.o);
  }

  // ---- Perform -----------------------------------------------------------------------------------------------------------------
  // FAST5X E28 review (CR 704.3, 603.10a): the actions are performed at the same time, so every permanent that leaves is as it was when they were checked (the
  // characteristics worked out above), whichever moves first; review 2026-10-26 F33: only the permanents the pass may move (`leaversOf`)
  const outerWhy = g.sbaDeathWhy;
  g.sbaDeathWhy = deathWhy;
  try {
    return leavingTogether(g, leaversOf(found, legendLosers, bf), () => {
      for (const x of ceasing) {
        // M6-6, CR 723.3c: the copy of a prepare spell of a permanent that phased out is gone; a new one is made as it phases in prepared (core/prepare.ts)
        const p = x.o.preparedFor !== undefined ? s.objects[x.o.preparedFor] : undefined;
        if (p && p.preparedCopy === x.o.id && p.prepared === true && p.phasedOut) delete p.preparedCopy;
        cease(g, x.o, x.why, x.rule); gone.add(x.o.id); any = true;
      }
      for (const it of zeroToughness) {
        if (moved(it.o)) continue;
        if (toGraveyard(g, it.o, 'toughness 0 or less', ['CR 704.5f'], undefined, causes.get(it.o.id))) { gone.add(it.o.id); any = true; } // regeneration can't replace this
      }
      // trek-8 review (CR 704.3, 701.8a): the destructions of one check happen at the same time, so each is proposed before any of them is performed (a replacement
      // effect of one, Doctor McCoy, applies to the others whatever order they are in; rules/destroy.ts#destroyMany)
      const doomed = toDestroy.filter((d) => !moved(d.it.o));
      const results = destroyMany(g, doomed.map((d) => ({ id: d.it.o.id, opts: { reason: deathWhy.get(d.it.o.id) ?? d.why, rules: [d.rule], stateBased: true } }))); // FAST5X E28: not "as the result of an effect" (CR 122.1c)
      doomed.forEach((d, i) => {
        const r = results[i];
        if (r === 'destroyed') gone.add(d.it.o.id);
        if (r === 'destroyed' || r === 'regenerated') any = true;
      });
      for (const it of walkersAtZero) {
        if (moved(it.o)) continue;
        if (toGraveyard(g, it.o, 'loyalty 0', ['CR 704.5i'])) { gone.add(it.o.id); any = true; }
      }
      for (const it of battlesAtZero) {
        if (moved(it.o)) continue;
        if (toGraveyard(g, it.o, 'defense 0', [it.c.subtypes.includes('Siege') ? 'CR 704.5v' : 'CR 704.5w'])) { gone.add(it.o.id); any = true; }
      }
      for (const it of legendLosers) {
        if (moved(it.o)) continue;
        if (toGraveyard(g, it.o, 'legend rule', ['CR 704.5j'], legendNames.get(it.o.id))) { gone.add(it.o.id); any = true; }
      }
      for (const it of worldLosers) {
        if (moved(it.o)) continue;
        if (toGraveyard(g, it.o, 'world rule', ['CR 704.5k'])) { gone.add(it.o.id); any = true; }
      }
      for (const { it, unattachFirst } of auraLosers) {
        if (moved(it.o)) continue;
        // std-ry7 (CR 702.103f, an exception to 704.5m; cite unverified): a bestowed Aura that is unattached or attached illegally becomes unattached and stops being
        // bestowed: it stays on the battlefield as the enchantment creature it is (the same object, so it keeps its counters and the turn it came under its
        // controller's control, CR 302.6), rules/base-parts/bestow.ts no longer claims it
        if (it.o.bestowed === true && !unattachFirst) {
          const name = g.nameOf(it.o.id);
          delete it.o.bestowed;
          if (it.o.attachedTo !== undefined) unattach(g, it.o, hostLeft(s, it.o) ? HOST_LEFT : 'a bestowed Aura attached to an illegal object', ['CR 702.103f']);
          g.log(`${name} is no longer attached to anything: it stops being bestowed and is a creature again.`, { rules: ['CR 702.103f'], level: 'info' });
          any = true;
          continue;
        }
        const why = unattachFirst ? 'an Aura that is also a creature can not enchant anything' : it.o.attachedTo === undefined ? 'Aura not attached to anything' : hostLeft(s, it.o) ? HOST_LEFT : auraIllegalWhy(g, s, it.o, it.c);
        if (unattachFirst) delete it.o.attachedTo;
        if (toGraveyard(g, it.o, why, ['CR 704.5m', unattachFirst ? 'CR 303.4d' : 'CR 303.4c'])) { gone.add(it.o.id); any = true; }
      }
      for (const it of roleLosers) {
        if (moved(it.o)) continue;
        if (toGraveyard(g, it.o, 'more than one Role', ['CR 704.5z'])) { gone.add(it.o.id); any = true; }
      }
      for (const it of sagaLosers) {
        if (moved(it.o)) continue;
        // CR 704.5s: "that Saga's controller sacrifices it" (CR 701.21a: a sacrifice, so "whenever you sacrifice" sees it)
        const name = g.nameOf(it.o.id);
        moveObject(g, it.o.id, 'graveyard', { cause: 'sacrifice' });
        if (g.s.objects[it.o.id]?.zone === it.o.zone) continue; // a "can't be sacrificed" effect or a replacement kept it there (CR 614.17)
        g.log(`${g.player(it.o.controller).name} sacrifices ${name}: it has as many lore counters as its final chapter number.`, { rules: ['CR 704.5s', 'CR 715.4'], level: 'action' });
        gone.add(it.o.id);
        any = true;
      }
      for (const u of unattachs) {
        if (moved(u.o) || u.o.attachedTo === undefined) continue;
        unattach(g, u.o, u.why, [u.rule]); any = true;
      }
      for (const o of unpairs) {
        if (o.pairedWith === undefined) continue;
        const mate = s.objects[o.pairedWith];
        if (mate !== undefined && mate.pairedWith === o.id) { delete mate.pairedWith; delete mate.pairedBy; }
        delete o.pairedWith; delete o.pairedBy;
        g.log(`${g.nameOf(o.id)} is no longer paired.`, { rules: ['CR 702.95e'], level: 'info' });
        any = true;
      }
      for (const it of annihilate) {
        if (moved(it.o)) continue;
        const n = Math.min(it.o.counters['+1/+1'] ?? 0, it.o.counters['-1/-1'] ?? 0);
        addCounters(g, it.o.id, '+1/+1', -n);
        addCounters(g, it.o.id, '-1/-1', -n);
        g.log(`${g.nameOf(it.o.id)} loses ${n} +1/+1 and ${n} -1/-1 counters.`, { rules: ['CR 704.5q'], level: 'info' });
        any = true;
      }
      for (const f of protectorFixes) {
        if (moved(f.it.o)) continue;
        if (f.protector === null) {
          if (toGraveyard(g, f.it.o, 'no player can protect it', [f.rule])) { gone.add(f.it.o.id); any = true; }
        } else {
          const protector = f.siege ? chooseSiegeProtector(g, f.it.o.controller, g.nameOf(f.it.o.id), [f.rule, 'CR 310.12a']) ?? f.protector : f.protector;
          f.it.o.protector = protector;
          g.log(`${g.player(protector).name} becomes the protector of ${g.nameOf(f.it.o.id)}.`, { rules: [f.rule, 'CR 310.9a'], level: 'info' });
          any = true;
        }
      }

      // CR 704.5h: "since the last time state-based actions were checked": the flags have been used up.
      for (const id of s.zones.battlefield) {
        const o = s.objects[id];
        if (o && o.deathtouchDamaged) o.deathtouchDamaged = false;
      }
      return any;
    }, new Map(bf.map((it) => [it.o.id, it.c])));
  } finally {
    g.sbaDeathWhy = outerWhy;
  }
}
