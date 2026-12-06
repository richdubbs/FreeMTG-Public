/**
 * CR 508.1b: in a two-player game with a planeswalker to attack, each attacker's chosen defender is published for the board's arrows while attackers are
 * declared (BoardInteraction.attackTargets), so an attacker set to attack the planeswalker points at it, not at the player.
 */
import { act as reactAct, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { pendingAttackArrows } from '../../src/board/fx/TargetArrows';
import { StateConnection, click, findAll, find, scenario, toDeclareAttackers } from '../prompts/harness';

describe('CR 508.1b: the duel attack arrows follow each attacker\'s defender', () => {
  it('two Bears, one set to attack Jace Beleren: the arrows go to Jace and to Bob', async () => {
    const s = toDeclareAttackers(scenario(['Grizzly Bears', 'Jace Beleren'], { p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: [{ name: 'Jace Beleren', counters: { loyalty: 3 } }] } }));
    const [a, b] = findAll(s, 'Grizzly Bears', 'battlefield', 'p1');
    const jace = find(s, 'Jace Beleren', 'battlefield');
    const conn = new StateConnection(s);
    const store = new SelectionStore();
    render(
      <PromptSelectionProvider store={store}>
        <PromptBar connection={conn} armDelayMs={0} />
      </PromptSelectionProvider>,
    );
    await click('Attack with all');
    await reactAct(async () => {
      fireEvent.change(screen.getByLabelText('Grizzly Bears #1 attacks'), { target: { value: jace } });
    });
    const targets = store.snapshot().attackTargets;
    expect(targets).toEqual({ [a!]: jace, [b!]: 'p2' });
    const arrows = pendingAttackArrows('p1', s.players.map((p) => ({ id: p.id, hasLost: false })), [a!, b!], targets);
    expect(arrows).toEqual([{ attacker: a, target: jace }, { attacker: b, target: 'p2' }]);
  });
});
