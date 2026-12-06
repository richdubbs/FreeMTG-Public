import { describe, expect, it } from 'vitest';
import { castDenial, compileCard, type OracleCard } from '../../src/index';
import { find, scenario } from '../m3/scenario';

// CR 106.1b, 107.4a, 601.2h: a spell whose colored symbols the player's untapped sources can't make says which color is short and which sources make it
const ogre = compileCard({ name: 'Test Twin-Red Ogre', layout: 'normal', mana_cost: '{1}{R}{R}', type_line: 'Creature — Ogre', colors: ['R'], power: '3', toughness: '3', oracle_text: '' } as OracleCard);

describe('the "can\'t pay" reason names a missing color', () => {
  it('one red source for {R}{R}: "you can make only 1 red mana (Mountain)"', () => {
    const s = scenario(['Mountain', 'Island'], { defs: [ogre], p1: { hand: ['Test Twin-Red Ogre'], battlefield: ['Mountain', 'Island', 'Island', 'Island'] } });
    const d = castDenial(s, 'p1', find(s, 'Test Twin-Red Ogre', 'hand'));
    expect(d?.message).toBe("You can't pay {1}{R}{R} with the mana you can produce. It needs {R}{R}, but you can make only 1 red mana (Mountain).");
    expect(d?.rules).toContain('CR 106.1b');
  });
  it('no red source at all', () => {
    const s = scenario(['Island'], { defs: [ogre], p1: { hand: ['Test Twin-Red Ogre'], battlefield: ['Island', 'Island', 'Island'] } });
    expect(castDenial(s, 'p1', find(s, 'Test Twin-Red Ogre', 'hand'))?.message)
      .toBe("You can't pay {1}{R}{R} with the mana you can produce. It needs {R}{R}, but none of your untapped mana sources can make red mana.");
  });
  it('enough red but too little mana: no color line', () => {
    const s = scenario(['Mountain'], { defs: [ogre], p1: { hand: ['Test Twin-Red Ogre'], battlefield: ['Mountain', 'Mountain'] } });
    expect(castDenial(s, 'p1', find(s, 'Test Twin-Red Ogre', 'hand'))?.message).toBe("You can't pay {1}{R}{R} with the mana you can produce.");
  });
});

describe('the "can\'t pay" reason for hybrid symbols', () => {
  const ramGang = compileCard({ name: 'Test Hybrid Gang', layout: 'normal', mana_cost: '{R/G}{R/G}{R/G}', type_line: 'Creature — Goblin', colors: ['R', 'G'], power: '3', toughness: '3', oracle_text: '' } as OracleCard);
  it('{R/G}{R/G}{R/G} with a Mountain, a Forest and an Island: counts red or green mana only', () => {
    const s = scenario(['Mountain', 'Forest', 'Island'], { defs: [ramGang], p1: { hand: ['Test Hybrid Gang'], battlefield: ['Mountain', 'Forest', 'Island'] } });
    expect(castDenial(s, 'p1', find(s, 'Test Hybrid Gang', 'hand'))?.message)
      .toBe("You can't pay {R/G}{R/G}{R/G} with the mana you can produce. It needs {R/G}{R/G}{R/G} (red or green mana), but you can make only 2 red or green mana (Mountain and Forest).");
  });
});
