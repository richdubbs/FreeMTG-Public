/**
 * An ability its controller can activate only in one step of their own turn ("Activate only during your upkeep": Magus of the Mirror, CR 602.5b) gets that
 * step as a stop, like boast's declare attackers step (core/turn.ts#shouldAutoPass): with the default stops (no upkeep stop) the game stops for the player in
 * their upkeep while the ability can be activated, and passes the upkeep as before when it can't (or for another player's Magus).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, DEFAULT_STOPS, legalActions, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { answer, pass, scenario } from '../m3/scenario';

const STOPS = { ...DEFAULT_STOPS, fullControl: false };
const MAGUS: CardDef = compileCard({
  name: 'Magus of the Mirror', layout: 'normal', mana_cost: '{4}{B}{B}', type_line: 'Creature — Human Wizard', colors: ['B'], power: '4', toughness: '2',
  oracle_text: '{T}, Sacrifice this creature: Exchange life totals with target opponent. Activate only during your upkeep.',
} as OracleCard);

/** Passes from the start of turn 1 until p1 is asked something in turn 3 (their next turn), or that turn's first main phase. */
function toTurn3(p1: string[], p2: string[] = []): GameState {
  let s: GameState = scenario(['Swamp'], { stops: STOPS, defs: [MAGUS], p1: { battlefield: p1.map((name) => ({ name, since: -1 })) }, p2: { battlefield: p2.map((name) => ({ name, since: -1 })) } });
  for (let i = 0; i < 80 && !(s.turn.number === 3 && (s.turn.step === 'upkeep' || s.turn.step === 'main1') && s.pending?.player === 'p1'); i++) s = s.pending?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] } as never) : pass(s);
  return s;
}
const exchangeOffered = (s: GameState): boolean => legalActions(s, 'p1').some((a) => a.action.type === 'activate' && /Exchange life totals/i.test(a.label));

describe('an "only during your upkeep" ability makes the upkeep a stop (CR 602.5b, 117.3a)', () => {
  it('Magus of the Mirror on the battlefield: p1 gets priority in their upkeep, with the exchange offered', () => {
    const s = toTurn3(['Magus of the Mirror']);
    expect(s.turn.step).toBe('upkeep');
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p1' });
    expect(exchangeOffered(s)).toBe(true);
  });
  it('no such ability: the upkeep is passed as before', () => {
    const s = toTurn3(['Swamp']);
    expect(s.turn.step).toBe('main1');
  });
  it('the opponent\'s Magus: p1\'s upkeep is passed as before', () => {
    const s = toTurn3(['Swamp'], ['Magus of the Mirror']);
    expect(s.turn.step).toBe('main1');
  });
});
