/**
 * Two creatures with the same "Whenever ~ attacks" ability attacking the same player (two Goblin Guides): each ability does the same thing in either order
 * (CR 603.3b), so the controller is not asked to order them. A self-attack ability that reads the source in another way (its power), or two attackers
 * with different defending players, still asks.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Goblin', oracle_text: text, colors: [], keywords: [], power: '2', toughness: '2' } as OracleCard);
}
const BRUTE = card('Power Goblin', 'Whenever Power Goblin attacks, it deals damage equal to its power to defending player.');

function attackWithTwo(name: string, defs: CardDef[] = [], p1Extra: string[] = []): GameState {
  let s: GameState = scenario(defs.length ? [] : [name], { p1: { battlefield: [name, name, ...p1Extra] }, defs });
  for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
  const ids = s.zones.battlefield.filter((id) => s.objects[id]!.defId === name);
  return answer(s, { kind: 'declareAttackers', attacks: ids.map((attacker) => ({ attacker, defender: 'p2' })) } as DecisionAnswer);
}

describe('two identical self-attack triggers', () => {
  it('CR 603.3b: two Goblin Guides attacking the same player are not ordered; both abilities go on the stack', () => {
    const s = attackWithTwo('Goblin Guide');
    expect(s.pending?.kind).not.toBe('order');
    expect(s.zones.stack.map((id) => s.objects[id]!.stack?.sourceName)).toEqual(['Goblin Guide', 'Goblin Guide']);
    expect(find(s, 'Goblin Guide', 'battlefield', 'p1')).toBeDefined();
  });

  it('an ability that reads its source (its power) is still ordered', () => {
    const s = attackWithTwo('Power Goblin', [BRUTE]);
    expect(s.pending?.kind).toBe('order');
  });
});
