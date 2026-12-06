/**
 * "Creatures entering (or dying) don't cause abilities to trigger" (Torpor Orb, Hushbringer; CR 603.2): the log line says which creature's event triggered
 * nothing and which permanent stopped it, so a player whose enters ability did not happen can tell why.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { act, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const D = [
  card('Torpor Orb', 'Artifact', "Creatures entering the battlefield don't cause abilities to trigger."),
  card('Hushbringer', 'Creature — Faerie', "Flying, lifelink\nCreatures entering the battlefield or dying don't cause abilities to trigger.", ['1', '2']),
  card('Elvish Visionary', 'Creature — Elf Shaman', 'When Elvish Visionary enters, draw a card.', ['1', '1']),
  card('Blood Artist', 'Creature — Vampire', 'Whenever Blood Artist or another creature dies, target player loses 1 life and you gain 1 life.', ['0', '1']),
  card('Test Wrath', 'Sorcery', 'Destroy all creatures.'),
  card('Test Bear', 'Creature — Bear', '', ['2', '2']),
];
/** Alice casts `spell` and both pass until it is done; the new log lines of each player's view. */
function run(p1: Record<string, string[]>, p2: Record<string, string[]>, spell: string): { p1: string[]; p2: string[]; s: GameState } {
  let s: GameState = scenario([], { p1, p2, defs: D });
  const at = s.log.length;
  s = act(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') } as never);
  for (let i = 0; i < 20 && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); i++) s = pass(s);
  const lines = (v: 'p1' | 'p2'): string[] => viewFor(s, v).log.slice(at).map((l) => l.text);
  return { p1: lines('p1'), p2: lines('p2'), s };
}

describe('a silenced trigger says what silenced it', () => {
  it('Torpor Orb: the entering creature and Torpor Orb are named, to both players, and nothing triggers', () => {
    const r = run({ hand: ['Elvish Visionary'], library: ['Test Bear', 'Test Bear'] }, { battlefield: ['Torpor Orb'] }, 'Elvish Visionary');
    for (const v of [r.p1, r.p2]) {
      expect(v).toContain('Elvish Visionary entering causes no abilities to trigger (Torpor Orb).');
      expect(v.some((l) => l.includes('triggers:'))).toBe(false);
      expect(v.some((l) => l.startsWith('An event causes'))).toBe(false);
    }
  });
  it('without Torpor Orb the ability triggers and no such line is written', () => {
    const r = run({ hand: ['Elvish Visionary'], library: ['Test Bear', 'Test Bear'] }, {}, 'Elvish Visionary');
    expect(r.p1).toContain('Alice\'s Elvish Visionary triggers: When Elvish Visionary enters, draw a card.');
    expect(r.p1.some((l) => l.includes('causes no abilities to trigger'))).toBe(false);
  });
  it('Hushbringer: creatures dying are named with Hushbringer, and Blood Artist does not trigger', () => {
    const r = run({ hand: ['Test Wrath'], battlefield: ['Blood Artist'] }, { battlefield: ['Hushbringer', 'Test Bear'] }, 'Test Wrath');
    const line = r.p2.find((l) => l.includes('causes no abilities to trigger'));
    expect(line).toMatch(/^.*Blood Artist.* dying causes no abilities to trigger \(Hushbringer\)\.$/);
    expect(line).toContain('Test Bear');
    expect(r.p2.some((l) => l.startsWith('Blood Artist triggers'))).toBe(false);
  });
});
