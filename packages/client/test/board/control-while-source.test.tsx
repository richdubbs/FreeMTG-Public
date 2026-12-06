/**
 * The mark on a creature taken "for as long as" something holds (CR 611.2b) says how long, once, in the words of the duration: Sower of Temptation's
 * "for as long as this creature remains on the battlefield", and "for as long as you control ~". Driven with the real engine.
 */
import type { CardDef, DecisionAnswer, GameState, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { lastingMarkers } from '../../src/board/lasting';
import { act, answer, find, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Test Sower', 'Creature — Faerie Wizard', 'Flying\nWhen this creature enters, gain control of target creature for as long as this creature remains on the battlefield.', ['2', '2']),
  card('Test Keeper', 'Artifact', 'When this artifact enters, gain control of target creature for as long as you control this artifact.'),
  card('Test Bear', 'Creature — Bear', '', ['2', '2']),
];

function cast(s: GameState, id: ObjectId, target: ObjectId): GameState {
  s = act(s, { type: 'cast', player: 'p1', card: id });
  for (let i = 0; i < 30 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); i++) {
    const d = s.pending!;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] } as DecisionAnswer);
    else s = pass(s);
  }
  return s;
}
const texts = (s: GameState, viewer: 'p1' | 'p2', id: ObjectId): string[] => { const v = viewFor(s, viewer); return lastingMarkers(v, v.objects[id]!).map((m) => m.text); };

describe('control "for as long as": the mark says how long, once', () => {
  it('Sower of Temptation: "for as long as Test Sower stays on the battlefield", without the source repeated after it', () => {
    let s = scenario([], { p1: { hand: ['Test Sower'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    s = cast(s, find(s, 'Test Sower', 'hand', 'p1'), bear);
    expect(s.objects[bear]!.controller).toBe('p1');
    expect(texts(s, 'p1', bear)).toContain('Control changed for as long as Test Sower stays on the battlefield');
    expect(texts(s, 'p2', bear)).toContain('Control changed for as long as Test Sower stays on the battlefield');
  });
  it('"for as long as you control" says who must keep control, for each viewer', () => {
    let s = scenario([], { p1: { hand: ['Test Keeper'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    s = cast(s, find(s, 'Test Keeper', 'hand', 'p1'), bear);
    expect(s.objects[bear]!.controller).toBe('p1');
    expect(texts(s, 'p1', bear)).toContain('Control changed for as long as you control Test Keeper');
    expect(texts(s, 'p2', bear)).toContain('Control changed for as long as Alice controls Test Keeper');
  });
});
