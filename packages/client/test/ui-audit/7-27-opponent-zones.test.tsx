/**
 * An unfocused opponent's strip (focused layout) names each of that player's commanders with its place and tax (CR 903.6, 903.8), which the other
 * layouts show in the command zone panel; a commander in a hidden zone is only "out of sight" (CR 400.2).
 */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GameSession, commanderOptions, viewFor, type GameState } from '@openmtg/engine';
import { GameBoard } from '../../src/board';
import { BEAR, FOREST, KRAUM, TITANIA, TYMNA } from '../m11/fixtures';

function fourPlayerCommander(): GameState {
  const deck = [...Array<string>(20).fill(FOREST.id), ...Array<string>(20).fill(BEAR.id)];
  const s = new GameSession({
    seed: '7-27-strip',
    players: [
      { id: 'p1', name: 'Alice', deck, commanders: [TITANIA.id] },
      { id: 'p2', name: 'Bob', deck, commanders: [TITANIA.id] },
      { id: 'p3', name: 'Carol', deck, commanders: [KRAUM.id, TYMNA.id] },
      { id: 'p4', name: 'Dan', deck, commanders: [TITANIA.id] },
    ],
    defs: [FOREST, BEAR, TITANIA, KRAUM, TYMNA],
    options: { skipMulligans: true, startingPlayer: 'p1', commander: commanderOptions('commander'), multiplayer: { variant: 'freeForAll', attack: 'multiple' } },
  }).state;
  return structuredClone(s) as GameState;
}

const stripText = (root: Element, id: string) => root.querySelector(`.opponent-strip[data-player-id="${id}"] .strip-counts`)?.textContent ?? '';

describe('commanders on an unfocused opponent strip', () => {
  it('each commander with where it is and its tax, partners each on their own line', () => {
    const s = fourPlayerCommander();
    s.players.find((p) => p.id === 'p3')!.commanders![0]!.casts = 2;
    const { container } = render(<GameBoard view={viewFor(s, 'p1')} tableLayout="focused" />);
    // the next player (Bob) is the focused one; Carol and Dan are strips
    expect([...container.querySelectorAll('.opponent-strip')].map((e) => e.getAttribute('data-player-id'))).toEqual(['p3', 'p4']);
    const carol = [...container.querySelectorAll('.opponent-strip[data-player-id="p3"] .strip-commander')].map((e) => e.textContent);
    expect(carol).toEqual(['Test Kraum: In the command zone, tax 4', 'Test Tymna: In the command zone, tax 0']);
    expect(stripText(container, 'p4')).toContain('Test Titania: In the command zone, tax 0');
  });

  it('a commander in its owner\'s hand is "In a hand" for the others, never a card shown', () => {
    const s = fourPlayerCommander();
    const oid = s.zones.command.find((o) => s.objects[o]!.owner === 'p3' && s.objects[o]!.defId === KRAUM.id)!;
    s.zones.command = s.zones.command.filter((o) => o !== oid);
    s.objects[oid]!.zone = 'hand';
    s.zones.hand.p3!.push(oid);
    const { container } = render(<GameBoard view={viewFor(s, 'p1')} tableLayout="focused" />);
    const text = stripText(container, 'p3');
    expect(text).toContain('Test Kraum: Out of sight, tax 0');
    expect(text).toContain('Test Tymna: In the command zone, tax 0');
  });

  it('no commander line outside a Commander game', async () => {
    const { tableState, viewOf } = await import('../m12-board/fixtures');
    const { container } = render(<GameBoard view={viewOf(tableState(4), 'p1')} tableLayout="focused" />);
    expect(container.querySelectorAll('.strip-commander').length).toBe(0);
    expect(container.querySelectorAll('.opponent-strip').length).toBe(2);
  });
});
