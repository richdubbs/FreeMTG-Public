/**
 * CR 115.1, 702.11b, 702.16b, 702.18a: the permanents that fit what a target asks for but can't be chosen now (hexproof, shroud, protection, a "can't be
 * the target" effect), each with the reason, so a target prompt can say why a permanent on the table is not offered. Only permanents on the battlefield
 * (public information); a face-down one is named as what every player sees (CR 708.2a).
 */
import type { ObjectFilter, TargetSpec } from '../types/ability';
import type { ObjectId, PlayerId } from '../types/ids';
import type { GameState, TargetChoice } from '../types/state';
import type { Denial } from './denial';
import { charsOfObject } from './characteristics';
import { findObjects, matchesFilter } from './filter';
import { filterCtxOutside, relaxUnannouncedX } from './filter-env';
import { gameOf, hookpoints } from './hookpoints';

const ANY_TARGET_TYPES = ['Creature', 'Planeswalker', 'Battle'];

export function untargetablePermanents(
  s: GameState, spec: TargetSpec, controller: PlayerId, sourceId: ObjectId | undefined, stackId: ObjectId | undefined, chosen?: ReadonlyMap<string, readonly TargetChoice[]>,
): { id: ObjectId; why: string }[] {
  if (spec.kind !== 'object' && spec.kind !== 'objectOrPlayer' && spec.kind !== 'anyTarget') return [];
  const zone = spec.filter?.zone;
  if (zone !== undefined && zone !== 'battlefield') return [];
  const ctx = filterCtxOutside(s, { controller, ...(sourceId ? { sourceId } : {}), ...(stackId ? { stackId } : {}), ...(chosen ? { chosen } : {}) });
  const out: { id: ObjectId; why: string }[] = [];
  let found;
  try {
    found = findObjects(s, { ...(relaxUnannouncedX(spec.filter) ?? {}), zone: 'battlefield' }, ctx);
  } catch {
    return [];
  }
  for (const o of found) {
    if (o.kind === 'ability' || o.id === stackId || o.phasedOut) continue;
    if (spec.kind === 'anyTarget' && !charsOfObject(s, o).types.some((t) => ANY_TARGET_TYPES.includes(t))) continue;
    const d = hookpoints.canBeTargeted(gameOf(s), o.id, sourceId ?? null, controller);
    if (!d) continue;
    const m = /\(([^()]+)\)\.?$/.exec(d.message);
    out.push({ id: o.id, why: m ? m[1]! : d.message.replace(/\.$/, '') });
  }
  return out;
}

/**
 * CR 115.1, 702.11b, 702.16b, 702.18a: the players a target could name ("any target", "target player", "target opponent") who can't be chosen now (hexproof:
 * Leyline of Sanctity; shroud; protection: Teferi's Protection), each with the reason, so the prompt says why a player is not offered.
 */
export function untargetablePlayers(s: GameState, spec: TargetSpec, controller: PlayerId, sourceId: ObjectId | undefined): { id: PlayerId; why: string }[] {
  if (spec.kind !== 'player' && spec.kind !== 'objectOrPlayer' && spec.kind !== 'anyTarget') return [];
  const who = spec.players?.who ?? 'any';
  if (typeof who !== 'string') return [];
  const out: { id: PlayerId; why: string }[] = [];
  for (const p of s.players) {
    if (p.hasLost || (who === 'you' && p.id !== controller) || (who === 'opponent' && p.id === controller)) continue;
    const d = hookpoints.canBeTargeted(gameOf(s), p.id, sourceId ?? null, controller);
    if (!d) continue;
    // "Not allowed: "You have hexproof." (Leyline of Sanctity)." reads "Leyline of Sanctity: "You have hexproof.""
    const text = d.message.replace(/^Not allowed: /, '').replace(/\.$/, '');
    const m = /^(".+") \(([^()]+)\)$/.exec(text);
    out.push({ id: p.id, why: m ? `${m[2]}: ${m[1]}` : text });
  }
  return out;
}

/** What a "counter ... unless that player pays" trigger asks for: "pay {2}", "pay 3 life", or a cost that is an action of its own ("Ward—Discard a card at random": "discard a card at random"). */
function unlessPays(text: string): string | undefined {
  const m = /\bunless (?:that player|its controller|they) pays? (.+?)\.?$/i.exec(text.trim());
  if (!m) return undefined;
  const cost = m[1]!;
  return /^[A-Z]/.test(cost) ? `${cost.charAt(0).toLowerCase()}${cost.slice(1)}` : `pay ${cost}`;
}

/**
 * CR 702.21a, 601.2f: the offered permanents that cost something extra to target, each with what it costs, so a target prompt can say so before the
 * choice: ward and "whenever this becomes the target of a spell or ability an opponent controls, counter it unless its controller pays" (Frost Titan),
 * whose payment comes as the trigger resolves, and "spells your opponents cast that target a Merfolk you control cost {2} more" (Kopala), paid with the
 * spell. Only permanents another player controls; the spell or ability is `what`.
 */
