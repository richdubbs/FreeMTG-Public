/**
 * UI audit 8-80: the computer's proliferate (CR 701.34a) with rad, time and fade counters, Karn's Bastion when nothing would gain, and the log when
 * a proliferate chooses nothing. Real card wordings from the card index.
 *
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
  card('Thrull Parasite', 'Creature — Thrull', 'Extort (Whenever you cast a spell, you may pay {W/B}. If you do, each opponent loses 1 life and you gain that much life.)\n{T}, Pay 2 life: Remove a counter from target nonland permanent.', '{B}', ['1', '1']),
  card('Power Conduit', 'Artifact', '{T}, Remove a counter from a permanent you control: Choose one —\n• Put a charge counter on target artifact.\n• Put a +1/+1 counter on target creature.', '{2}'),
  card("Karn's Bastion", 'Land', '{T}: Add {C}.\n{4}, {T}: Proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)', ''),
  card('Contagion Clasp', 'Artifact', 'When this artifact enters, put a -1/-1 counter on target creature.\n{4}, {T}: Proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)', '{2}'),
  card("Tezzeret's Gambit", 'Sorcery', '({U/P} can be paid with either {U} or 2 life.)\nDraw two cards, then proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)', '{3}{U/P}'),
  card('Thrummingbird', 'Creature — Phyrexian Bird Horror', 'Flying\nWhenever this creature deals combat damage to a player, proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)', '{1}{U}', ['1', '1']),
  card('Evolution Sage', 'Creature — Elf Druid', 'Landfall — Whenever a land you control enters, proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)', '{2}{G}', ['3', '2']),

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


const player = (s: GameState, id: string) => s.players.find((p) => p.id === id)! as GameState['players'][number] & { counters: Record<string, number> };
const lines = (s: GameState): string[] => s.log.map((l) => (l as { text?: string }).text ?? String(l));

describe('8-80: the computer and proliferate', () => {
  it('Evolution Sage: proliferates the opponent\'s rad counters, not the opponent\'s +1/+1 creature', () => {
    const s0 = sc({ p1: { battlefield: [{ name: 'Grizzly Bears', counters: { '+1/+1': 1 } }] }, p2: { battlefield: ['Evolution Sage'], hand: ['Forest'] } });
    player(s0, 'p1').counters = { rad: 3 };
    const s = run(s0, 2);
    expect(lines(s)).toContain('A rad counter is put on Alice.');
    expect(obj(s, 'Grizzly Bears', 'p1')!.counters['+1/+1']).toBe(1);
  });
  it('Karn\'s Bastion: proliferates its own +1/+1 creature and the opponent\'s -1/-1 creature', () => {
    const s = run(sc({ p1: { battlefield: [{ name: 'Grizzly Bears', counters: { '-1/-1': 1 } }] }, p2: { battlefield: ["Karn's Bastion", 'Wastes', 'Wastes', 'Wastes', 'Wastes', { name: 'Hill Giant', counters: { '+1/+1': 1 } }] } }), 2);
    expect(obj(s, 'Hill Giant', 'p2')!.counters['+1/+1']).toBe(2);
    expect(obj(s, 'Grizzly Bears', 'p1')).toBeUndefined();
  });
  it('Karn\'s Bastion: not activated when the only counters are the opponent\'s +1/+1 counters', () => {
    const s = run(sc({ p1: { battlefield: [{ name: 'Grizzly Bears', counters: { '+1/+1': 1 } }] }, p2: { battlefield: ["Karn's Bastion", 'Wastes', 'Wastes', 'Wastes', 'Wastes'] } }), 2);
    expect(lines(s).some((t) => t.includes("activates Karn's Bastion"))).toBe(false);
    expect(obj(s, 'Grizzly Bears', 'p1')!.counters['+1/+1']).toBe(1);
  });
});
