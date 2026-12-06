/**
 * Copy effects as the interpreter begins them (CR 707.4, 707.5; m6 design 3.3). Owner: M6-2.
 *
 *   beginCopy           CR 707.2b, 707.9: take the copiable values of `of` NOW (layer 1 only, statics/copy.ts#copiableOrWhy), make the effect's exceptions
 *                       concrete (statics/copy.ts#concreteSnapshot) and store the record with a new timestamp through
 *                       effects/perform-direct.ts#performEffectRecord. Later changes to the original never change the copy (CR 707.2b).
 *   COPY_SNAPSHOT_HOOK  CR 707.4: an `effect` step whose record has a 1a `copyOf` ("<ref> becomes a copy of <ref> [until end of turn], except ...") is stored by
 *                       effects/handlers/lasting.ts, which calls this hook to write `rec.copy` (the line M6-0 inserted). It emits `becameCopy` (no enters or
 *                       leaves triggers); noncopy effects keep applying (Giant Growth, CR 707.4 example), because they are other records.
 *
 * What can't be copied exactly (a split card outside the stack, a permanent made of several cards; a retained name or mana cost) is never copied wrong: the
 * record stays without a snapshot (layer 1a applies nothing for it) and the log asks the players to apply it by hand.
 */
import type { Game } from '../core/game';
import type { CopyExcept } from '../types/ability';
import type { ObjectId, PlayerId } from '../types/ids';
import type { ContinuousEffectRec, GameObject } from '../types/state';
import { charsOfObject } from '../rules/characteristics';
import { matchesFilter } from '../rules/filter';
import { filterCtxOutside } from '../rules/filter-env';
import { concreteSnapshot, copiableOrWhy, copyRecord } from '../statics/copy';
import { performEffectRecord } from './perform-direct';
import { readLink } from '../statics/links';

/** Writes `rec.copy` for a record with a 1a `copyOf` modification (m6 design 2.6). */
export type CopySnapshotHook = (g: Game, rec: ContinuousEffectRec) => void;

/** The object a fixed reference names, as it is or as it last existed (CR 608.2h). */
function objectAt(g: Game, h: { id: ObjectId } | undefined): GameObject | undefined {
  if (!h) return undefined;
  return g.s.objects[h.id] ?? g.s.lki[h.id]?.object;
}

/** CR 707.4: the snapshot of a "becomes a copy" record, written once, as the effect begins. */
export const COPY_SNAPSHOT_HOOK: CopySnapshotHook | null = (g, rec) => {
  if (rec.effect.s !== 'continuous') return;
  const mod = rec.effect.mods.find((m) => m.layer === '1a');
  if (!mod || mod.layer !== '1a') return;
  const affects = rec.effect.affects;
  const targets = affects.ref === 'fixed' && 'objects' in affects ? affects.objects : [];
  const ofRef = mod.copyOf;
  const fixed = ofRef.ref === 'fixed' && 'objects' in ofRef ? ofRef.objects : [];
  const why = (reason: string): void => {
    g.log(`${rec.sourceName}: the copy effect can't be applied by the engine (${reason}); apply it by hand.`, { rules: ['CR 707.4', 'CR 707.9'], level: 'manual' });
  };
  let of: GameObject | undefined;
  if (ofRef.ref === 'fixed' && 'objects' in ofRef && ofRef.objects.length === 0) {
    // CR 608.2d, 707.4: the object it was to copy was never chosen (Valki with no exiled card of mana value X): the effect copies nothing
    g.log(`${rec.sourceName}: there is nothing to become a copy of.`, { rules: ['CR 707.4', 'CR 608.2d'], level: 'info' });
    return;
  }
  if (mod.choose !== undefined) {
    // FAST5 T64 (CR 608.2d, 607.2a): "a creature card exiled with it": the effect's controller picks one of the objects that match, as the effect begins
    const cx = filterCtxOutside(g.s, { controller: rec.controller, ...(rec.source ? { sourceId: rec.source.id } : {}) });
    // r4-copy (CR 608.2d, 611.2c): "you may have it become a copy of another creature you control": `copyOf` describes the group (`each` stays live until now),
    // so the choice is among the permanents it describes as the effect begins
    // std-rx31 (CR 707.2, 607.2a, 406.3): "a creature card exiled with this Equipment": a card in exile (or in a graveyard) has copiable values too, its printed ones
    // (statics/copy.ts#copiableOrWhy); the choice is among the cards of that one public zone the filter names. Any other zone is still applied by hand
    const zone = ofRef.ref === 'each' && 'filter' in ofRef ? ofRef.filter.zone : undefined;
    if (zone !== undefined && zone !== 'battlefield' && zone !== 'exile' && zone !== 'graveyard') return why('a chosen copy of an object outside the battlefield');
    const ids = zone === 'exile' ? g.s.zones.exile : zone === 'graveyard' ? Object.values(g.s.zones.graveyard).flat() : g.s.zones.battlefield;
    const pool = ofRef.ref === 'each' && 'filter' in ofRef
      ? ids.map((id) => g.s.objects[id]).filter((o): o is GameObject => o !== undefined && matchesFilter(g.s, o, ofRef.filter, cx))
      : fixed.map((h) => objectAt(g, h));
    const candidates = pool.filter((o): o is GameObject => o !== undefined && matchesFilter(g.s, o, { ...mod.choose!, zone: 'any' }, cx));
    if (candidates.length === 0) {
      g.log(`${rec.sourceName}: there is nothing to become a copy of.`, { rules: ['CR 707.4', 'CR 608.2d'], level: 'info' });
      return;
    }
    const picked = candidates.length === 1 ? [candidates[0]!.id] : g.choose({
      kind: 'chooseObjects', player: rec.controller, options: candidates.map((o) => o.id), min: 1, max: 1,
      prompt: `Choose what ${rec.sourceName} becomes a copy of.`, rules: ['CR 707.4', 'CR 608.2d'],
    }).ids;
    of = candidates.find((o) => o.id === picked[0]);
  } else of = objectAt(g, fixed[0]);
  if (!of) return why('the object to copy is gone');
  const target = objectAt(g, targets[0]);
  if (!target) return;
  if (targets.length > 1 && (mod.except ?? []).some((x) => 'retain' in x || 'if' in x)) return why('several objects becoming copies with exceptions judged per object');
  const cv = copiableOrWhy(g.s, of);
  if ('reason' in cv) return why(cv.reason);
  const snap = concreteSnapshot(g.s, target, cv, mod.except ?? []);
  if ('reason' in snap) return why(snap.reason);
  rec.copy = snap;
  for (const h of targets) {
    g.emit({ type: 'becameCopy', objectId: h.id, of: of.id });
    g.log(`${g.nameOf(h.id)} becomes a copy of ${g.nameOf(of.id)}.`, { rules: ['CR 707.4', 'CR 707.2'], level: 'action' });
  }
};

