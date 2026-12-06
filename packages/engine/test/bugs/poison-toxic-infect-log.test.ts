/**
 * Poison, toxic and infect as the player reads them (CR 702.90b-c, 702.164b-c, 120.3b, 120.3d, 120.3g, 701.34a): Bloated Contaminator's toxic adds a poison
 * counter on top of its combat damage and its proliferate adds another; Glistener Elf's infect damage to a creature is logged as -1/-1 counters, not damage.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, pt: [string, string], cost: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], power: pt[0], toughness: pt[1] } as OracleCard);
}
const CONTAMINATOR = card('Bloated Contaminator', 'Creature — Phyrexian Beast', 'Trample\nToxic 1 (Players dealt combat damage by this creature also get a poison counter.)\nWhenever this creature deals combat damage to a player, proliferate. (Choose any number of permanents and/or players, then give each another counter of each kind already there.)', ['4', '4'], '{2}{G}');
const ELF = card('Glistener Elf', 'Creature — Phyrexian Elf Warrior', 'Infect (This creature deals damage to creatures in the form of -1/-1 counters and to players in the form of poison counters.)', ['1', '1'], '{G}');
const BEARS = card('Grizzly Bears', 'Creature — Bear', '', ['2', '2'], '{1}{G}');

function toAttack(s: GameState): GameState {
  for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
  return s;
}
const lines = (s: GameState): string[] => s.log.map((l) => l.text);

describe('poison, toxic and infect are told to the player', () => {
  it('CR 702.164c, 701.34a: toxic gives a poison counter with the damage, proliferate adds one more', () => {
    let s = scenario([], { p1: { battlefield: ['Bloated Contaminator'] }, defs: [CONTAMINATOR] });
    s.players.find((p) => p.id === 'p2')!.poison = 2;
    s = toAttack(s);
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Bloated Contaminator', 'battlefield', 'p1'), defender: 'p2' }] } as DecisionAnswer);
    for (let i = 0; i < 40 && !/proliferat/i.test(JSON.stringify(s.pending ?? '')); i++) s = pass(s);
    expect(lines(s)).toContain('Bob gets 1 poison counter (toxic 1 from Bloated Contaminator). Poison: 3.');
    expect(lines(s)).toContain('Bloated Contaminator deals 4 combat damage to Bob.');
    const p = s.pending as unknown as { options?: { id: string; label: string }[]; kind: string };
    const bob = p.options?.find((o) => /Bob/.test(o.label));
    expect(bob?.label).toMatch(/3 poison/);
    s = answer(s, { kind: 'chooseOption', ids: [bob!.id] } as DecisionAnswer);
    expect(s.players.find((x) => x.id === 'p2')!.poison).toBe(4);
    expect(lines(s).some((l) => /A poison counter is put on Bob\./.test(l))).toBe(true);
  });

  it('CR 702.90b, 120.3d: infect damage to a creature is logged as -1/-1 counters, not marked damage', () => {
    let s = scenario([], { p1: { battlefield: ['Glistener Elf'] }, p2: { battlefield: ['Grizzly Bears'] }, defs: [ELF, BEARS] });
    s = toAttack(s);
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Glistener Elf', 'battlefield', 'p1'), defender: 'p2' }] } as DecisionAnswer);
    for (let i = 0; i < 20 && s.pending?.kind !== 'declareBlockers'; i++) s = pass(s);
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: bears, attacker: find(s, 'Glistener Elf', 'battlefield', 'p1') }] } as DecisionAnswer);
    for (let i = 0; i < 20 && !lines(s).some((l) => /Glistener Elf deals/.test(l)); i++) s = pass(s);
    expect(lines(s)).toContain('Glistener Elf deals 1 combat damage to Grizzly Bears (1 -1/-1 counter).');
    expect(s.objects[bears]!.damage).toBe(0);
    expect(s.objects[bears]!.counters['-1/-1']).toBe(1);
  });
});
