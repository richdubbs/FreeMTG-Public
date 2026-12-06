/**
 * "Since your last turn" (game/RoundSummaryNotice.tsx) in a game of 3-4 players: a player who lost or conceded during the other players' turns is named
 * with why (the log's "Name loses the game: reason." line, CR 104.3, 800.4a), under the line of the turn it happened in.
 */
import { describe, expect, it } from 'vitest';
import type { GameView, LogEntry } from '@openmtg/engine';
import { roundSummaryLines } from '../../src/game/RoundSummaryNotice';

let seq = 0;
const line = (turn: number, text: string, level: LogEntry['level'] = 'action'): LogEntry => ({ seq: seq++, turn, text, level });
const LOG: LogEntry[] = [
  line(4, 'Turn 4: Ann.', 'info'),
  line(5, 'Turn 5: Bob.', 'info'),
  line(5, 'Bob casts Lava Axe targeting Dee.'),
  line(5, 'Dee loses the game: has 0 or less life.', 'warning'),
  line(5, 'Dee leaves the game: the cards and objects they own leave with them.'),
  line(6, 'Turn 6: Cid.', 'info'),
  line(6, 'Eve loses the game: attempted to draw from an empty library.', 'warning'),
  line(6, 'Cid loses the game: conceded.', 'warning'),
  line(6, 'Fay loses the game: has been dealt 21 combat damage by the commander Zurgo.', 'warning'),
  line(7, 'Turn 7: Ann.', 'info'),
];
const view = {
  viewer: 'p1',
  players: [{ id: 'p1', name: 'Ann' }, { id: 'p2', name: 'Bob' }, { id: 'p3', name: 'Cid' }, { id: 'p4', name: 'Dee' }, { id: 'p5', name: 'Eve' }, { id: 'p6', name: 'Fay' }],
  turn: { number: 7, activePlayer: 'p1', step: 'main1' },
  log: LOG,
  result: null,
} as unknown as GameView;

describe('Since your last turn: players out of the game', () => {
  it('names each player who lost or conceded, and why, after the turn it happened in', () => {
    expect(roundSummaryLines(view)).toEqual([
      'Bob: cast Lava Axe.',
      'Dee has 0 or less life, and is out of the game.',
      'Cid: cast nothing.',
      'Eve attempted to draw from an empty library, and is out of the game.',
      'Cid conceded and is out of the game.',
      'Fay has been dealt 21 combat damage by the commander Zurgo, and is out of the game.',
    ]);
  });
});
