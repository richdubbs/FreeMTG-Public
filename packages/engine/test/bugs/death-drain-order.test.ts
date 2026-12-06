/**
 * CR 603.3b: Blood Artist triggers once for each creature that dies. Its ability reads neither the creature nor the player who controlled it, so the
 * triggers do the same thing in any order and no order question is asked, also when creatures of both players die at once (a Wrath, a trade in combat).
 * An ability that reads the dead creature's controller still asks.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, find, passBoth, scenario, act } from '../m3/scenario';

const TOLL = compileCard({ name: 'Toll Collector', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Spirit', oracle_text: 'Whenever another creature dies, its controller loses 1 life.', colors: [], keywords: [], power: '1', toughness: '1' } as OracleCard) as CardDef;

function wrath(watcher: string, defs: CardDef[] = []): GameState {
  let s = scenario([watcher, 'Wrath of God', 'Plains', 'Grizzly Bears'].filter((n) => !defs.some((d) => d.name === n)), {
    p1: { hand: ['Wrath of God'], battlefield: [...Array(4).fill('Plains'), watcher, 'Grizzly Bears'] },
    p2: { battlefield: ['Grizzly Bears'] },
    defs,
  });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Wrath of God', 'hand') });
  while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
  return passBoth(s);
}

describe('death triggers of creatures of both players', () => {
  it('Blood Artist: three deaths (its own, one of each player\'s Bears) ask no order, only a target for each', () => {
    let s = wrath('Blood Artist');
    expect(s.pending?.kind).toBe('chooseTargets');
    for (let i = 0; i < 3; i++) {
      expect(s.pending?.prompt).toBe("Choose 1 target: target player (for Blood Artist's ability).");
      s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
    }
    expect(s.zones.stack.filter((id) => s.objects[id]!.stack?.sourceName === 'Blood Artist')).toHaveLength(3);
  });

  it('an ability that reads the dead creature\'s controller still asks for the order', () => {
    const s = wrath('Toll Collector', [TOLL]);
    expect(s.pending?.kind).toBe('order');
  });
});
