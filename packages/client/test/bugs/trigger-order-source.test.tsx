/**
 * Ordering triggered abilities of two sources with the same name (CR 603.3b): two Blade Instructors attack and both mentor triggers wait to be ordered. The
 * rows read "Blade Instructor #1" and "#2"; pointing at a row shows that row's source card in the zoom, so the player can tell which permanent each one is.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { compileCard, type DecisionAnswer, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView } from '../../src/connection/useGame';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { answer, passUntil, scenario, StateConnection } from '../prompts/harness';

const card = (name: string, text: string, power: string, keywords: string[]) =>
  compileCard({ name, layout: 'normal', mana_cost: '{2}{W}', type_line: 'Creature — Human Soldier', oracle_text: text, power, toughness: '1', colors: ['W'], keywords } as unknown as OracleCard);
const BLADE = card('Blade Instructor', 'Mentor (Whenever this creature attacks, put a +1/+1 counter on target attacking creature with lesser power.)', '3', ['Mentor']);
const VANGUARD = card('Elite Vanguard', '', '2', []);

function Board({ conn }: { conn: StateConnection }) {
  const view = useGameView(conn);
  return <GameBoard view={view} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
}

/** Alice attacks with two Blade Instructors (the second with a +1/+1 counter) and an Elite Vanguard: the order question. */
function orderStep(): StateConnection {
  const s0: GameState = scenario([], { defs: [BLADE, VANGUARD], p1: { battlefield: ['Blade Instructor', { name: 'Blade Instructor', counters: { '+1/+1': 1 } }, 'Elite Vanguard'] } } as never);
  let s = passUntil(s0, (x) => x.pending?.kind === 'declareAttackers', 'declare attackers');
  const attackers = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
  s = answer(s, { kind: 'declareAttackers', attacks: attackers.map((attacker) => ({ attacker, defender: 'p2' })) } as DecisionAnswer);
  expect(s.pending?.kind).toBe('order');
  return new StateConnection(s);
}

describe('CR 603.3b: ordering triggers of two sources with the same name', () => {
  it('each order item carries the source it came from', () => {
    const conn = orderStep();
    const d = conn.state.pending as { items: { label: string; sourceId?: string }[] };
    const [first, second] = conn.state.zones.battlefield;
    expect(d.items.map((i) => [i.label.split(':')[0], i.sourceId])).toEqual([['Blade Instructor #1', first], ['Blade Instructor #2', second]]);
  });

  it('pointing at a row shows that row\'s source in the zoom', () => {
    const conn = orderStep();
    const { container } = render(
      <PromptSelectionProvider store={new SelectionStore()}>
        <Board conn={conn} />
      </PromptSelectionProvider>,
    );
    const rows = within(screen.getByRole('list', { name: 'Order' })).getAllByRole('listitem');
    const zoomCounter = () => container.querySelector('.zoom:not(.zoom-empty) .zoom-card .card-counter');
    fireEvent.mouseEnter(rows[1]!);
    expect(container.querySelector('.zoom:not(.zoom-empty)')).not.toBeNull();
    expect(zoomCounter()).not.toBeNull();
    fireEvent.mouseLeave(rows[1]!);
    fireEvent.mouseEnter(rows[0]!);
    expect(container.querySelector('.zoom:not(.zoom-empty)')).not.toBeNull();
    expect(zoomCounter()).toBeNull();
  });
});
