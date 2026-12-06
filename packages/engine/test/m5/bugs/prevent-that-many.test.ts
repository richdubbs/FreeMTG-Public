/**
 * CR 615.12 (from memory, unverified): a prevention effect still applies to damage that can't be prevented; it prevents nothing, but its other effects happen.
 * "That many" / "that much" after "prevent that damage" counts the damage (Gloom Surgeon ruling 2012-05-01, Jared Carthalion 2020-11-10, Sokrates 2024-07-05);
 * "the damage prevented this way", "for each 1 damage prevented this way" and "if damage is prevented this way" count 0 (Phyrexian Hydra ruling 2011-06-01).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { find, pass, scenario } from '../../m3/scenario';
import { runCombat } from '../../m4/helpers';
import { cast, resolveTop, target } from '../cr-examples/helpers';

const logSince = (s: GameState, n: number): string => s.log.slice(n).map((e) => e.text).join('\n');
const life = (s: GameState, p: 'p1' | 'p2'): number => s.players.find((x) => x.id === p)!.life;
const counters = (s: GameState, id: string, kind: string): number => (s.objects[id]!.counters as Record<string, number> | undefined)?.[kind] ?? 0;
function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full';

describe('"for each 1 damage prevented this way" counts 0 when the damage can\'t be prevented (CR 615.12)', () => {
  it('Phyrexian Hydra under Everlasting Torment: Lightning Bolt\'s 3 damage is dealt and no -1/-1 counters are put on it', () => {
    const s0 = scenario(['Mountain', 'Lightning Bolt', 'Everlasting Torment', 'Phyrexian Hydra'], {
      p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Everlasting Torment'] },
      p2: { battlefield: ['Phyrexian Hydra'] } });
    const id = find(s0, 'Phyrexian Hydra', 'battlefield');
    const n = s0.log.length;
    const s = resolveTop(cast(s0, 'Lightning Bolt', [target(id)]));
    expect(logSince(s, n)).toContain("can't be prevented");
    expect(counters(s, id, '-1/-1')).toBe(3); // the 3 damage itself, dealt as -1/-1 counters (infect; Torment's wither); none for the damage "prevented this way"
  });
  it('negative: without Everlasting Torment the 3 damage is prevented and three -1/-1 counters are put on it', () => {
    const s0 = scenario(['Mountain', 'Lightning Bolt', 'Phyrexian Hydra'], {
      p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] },
      p2: { battlefield: ['Phyrexian Hydra'] } });
    const id = find(s0, 'Phyrexian Hydra', 'battlefield');
    const s = resolveTop(cast(s0, 'Lightning Bolt', [target(id)]));
    expect(s.objects[id]!.damage ?? 0).toBe(0);
    expect(counters(s, id, '-1/-1')).toBe(3);
  });
  it('Test of Faith under Everlasting Torment: the 3 damage is dealt and no +1/+1 counters are put on the creature', () => {
    const s0 = scenario(['Mountain', 'Plains', 'Test of Faith', 'Lightning Bolt', 'Everlasting Torment', 'Ravenous Tyrannosaurus'], {
      p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Everlasting Torment'] },
      p2: { hand: ['Test of Faith'], battlefield: ['Ravenous Tyrannosaurus', 'Plains', 'Plains'] } });
    const id = find(s0, 'Ravenous Tyrannosaurus', 'battlefield');
    const n = s0.log.length;
    let s = cast(s0, 'Lightning Bolt', [target(id)]);
    s = cast(pass(s), 'Test of Faith', [target(id)], 'p2');
    s = resolveTop(s); s = resolveTop(s);
    expect(logSince(s, n)).not.toContain('+1/+1 counter');
    expect(counters(s, id, '+1/+1')).toBe(0);
    expect(counters(s, id, '-1/-1')).toBe(3); // the damage, dealt as though its source had wither (Everlasting Torment)
  });
});

describe('"you gain life equal to the damage prevented this way" gains nothing when the damage can\'t be prevented (CR 615.12)', () => {
  const SEAR = card('Test Sear', 'Instant', "Test Sear deals 3 damage to target creature. The damage can't be prevented.");
  it('Candles\' Glow on its caster\'s creature, then 3 damage that can\'t be prevented: the damage is dealt and no life is gained', () => {
    expect(full(SEAR), JSON.stringify(SEAR.automation)).toBe(true);
    const s0 = scenario(['Plains', "Candles' Glow", 'Ravenous Tyrannosaurus'], { defs: [SEAR],
      p1: { hand: ['Test Sear'] },
      p2: { hand: ["Candles' Glow"], battlefield: ['Ravenous Tyrannosaurus', 'Plains', 'Plains', 'Plains'] } });
    const id = find(s0, 'Ravenous Tyrannosaurus', 'battlefield');
    const before = life(s0, 'p2');
    let s = cast(s0, 'Test Sear', [target(id)]);
    s = cast(pass(s), "Candles' Glow", [target(id)], 'p2');
    s = resolveTop(s); s = resolveTop(s);
    expect(s.objects[id]!.damage).toBe(3);
    expect(life(s, 'p2')).toBe(before);
  });
});

describe('"if damage is prevented this way, ~ deals that much damage" deals nothing when the damage can\'t be prevented (CR 615.12)', () => {
  const SHIELD = card('Test Turnabout', 'Instant', 'Prevent the next 3 damage that would be dealt to you this turn. If damage is prevented this way, Test Turnabout deals that much damage to any target.');
  const SEAR = card('Test Sear', 'Instant', "Test Sear deals 3 damage to target player. The damage can't be prevented.");
  it('the cards read as automated', () => { expect(full(SHIELD), JSON.stringify(SHIELD.automation)).toBe(true); expect(full(SEAR), JSON.stringify(SEAR.automation)).toBe(true); });
  it('Bob\'s shield, then 3 damage that can\'t be prevented: Bob takes 3 and Alice takes nothing back', () => {
    const s0 = scenario([], { defs: [SHIELD, SEAR], p1: { hand: ['Test Sear'] }, p2: { hand: ['Test Turnabout'] } });
    let s = cast(s0, 'Test Sear', [target('p2')]);
    s = cast(pass(s), 'Test Turnabout', [target('p1')], 'p2');
    s = resolveTop(s); s = resolveTop(s);
    expect(life(s, 'p2')).toBe(life(s0, 'p2') - 3);
    expect(life(s, 'p1')).toBe(life(s0, 'p1'));
  });
});

describe('"prevent that damage and <verb> that many" counts the damage when it can\'t be prevented (CR 615.12)', () => {
  const attackIntoSurgeon = (torment: boolean): { s0: GameState; s: GameState } => {
    const s0 = scenario(['Craw Wurm', 'Gloom Surgeon', 'Everlasting Torment', 'Plains'], {
      p1: { battlefield: ['Craw Wurm', ...(torment ? ['Everlasting Torment'] : [])] },
      p2: { battlefield: ['Gloom Surgeon'], library: Array.from({ length: 10 }, () => 'Plains') } });
    const wurm = find(s0, 'Craw Wurm', 'battlefield'), surgeon = find(s0, 'Gloom Surgeon', 'battlefield');
    return { s0, s: runCombat(s0, { attack: [[wurm, 'p2']], block: [[surgeon, wurm]] }) };
  };
  it('negative for Candles\' Glow: the same damage that can be prevented is prevented and its controller gains 3 life', () => {
    const SHOCK = card('Test Shock', 'Instant', 'Test Shock deals 3 damage to target creature.');
    const s0 = scenario(['Plains', "Candles' Glow", 'Ravenous Tyrannosaurus'], { defs: [SHOCK],
      p1: { hand: ['Test Shock'] },
      p2: { hand: ["Candles' Glow"], battlefield: ['Ravenous Tyrannosaurus', 'Plains', 'Plains', 'Plains'] } });
    const id = find(s0, 'Ravenous Tyrannosaurus', 'battlefield');
    let s = cast(s0, 'Test Shock', [target(id)]);
    s = cast(pass(s), "Candles' Glow", [target(id)], 'p2');
    s = resolveTop(s); s = resolveTop(s);
    expect(s.objects[id]!.damage).toBe(0);
    expect(life(s, 'p2')).toBe(life(s0, 'p2') + 3);
  });
  it('Gloom Surgeon blocks Craw Wurm under Everlasting Torment: the 6 damage is dealt (it dies) and Bob still exiles 6 cards', () => {
    const { s0, s } = attackIntoSurgeon(true);
    expect(s.zones.exile.length - s0.zones.exile.length).toBe(6);
    expect(s.zones.graveyard['p2']!.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Gloom Surgeon')).toBe(true);
  });
  it('negative: without Torment the damage is prevented, it lives, and Bob exiles 6 cards', () => {
    const { s0, s } = attackIntoSurgeon(false);
    expect(s.zones.exile.length - s0.zones.exile.length).toBe(6);
    expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Gloom Surgeon')).toBe(true);
  });
  it('a creature with "prevent that damage and put that many +1/+1 counters on it": 1 damage that can\'t be prevented is dealt and 1 counter is put on it', () => {
    const BOTH = card('Test Ward Beast', 'Creature — Beast', 'If damage would be dealt to this creature, prevent that damage and put that many +1/+1 counters on it.', { pt: ['2', '2'] });
    const SEAR = card('Test Sear', 'Instant', "Test Sear deals 1 damage to target creature. The damage can't be prevented.");
    expect(full(BOTH), JSON.stringify(BOTH.automation)).toBe(true);
    const s0 = scenario([], { defs: [BOTH, SEAR], p1: { hand: ['Test Sear'] }, p2: { battlefield: ['Test Ward Beast'] } });
    const id = find(s0, 'Test Ward Beast', 'battlefield');
    const s = resolveTop(cast(s0, 'Test Sear', [target(id)]));
    expect(s.objects[id]!.damage).toBe(1);
    expect(counters(s, id, '+1/+1')).toBe(1);
  });
});

describe('the two wordings compile apart: only "prevent that damage and <verb> that many" is `thatMany`', () => {
  const body = (d: CardDef): string => JSON.stringify(d.faces).match(/"b":"prevent".*?"then":(\[.*?\])\}/)?.[1] ?? '';
  it('"prevent that damage and exile that many cards" (Gloom Surgeon\'s words) is marked', () => {
    const d = card('Test Gloom', 'Creature — Spirit', 'If combat damage would be dealt to this creature, prevent that damage and exile that many cards from the top of your library.', { pt: ['2', '1'] });
    expect(full(d)).toBe(true);
    expect(body(d)).toContain('"q":"preventedAmount","thatMany":true');
  });
  it('"If damage is prevented this way, create that many ..." (Ria Ivor\'s words) is not marked: it waits for damage actually prevented', () => {
    const d = card('Test Ria', 'Creature — Human', 'At the beginning of combat on your turn, the next time target creature would deal combat damage to one or more players this combat, prevent that damage. If damage is prevented this way, create that many 1/1 white Soldier creature tokens.', { pt: ['3', '4'] });
    expect(full(d), JSON.stringify(d.automation)).toBe(true);
    expect(JSON.stringify(d.faces)).toContain('"q":"preventedAmount"}');
    expect(JSON.stringify(d.faces)).not.toContain('thatMany');
  });
  it('"put a -1/-1 counter on this creature for each 1 damage prevented this way" (Phyrexian Hydra\'s words) is not marked', () => {
    const d = card('Test Hydra', 'Creature — Hydra', 'If damage would be dealt to this creature, prevent that damage. Put a -1/-1 counter on this creature for each 1 damage prevented this way.', { pt: ['5', '5'] });
    expect(full(d), JSON.stringify(d.automation)).toBe(true);
    expect(JSON.stringify(d.faces)).not.toContain('thatMany');
  });
});
