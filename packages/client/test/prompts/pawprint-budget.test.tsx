/** "Choose up to five {P} worth of modes" (CR 700.2i, Season of the Burrow): the mode list keeps the chosen pawprints within the budget and says how many are used. */
import { fireEvent, render, screen } from '@testing-library/react';
import { createGame, viewFor, type Decision, type DecisionAnswer } from '@openmtg/engine';
import { describe, expect, it, vi } from 'vitest';
import { DecisionPrompt } from '../../src/prompts/DecisionPrompt';
import { smallConfig } from '../helpers';

const d: Decision = {
  kind: 'chooseOption', id: 'd1', player: 'p1', prompt: 'Choose up to 5 {P} worth of modes.', min: 0, max: 5, allowRepeat: true,
  pawprints: { budget: 5, each: [1, 2, 3] },
  options: [{ id: '0', label: 'Rabbit' }, { id: '1', label: 'Exile' }, { id: '2', label: 'Return' }],
};

describe('chooseOption with a pawprint budget (CR 700.2i)', () => {
  it('a choice over the budget is not taken, the over-budget option is disabled, and the answer stays within 5 pawprints', () => {
    const view = viewFor(createGame(smallConfig('pawprints')), 'p1');
    const answer = vi.fn<(a: DecisionAnswer) => void>();
    render(<DecisionPrompt d={d} view={view} legal={[]} answer={answer} act={() => {}} busy={false} />);
    fireEvent.click(screen.getByRole('button', { name: /^Return/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Exile/ }));
    expect(screen.getByText(/5 of 5 \{P\} used/)).toBeTruthy();
    const rabbit = screen.getByRole('button', { name: /^Rabbit/ }) as HTMLButtonElement;
    expect(rabbit.disabled).toBe(true);
    fireEvent.click(rabbit); // 6 pawprints: ignored
    fireEvent.click(screen.getByRole('button', { name: 'OK' }));
    expect(answer).toHaveBeenCalledWith({ kind: 'chooseOption', ids: ['1', '2'] });
  });
});
