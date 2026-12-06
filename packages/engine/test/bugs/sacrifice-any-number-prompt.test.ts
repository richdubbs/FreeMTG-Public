/**
 * "Sacrifice any number of creatures. You gain 3 life for each creature sacrificed this way." (Plunge into Darkness's first mode): the question says what the
 * chosen creatures are for ("choose 0 to 3 to sacrifice"), not only "choose 0 to 3" (CR 701.21a, 608.2d).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, castAuto, findAll, life, passBoth, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const OFFER = card('Test Offering', 'Instant', 'Sacrifice any number of creatures. You gain 3 life for each creature sacrificed this way.');
const TOKEN = card('Test Spirit', 'Creature — Spirit', 'Flying', ['1', '1']);

describe('sacrifice any number: the question names the sacrifice', () => {
  it('"Test Offering: choose 0 to 3 to sacrifice"; two chosen are sacrificed for 6 life', () => {
    let s: GameState = scenario([], { p1: { battlefield: ['Test Spirit', 'Test Spirit', 'Test Spirit'], hand: ['Test Offering'] }, defs: [OFFER, TOKEN] });
    const before = life(s, 'p1');
    s = passBoth(castAuto(s, 'Test Offering'));
    expect(s.pending?.kind).toBe('chooseObjects');
    expect((s.pending as { prompt: string }).prompt).toMatch(/^Test Offering: choose 0 to 3 to sacrifice/);
    const spirits = findAll(s, 'Test Spirit', 'battlefield', 'p1');
    s = answer(s, { kind: 'chooseObjects', ids: spirits.slice(0, 2) } as DecisionAnswer);
    expect(findAll(s, 'Test Spirit', 'battlefield', 'p1')).toHaveLength(1);
    expect(life(s, 'p1')).toBe(before + 6);
  });
});
