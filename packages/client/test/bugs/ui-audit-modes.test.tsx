/**
 * The player's own mode choice (CR 601.2b, 700.2): an escalate spell's question still shows the card once per mode, and the card-per-mode view adds the chosen
 * modes' costs (spree, CR 700.2h) and the escalate cost for each mode beyond the first (CR 702.120a) to the card's cost as the modes are picked.
 */
import { act as reactAct, fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { parseManaCost, type GameState } from '@openmtg/engine';
import { addManaCosts, escalateAction, escalateActionText, escalateCost, modeSource } from '../../src/prompts/ChoicePrompts';
import { GameBoard } from '../../src/board';
import { useGameView } from '../../src/connection/useGame';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { act, find, scenario, StateConnection } from '../prompts/harness';
import { card } from '../../../engine/test/cloud/r3-cost/support';

const DEFIANCE = card('Collective Defiance', 'Sorcery', 'Escalate {1} (Pay this cost for each mode chosen beyond the first.)\nChoose one or more —\n• Target player discards all the cards in their hand, then draws that many cards.\n• Collective Defiance deals 4 damage to target creature.\n• Collective Defiance deals 3 damage to target opponent or planeswalker.', '{1}{R}{R}');
const SHOWDOWN = card('Final Showdown', 'Instant', 'Spree (Choose one or more additional costs.)\n+ {1} — All creatures lose all abilities until end of turn.\n+ {1} — Choose target creature you control. It gains indestructible until end of turn.\n+ {4}{W}{W} — Destroy all creatures.', '{W}');
const BRUTALITY = card('Collective Brutality', 'Sorcery', 'Escalate—Discard a card. (Pay this cost for each mode chosen beyond the first.)\nChoose one or more —\n• Target opponent reveals their hand. You choose an instant or sorcery card from it. That player discards that card.\n• Target creature gets -2/-2 until end of turn.\n• Target opponent loses 2 life and you gain 2 life.', '{1}{B}');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);

/** p1 casts `name` with plenty of lands; the mode question is pending. */
function asked(name: string): GameState {
  const lands = [...Array(8).fill('Mountain'), ...Array(6).fill('Plains')];
  let s = scenario(['Mountain', 'Plains', 'Swamp'], { p1: { hand: [name, 'Mountain', 'Plains'], battlefield: [...lands, 'Swamp', 'Test Bear'] }, p2: { battlefield: ['Test Bear'] }, defs: [DEFIANCE, SHOWDOWN, BRUTALITY, BEAR] });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  expect(s.pending?.kind).toBe('chooseOption');
  return s;
}
function Board({ conn }: { conn: StateConnection }) {
  const view = useGameView(conn);
  return <GameBoard view={view} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
}
function renderOnBoard(state: GameState): void {
  render(
    <PromptSelectionProvider store={new SelectionStore()}>
      <Board conn={new StateConnection(state)} />
    </PromptSelectionProvider>,
  );
}
const stage = () => document.querySelector<HTMLElement>('.prompt-stage');
const slots = () => within(screen.getByRole('group', { name: 'Modes' })).getAllByRole('button');
const pick = async (i: number) => { await reactAct(async () => { fireEvent.click(slots()[i]!); }); };
const totalCost = () => [...stage()!.querySelectorAll('.prompt-stage-sub .board-mana-cost')].at(-1)?.getAttribute('data-cost');
const totalLine = () => stage()!.querySelector('.prompt-stage-sub')!.textContent ?? '';

describe('choosing my own modes', () => {
  it('the escalate note in the question is not taken for the card\'s name', () => {
    const p = 'Choose 1 to 3 modes for Collective Defiance (escalate: pay {1} for each mode beyond the first).';
    expect(modeSource(p)).toBe('Collective Defiance');
    expect(escalateCost(p)).toEqual(parseManaCost('{1}'));
    expect(escalateCost('Choose 2 modes for Cryptic Command.')).toBeNull();
    expect(addManaCosts([parseManaCost('{W}')!, parseManaCost('{1}')!, parseManaCost('{4}{W}{W}')!])).toEqual(parseManaCost('{5}{W}{W}{W}'));
  });

  it('escalate: the card is shown once per mode, and the total grows by the escalate cost for each mode beyond the first', async () => {
    renderOnBoard(asked('Collective Defiance'));
    expect(stage()).not.toBeNull();
    expect(slots()).toHaveLength(3);
    expect(totalLine()).not.toMatch(/Total with the chosen modes/);
    await pick(0);
    expect(totalLine()).not.toMatch(/Total with the chosen modes/);
    await pick(2);
    expect(totalLine()).toMatch(/Total with the chosen modes/);
    expect(totalCost()).toBe('{2}{R}{R}');
  });

  it('spree: each mode shows its added cost, and the chosen ones are summed with the card\'s cost', async () => {
    renderOnBoard(asked('Final Showdown'));
    expect(slots()).toHaveLength(3);
    expect(stage()!.querySelectorAll('.prompt-option-cost')).toHaveLength(3);
    expect(totalLine()).not.toMatch(/Total with the chosen modes/);
    await pick(0);
    await pick(2);
    expect(totalLine()).toMatch(/Total with the chosen modes/);
    expect(totalCost()).toBe('{5}{W}{W}{W}');
  });

  it('escalate with a discard: the view says the discard is owed for each mode beyond the first', async () => {
    expect(escalateAction('Choose 1 to 3 modes for Collective Brutality (escalate: discard 1 card for each mode beyond the first).')).toBe('discard 1 card');
    expect(escalateAction('Choose 1 to 3 modes for Collective Defiance (escalate: pay {1} for each mode beyond the first).')).toBeNull();
    expect(escalateActionText('discard 1 card', 2)).toBe('discard 1 card, 2 times');
    renderOnBoard(asked('Collective Brutality'));
    expect(slots()).toHaveLength(3);
    await pick(1);
    expect(totalLine()).not.toMatch(/Escalate/);
    await pick(2);
    expect(totalLine()).toMatch(/Escalate: also discard 1 card\./);
    await pick(0);
    expect(totalLine()).toMatch(/Escalate: also discard 1 card, 2 times\./);
  });

  it('modes that cost more together than the player can pay: the refusal shows on the stage, by its buttons', async () => {
    let s = scenario(['Plains'], { p1: { hand: ['Final Showdown'], battlefield: ['Plains', 'Plains', 'Test Bear'] }, p2: { battlefield: ['Test Bear'] }, defs: [SHOWDOWN, BEAR] });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Final Showdown', 'hand', 'p1') });
    renderOnBoard(s);
    await pick(0);
    await pick(1);
    expect(stage()!.querySelector('.prompt-stage-problem')).toBeNull();
    const ok = within(stage()!).getByRole('button', { name: /^OK$/ });
    await reactAct(async () => { fireEvent.click(ok); });
    await reactAct(async () => { await new Promise((r) => setTimeout(r, 0)); });
    expect(stage()!.querySelector('.prompt-stage-problem')?.textContent).toMatch(/^Not allowed: .*more together than you can pay/);
  });
});
