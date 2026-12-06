/**
 * UI audit 8-96: the computer and counters, part 2. Proliferate (CR 701.34a) with lore counters on its own Sagas (CR 714.2b, 714.3b: one more lore
 * counter triggers the next chapter now) and charge counters on its mana rocks; "{T}, Remove a counter from a permanent you control" (Power Conduit;
 * CR 118.3, 122.1) paid with a -1/-1 or stun counter of its own; Clockspinning and Vampire Hexmage on a planeswalker. Real card wordings from the card index.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

type S = GameState & { pending: NonNullable<GameState['pending']> };
const card = (name: string, type_line: string, oracle_text: string, mana_cost: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', type_line, oracle_text, mana_cost, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as never);
const DEFS: CardDef[] = [
  card('Phyrexian Scriptures', 'Enchantment — Saga', "(As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)\nI — Put a +1/+1 counter on up to one target creature. That creature becomes an artifact in addition to its other types.\nII — Destroy all nonartifact creatures.\nIII — Exile all opponents' graveyards.", '{2}{B}{B}'),
  card('Vampire Hexmage', 'Creature — Vampire Shaman', 'First strike\nSacrifice this creature: Remove all counters from target permanent.', '{B}{B}', ['2', '1']),
  card('Everflowing Chalice', 'Artifact', 'Multikicker {2} (You may pay an additional {2} any number of times as you cast this spell.)\nThis artifact enters with a charge counter on it for each time it was kicked.\n{T}: Add {C} for each charge counter on this artifact.', '{0}'),
  card('History of Benalia', 'Enchantment — Saga', '(As this Saga enters and after your draw step, add a lore counter. Sacrifice after III.)\nI, II — Create a 2/2 white Knight creature token with vigilance.\nIII — Knights you control get +2/+1 until end of turn.', '{1}{W}{W}'),
  card('Clockspinning', 'Instant', 'Buyback {3} (You may pay an additional {3} as you cast this spell. If you do, put this card into your hand as it resolves.)\nChoose a counter on target permanent or suspended card. Remove that counter from that permanent or card or put another of those counters on it.', '{U}'),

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


describe('8-96: the computer and counters, part 2', () => {
  it("Karn's Bastion: proliferates its own Saga (good next chapter) and its Everflowing Chalice's charge counter", () => {
    const s = run(sc({ p1: {}, p2: { battlefield: ["Karn's Bastion", 'Wastes', 'Wastes', 'Wastes', 'Wastes', { name: 'History of Benalia', counters: { lore: 1 } }, { name: 'Everflowing Chalice', counters: { charge: 1 } }] } }), 1);
    expect(lines(s)).toContain('A lore counter is put on History of Benalia.');
    expect(lines(s)).toContain('A charge counter is put on Everflowing Chalice.');
    expect(lines(s).some((t) => /^(?:\w+'s )?History of Benalia triggers \(chapter II\)/.test(t))).toBe(true);
  });
  it("Karn's Bastion: never skips its own Saga ahead to a chapter that destroys its own creatures", () => {
    const s = run(sc({ p1: {}, p2: { battlefield: ["Karn's Bastion", 'Wastes', 'Wastes', 'Wastes', 'Wastes', { name: 'Phyrexian Scriptures', counters: { lore: 1 } }, 'Hill Giant', { name: 'Everflowing Chalice', counters: { charge: 1 } }] } }), 1);
    expect(lines(s)).toContain('A charge counter is put on Everflowing Chalice.');
    expect(lines(s)).not.toContain('A lore counter is put on Phyrexian Scriptures.');
    expect(obj(s, 'Hill Giant', 'p2')).toBeDefined();
  });
  it('Power Conduit: pays with the -1/-1 counter of its own Hill Giant, not the +1/+1 of its Bears, and names the counter in the log', () => {
    const s = run(sc({ p1: {}, p2: { battlefield: ['Power Conduit', { name: 'Grizzly Bears', counters: { '+1/+1': 2 } }, { name: 'Hill Giant', counters: { '-1/-1': 1 } }] } }), 2);
    expect(lines(s)).toContain("Bob removes 1 -1/-1 counter from Hill Giant (cost of Power Conduit's ability).");
    expect(obj(s, 'Hill Giant', 'p2')!.counters['-1/-1'] ?? 0).toBe(0);
  });
  it('Power Conduit: removes a stun counter rather than a +1/+1 counter from the same creature', () => {
    const s = run(sc({ p1: {}, p2: { battlefield: ['Power Conduit', { name: 'Hill Giant', counters: { '+1/+1': 2, stun: 1 } }] } }), 2);
    expect(lines(s)).toContain("Bob removes 1 stun counter from Hill Giant (cost of Power Conduit's ability).");
  });
  it('Power Conduit: not used when its only counters are +1/+1 counters (nothing gained)', () => {
    const s = run(sc({ p1: {}, p2: { battlefield: ['Power Conduit', { name: 'Hill Giant', counters: { '+1/+1': 2 } }] } }), 2);
    expect(lines(s).some((t) => t.includes('cost of Power Conduit'))).toBe(false);
    expect(obj(s, 'Hill Giant', 'p2')!.counters['+1/+1']).toBe(2);
  });
  it("Clockspinning: removes the last loyalty counter of Alice's Jace Beleren", () => {
    const s = run(sc({ p1: { battlefield: [{ name: 'Jace Beleren', counters: { loyalty: 1 } }] }, p2: { hand: ['Clockspinning'], battlefield: ['Island'] } }), 2);
    expect(lines(s)).toContain('1 loyalty counter removed from Jace Beleren.');
    expect(obj(s, 'Jace Beleren', 'p1')).toBeUndefined();
  });
  it("Vampire Hexmage: sacrificed to take every loyalty counter off Alice's Jace Beleren", () => {
    const s = run(sc({ p1: { battlefield: [{ name: 'Jace Beleren', counters: { loyalty: 3 } }] }, p2: { battlefield: ['Vampire Hexmage'] } }), 2);
    expect(lines(s)).toContain('The ability of Vampire Hexmage resolves: 3 loyalty counters removed from Jace Beleren.');
    expect(obj(s, 'Jace Beleren', 'p1')).toBeUndefined();
  });
});
