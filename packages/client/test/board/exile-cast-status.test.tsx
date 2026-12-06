/**
 * A card in exile that may be cast from there later says why and when (board/CardSlot.tsx, cards/objectStatus.ts#exileStatusLines): foretold (CR 702.143a),
 * plotted (CR 702.170d), on an adventure (CR 716.3d), warped (CR 702.185a), airbent (CR 701.65a). An exiled card with none of these says none of it.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { ALICE, editable, playGame } from './fixtures';

const game = playGame(4);

function exiled(chosen: Record<string, unknown> | undefined) {
  const c = game.captured.filter((x) => x.view.viewer === ALICE && x.view.pending?.kind === 'priority' && x.view.zones.hand[ALICE]!.length > 0).pop()!;
  const v = editable(c.view);
  const id = v.zones.hand[ALICE]![0]!;
  v.zones.hand[ALICE] = v.zones.hand[ALICE]!.filter((x) => x !== id);
  v.zones.exile = [...v.zones.exile, id];
  v.objects[id] = { ...v.objects[id]!, zone: 'exile', ...(chosen ? { chosen } : {}) } as typeof v.objects[string];
  render(<GameBoard view={v} />);
  fireEvent.click(screen.getAllByRole('button', { name: /exile/i }).find((b) => !/^Bob/.test(b.getAttribute('aria-label') ?? ''))!);
  return screen.getByRole('dialog').textContent ?? '';
}

describe('why an exiled card may be cast later', () => {
  it('plotted: free, as a sorcery, on a later turn', () => {
    expect(exiled({ plotted: 99 })).toContain('Plotted: cast it free, as a sorcery, on a later turn');
  });
  it('foretold: for its foretell cost', () => {
    expect(exiled({ foretold: 99 })).toMatch(/Foretold: cast it for .+ on a later turn/);
  });
  it('on an adventure: the player who cast the Adventure may cast the creature', () => {
    expect(exiled({ onAdventure: true, adventurer: ALICE })).toContain('On an adventure: you may cast the creature');
  });
  it('warped: from the turn after it was exiled', () => {
    expect(exiled({ warped: 1 })).toContain('Warped: its owner may cast it now or later');
  });
  it('airbent: for {2}', () => {
    expect(exiled({ airbent: true })).toContain('Airbent: its owner may cast it for {2}');
  });
  it('a plain exiled card says none of it', () => {
    expect(exiled(undefined)).not.toMatch(/Plotted|Foretold|adventure|Warped|Airbent/);
  });
});
