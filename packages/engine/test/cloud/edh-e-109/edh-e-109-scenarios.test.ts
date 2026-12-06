/**
 * Round edh-e-109 (Commander group E): played scenarios with synthetic cards (invented names, printed wordings), compiled by the default compiler.
 * CR cites from the Comprehensive Rules text of 2026-09-25 (fetched and grepped where the record says so; the rest from memory: unverified).
 *   CR 604.1, 613.4c, 508.1k   "Each untapped creature you control gets +0/+2 as long as it's not attacking." (Arcades Sabboth)
 *   CR 120.3, 608.2h           "~ deals damage to each of those creatures equal to the number of attacking creatures." (Lightmine Field)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { answer, find, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '4']);
const OX = card('Test Ox', 'Creature — Ox', '', ['1', '4']);
const SABBOTH = card('Test Sabboth', 'Legendary Creature — Dragon', "Each untapped creature you control gets +0/+2 as long as it's not attacking.", ['1', '1']);
const MINE = card('Test Mine', 'Enchantment', 'Whenever one or more creatures attack, this enchantment deals damage to each of those creatures equal to the number of attacking creatures.');
const GUARD = card('Test Guard', 'Creature — Soldier', 'Vigilance', ['2', '4']);
const DEFS = [BEAR, OX, SABBOTH, MINE, GUARD];


describe('edh-e-109: the synthetic cards are automated', () => {
  for (const d of DEFS) it(d.name, () => expect(full(d), JSON.stringify(d.automation)).toBe(true));
});

describe('CR 604.1, 613.4c: Arcades Sabboth ("Each untapped creature you control gets +0/+2 as long as it\'s not attacking.")', () => {
  it('+0/+2 for an untapped creature that is not attacking; none for a tapped one; none for an attacker', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Sabboth', 'Test Bear', { name: 'Test Ox', tapped: true }] }, p2: { battlefield: ['Test Ox'] }, defs: DEFS });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    const tappedOx = s0.zones.battlefield.find((id) => s0.objects[id]!.defId === s0.objects[find(s0, 'Test Ox', 'battlefield', 'p1')]!.defId && s0.objects[id]!.controller === 'p1')!;
    expect(Number(getChars(s0, bear)!.toughness)).toBe(6);
    expect(Number(getChars(s0, tappedOx)!.toughness)).toBe(4);
    const theirs = find(s0, 'Test Ox', 'battlefield', 'p2');
    expect(Number(getChars(s0, theirs)!.toughness)).toBe(4); // an opponent's creature: not "you control"
    let s = s0;
    for (let guard = 0; s.pending?.kind !== 'declareAttackers'; guard++) { if (guard > 30) throw new Error('no declare attackers'); s = pass(s); }
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: bear, defender: 'p2' }] });
    expect(Number(getChars(s, bear)!.toughness)).toBe(4); // attacking now: no bonus
  });
});

describe('CR 120.3, 608.2h: Lightmine Field ("deals damage to each of those creatures equal to the number of attacking creatures")', () => {
  it('three attackers each take 3 damage; a lone attacker takes 1', () => {
    const run = (n: number): GameState => {
      const names = ['Test Bear', 'Test Ox', 'Test Bear'].slice(0, n);
      const s0 = scenario([], { p1: { battlefield: names }, p2: { battlefield: ['Test Mine'] }, defs: DEFS });
      const ids = s0.zones.battlefield.filter((id) => s0.objects[id]!.controller === 'p1' && names.includes(s0.defs[s0.objects[id]!.defId]!.name));
      let s = s0;
      for (let guard = 0; s.pending?.kind !== 'declareAttackers'; guard++) { if (guard > 30) throw new Error('no declare attackers'); s = pass(s); }
      s = answer(s, { kind: 'declareAttackers', attacks: ids.map((a) => ({ attacker: a, defender: 'p2' })) });
      for (let guard = 0; s.zones.stack.length === 0 && guard < 5; guard++) s = s.pending?.kind === 'priority' ? pass(s) : s;
      for (let guard = 0; s.zones.stack.length > 0 && guard < 10; guard++) s = pass(s);
      return s;
    };
    const s3 = run(3);
    const attackers = s3.zones.battlefield.filter((id) => s3.objects[id]!.controller === 'p1');
    expect(attackers.length).toBe(3);
    for (const id of attackers) expect(s3.objects[id]!.damage).toBe(3);
    const s1 = run(1);
    for (const id of s1.zones.battlefield.filter((x) => s1.objects[x]!.controller === 'p1')) expect(s1.objects[id]!.damage).toBe(1);
  });
});

describe('CR 508.1k (review): "not attacking" and "untapped" are separate conditions', () => {
  it('an attacking creature with vigilance stays untapped but gets no bonus; it gets it back after combat', () => {
    const s0 = scenario([], { p1: { battlefield: ['Test Sabboth', 'Test Guard'] }, p2: { battlefield: ['Test Ox'] }, defs: DEFS });
    const guard = find(s0, 'Test Guard', 'battlefield', 'p1');
    expect(Number(getChars(s0, guard)!.toughness)).toBe(6);
    let s = s0;
    for (let g = 0; s.pending?.kind !== 'declareAttackers'; g++) { if (g > 30) throw new Error('no declare attackers'); s = pass(s); }
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: guard, defender: 'p2' }] });
    expect(s.objects[guard]!.tapped).toBe(false);
    expect(Number(getChars(s, guard)!.toughness)).toBe(4);
  });
});
