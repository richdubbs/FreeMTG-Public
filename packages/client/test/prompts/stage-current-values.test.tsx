/**
 * Cards on a decision's stage show a permanent's current values on the picture, as the table and the zoom do: power/toughness raised by counters
 * (CR 122.1a, 613.4c), the counters themselves, and that it is tapped (the stage does not turn its cards).
 */
import { render } from '@testing-library/react';
import type { GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView } from '../../src/connection/useGame';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { declareAttackers, declareBlockers, find, findAll, passUntil, scenario, StateConnection, toDeclareAttackers, toDeclareBlockers } from './harness';

function Board({ conn }: { conn: StateConnection }) {
  const view = useGameView(conn);
  return <GameBoard view={view} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
}

function renderOnBoard(state: GameState) {
  const conn = new StateConnection(state);
  return render(
    <PromptSelectionProvider store={new SelectionStore()}>
      <Board conn={conn} />
    </PromptSelectionProvider>,
  );
}

function withCounters(s: GameState, id: string, counters: Record<string, number>): GameState {
  const o = s.objects[id]!;
  return { ...s, objects: { ...s.objects, [id]: { ...o, counters: { ...o.counters, ...counters } } } };
}

const ptOf = (card: Element | null) => card?.querySelector('.card-pt')?.getAttribute('data-pt');

describe('stage cards show current values', () => {
  it('the damage screen: an attacker with two +1/+1 counters reads 8/6 with its counters, a plain blocker its 2/2, and the tapped attacker says Tapped', () => {
    let s = scenario(['Craw Wurm', 'Grizzly Bears', 'Grizzly Bears'], { p1: { battlefield: ['Craw Wurm'] }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] } });
    s = withCounters(s, find(s, 'Craw Wurm', 'battlefield', 'p1'), { '+1/+1': 2 });
    s = declareAttackers(toDeclareAttackers(s), [[find(s, 'Craw Wurm', 'battlefield', 'p1')]]);
    s = toDeclareBlockers(s);
    const a = find(s, 'Craw Wurm', 'battlefield', 'p1');
    s = declareBlockers(s, findAll(s, 'Grizzly Bears', 'battlefield', 'p2').map((b) => [b, a] as [string, string]));
    s = passUntil(s, (x) => x.pending?.kind === 'assignDamage', 'the damage assignment');
    renderOnBoard(s);
    const st = document.querySelector<HTMLElement>('.prompt-stage')!;
    const attacker = st.querySelector(`[data-stage-id="${a}"]`);
    expect(ptOf(attacker)).toBe('8/6');
    expect(attacker!.querySelector('.card-pt')!.getAttribute('data-tone')).toBe('up');
    expect(attacker!.querySelector('.card-counter[data-counter="+1/+1"]')).not.toBeNull();
    expect(attacker!.querySelector('.prompt-stage-state')?.textContent).toBe('Tapped');
    const [b1] = findAll(s, 'Grizzly Bears', 'battlefield', 'p2');
    const blocker = st.querySelector(`[data-stage-id="${b1}"]`);
    expect(ptOf(blocker)).toBe('2/2');
    expect(blocker!.querySelector('.prompt-stage-state')).toBeNull();
    // the overlay sits inside the picture box, and the stage still has no board card
    expect(attacker!.querySelector('.prompt-stage-picture .card-overlay')).not.toBeNull();
    expect(st.querySelector('[data-object-id]')).toBeNull();
  });

  it('the opening hand: cards in hand get no power/toughness plate', () => {
    const s = scenario(['Grizzly Bears'], { p1: { hand: ['Grizzly Bears'] } });
    renderOnBoard(s);
    expect(document.querySelector('.prompt-stage .card-pt')).toBeNull();
  });
});
