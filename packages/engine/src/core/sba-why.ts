/**
 * What made a state-based death happen, for its log line: the spells, abilities and counters that lowered a creature's toughness to 0 or less (CR 704.5f) and
 * the sources whose damage is marked on it (CR 704.5g, 704.5h). Read before anything moves (CR 704.3: the actions are performed at the same time). Only names
 * public facts: the effects and the damage sources are seen by every player.
 */
import type { ObjectId } from '../types/ids';
import type { GameObject, GameState } from '../types/state';
import type { LiveEffect } from '../statics/api';
import { allChars, charsOfObject, hasKeyword, type Chars } from '../rules/characteristics';
import { matchSet, stillExists } from '../statics/layers';
import { resolvedEffects, staticEffectsOf } from '../statics/live';
import type { Game } from './game';

/** "A", "A and B", "A, B and C"; more than three: "4 sources". */
function listed(names: readonly string[]): string | undefined {
  if (names.length === 0) return undefined;
  if (names.length > 3) return `${names.length} sources`;
  return names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

/** Does the effect lower toughness (a layer 7c change by a negative number, or a layer 7b setting of 0 or less)? */
function lowersToughness(e: LiveEffect): boolean {
  return e.effect.mods.some((m) => {
    if (m.layer !== '7c' && m.layer !== '7b') return false;
    const t = (m as { toughness?: unknown }).toughness;
    return typeof t === 'number' && (m.layer === '7c' ? t < 0 : t <= 0);
  });
}

/** CR 704.5f: the names of what lowered the creature's toughness ("Toxic Deluge", "-1/-1 counters"), newest effect first. */
export function toughnessCause(g: Game, o: GameObject): string | undefined {
  const s: GameState = g.s;
  const all = allChars(s);
  const recName = new Map(s.continuousEffects.map((r) => [r.id, r.sourceName]));
  const found: { name: string; ts: number }[] = [];
  const consider = (e: LiveEffect, name: string | undefined): void => {
    if (!name || !lowersToughness(e)) return;
    if (!stillExists(s, e, all) || !matchSet(s, e, all).includes(o.id)) return;
    found.push({ name, ts: e.timestamp });
  };
  for (const e of resolvedEffects(s)) consider(e, recName.get(e.id) ?? (e.source ? g.nameOf(e.source.id) : undefined));
  const map = all instanceof Map ? (all as Map<ObjectId, Chars>) : new Map(all);
  for (const layer of ['7b', '7c'] as const) for (const e of staticEffectsOf(s, map, layer)) consider(e, e.source ? g.nameOf(e.source.id) : undefined);
  found.sort((a, b) => b.ts - a.ts);
  const names = [...new Set(found.map((f) => f.name))];
  if ((o.counters['-1/-1'] ?? 0) > 0) names.push('-1/-1 counters');
  return listed(names);
}

/** The characteristics of a damage source, as it is now or as it last existed (CR 608.2h). */
function sourceChars(s: GameState, id: ObjectId): Chars | null {
  const now = s.objects[id];
  if (now !== undefined) return charsOfObject(s, now);
  return s.lki[id]?.chars ?? null;
}

/** CR 704.5g, 704.5h: the names of the sources whose damage is marked on the creature; with `deathtouch`, only those with deathtouch. */
export function damageCause(g: Game, o: GameObject, deathtouch = false): string | undefined {
  const ids = Object.keys(o.damageFrom ?? {}).filter((id) => id !== '?' && (o.damageFrom?.[id] ?? 0) > 0);
  const picked = deathtouch ? ids.filter((id) => { const c = sourceChars(g.s, id); return c !== null && hasKeyword(c, 'deathtouch'); }) : ids;
  return listed([...new Set(picked.map((id) => g.nameOf(id)))]);
}

/** The cause of each state-based death of one check, keyed by object id: "Toxic Deluge", "Lightning Bolt and Grizzly Bears". */
export function sbaCauses(g: Game, zeroToughness: readonly { o: GameObject }[], toDestroy: readonly { it: { o: GameObject }; why: string }[]): Map<ObjectId, string> {
  const out = new Map<ObjectId, string>();
  for (const { o } of zeroToughness) {
    const why = toughnessCause(g, o);
    if (why !== undefined) out.set(o.id, why);
  }
  for (const d of toDestroy) {
    const why = damageCause(g, d.it.o, d.why !== 'lethal damage');
    if (why !== undefined) out.set(d.it.o.id, why);
  }
  return out;
}
