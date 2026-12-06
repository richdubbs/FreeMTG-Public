/**
 * CR 903.3, 108.4: a commander another player controls (Treachery, Hostage Taker, Act of Treason) is still its owner's commander; its owner's command zone
 * panel says who controls it instead of a plain "On the battlefield".
 */
import { cleanup, render, screen, within } from '@testing-library/react';
import type { GameState } from '@openmtg/engine';
import { afterEach, describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { commanderInfos, commanderStripLine, commanderWhere } from '../../src/board/commander';
import { commanderId, commanderState, view } from '../m11/fixtures';

afterEach(cleanup);

function stolen(by = 'p2'): GameState {
  const s = commanderState();
  const id = commanderId(s, 'Test Titania');
  s.zones.command = s.zones.command.filter((x) => x !== id);
  s.zones.battlefield.push(id);
  const o = s.objects[id]!;
  o.zone = 'battlefield';
  o.controller = by;
  return s;
}
const player = (s: GameState, id: string) => s.players.find((p) => p.id === id)!;

describe('a commander under another player\'s control: its owner\'s panel names the controller', () => {
  it('the owner reads "Controlled by Bob"; Bob reads "Controlled by you"', () => {
    const s = stolen();
    render(<GameBoard view={view(s, 'p1')} />);
    const alice = within(screen.getByRole('group', { name: "Alice's command zone" }));
    expect(alice.getByRole('group', { name: 'Test Titania: Controlled by Bob' })).toBeTruthy();
    const name = (id: string) => player(s, id).name;
    const [mine] = commanderInfos(view(s, 'p2'), player(s, 'p1'));
    expect(commanderWhere(mine!, 'p2', name)).toBe('Controlled by you');
    expect(commanderStripLine(mine!, 'p2', name)).toBe('Test Titania: Controlled by you, tax 0');
  });

  it('under its owner\'s control it is still "On the battlefield"', () => {
    const s = stolen('p1');
    const [mine] = commanderInfos(view(s, 'p1'), player(s, 'p1'));
    expect(commanderWhere(mine!, 'p1', (id) => player(s, id).name)).toBe('On the battlefield');
  });
});