/** What `beginCopy` needs to know about the effect. */
export interface BeginCopyOptions {
  source: ContinuousEffectRec['source'];
  sourceName: string;
  controller: PlayerId;
  /** CR 613.7: the effect's timestamp (default: a new one, CR 613.7b). */
  timestamp?: number;
  duration?: ContinuousEffectRec['duration'];
  /** The permanent the effect is attached to (a `whileSource` `attached` duration ends when the source stops being attached to it). */
  attachedTo?: ObjectId;
}

/**
 * Begin a copy effect that makes `target` a copy of `of` (CR 707.2, 707.5, 707.9). Returns the stored record, or why it can't be applied exactly (nothing is
 * stored then: the caller resolves it by hand).
 */
export function beginCopy(g: Game, target: GameObject, of: GameObject, except: readonly CopyExcept[], opts: BeginCopyOptions): ContinuousEffectRec | { reason: string } {
  const cv = copiableOrWhy(g.s, of);
  if ('reason' in cv) return cv;
  const snapshot = concreteSnapshot(g.s, target, cv, except);
  if ('reason' in snapshot) return snapshot;
  const rec = copyRecord({
    id: g.newEffectId(), target: { id: target.id, zone: target.zone }, snapshot, of: { id: of.id, zone: of.zone }, source: opts.source, sourceName: opts.sourceName,
    controller: opts.controller, timestamp: opts.timestamp ?? g.newTimestamp(), turn: g.s.turn.number, ...(opts.duration ? { duration: opts.duration } : {}), ...(opts.attachedTo !== undefined ? { attachedTo: opts.attachedTo } : {}),
  });
  performEffectRecord(g, rec);
  return rec;
}

/** edh-j-115: the Aura's marker (core/resolve.ts, effects/perform-events.ts) that its copy effect has not begun yet; `chosen` holds the creature it copies. */
export const COPY_ENCHANTED_LINK = 'copyEnchanted';

/**
 * edh-j-115 (CR 707.2c, 707.2, 613.2a, 611.2b, 303.4f; Metamorphic Alteration, rulings 2018-07-13): "Enchanted creature is a copy of the chosen creature.": as the Aura becomes attached (it enters attached,
 * from the stack or not), the copy effect begins on the permanent it is attached to, with the chosen creature's copiable values as they are now (locked in); it lasts for as long as the Aura stays attached to
 * it. A chosen creature that left, or one this build can't copy exactly, copies nothing (logged). Called again whenever an effect attaches the Aura (effects/perform-direct.ts#performAttach); the marker stays.
 */
