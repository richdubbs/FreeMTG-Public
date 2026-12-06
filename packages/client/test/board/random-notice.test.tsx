/**
 * The notice of this turn's random results (game/RandomNotice.tsx): a die roll, a coin flip, a discard or a choice made at random is repeated above the prompt,
 * since the log is a closed drawer. A random pick from a hidden hand reads only as the view's public text (CR 400.2).
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, LogEntry, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { RandomNotice, isRandomResult, randomResultLines } from '../../src/game/RandomNotice';
import { answer, castAuto, pass, scenario } from '../../../engine/test/m3/scenario';

function sorcery(text: string): CardDef {
  return compileCard({ name: 'Test Chance', layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
function resolve(text: string): GameState {
  let s: GameState = scenario(['Grizzly Bears', 'Forest', 'Island'], { p1: { hand: ['Test Chance'] }, p2: { hand: ['Grizzly Bears', 'Forest', 'Island'] }, defs: [sorcery(text)] });
  s = castAuto(s, 'Test Chance');
  for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) {
    if (s.pending?.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: ['heads'] } as DecisionAnswer);
    else s = pass(s);
  }
  return s;
}
const entry = (text: string, rules: string[] = []): LogEntry => ({ seq: 0, turn: 1, text, rules, level: 'action' });

describe('the notice of random results', () => {
  it('shows a die roll to both players above the prompt', () => {
    const s = resolve('Roll a six-sided die. You gain life equal to the result.');
    for (const p of ['p1', 'p2'] as const) {
      const lines = randomResultLines(viewFor(s, p));
      expect(lines).toEqual([expect.stringMatching(/^Alice rolls a d6: [1-6]\.$/)]);
    }
    render(<RandomNotice view={viewFor(s, 'p2')} />);
    expect(screen.getByRole('status', { name: 'Random results this turn' }).textContent).toMatch(/Alice rolls a d6: [1-6]\./);
  });
  it('shows a coin flip and a discard at random', () => {
    expect(randomResultLines(viewFor(resolve('Flip a coin. If you win the flip, you draw a card.'), 'p1'))).toEqual([expect.stringMatching(/^Test Chance resolves: Alice calls heads and flips (heads|tails)/)]);
    expect(randomResultLines(viewFor(resolve('Each opponent discards a card at random.'), 'p1'))).toEqual([expect.stringMatching(/^Test Chance resolves: Bob discards (Grizzly Bears|Forest|Island) at random\.$/)]);
  });
  it('a random pick from a hidden hand shows only its public text', () => {
    const s = resolve('You gain 2 life.');
    s.log.push({ seq: s.log.length, turn: s.turn.number, text: 'Bob chooses 1 card at random.', rules: ['CR 608.2d', 'CR 400.2'], level: 'action', privateText: { players: ['p2'], text: 'Bob chooses Forest at random.' } });
    expect(randomResultLines(viewFor(s, 'p1'))).toEqual(['Bob chooses 1 card at random.']);
    expect(randomResultLines(viewFor(s, 'p2'))).toEqual(['Bob chooses Forest at random.']);
  });
  it('ignores lines that are not results of chance', () => {
    expect(isRandomResult(entry('Alice wins the coin flip and chooses who plays first.', ['CR 103.1']))).toBe(false);
    expect(isRandomResult(entry('Alice chooses Grizzly Bears.', ['CR 608.2d']))).toBe(false);
    expect(isRandomResult(entry('Bob discards Forest at random.', ['CR 701.9a']))).toBe(true);
    expect(isRandomResult(entry('Alice rolls a d20: 17.', ['CR 706.1', 'CR 706.2']))).toBe(true);
    expect(isRandomResult(entry('Alice changes a d20 result from 9 to 10 (Night Shift of the Living Dead).', ['CR 706.2']))).toBe(true);
    expect(isRandomResult(entry('Diviner\'s Portent: the result is 17 (12 plus 5), so the 15+ row happens.', ['CR 706.2', 'CR 706.3a']))).toBe(true);
  });
  it('shows the result of a results table and the row it picked, to the opponent too', () => {
    const s = resolve('Roll a d20.\n1—9 | You gain 1 life.\n10—19 | You gain 3 life.\n20 | You gain 7 life.');
    expect(randomResultLines(viewFor(s, 'p2'))).toEqual([expect.stringMatching(/^Test Chance: the result is \d+, so the (1—9|10—19|20) row happens\.$/), expect.stringMatching(/^Alice rolls a d20: \d+\.$/)]);
  });
  it('shows nothing when this turn had no random result', () => {
    const s = resolve('You gain 2 life.');
    const { container } = render(<RandomNotice view={viewFor(s, 'p1')} />);
    expect(container.textContent).toBe('');
  });
});
