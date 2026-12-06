/**
 * Every player's hand, library, graveyard and exile counts (CR 401.3, 402, 404, 406) in every table layout, the viewer's own included, following the game
 * state as cards move; and a seat that left the game says so where its counts are.
 */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { GameState, PlayerId } from '@openmtg/engine';
import { GameBoard } from '../../src/board';
import { tableState, viewOf, withLeft } from '../m12-board/fixtures';

type Counts = { hand: number; library: number; graveyard: number; exile: number };

/** Moves the top cards of `player`'s library: `hand` to the hand, `gy` to the graveyard, `ex` to exile. */
function moveCards(s: GameState, player: PlayerId, hand: number, gy: number, ex: number): GameState {
  const t = structuredClone(s);
  const lib = t.zones.library[player]!;
  const take = (n: number, zone: 'hand' | 'graveyard' | 'exile') => {
    for (const oid of lib.splice(0, n)) {
      t.objects[oid]!.zone = zone;
      if (zone === 'exile') t.zones.exile.push(oid);
      else (t.zones[zone][player] ??= []).push(oid);
    }
  };
  take(hand, 'hand');
  take(gy, 'graveyard');
  take(ex, 'exile');
  return t;
}

function expected(s: GameState, player: PlayerId): Counts {
  return {
    hand: s.zones.hand[player]?.length ?? 0,
    library: s.zones.library[player]?.length ?? 0,
    graveyard: s.zones.graveyard[player]?.length ?? 0,
    exile: s.zones.exile.filter((o) => s.objects[o]!.owner === player).length,
  };
}

/** The counts the full piles show for `player` (two-player board, seats, the focused opponent, the viewer's own HUD). */
function pileCounts(root: Element, player: PlayerId): Counts {
  const piles = root.querySelector(`.piles[data-player-id="${player}"]`);
  expect(piles, `piles of ${player}`).not.toBeNull();
  const n = (sel: string) => Number(piles!.querySelector(`${sel} .count`)!.textContent);
  return { hand: n('.pile-hand-count'), library: n('.pile-library'), graveyard: n('.pile-graveyard'), exile: n('.pile-exile') };
}

/** The counts an unfocused opponent's strip shows. */
function stripCounts(root: Element, player: PlayerId): Counts {
  const strip = root.querySelector(`.opponent-strip[data-player-id="${player}"] .strip-counts`);
  expect(strip, `strip of ${player}`).not.toBeNull();
  const text = strip!.textContent ?? '';
  const n = (word: string) => {
    const m = new RegExp(`${word} (\\d+)`).exec(text);
    expect(m, `"${word} N" on ${player}'s strip: ${text}`).not.toBeNull();
    return Number(m![1]);
  };
  return { hand: n('Hand'), library: n('Lib'), graveyard: n('GY'), exile: n('Exile') };
}

function shown(root: Element, player: PlayerId): Counts {
  return root.querySelector(`.opponent-strip[data-player-id="${player}"]`) ? stripCounts(root, player) : pileCounts(root, player);
}

describe('hand, library, graveyard and exile counts in every layout', () => {
  const cases = [
    { players: 2, layout: 'shared' as const },
    { players: 4, layout: 'shared' as const },
    { players: 4, layout: 'acrossTop' as const },
    { players: 4, layout: 'focused' as const },
  ];
  for (const { players, layout } of cases) {
    it(`${players} players, ${layout}: every player's four counts, the viewer's own too, and they follow cards being drawn, discarded and exiled`, () => {
      let s = tableState(players);
      const ids = s.players.map((p) => p.id);
      ids.forEach((p, i) => (s = moveCards(s, p, 2 + i, i, 1)));
      const { container, rerender } = render(<GameBoard view={viewOf(s, 'p1')} tableLayout={layout} />);
      for (const p of ids) expect(shown(container, p)).toEqual(expected(s, p));
      // a draw, a discard and an exile for everybody: the numbers change on the next view
      ids.forEach((p) => (s = moveCards(s, p, 1, 1, 1)));
      rerender(<GameBoard view={viewOf(s, 'p1')} tableLayout={layout} />);
      for (const p of ids) expect(shown(container, p)).toEqual(expected(s, p));
    });
  }

  it('the focused layout has a strip for each unfocused opponent, and the strip counts exile like the piles', () => {
    let s = tableState(4);
    s = moveCards(s, 'p3', 0, 0, 3);
    const { container } = render(<GameBoard view={viewOf(s, 'p1')} tableLayout="focused" />);
    expect(container.querySelector('.opponent-strip[data-player-id="p3"]')).not.toBeNull();
    expect(stripCounts(container, 'p3').exile).toBe(3);
  });

  it('a seat that left the game says so beside its counts in every multiplayer layout', () => {
    const s = withLeft(tableState(4), 'p3', 1, 'conceded');
    for (const layout of ['shared', 'acrossTop', 'focused'] as const) {
      const { container, unmount } = render(<GameBoard view={viewOf(s, 'p1')} tableLayout={layout} />);
      const where = container.querySelector(`.opponent-strip[data-player-id="p3"], .seat-plate[data-player-id="p3"], .side-top[data-player-id="p3"]`)!;
      expect(where.textContent, layout).toMatch(/conceded/);
      unmount();
    }
  });
});