export function targetCostNotes(s: GameState, objects: readonly ObjectId[], controller: PlayerId, stackId: ObjectId | undefined, what: string): { id: ObjectId; why: string }[] {
  const out: { id: ObjectId; why: string }[] = [];
  const isSpell = stackId !== undefined && s.objects[stackId] !== undefined && s.objects[stackId]!.kind !== 'ability';
  const taxes: { source: string; text: string; filter: ObjectFilter; you: PlayerId }[] = [];
  if (isSpell) {
    for (const id of s.zones.battlefield) {
      const o = s.objects[id];
      if (!o || o.controller === controller || o.phasedOut) continue;
      const c = charsOfObject(s, o);
      for (const a of c.abilities) {
        if (a.def.kind !== 'static') continue;
        for (const e of a.def.effects) {
          const f = e.s === 'costMod' && e.applies.caster === 'opponent' && e.change.kind === 'increase' ? e.applies.spells?.targets : undefined;
          if (f !== undefined && f.ref === 'each' && 'filter' in f) taxes.push({ source: c.name, text: a.def.text.replace(/~/g, c.name), filter: f.filter, you: o.controller });
        }
      }
    }
  }
  for (const id of objects) {
    const o = s.objects[id];
    if (!o || o.zone !== 'battlefield' || o.controller === controller) continue;
    const c = charsOfObject(s, o);
    const notes: string[] = [];
    for (const a of c.abilities) {
      if (a.def.kind !== 'triggered') continue;
      const on = a.def.trigger.on.find((t) => t.ev === 'becomes' && t.what === 'targeted' && 'object' in t && (t.object as { self?: boolean } | undefined)?.self === true);
      const step = a.def.effect.steps[0];
      if (on === undefined || step?.op !== 'pay' || !step.else?.some((x) => x.op === 'counter')) continue;
      const pay = unlessPays(a.def.text);
      if (pay === undefined) continue;
      // CR 101.2: a spell that can't be countered (Abrupt Decay) resolves whether the ward is paid or not: nothing extra to note
      if (isSpell && ((s.objects[stackId!]!.stack?.flags ?? []).includes('cantBeCountered') || hookpoints.canBeCountered(gameOf(s), stackId!, { source: id, controller: o.controller }) !== null)) continue;
      notes.push(`${a.origin === 'keyword' ? 'ward: ' : ''}${pay} or ${what} is countered`);
    }
    for (const t of taxes) {
      try {
        if (matchesFilter(s, o, t.filter, filterCtxOutside(s, { controller: t.you }))) notes.push(`${t.source}: "${t.text}"`);
      } catch { /* a filter that can't be read outside resolution adds no note */ }
    }
    if (notes.length > 0) out.push({ id, why: notes.join('; ') });
  }
  return out;
}

/**
 * CR 603.2: the offered permanents, of any player, with "Whenever this becomes the target of a spell or ability for the first time each turn, counter that
 * spell or ability" (Glyph Keeper, the ability Kira, Great Glass-Spinner gives) that nothing has targeted yet this turn: choosing one gets `what` countered.
 * A spell that can't be countered is not noted.
 */
export function firstTargetCounterNotes(s: GameState, objects: readonly ObjectId[], stackId: ObjectId | undefined, what: string): { id: ObjectId; why: string }[] {
  const out: { id: ObjectId; why: string }[] = [];
  const turn = s.turn.number;
  for (const id of objects) {
    const o = s.objects[id];
    if (!o || o.zone !== 'battlefield') continue;
    const counters = charsOfObject(s, o).abilities.some((a) => a.def.kind === 'triggered' && a.def.trigger.first === 'turn'
      && a.def.trigger.on.some((t) => t.ev === 'becomes' && t.what === 'targeted' && 'object' in t && (t.object as { self?: boolean } | undefined)?.self === true && !('by' in t && t.by !== undefined))
      && a.def.effect.steps.some((st) => st.op === 'counter'));
    if (!counters) continue;
    if (s.history.some((h) => h.turn === turn && h.ev === 'becomes' && h.subject === id && h.facts['what'] === 'targeted')) continue;
    if (stackId !== undefined && s.objects[stackId] !== undefined && ((s.objects[stackId]!.stack?.flags ?? []).includes('cantBeCountered') || hookpoints.canBeCountered(gameOf(s), stackId, { source: id, controller: o.controller }) !== null)) continue;
    out.push({ id, why: `${what} is countered: nothing has targeted it yet this turn` });
  }
  return out;
}

/**
 * CR 601.2c, 115.1: a "needs a target but there is no legal one" denial that also names what is on the table but can't be chosen, and why ("Auriok
 * Champion (it has protection from black)"), so a player who sees a creature on the table learns why the spell is not offered. A face-down permanent is
 * named only as a face-down permanent (CR 708.2a). Unchanged when nothing is left out.
 */
export function noTargetWithReasons(s: GameState, specs: readonly TargetSpec[], controller: PlayerId, sourceId: ObjectId, noTarget: Denial): Denial {
  const notes: string[] = [];
  for (const spec of specs) {
    for (const u of untargetablePermanents(s, spec, controller, sourceId, sourceId)) {
      const o = s.objects[u.id];
      const name = !o ? null : o.faceDown ? 'a face-down permanent' : charsOfObject(s, o).name;
      if (name) notes.push(`${name} (${u.why})`);
    }
    for (const u of untargetablePlayers(s, spec, controller, sourceId)) {
      const p = s.players.find((x) => x.id === u.id);
      if (p) notes.push(`${p.id === controller ? 'you' : p.name} (${u.why})`);
    }
  }
  const unique = [...new Set(notes)];
  if (unique.length === 0) return noTarget;
  return { ...noTarget, message: `${noTarget.message.replace(/\.$/, '')}: ${unique.join(', ')} can't be chosen.` };
}