export function beginAttachedCopy(g: Game, auraId: ObjectId): void {
  const aura = g.s.objects[auraId];
  if (aura === undefined) return;
  if (readLink(aura, COPY_ENCHANTED_LINK) === undefined) { beginAttachedCraftedCopy(g, aura); return; }
  const name = g.nameOf(auraId);
  // already begun for this attachment (the entering paths and an attach effect both call this): one stored copy effect per source and host
  if (g.s.continuousEffects.some((r) => r.copy !== undefined && r.source?.id === auraId && r.attachedTo === aura.attachedTo)) return;
  const host = typeof aura.attachedTo === 'string' ? g.s.objects[aura.attachedTo] : undefined;
  const chosen = readLink(aura, 'chosen')?.objects?.[0];
  const of = chosen === undefined ? undefined : g.s.objects[chosen.id];
  if (host === undefined || host.zone !== 'battlefield' || of === undefined || of.zone !== 'battlefield') {
    g.log(`${name}: the chosen creature or the enchanted permanent is gone, so nothing is copied.`, { rules: ['CR 707.2'], level: 'info' });
    return;
  }
  const rec = beginCopy(g, host, of, [], { source: { id: auraId, zone: 'battlefield' }, sourceName: name, controller: aura.controller, timestamp: aura.timestamp, duration: { d: 'whileSource', as: 'attached' }, attachedTo: host.id });
  if ('reason' in rec) {
    g.log(`${name}: ${g.nameOf(host.id)} does not become a copy of ${g.nameOf(of.id)}: ${rec.reason}; apply the copy by hand.`, { rules: ['CR 707.2'], level: 'manual' });
    return;
  }
  g.log(`${g.nameOf(host.id)} becomes a copy of ${g.nameOf(of.id)} (${name}).`, { rules: ['CR 707.2', 'CR 613.2a'], level: 'info' });
}

/** edh-k-35: the link the exiled card an Equipment chose as it became attached is kept under (rules/status.ts#chooseAsAttached, `asAttached` `craftedCard`). */
export const CRAFTED_CARD_LINK = 'craftedCard';

/**
 * edh-k-35 (CR 707.2c, 707.2, 701.3a, 613.2a, 702.167a; Paleontologist's Pick-Axe // Dinosaur Headdress, rulings 2023-11-10): "As this Equipment becomes attached to a creature, choose an exiled creature card
 * used to craft this Equipment. Equipped creature is a copy of the last chosen card.": when the Equipment has a static copy effect of the card it chose as it became attached, that copy effect begins on the
 * creature it is attached to, with the exiled card's copiable values as they are now (its printed values only; {X} is 0), and lasts for as long as the Equipment stays attached to it. A card that left exile
 * since, or one this build can't copy exactly, copies nothing (logged). Called wherever an attachment is made; one stored copy effect per source and host.
 */
function beginAttachedCraftedCopy(g: Game, equip: GameObject): void {
  const reads = charsOfObject(g.s, equip).abilities.some(({ def: a }) => a.kind === 'static' && a.effects.some((e) => e.s === 'continuous' && e.mods.some((m) => m.layer === '1a' && m.copyOf.ref === 'linked' && m.copyOf.link === CRAFTED_CARD_LINK)));
  if (!reads || typeof equip.attachedTo !== 'string') return;
  const name = g.nameOf(equip.id);
  if (g.s.continuousEffects.some((r) => r.copy !== undefined && r.source?.id === equip.id && r.attachedTo === equip.attachedTo)) return;
  const host = g.s.objects[equip.attachedTo];
  const chosen = readLink(equip, CRAFTED_CARD_LINK)?.objects?.[0];
  const of = chosen === undefined ? undefined : g.s.objects[chosen.id];
  if (host === undefined || host.zone !== 'battlefield' || of === undefined || of.zone !== 'exile') {
    g.log(`${name}: the chosen card is no longer in exile or the equipped permanent is gone, so nothing is copied.`, { rules: ['CR 707.2'], level: 'info' });
    return;
  }
  const rec = beginCopy(g, host, of, [], { source: { id: equip.id, zone: 'battlefield' }, sourceName: name, controller: equip.controller, timestamp: equip.timestamp, duration: { d: 'whileSource', as: 'attached' }, attachedTo: host.id });
  if ('reason' in rec) {
    g.log(`${name}: ${g.nameOf(host.id)} does not become a copy of ${g.nameOf(of.id)}: ${rec.reason}; apply the copy by hand.`, { rules: ['CR 707.2'], level: 'manual' });
    return;
  }
  g.log(`${g.nameOf(host.id)} becomes a copy of ${g.nameOf(of.id)} (${name}).`, { rules: ['CR 707.2', 'CR 613.2a'], level: 'info' });
}
