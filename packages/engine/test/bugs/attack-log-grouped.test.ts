/**
 * A wide attack (CR 508.1): the "attacks with" log line names each kind of attacker once with a count ("3 × Test Spirit (Bob)"), in the order declared,
 * so twenty tokens give one short line instead of the same name twenty times. Different names and different defenders stay apart.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, pass, scenario } from '../m3/scenario';
import { groupedParts } from '../../src/core/combat';

function card(name: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{1}', type_line: 'Creature — Spirit', oracle_text: '', colors: [], keywords: [], power: '1', toughness: '1' } as OracleCard);
}

describe('the attack log line groups attackers of the same name', () => {
  it('three Test Spirits and a Test Bear attack: "3 × Test Spirit (...), Test Bear (...)"', () => {
    let s: GameState = scenario([], { p1: { battlefield: ['Test Spirit', 'Test Spirit', 'Test Bear', 'Test Spirit'] }, defs: [card('Test Spirit'), card('Test Bear')] });
    for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
    const mine = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
    s = answer(s, { kind: 'declareAttackers', attacks: mine.map((attacker) => ({ attacker, defender: 'p2' })) } as DecisionAnswer);
    const p2 = s.players.find((p) => p.id === 'p2')!.name;
    const lines = s.log.filter((l) => / attacks with /.test(l.text)).map((l) => l.text);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatch(new RegExp(`attacks with 3 × Test Spirit \\(attacking ${p2}\\), Test Bear \\(attacking ${p2}\\)\\.$`));
  });
  it('one of each stays as it was; another defender is another part', () => {
    expect(groupedParts(['Bears (Ann)', 'Wolf (Ann)'])).toEqual(['Bears (Ann)', 'Wolf (Ann)']);
    expect(groupedParts(['Bears (Ann)', 'Bears (Cid)', 'Bears (Ann)'])).toEqual(['2 × Bears (Ann)', 'Bears (Cid)']);
  });
});
