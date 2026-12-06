/**
 * Floating mana (CR 106.4, 500.5, 106.6): the priority prompt says the viewer's unspent mana and whether it empties as this step ends or stays
 * ("until end of turn, you don't lose this mana"), and the board's mana pool says a unit's spending restriction in words, not only with an asterisk.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { GameView, ManaUnit } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { ManaPool } from '../../src/board/ManaPool';
import { floatingManaLine } from '../../src/prompts/PriorityPrompt';
import { ALICE, editable, playGame } from './fixtures';

const game = playGame(2);

function withPool(units: ManaUnit[]): GameView {
  const c = game.captured.find((x) => x.view.viewer === ALICE && x.view.turn.activePlayer === ALICE && x.view.turn.step === 'main1')!;
  const v = editable(c.view);
  v.players = v.players.map((p) => (p.id === ALICE ? { ...p, manaPool: units } : p));
  return v;
}

describe('floating mana', () => {
  it('CR 500.5: the prompt names the unspent mana and says it empties when this step ends', () => {
    expect(floatingManaLine(withPool([]), ALICE)).toBeNull();
    expect(floatingManaLine(withPool([{ type: 'G' }, { type: 'R' }]), ALICE)).toBe('Unspent mana: {G}{R}. It empties when this step ends.');
  });
  it('mana kept until end of turn is said to stay', () => {
    expect(floatingManaLine(withPool([{ type: 'R', keep: 'endOfTurn' }, { type: 'G' }]), ALICE)).toBe('Unspent mana: {R}{G}. {G} empties when this step ends; {R} stays.');
    expect(floatingManaLine(withPool([{ type: 'R', keep: 'endOfTurn' }]), ALICE)).toBe('Unspent mana: {R}. It stays as this step ends.');
    // a loop's endless mana (Devoted Druid with Vizier of Remedies): a long run of one type is counted, not written out symbol by symbol
    expect(floatingManaLine(withPool([...Array.from({ length: 42 }, () => ({ type: 'G' as const })), { type: 'W' }]), ALICE)).toBe('Unspent mana: {G}×42{W}. It empties when this step ends.');
  });
  it('CR 106.6: a restricted unit says its restriction in its accessible name and, on screen, in the pool note', () => {
    const units: ManaUnit[] = [{ type: 'G', restriction: { spells: { multicolored: true } } as ManaUnit['restriction'] }, { type: 'G' }];
    const v = withPool(units);
    render(<ManaPool pool={units} ownerName="Alice" view={v} owner={ALICE} />);
    const unit = screen.getByRole('listitem');
    expect(unit.getAttribute('aria-label')).toBe('2 green mana, 1 with a spending restriction: This mana can be spent only in a restricted way.');
    expect(unit.hasAttribute('title')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: "What Alice's mana pool holds" }));
    expect(screen.getByRole('note').textContent).toContain('1 {G}: This mana can be spent only in a restricted way.');
  });
});
