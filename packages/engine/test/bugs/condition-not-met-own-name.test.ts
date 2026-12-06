/**
 * CR 608.2c, 201.5: an activated ability whose "if" is false does nothing, and the quoted condition names the card, not the compiled "~" (Figure of
 * Destiny: "If Figure of Destiny is a Spirit, it becomes ... 4/4" activated before it is a Spirit).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, passBoth, scenario } from '../m3/scenario';

const FIGURE: CardDef = compileCard({
  name: 'Test Figure',
  layout: 'normal',
  mana_cost: '{0}',
  type_line: 'Creature — Kithkin',
  oracle_text: '{0}: If Test Figure is a Spirit, it becomes a Kithkin Spirit Warrior with base power and toughness 4/4.',
  colors: [],
  power: '1',
  toughness: '1',
} as OracleCard);
const resolveAll = (s0: GameState): GameState => { let s = s0; for (let i = 0; i < 10 && s.zones.stack.length > 0; i++) s = passBoth(s); return s; };

describe('a condition that names its own card', () => {
  it('the log quotes "Test Figure is a Spirit", not "~ is a Spirit"', () => {
    let s = scenario([], { p1: { battlefield: ['Test Figure'] }, defs: [FIGURE] });
    const n = s.log.length;
    s = act(s, { type: 'activate', player: 'p1', source: find(s, 'Test Figure', 'battlefield', 'p1'), ability: 'p:0:0' });
    while (s.pending && s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = resolveAll(s);
    const text = s.log.slice(n).map((l) => l.text);
    expect(text).toContain('The ability of Test Figure resolves and does nothing: "Test Figure is a Spirit" is not true.');
  });
});
