/**
 * Which static abilities raise or lower a permanent's power and toughness right now (CR 613.4c, 611.3a), by source: "+2/+2 from Glorious Anthem and Benalish
 * Marshal". The board reads it to say where a creature's bonus comes from; the layer system does not use it. Effects of resolved spells and abilities (CR 611.2)
 * and counters are left out (the board shows them apart), and so is the permanent's own ability about itself ("~ gets +1/+1 as long as ...": its own text).
 * A permanent's ability that reaches it among others is listed (an animated Glorious Anthem under Opalescence gets its own +1/+1, Night of Souls'
 * Betrayal its own -1/-1).
 */
import type { ObjectId, PlayerId } from '../types/ids';
import type { Chars } from './characteristics';
import type { GameState } from '../types/state';
import { allChars } from './characteristics';
import { staticEffectsOf } from '../statics/live';
import { effectsApplyingTo, matchSet } from '../statics/layers';
import { evalQuantity } from '../statics/match';

export interface PtSource {
  /** The permanent whose static ability makes the change. */
  source: ObjectId;
  /** Its controller (who "you" is for the ability). */
  controller: PlayerId;
  power: number;
  toughness: number;
}

/** The static +N/+M changes (layer 7c) applying to object `id`, one entry per source permanent, in the layer order; empty when none. */
export function ptSourcesOf(s: GameState, id: ObjectId): PtSource[] {
  const all = allChars(s);
  if (!all.has(id)) return [];
  const out: PtSource[] = [];
  for (const e of staticEffectsOf(s, all as Map<ObjectId, Chars>, '7c')) {
    const source = e.source?.id;
    if (source === undefined) continue;
    if (source === id && (e.effect.affects as { ref?: string }).ref === 'self') continue;
    const controller = e.controller ?? all.get(source)?.controller;
    if (controller === undefined || !matchSet(s, e, all).includes(id)) continue;
    const cx = { s, all, source, controller, subject: id };
    let power = 0;
    let toughness = 0;
    for (const m of e.effect.mods) {
      if (m.layer !== '7c') continue;
      if (m.power !== undefined) power += evalQuantity(cx, m.power) ?? 0;
      if (m.toughness !== undefined) toughness += evalQuantity(cx, m.toughness) ?? 0;
    }
    if (power === 0 && toughness === 0) continue;
    const same = out.find((x) => x.source === source);
    if (same) {
      same.power += power;
      same.toughness += toughness;
    } else out.push({ source, controller, power, toughness });
  }
  return out;
}

export interface CreatureSource {
  /** The permanent whose static ability makes the change. */
  source: ObjectId;
  /** Its controller. */
  controller: PlayerId;
  /** Its layer 4 effect gives the object the card type creature (March of the Machines, Animate Artifact, Ensoul Artifact). */
  makesCreature: boolean;
  /** Its layer 7b effect sets the object's base power and toughness (CR 613.4b), the values it sets now. */
  base?: { power: number; toughness: number };
}

/**
 * Which static abilities of other permanents make object `id` a creature or set its base power and toughness right now (CR 613.1d, 613.4b): "Is an artifact creature with base
 * power and toughness 4/4 (March of the Machines)". The board reads it to say why a noncreature card is a creature and where its size comes from; the layer system does not
 * use it. Effects of resolved spells and abilities (CR 611.2) are left out (the board shows them apart), and so is the object's own ability.
 */
export function creatureSourcesOf(s: GameState, id: ObjectId): CreatureSource[] {
  const all = allChars(s);
  if (!all.has(id)) return [];
  const out: CreatureSource[] = [];
  for (const { layer, e } of effectsApplyingTo(s, id, [4, '7b'])) {
    const source = e.source?.id;
    if (e.origin === undefined || source === undefined || source === id) continue; // a static ability of another object only
    const controller = e.controller ?? all.get(source)?.controller;
    if (controller === undefined) continue;
    const cx = { s, all, source, controller, subject: id };
    let makesCreature = false;
    let base: CreatureSource['base'];
    for (const m of e.effect.mods) {
      if (layer === 4 && m.layer === 4 && (m.types?.add?.includes('Creature') === true || m.types?.set?.includes('Creature') === true)) makesCreature = true;
      if (layer === '7b' && m.layer === '7b' && m.power !== undefined && m.toughness !== undefined) {
        const power = evalQuantity(cx, m.power);
        const toughness = evalQuantity(cx, m.toughness);
        if (power !== undefined && toughness !== undefined) base = { power, toughness };
      }
    }
    if (!makesCreature && base === undefined) continue;
    const same = out.find((x) => x.source === source);
    if (same) {
      same.makesCreature ||= makesCreature;
      if (base !== undefined) same.base = base;
    } else out.push({ source, controller, makesCreature, ...(base !== undefined ? { base } : {}) });
  }
  return out;
}
