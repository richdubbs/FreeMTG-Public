/**
 * A pump activated several times from one source (firebreathing, CR 602.1, 611.2) is one marker with the total and the count, not a column of identical
 * lines; pumps from different sources stay apart. Driven with the real engine.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { lastingMarkers } from '../../src/board/lasting';
import { act, answer, find, legal, pass, scenario } from '../../../engine/test/m3/scenario';

const card = (name: string, type: string, text: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
const DEFS = [
  card('Test Dragon', 'Creature — Dragon', 'Flying\n{0}: This creature gets +1/+0 until end of turn.', ['5', '5']),
  card('Test Growth', 'Instant', 'Target creature gets +3/+3 until end of turn.'),
];
function settle(s: GameState, target?: string): GameState {
  for (let i = 0; i < 20 && s.pending && s.pending.kind !== 'priority'; i++) {
    if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target! }] } as DecisionAnswer);
    else s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
  }
  return s;
}
function use(s: GameState, label: string, target?: string): GameState {
  s = settle(act(s, legal(s, 'p1').find((a) => a.label.includes(label))!.action), target);
  for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = settle(pass(s), target);
  return s;
}

describe('repeated pumps on one card', () => {
  it('four firebreathing pumps read as one +4/+0 marker, for both players; another source stays its own line', () => {
    let s = scenario([], { p1: { battlefield: ['Test Dragon'], hand: ['Test Growth'] }, defs: DEFS });
    for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
    const d = find(s, 'Test Dragon', 'battlefield', 'p1');
    for (let k = 0; k < 4; k++) s = use(s, 'Test Dragon');
    s = use(s, 'Cast Test Growth', d);
    for (const viewer of ['p1', 'p2'] as const) {
      const v = viewFor(s, viewer);
      expect(lastingMarkers(v, v.objects[d]!).map((m) => m.text)).toEqual(['+4/+0 until end of turn (Test Dragon, 4 times)', '+3/+3 until end of turn (Test Growth)']);
    }
    render(<GameBoard view={viewFor(s, 'p2')} />);
    expect(screen.getAllByText('+4/+0 until end of turn (Test Dragon, 4 times)').length).toBeGreaterThan(0);
  });
});
