/**
 * The exile viewer says under a card the viewer may play from there for a time (an impulse draw, CR 611.2c) how long it lasts, as the notice above the prompt
 * does: the open viewer covers that notice, and among many exiled cards the playable highlight alone says neither that nor until when.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import type { ExiledPermitTerms } from '@openmtg/engine';
import { describe, expect, it, vi } from 'vitest';
import { GameBoard } from '../../src/board';
import { ALICE, editable, playGame } from '../board/fixtures';

const permitted: { ids: string[]; terms: ExiledPermitTerms } = { ids: [], terms: { verb: 'play', until: 'turn', free: false } };
vi.mock('@openmtg/engine', async (orig) => ({
  ...(await orig<typeof import('@openmtg/engine')>()),
  exiledPermittedFor: () => permitted.ids,
  exiledPermitTerms: () => permitted.terms,
}));

const game = playGame(4);

/** Alice's view with two of her hand cards moved to her exile; the first is the one an effect lets her play. */
function exiledView() {
  const c = game.captured.filter((x) => x.view.viewer === ALICE && x.view.pending?.kind === 'priority' && x.view.zones.hand[ALICE]!.length > 1).pop()!;
  const v = editable(c.view);
  const [id, other] = v.zones.hand[ALICE]! as [string, string];
  v.zones.hand[ALICE] = v.zones.hand[ALICE]!.filter((x) => x !== id && x !== other);
  v.zones.exile = [...v.zones.exile, other, id];
  v.objects[id] = { ...v.objects[id]!, zone: 'exile' };
  v.objects[other] = { ...v.objects[other]!, zone: 'exile' };
  permitted.ids = [id];
  permitted.terms = { verb: 'play', until: 'turn', free: false };
  return { v, id, other };
}

const openExile = () => {
  fireEvent.click(screen.getByRole('button', { name: /^Alice's exile: 2 cards/ }));
  return screen.getByRole('dialog', { name: "Alice's exile" });
};
const lineOf = (dialog: HTMLElement, id: string) => dialog.querySelector(`[data-object-id="${id}"]`)!.closest('.zone-card-wait')?.querySelector('.zone-permit')?.textContent;

describe('cards you may play from exile, in the exile viewer', () => {
  it('"this turn" under the permitted card only', () => {
    const { v, id, other } = exiledView();
    render(<GameBoard view={v} legalActions={[]} />);
    const dialog = openExile();
    expect(lineOf(dialog, id)).toBe('You may play it this turn.');
    expect(lineOf(dialog, other)).toBeUndefined();
    expect(dialog.textContent).toContain('Most recently exiled first.');
  });
  it('"until the end of your next turn" and "without paying its mana cost"', () => {
    const { v, id } = exiledView();
    permitted.terms = { verb: 'cast', until: 'nextTurn', free: true };
    render(<GameBoard view={v} legalActions={[]} />);
    expect(lineOf(openExile(), id)).toBe('You may cast it without paying its mana cost until the end of your next turn.');
  });
  it('nothing when no permission names a card', () => {
    const { v } = exiledView();
    permitted.ids = [];
    render(<GameBoard view={v} legalActions={[]} />);
    expect(openExile().querySelector('.zone-permit')).toBeNull();
  });
});
