import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { answer, find, poisonOf, runCombat, scenario } from '../m5/helpers';

// The counters damage results in (infect, toxic, wither) are put by the source's controller, so "would put / would get" counter replacements apply
// (CR 120.3b, 120.3d, 120.3g, 122.6, 614.1a).
function settle(s: GameState): GameState {
  let t = s;
  for (let i = 0; i < 40 && t.pending && t.pending.kind !== 'priority'; i++) {
    const d = t.pending;
    if (d.kind === 'chooseReplacement') t = answer(t, { kind: 'chooseReplacement', id: d.options[0]!.id });
    else break;
  }
  return t;
}
const minus = (s: GameState, name: string): number => {
  const id = s.zones.battlefield.find((x) => s.objects[x]!.defId === name);
  return id === undefined ? -1 : s.objects[id]!.counters['-1/-1'] ?? 0;
};

describe('A-14: damage counters under counter replacements', () => {
  for (const [attacker, mine, theirs, expected] of [
    ['Glistener Elf', [], ['Winding Constrictor'], 2],
    ['Glistener Elf', ['Vorinclex, Monstrous Raider'], [], 2],
    ['Branchblight Stalker', [], ['Winding Constrictor'], 3],
    ['Branchblight Stalker', ['Vorinclex, Monstrous Raider'], [], 4],
  ] as const) {
    it(`${attacker} with ${[...mine, ...theirs].join(', ')}: ${expected} poison`, () => {
      const s0 = scenario([attacker, ...mine, ...theirs], { p1: { battlefield: [attacker, ...mine] }, p2: { battlefield: [...theirs] } });
      const s = settle(runCombat(s0, { attack: [[find(s0, attacker, 'battlefield')]] }));
      expect(poisonOf(s, 'p2')).toBe(expected);
    });
  }
  it('Melira, the Living Cure: two poison counters at once become one', () => {
    const s0 = scenario(['Branchblight Stalker', 'Melira, the Living Cure'], { p1: { battlefield: ['Branchblight Stalker'] }, p2: { battlefield: ['Melira, the Living Cure'] } });
    const s = settle(runCombat(s0, { attack: [[find(s0, 'Branchblight Stalker', 'battlefield')]] }));
    expect(poisonOf(s, 'p2')).toBe(1);
  });
  it('plain infect still gives one poison counter', () => {
    const s0 = scenario(['Glistener Elf'], { p1: { battlefield: ['Glistener Elf'] } });
    expect(poisonOf(runCombat(s0, { attack: [[find(s0, 'Glistener Elf', 'battlefield')]] }), 'p2')).toBe(1);
  });
  for (const [helper, expected] of [['Winding Constrictor', 2], ['Vizier of Remedies', 0]] as const) {
    it(`wither: Scuzzback Scrapper blocked by Grizzly Bears, defender controls ${helper}`, () => {
      const s0 = scenario(['Scuzzback Scrapper', 'Grizzly Bears', helper], { p1: { battlefield: ['Scuzzback Scrapper'] }, p2: { battlefield: ['Grizzly Bears', helper] } });
      const s = settle(runCombat(s0, { attack: [[find(s0, 'Scuzzback Scrapper', 'battlefield')]], block: [[find(s0, 'Grizzly Bears', 'battlefield'), find(s0, 'Scuzzback Scrapper', 'battlefield')]] }));
      expect(minus(s, 'Grizzly Bears')).toBe(expected === 2 ? -1 : expected); // two -1/-1 counters kill the 2/2 Bears
    });
  }
});
