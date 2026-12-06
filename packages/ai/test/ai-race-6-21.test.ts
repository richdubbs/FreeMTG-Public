/**
 * The crack-back reserve when both players race (CR 506-510 next turn):
 *  - an attacker with lifelink nothing can block counts the life it gains (CR 702.15b);
 *  - a ground creature kept home does not stop a flier (CR 702.9b);
 *  - a creature with defender does not attack on the crack-back (CR 702.3b).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

const card = (name: string, p: number, t: number, text = '') => compileCard({ layout: 'normal', colors: ['G'], name, mana_cost: '{3}{G}', type_line: 'Creature — Beast', power: String(p), toughness: String(t), oracle_text: text } as OracleCard);
const DEFS = [
  card('Lifelink Flier', 3, 3, 'Flying, lifelink'), card('Ground Four', 4, 4), card('Ground Three', 3, 3), card('Flier Three', 3, 3, 'Flying'),
  card('Ground Two', 2, 2), card('Wall Four', 4, 4, 'Defender'), card('Flier Two', 2, 2, 'Flying'),
];
/** The bot (p1) declares attackers with these boards and life totals: the names of its attackers. */
function attacks(p1: string[], p2: string[], life1: number, life2 = 20): string[] {
  let s: GameState = scenario(['Plains'], { defs: DEFS, stops: AI_STOPS, p1: { battlefield: p1 }, p2: { battlefield: p2 } });
  s.players.find((p) => p.id === 'p1')!.life = life1;
  s.players.find((p) => p.id === 'p2')!.life = life2;
  for (let i = 0; i < 10 && s.pending?.kind !== 'declareAttackers'; i++) s = act(s, { type: 'pass', player: s.pending!.player });
  const v = viewFor(s, 'p1');
  const a = chooseAction(v, v.pending!, 'race');
  if (a.type !== 'answer' || a.answer.kind !== 'declareAttackers') throw new Error('no attack answer');
  return a.answer.attacks.map((x) => s.defs[s.objects[x.attacker]!.defId]!.name).sort();
}

describe('racing: who stays home for the crack-back', () => {
  it('at 4 life a 3/3 lifelink flier attacks past a 4/4 that cannot block it (7 life after, the 4/4 hits for 4)', () => {
    expect(attacks(['Lifelink Flier'], ['Ground Four'], 4)).toEqual(['Lifelink Flier']);
  });
  it('ground creatures do not stay home against fliers they cannot block', () => {
    expect(attacks(['Ground Three', 'Ground Three'], ['Flier Two'], 2)).toEqual(['Ground Three', 'Ground Three']);
    expect(attacks(['Ground Three', 'Ground Three'], ['Flier Three', 'Flier Three'], 6)).toEqual(['Ground Three', 'Ground Three']);
  });
  it('a wall with defender is no crack-back threat: the flier stays home to block the 2/2 at 2 life', () => {
    expect(attacks(['Flier Three'], ['Wall Four', 'Ground Two'], 2)).toEqual([]);
  });
  it('still keeps a blocker home when the crack-back is lethal and it can block', () => {
    expect(attacks(['Ground Four'], ['Ground Two', 'Ground Two'], 4)).toEqual([]);
    expect(attacks(['Ground Four', 'Ground Four'], ['Ground Three'], 3)).toEqual(['Ground Four']);
  });
});
