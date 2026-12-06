/**
 * Whose turn and which step, at a glance, with the real engine:
 * - Time Walk ("Take an extra turn after this one.", CR 500.7): the band across the table says the turn is an extra one (on a phone the phase bar, which
 *   also says it, is often scrolled out of sight while the band stays in view).
 * - Names that end in a number ("Computer 3"): only the words before the number are cut on a small disc or seat plate, so players stay apart.
 */
import { render } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, GameView, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { FitName, splitName } from '../../src/board/FitName';
import { act, answer, find, pass, scenario } from '../../../engine/test/m3/scenario';

const DEFS: CardDef[] = [
  compileCard({ name: 'Time Walk', layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', oracle_text: 'Take an extra turn after this one.', colors: [], keywords: [] } as unknown as OracleCard),
];

function until(s: GameState, ok: (s: GameState) => boolean): GameState {
  for (let i = 0; i < 200 && !ok(s); i++) {
    if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] } as DecisionAnswer);
    else if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] } as DecisionAnswer);
    else s = pass(s);
  }
  expect(ok(s)).toBe(true);
  return s;
}

const band = (view: GameView): string => {
  const { container, unmount } = render(<GameBoard view={view} />);
  const text = container.querySelector('.center-turn')?.textContent ?? '';
  unmount();
  return text;
};

describe('the band across the table', () => {
  it('CR 500.7: names an extra turn as such, for both players, and an ordinary turn without it', () => {
    let s = until(scenario([], { p1: { hand: ['Time Walk'] }, defs: DEFS }), (x) => x.turn.step === 'main1' && x.pending?.kind === 'priority');
    expect(band(viewFor(s, 'p1'))).toBe('Turn 1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Time Walk', 'hand', 'p1') });
    for (let i = 0; i < 10 && s.pending?.kind === 'payCost'; i++) s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    for (let i = 0; i < 10 && s.zones.stack.length > 0; i++) s = pass(s);
    s = until(s, (x) => x.turn.number === 2 && x.turn.step === 'main1');
    expect(s.turn.activePlayer).toBe('p1');
    expect(band(viewFor(s, 'p1'))).toBe('Turn 2 (extra)');
    expect(band(viewFor(s, 'p2'))).toBe('Turn 2 (extra)');
    s = until(s, (x) => x.turn.number === 3 && x.turn.step === 'main1');
    expect(band(viewFor(s, 'p2'))).toBe('Turn 3');
  });
});

describe('names cut to fit', () => {
  it('keeps the number at the end of a name apart from the words that may be cut', () => {
    expect(splitName('Computer 3')).toEqual(['Computer', ' 3']);
    expect(splitName('Player 12')).toEqual(['Player', ' 12']);
    expect(splitName('Computer')).toEqual(['Computer', '']);
    expect(splitName('R2D2')).toEqual(['R2D2', '']);
    expect(splitName('42')).toEqual(['42', '']);
  });

  it('draws the two parts in their own boxes, and a name without a number as plain text', () => {
    const { container, rerender } = render(<span className="player-name"><FitName name="Computer 4" /></span>);
    expect(container.querySelector('.name-head')?.textContent).toBe('Computer');
    expect(container.querySelector('.name-tail')?.textContent).toBe(' 4');
    expect(container.textContent).toBe('Computer 4');
    rerender(<span className="player-name"><FitName name="Bob" /></span>);
    expect(container.querySelector('.name-head')).toBeNull();
    expect(container.textContent).toBe('Bob');
  });

  it('the life discs on the board use it', () => {
    const s = scenario([], { defs: DEFS });
    const view = viewFor(s, 'p1');
    const named: GameView = { ...view, players: view.players.map((p, i) => ({ ...p, name: i === 0 ? 'Player 1' : 'Computer 3' })) };
    const { container } = render(<GameBoard view={named} />);
    const tails = [...container.querySelectorAll('.player-name .name-tail')].map((e) => e.textContent);
    expect(tails).toContain(' 3');
    expect(tails).toContain(' 1');
  });
});
