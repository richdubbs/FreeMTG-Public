/**
 * A permanent controlled by a player other than its owner says whose card it is (CR 108.3, 400.3): Control Magic's "You control enchanted creature", a
 * Switcheroo exchange, and a creature cast from an opponent's exiled card ("You may cast that card ... ", Thief of Sanity-like). Driven with the real engine.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, GameView, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { permanentMarkers } from '../../src/board/Markers';
import { permanentInfo, targetName } from '../../src/board/model';
import { act, answer, find, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Control Magic', 'Enchantment — Aura', 'Enchant creature\nYou control enchanted creature.'),
  card('Switcheroo', 'Sorcery', 'Exchange control of two target creatures.'),
  card('Test Bolt', 'Instant', 'Test Bolt deals 3 damage to any target.'),
  card('Test Mind Thief', 'Sorcery', "Look at the top three cards of target opponent's library, exile one of them face down, then put the rest into their graveyard. You may cast that card for as long as it remains exiled, and mana of any type can be spent to cast that spell."),
  card('Test Bear', 'Creature — Bear', '', ['2', '2']),
  card('Test Ox', 'Creature — Ox', '', ['1', '1']),
];

let picks: { kind: 'object' | 'player'; id: string }[][] = [];
let chosen: ObjectId[] = [];
function settle(s: GameState): GameState {
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: picks.shift()! } as DecisionAnswer);
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: [chosen.shift()!] } as DecisionAnswer);
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return s;
}
function cast(s: GameState, id: ObjectId, targets: { kind: 'object' | 'player'; id: string }[][] = []): GameState {
  picks = targets;
  s = settle(act(s, { type: 'cast', player: 'p1', card: id }));
  for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = settle(pass(s));
  return s;
}
const obj = (id: string) => ({ kind: 'object' as const, id });
const markers = (v: GameView, id: ObjectId): string[] => permanentMarkers(permanentInfo(v, v.objects[id]!), (x) => targetName(v, x)).map((m) => m.text);

describe('a permanent controlled by another player says who owns it', () => {
  it('Control Magic: "Owned by Bob" for both players; it leaves no such mark on its own cards; it dies into Bob\'s graveyard', () => {
    let s = scenario([], { p1: { hand: ['Control Magic', 'Test Bolt'], battlefield: ['Test Ox'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    const ox = find(s, 'Test Ox', 'battlefield', 'p1');
    expect(markers(viewFor(s, 'p1'), bear)).not.toContain('Owned by Bob');
    s = cast(s, find(s, 'Control Magic', 'hand', 'p1'), [[obj(bear)]]);
    expect(s.objects[bear]!.controller).toBe('p1');
    expect(markers(viewFor(s, 'p1'), bear)).toContain('Owned by Bob');
    expect(markers(viewFor(s, 'p2'), bear)).toContain('Owned by Bob');
    expect(markers(viewFor(s, 'p1'), ox)).not.toContain('Owned by Alice');
    render(<GameBoard view={viewFor(s, 'p1')} />);
    expect(screen.getAllByText('Owned by Bob').length).toBeGreaterThan(0);
    s = cast(s, find(s, 'Test Bolt', 'hand', 'p1'), [[obj(bear)]]);
    expect(s.zones.graveyard.p2!.map((id) => s.objects[id]!.defId)).toContain('Test Bear');
  });
  it('Switcheroo: each exchanged creature names its owner', () => {
    let s = scenario([], { p1: { hand: ['Switcheroo'], battlefield: ['Test Ox'] }, p2: { battlefield: ['Test Bear'] }, defs: DEFS });
    const bear = find(s, 'Test Bear', 'battlefield', 'p2');
    const ox = find(s, 'Test Ox', 'battlefield', 'p1');
    s = cast(s, find(s, 'Switcheroo', 'hand', 'p1'), [[obj(bear), obj(ox)]]);
    expect([s.objects[bear]!.controller, s.objects[ox]!.controller]).toEqual(['p1', 'p2']);
    const v = viewFor(s, 'p2');
    expect(markers(v, bear)).toContain('Owned by Bob');
    expect(markers(v, ox)).toContain('Owned by Alice');
  });
  it('a creature cast from the opponent\'s exiled card (face down: hidden from its owner until cast) is marked as theirs', () => {
    let s = scenario([], { p1: { hand: ['Test Mind Thief'] }, p2: { library: ['Test Bear', 'Test Ox', 'Test Ox'] }, defs: DEFS });
    const top = s.zones.library.p2!.slice(0, 3);
    const bear = top.find((id) => s.objects[id]!.defId === 'Test Bear')!;
    chosen = [bear];
    s = cast(s, find(s, 'Test Mind Thief', 'hand', 'p1'), [[{ kind: 'player', id: 'p2' }]]);
    const exiled = s.zones.exile.find((id) => s.objects[id]!.faceDown)!;
    expect(viewFor(s, 'p2').objects[exiled]!.defId).toBe('__hidden__');
    s = cast(s, exiled);
    const onField = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Bear')!;
    expect([s.objects[onField]!.owner, s.objects[onField]!.controller]).toEqual(['p2', 'p1']);
    expect(markers(viewFor(s, 'p1'), onField)).toContain('Owned by Bob');
  });
});
