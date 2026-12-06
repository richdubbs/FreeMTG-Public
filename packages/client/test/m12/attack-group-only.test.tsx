/**
 * Master Warcraft ("You choose which creatures attack this turn", CR 508.1b, 724.1): the other player chooses only which creatures attack; the active player then
 * chooses what each attacks. The first prompt asks for no targets.
 */
import { act as reactAct, render, screen } from '@testing-library/react';
import { viewFor, type DeclareAttackersDecision, type GameState, type GameView } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { StateConnection, click } from '../prompts/harness';
import { findAll, mpScenario, passUntil } from '../../../engine/test/m12/rules/helpers';

function toAttack(): GameState {
  let s = mpScenario({ cards: ['Grizzly Bears'], zones: { p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] } } });
  s = { ...s, turn: { ...s.turn, attacksBy: 'p2' } };
  return passUntil(s, (x) => x.pending?.kind === 'declareAttackers', 'the attack');
}

describe('Master Warcraft: the chooser of the attackers picks no targets (CR 508.1b, 724.1)', () => {
  it('two creatures clicked: no "needs a target", the button declares them, and their controller is asked what each attacks', async () => {
    const s = toAttack();
    expect((s.pending as DeclareAttackersDecision).groupOnly).toBe(true);
    const [a, b] = findAll(s, 'Grizzly Bears', 'battlefield', 'p1');
    const conn = new StateConnection(s);
    // the seat of the player who answers (decidedBy), as an online or hot-seat table shows it
    let cached: { state: GameState; view: GameView } | null = null;
    (conn as unknown as { view: () => GameView }).view = () => {
      if (cached?.state !== conn.state) cached = { state: conn.state, view: viewFor(conn.state, conn.state.pending?.decidedBy ?? conn.state.pending?.player ?? null) };
      return cached.view;
    };
    const store = new SelectionStore();
    render(
      <PromptSelectionProvider store={store}>
        <PromptBar connection={conn} armDelayMs={0} />
      </PromptSelectionProvider>,
    );
    await reactAct(async () => { store.click(a!); });
    await reactAct(async () => { store.click(b!); });
    expect(store.snapshot().marks[a!]).toBe('attacks');
    expect(store.snapshot().selectable.has('p3')).toBe(false);
    expect(screen.queryByLabelText('Grizzly Bears #1 attacks')).toBeNull();
    await click('Attack with 2');
    expect(conn.errors).toEqual([]);
    const next = conn.state.pending as DeclareAttackersDecision;
    expect(next.kind).toBe('declareAttackers');
    expect(next.player).toBe('p1');
    expect(next.allAttack).toBe(true);
    expect(next.candidates.map((c) => c.id).sort()).toEqual([a, b].sort());
  });
});
