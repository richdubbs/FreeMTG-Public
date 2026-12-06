/**
 * The computer and doublers (CR 614.1a, 616.1, 603.2d): a booster (Hardened Scales, Corpsejack Menace, Panharmonicon, Parallel Lives) goes down before the
 * play in hand it boosts; a booster for every player (Primal Vigor) stays in hand when the opponent gains more from it; Torbran's "plus 2" counts in the
 * computer's damage (lethal burn, a kill it could not make without it).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

type S = GameState & { pending: NonNullable<GameState['pending']> };
const card = (name: string, type_line: string, oracle_text: string, mana_cost: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', type_line, oracle_text, mana_cost, ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as never);
const DEFS: CardDef[] = [
  card('Parallel Lives', 'Enchantment', 'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.', '{3}{G}'),
  card('Anointed Procession', 'Enchantment', 'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.', '{3}{W}'),
  card('Doubling Season', 'Enchantment', 'If an effect would create one or more tokens under your control, it creates twice that many of those tokens instead.\nIf an effect would put one or more counters on a permanent you control, it puts twice that many of those counters on that permanent instead.', '{4}{G}'),
  card('Hardened Scales', 'Enchantment', 'If one or more +1/+1 counters would be put on a creature you control, that many plus one +1/+1 counters are put on it instead.', '{G}'),
  card('Corpsejack Menace', 'Creature — Fungus', 'If one or more +1/+1 counters would be put on a creature you control, twice that many +1/+1 counters are put on it instead.', '{2}{B}{G}', ['4', '4']),
  card('Primal Vigor', 'Enchantment', 'If one or more tokens would be created, twice that many of those tokens are created instead.\nIf one or more +1/+1 counters would be put on a creature, twice that many +1/+1 counters are put on that creature instead.', '{4}{G}'),
  card('Panharmonicon', 'Artifact', 'If an artifact or creature entering causes a triggered ability of a permanent you control to trigger, that ability triggers an additional time.', '{4}'),
  card('Torbran, Thane of Red Fell', 'Legendary Creature — Dwarf Noble', 'If a red source you control would deal damage to an opponent or a permanent an opponent controls, it deals that much damage plus 2 instead.', '{1}{R}{R}{R}', ['2', '4']),
  card('Dragon Fodder', 'Sorcery', 'Create two 1/1 red Goblin creature tokens.', '{1}{R}'),
  card('Battlegrowth', 'Instant', 'Put a +1/+1 counter on target creature.', '{G}'),
  card('Travel Preparations', 'Sorcery', 'Put a +1/+1 counter on each of up to two target creatures.', '{1}{G}'),
  card('Elvish Visionary', 'Creature — Elf Shaman', 'When this creature enters, draw a card.', '{1}{G}', ['1', '1']),
  card('Ajani\'s Pridemate', 'Creature — Cat Soldier', 'Whenever you gain life, put a +1/+1 counter on this creature.', '{1}{W}', ['2', '2']),
  card('Shock', 'Instant', 'Shock deals 2 damage to any target.', '{R}'),
];
const defNames = new Set(DEFS.map((d) => d.name));
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: NonNullable<Parameters<typeof scenario>[1]>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) if (!defNames.has(nameOf(x))) names.add(nameOf(x));
  return scenario([...names], { ...opts, defs: DEFS }) as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function run(s: S, turn: number): S {
  for (let i = 0; i < 800 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); continue; }
    s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const names = (s: GameState, who: string): string[] => s.zones.battlefield.filter((x) => s.objects[x]!.controller === who).map((x) => s.defs[s.objects[x]!.defId]!.name);
const obj = (s: GameState, name: string, who: string) => s.objects[s.zones.battlefield.find((x) => s.defs[s.objects[x]!.defId]!.name === name && s.objects[x]!.controller === who)!];
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const F = (n: number, l = 'Forest'): string[] => Array(n).fill(l);

describe('the computer and doublers', () => {
  it('Parallel Lives before Dragon Fodder: four tokens', () => {
    const s = run(sc({ p2: { battlefield: [...F(4), ...F(2, 'Mountain')], hand: ['Dragon Fodder', 'Parallel Lives'] } }), 2);
    expect(names(s, 'p2').filter((n) => n === 'Goblin Token')).toHaveLength(4);
  });
  it('Hardened Scales before the +1/+1 counter spell', () => {
    const s = run(sc({ p2: { battlefield: [...F(3), 'Grizzly Bears'], hand: ['Travel Preparations', 'Hardened Scales'] } }), 2);
    expect(obj(s, 'Grizzly Bears', 'p2')!.counters['+1/+1']).toBe(2);
  });
  it('Corpsejack Menace before combat when a counter spell in hand gets doubled', () => {
    const s = run(sc({ p2: { battlefield: [...F(5), 'Swamp', 'Grizzly Bears'], hand: ['Travel Preparations', 'Corpsejack Menace'] } }), 2);
    expect(obj(s, 'Grizzly Bears', 'p2')!.counters['+1/+1']).toBe(2);
  });
  it('Panharmonicon before Elvish Visionary: two cards drawn', () => {
    const s = run(sc({ p2: { battlefield: [...F(6)], hand: ['Elvish Visionary', 'Panharmonicon'] } }), 2);
    expect(names(s, 'p2')).toEqual(expect.arrayContaining(['Panharmonicon', 'Elvish Visionary']));
    expect(s.zones.hand.p2).toHaveLength(2); // drew for the turn, then twice from the doubled trigger
  });
  it('keeps Primal Vigor when only the opponent has something to double', () => {
    const s = run(sc({ p1: { battlefield: ["Ajani's Pridemate", "Ajani's Pridemate"] }, p2: { battlefield: [...F(5)], hand: ['Primal Vigor'] } }), 2);
    expect(names(s, 'p2')).not.toContain('Primal Vigor');
  });
  it('casts Primal Vigor before its own token spell when the opponent has nothing', () => {
    const s = run(sc({ p2: { battlefield: [...F(5), ...F(2, 'Mountain')], hand: ['Primal Vigor', 'Dragon Fodder'] } }), 2);
    expect(names(s, 'p2').filter((n) => n === 'Goblin Token')).toHaveLength(4);
  });
  it('Torbran: Shock for 4 is lethal against 4 life', () => {
    const s0 = sc({ p1: { battlefield: ['Serra Angel', 'Serra Angel'] }, p2: { battlefield: ['Mountain', 'Torbran, Thane of Red Fell'], hand: ['Shock'] } });
    s0.players.find((p) => p.id === 'p1')!.life = 4;
    const s = run(s0, 2);
    expect(lifeOf(s, 'p1')).toBeLessThanOrEqual(0);
  });
  it('Torbran: Shock kills a 4-toughness Serra Angel', () => {
    const s = run(sc({ p1: { battlefield: ['Serra Angel'] }, p2: { battlefield: ['Mountain', 'Torbran, Thane of Red Fell'], hand: ['Shock'] } }), 3);
    expect(names(s, 'p1')).not.toContain('Serra Angel');
  });
});
