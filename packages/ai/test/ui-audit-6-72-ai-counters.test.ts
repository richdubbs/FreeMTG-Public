/**
 * The computer and counters (CR 122): which of its creatures gets +1/+1 counters, Vampire Hexmage on a planeswalker (CR 122.8, 704.5i), moving counters
 * (Fate Transfer, The Ozolith, CR 122.5), graft onto a creature that entered (CR 702.58a), modular when it dies (CR 702.43a) and the order of two
 * +1/+1 counter replacements (Hardened Scales with a doubler, CR 616.1).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

type S = GameState & { pending: NonNullable<GameState['pending']> };
const card = (name: string, type_line: string, oracle_text: string, mana_cost: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', type_line, oracle_text, mana_cost, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as never);
const DEFS: CardDef[] = [
  card('Test Growth', 'Sorcery', 'Put two +1/+1 counters on target creature.', '{G}'),
  card('Test Flier', 'Creature — Bird', 'Flying', '{1}{U}', ['2', '2']),
  card('Test Wall', 'Creature — Wall', 'Defender', '{1}{G}', ['0', '4']),
  card('Test Hexmage', 'Creature — Vampire Shaman', 'First strike\nSacrifice Test Hexmage: Remove all counters from target permanent.', '{B}{B}', ['2', '1']),
  card('Test Worker', 'Artifact Creature — Construct', 'Modular 1', '{1}', ['0', '0']),
  card('Test Golem', 'Artifact Creature — Golem', '', '{3}', ['2', '2']),
  card('Test Initiate', 'Creature — Human Mutant', 'Graft 1', '{G}', ['0', '0']),
  card('Test Transfer', 'Instant', 'Move all counters from target creature onto another target creature.', '{1}{U}'),
  card('Test Doubler', 'Enchantment', 'If one or more +1/+1 counters would be put on a creature you control, twice that many +1/+1 counters are put on it instead.', '{2}{G}'),
  card('Test Scales', 'Enchantment', 'If one or more +1/+1 counters would be put on a creature you control, that many plus one +1/+1 counters are put on it instead.', '{G}'),
  card('Test Ozolith', 'Legendary Artifact', 'Whenever a creature you control leaves the battlefield, if it had counters on it, put those counters on Test Ozolith.\nAt the beginning of combat on your turn, if Test Ozolith has counters on it, you may move all counters from Test Ozolith onto target creature.', '{1}'),
  card('Test Shock', 'Instant', 'Test Shock deals 2 damage to any target.', '{R}'),
];
const defNames = new Set(DEFS.map((d) => d.name));
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: NonNullable<Parameters<typeof scenario>[1]>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) if (!defNames.has(nameOf(x))) names.add(nameOf(x));
  return scenario([...names], { ...opts, defs: DEFS }) as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
function bot(s: S): S {
  for (let i = 0; i < 40 && !s.result && s.pending?.player === 'p2'; i++) {
    const v = viewFor(s, 'p2'); const a = chooseAction(v, v.pending!, 'seed');
    s = step(s, a);
  }
  return s;
}
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function run(s: S, turn: number, p1?: (s: S) => S | null): S {
  for (let i = 0; i < 800 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p1' && p1) { const r = p1(s); if (r) { s = r; continue; } }
    s = s.pending.player === 'p2' ? bot(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const obj = (s: GameState, name: string, who: string) => { const id = s.zones.battlefield.find((x) => s.defs[s.objects[x]!.defId]!.name === name && s.objects[x]!.controller === who); return id === undefined ? undefined : s.objects[id]; };

describe('the computer and counters', () => {
  it('puts +1/+1 counters on its flier, not on its defender', () => {
    const s = run(sc({ p2: { battlefield: ['Forest', 'Test Flier', 'Test Wall'], hand: ['Test Growth'] } }), 2);
    expect(obj(s, 'Test Flier', 'p2')!.counters['+1/+1']).toBe(2);
  });
  it('sacrifices Vampire Hexmage to take every loyalty counter off the opponent\'s planeswalker', () => {
    const s = run(sc({ p1: { battlefield: [{ name: 'Jace Beleren', counters: { loyalty: 3 } }] }, p2: { battlefield: ['Test Hexmage'] } }), 2);
    expect(obj(s, 'Jace Beleren', 'p1')).toBeUndefined();
  });
  it('keeps Vampire Hexmage when the only counters are the opponent\'s -1/-1 counters', () => {
    const s = run(sc({ p1: { battlefield: [{ name: 'Hill Giant', counters: { '-1/-1': 2 } }] }, p2: { battlefield: ['Test Hexmage'] } }), 2);
    expect(obj(s, 'Hill Giant', 'p1')!.counters['-1/-1']).toBe(2);
    expect(obj(s, 'Test Hexmage', 'p2')).toBeDefined();
  });
  it('Fate Transfer: moves the opponent\'s +1/+1 counters onto its own creature', () => {
    const s = run(sc({ p1: { battlefield: [{ name: 'Grizzly Bears', counters: { '+1/+1': 3 } }] }, p2: { battlefield: ['Island', 'Island', 'Test Flier'], hand: ['Test Transfer'] } }), 2);
    expect(obj(s, 'Test Flier', 'p2')!.counters['+1/+1']).toBe(3);
    expect(obj(s, 'Grizzly Bears', 'p1')!.counters['+1/+1'] ?? 0).toBe(0);
  });
  it('graft: does not move its counter onto the opponent\'s creature that entered', () => {
    let s = sc({ p1: { battlefield: ['Forest', 'Forest'], hand: ['Grizzly Bears'] }, p2: { battlefield: [{ name: 'Test Initiate', counters: { '+1/+1': 1 } }] } });
    s = step(s, { type: 'cast', player: 'p1', card: s.zones.hand.p1!.find((id) => s.objects[id]!.defId === 'Grizzly Bears')! });
    while (s.pending.player === 'p1' && s.pending.kind !== 'priority') s = ans(s, { kind: s.pending.kind, auto: true });
    s = run(s, 1);
    expect(obj(s, 'Test Initiate', 'p2')!.counters['+1/+1']).toBe(1);
    expect(obj(s, 'Grizzly Bears', 'p1')!.counters['+1/+1'] ?? 0).toBe(0);
  });
  it('modular: its dying creature\'s counters go onto its own artifact creature', () => {
    let s = sc({ p1: { battlefield: ['Test Golem'] }, p2: { battlefield: [{ name: 'Test Worker', counters: { '+1/+1': 2 } }, 'Test Golem'] } });
    s.objects[s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Test Worker')!]!.damage = 2;
    s = run(s, 1);
    expect(obj(s, 'Test Golem', 'p2')!.counters['+1/+1']).toBe(2);
  });
  it('Hardened Scales with a doubler: adds one first, then doubles', () => {
    const s = run(sc({ p2: { battlefield: ['Forest', 'Test Flier', 'Test Scales', 'Test Doubler'], hand: ['Test Growth'] } }), 2);
    expect(obj(s, 'Test Flier', 'p2')!.counters['+1/+1']).toBe(6);
  });
  it('The Ozolith: moves its counters onto its own creature, never onto the opponent\'s', () => {
    const a = run(sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: [{ name: 'Test Ozolith', counters: { '+1/+1': 3 } }, 'Test Flier'] } }), 2);
    expect(obj(a, 'Test Flier', 'p2')!.counters['+1/+1']).toBe(3);
    const b = run(sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: [{ name: 'Test Ozolith', counters: { '+1/+1': 3 } }] } }), 2);
    expect(obj(b, 'Grizzly Bears', 'p1')!.counters['+1/+1'] ?? 0).toBe(0);
  });
});
