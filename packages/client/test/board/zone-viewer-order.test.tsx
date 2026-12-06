/** The graveyard viewer says which end of the list is the top card (CR 404.1: a graveyard is kept in order). */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { renderBoardCard, useBoardArtist } from '../../src/game/boardCards';
import { ALICE, editable, playGame } from './fixtures';

const game = playGame();

function view(cards: number) {
  const c = game.captured.find((x) => x.turn === 5 && x.step === 'main1' && x.view.viewer === ALICE);
  if (!c) throw new Error('no capture at 5:main1');
  const v = editable(c.view);
  const moved = v.zones.hand[ALICE]!.slice(0, cards);
  v.zones.hand[ALICE] = v.zones.hand[ALICE]!.filter((id) => !moved.includes(id));
  v.zones.graveyard[ALICE] = [...moved];
  for (const id of moved) v.objects[id] = { ...v.objects[id]!, zone: 'graveyard' };
  return v;
}

describe('graveyard viewer order', () => {
  it('a graveyard of two cards or more says the top card comes first', () => {
    render(<GameBoard view={view(2)} renderCard={renderBoardCard} useArtist={useBoardArtist} />);
    fireEvent.click(screen.getByRole('button', { name: /^Alice's graveyard/ }));
    const dialog = screen.getByRole('dialog', { name: "Alice's graveyard" });
    expect(within(dialog).getByText('Top card first.')).toBeTruthy();
  });

  it('one card needs no order line', () => {
    render(<GameBoard view={view(1)} renderCard={renderBoardCard} useArtist={useBoardArtist} />);
    fireEvent.click(screen.getByRole('button', { name: /^Alice's graveyard/ }));
    const dialog = screen.getByRole('dialog', { name: "Alice's graveyard" });
    expect(within(dialog).queryByText('Top card first.')).toBeNull();
  });
});

describe('exile viewer counters', () => {
  it('a suspended card in exile shows its time counters (CR 122.1, 702.62a)', () => {
    const v = view(1);
    const id = v.zones.graveyard[ALICE]![0]!;
    v.zones.graveyard[ALICE] = [];
    v.zones.exile = [...(v.zones.exile ?? []), id];
    v.objects[id] = { ...v.objects[id]!, zone: 'exile', counters: { time: 3 } };
    render(<GameBoard view={v} renderCard={renderBoardCard} useArtist={useBoardArtist} />);
    fireEvent.click(screen.getByRole('button', { name: /^Alice's exile/ }));
    const dialog = screen.getByRole('dialog', { name: "Alice's exile" });
    const counter = dialog.querySelector<HTMLElement>('.card-counter[data-counter="time"]');
    expect(counter?.textContent).toContain('3');
  });
});
