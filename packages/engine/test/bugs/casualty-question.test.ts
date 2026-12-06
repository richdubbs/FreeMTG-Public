/**
 * Casualty N (CR 702.153a, 601.2b, 118.8): "As you cast this spell, you may sacrifice a creature with power N or greater." The question that offers the
 * optional cost says what may be sacrificed, not "Sacrifice 1 permanent".
 */
import { describe, expect, it } from 'vitest';
import type { OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, advanceTo, find, scenario } from '../m3/scenario';

const ROB = compileCard({
  name: 'Rob the Archives', layout: 'normal', mana_cost: '{1}{R}', type_line: 'Sorcery', colors: ['R'], keywords: ['Casualty'],
  oracle_text: 'Casualty 1 (As you cast this spell, you may sacrifice a creature with power 1 or greater. When you do, copy this spell.)\nExile the top two cards of your library. You may play those cards this turn.',
} as OracleCard);

describe('casualty: the optional-cost question names the creature it needs', () => {
  it("Light 'Em Up (casualty 2) asks about a creature with power 2 or greater", () => {
    let s = scenario(["Light 'Em Up", 'Mountain', 'Grizzly Bears'], { p1: { hand: ["Light 'Em Up"], battlefield: ['Mountain', 'Mountain', 'Grizzly Bears'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = advanceTo(s, 1, 'main1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, "Light 'Em Up", 'hand', 'p1') });
    expect(s.pending).toMatchObject({ kind: 'yesNo', prompt: "Pay the casualty cost (sacrifice 1 creature with power 2 or greater) for Light 'Em Up?" });
  });
  it('Rob the Archives (casualty 1) asks about a creature with power 1 or greater', () => {
    let s = scenario(['Mountain', 'Grizzly Bears'], { p1: { hand: ['Rob the Archives'], battlefield: ['Mountain', 'Mountain', 'Grizzly Bears'] }, defs: [ROB] });
    s = advanceTo(s, 1, 'main1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Rob the Archives', 'hand', 'p1') });
    expect(s.pending).toMatchObject({ kind: 'yesNo', prompt: 'Pay the casualty cost (sacrifice 1 creature with power 1 or greater) for Rob the Archives?' });
  });
});
