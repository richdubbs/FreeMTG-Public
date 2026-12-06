/**
 * Lifelink damage dealt by a resolving spell or ability (a fight, "deals 1 damage to each creature") is one life gain (CR 120.3f, 702.15e). Its log line
 * names the lifelink source, like combat damage's "(lifelink from ...)", and is the only line about that gain: no "(an effect)" line followed by a second
 * line that reads like another gain.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../src/index';
import { act, find, life, passBoth, scenario } from '../m3/scenario';

const LIFEBRINGER = compileCard({ name: 'Test Lifebringer', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Cleric', oracle_text: 'Lifelink\n{0}: This creature deals 1 damage to each creature and each player.', colors: ['W'], keywords: ['Lifelink'], power: '1', toughness: '5' } as OracleCard);

describe('lifelink outside combat: one log line naming the source', () => {
  it('"deals 1 damage to each creature and each player" with lifelink', () => {
    let s = scenario(['Grizzly Bears'], { defs: [LIFEBRINGER], p1: { battlefield: ['Test Lifebringer'] }, p2: { battlefield: ['Grizzly Bears'] } });
    const src = find(s, 'Test Lifebringer', 'battlefield');
    const n = s.log.length;
    s = act(s, { type: 'activate', player: 'p1', source: src, ability: 'p:0:1', targets: [] } as never);
    s = passBoth(s);
    expect(life(s, 'p1')).toBe(20 - 1 + 4);
    const gains = s.log.slice(n).map((l) => l.text).filter((t) => /gains? \d+ life/.test(t));
    expect(gains).toEqual(["Alice gains 4 life (Test Lifebringer's lifelink, once for all its damage). Life: 23."]);
  });
});
