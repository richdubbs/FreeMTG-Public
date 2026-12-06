/**
 * The "Since your last turn" notice (game/RoundSummaryNotice.tsx): in a game of three or more players, at the start of your turn, what each other
 * player cast and how many creatures attacked you on their turn, read from the log (CR 601.2, 508.1).
 */
import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { GameView, LogEntry } from '@openmtg/engine';
import { RoundSummaryNotice, roundSummaryLines } from '../../src/game/RoundSummaryNotice';

afterEach(() => {
  document.body.innerHTML = '';
});

let seq = 0;
const line = (turn: number, text: string, level: LogEntry['level'] = 'action'): LogEntry => ({ seq: seq++, turn, text, level });
const LOG: LogEntry[] = [
  line(4, 'Turn 4: Ann.', 'info'),
  line(4, 'Ann casts Shock targeting Bob.'),
  line(5, 'Turn 5: Bob.', 'info'),
  line(5, 'Bob casts Toxic Deluge with X = 3.'),
  line(5, 'Bob casts Llanowar Elves.'),
  line(5, 'Bob attacks with Ghalta (Ann), Bears (Cid).'),
  line(6, 'Turn 6: Cid.', 'info'),
  line(6, 'Cid attacks with Bears (Ann), Wolf (Ann).'),
  line(7, 'Turn 7: Ann.', 'info'),
];
function view(over: Partial<GameView> = {}): GameView {
  return {
    viewer: 'p1',
    players: [{ id: 'p1', name: 'Ann' }, { id: 'p2', name: 'Bob' }, { id: 'p3', name: 'Cid' }],
    turn: { number: 7, activePlayer: 'p1', step: 'main1' },
    log: LOG,
    result: null,
    ...over,
  } as unknown as GameView;
}

describe('Since your last turn (3+ players)', () => {
  it('one line per other player turn: spells cast and attackers aimed at you', () => {
    expect(roundSummaryLines(view())).toEqual([
      'Bob: cast Toxic Deluge with X = 3, Llanowar Elves; attacked you with 1 creature.',
      'Cid: cast nothing; attacked you with 2 creatures.',
    ]);
    render(<RoundSummaryNotice view={view()} />);
    expect(screen.getByRole('status', { name: 'Since your last turn' }).textContent).toMatch(/Bob: cast Toxic Deluge/);
  });

  it('a goaded attacker aimed at you counts too ("(Ann, goaded by Cid)", CR 701.15b)', () => {
    const log = [line(5, 'Turn 5: Bob.', 'info'), line(5, 'Bob attacks with Bears (Ann, goaded by Cid), Wolf (Ann).'), line(6, 'Turn 6: Cid.', 'info'), line(7, 'Turn 7: Ann.', 'info')];
    expect(roundSummaryLines(view({ log: [line(4, 'Turn 4: Ann.', 'info'), ...log] }))).toEqual(['Bob: cast nothing; attacked you with 2 creatures.', 'Cid: cast nothing.']);
  });

  it('the engine\'s attack line "(attacking Ann)" counts as well (CR 508.1)', () => {
    const log = [line(5, 'Turn 5: Bob.', 'info'), line(5, 'Bob attacks with Bears (attacking Ann, goaded by Cid), Wolf (attacking Ann), Bat (attacking Cid).'), line(6, 'Turn 6: Cid.', 'info'), line(7, 'Turn 7: Ann.', 'info')];
    expect(roundSummaryLines(view({ log: [line(4, 'Turn 4: Ann.', 'info'), ...log] }))).toEqual(['Bob: cast nothing; attacked you with 2 creatures.', 'Cid: cast nothing.']);
  });

  it('only at the start of your own turn, not in a two-player game, not on your first turn, not for a spectator', () => {
    expect(roundSummaryLines(view({ turn: { number: 7, activePlayer: 'p1', step: 'main2' } as GameView['turn'] }))).toEqual([]);
    expect(roundSummaryLines(view({ turn: { number: 6, activePlayer: 'p3', step: 'main1' } as GameView['turn'] }))).toEqual([]);
    expect(roundSummaryLines(view({ players: view().players.slice(0, 2) }))).toEqual([]);
    expect(roundSummaryLines(view({ log: LOG.slice(2) }))).toEqual([]);
    expect(roundSummaryLines(view({ viewer: null }))).toEqual([]);
  });

  it('a wide attack logged with counts ("3 × Spirit Token (Ann)") counts every attacker', () => {
    const log = [...LOG.slice(0, 6), line(6, 'Turn 6: Cid.', 'info'), line(6, 'Cid attacks with 3 × Spirit Token (Ann), Wolf (Ann), 2 × Bears (Bob).'), line(7, 'Turn 7: Ann.', 'info')];
    expect(roundSummaryLines(view({ log }))[1]).toBe('Cid: cast nothing; attacked you with 4 creatures.');
  });
});
