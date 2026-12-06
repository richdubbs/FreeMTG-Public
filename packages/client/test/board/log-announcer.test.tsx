/**
 * The screen-reader announcer of new log lines (board/LogAnnouncer.tsx): what the other players did is said, the bookkeeping is not, a change says a
 * handful of lines at most, and a new viewer starts afresh.
 */
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { viewFor, type GameState, type LogEntry } from '@openmtg/engine';
import { LogAnnouncer, MAX_SPOKEN, announcementOf, spokenLogLines } from '../../src/board/LogAnnouncer';
import { castAuto, pass, scenario } from '../../../engine/test/m3/scenario';

afterEach(() => {
  document.body.innerHTML = '';
});

const live = () => document.querySelector('.log-announcer')!;

/** Alice's Shock at Bob, cast and resolved. */
function shockBob(s: GameState): GameState {
  s = castAuto(s, 'Shock', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }] });
  for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}

describe('new log lines are read to a screen reader', () => {
  it("the other player's spell and the life it cost are said; taps, payments, passes and the damage line are not", () => {
    const before = scenario(['Shock', 'Mountain'], { p1: { hand: ['Shock'], battlefield: ['Mountain'] } });
    const after = shockBob(before);
    const { rerender } = render(<LogAnnouncer view={viewFor(before, 'p2')} />);
    expect(live().getAttribute('aria-live')).toBe('polite');
    expect(live().textContent).toBe('');
    rerender(<LogAnnouncer view={viewFor(after, 'p2')} />);
    const said = live().textContent ?? '';
    expect(said).toMatch(/Alice casts Shock/);
    expect(said).toMatch(/Bob loses 2 life/);
    expect(said).not.toMatch(/passes|taps Mountain|pays|deals 2 damage to Bob\./);
    expect(said).not.toMatch(/[{}]/);
  });

  it('nothing is said of the past when the view first appears or another player takes the seat (hot-seat)', () => {
    const before = scenario(['Shock', 'Mountain'], { p1: { hand: ['Shock'], battlefield: ['Mountain'] } });
    const after = shockBob(before);
    const { rerender } = render(<LogAnnouncer view={viewFor(after, 'p2')} />);
    expect(live().textContent).toBe('');
    rerender(<LogAnnouncer view={viewFor(after, 'p1')} />);
    expect(live().textContent).toBe('');
  });

  it('one change says a handful of lines, then how many more the log holds; mana symbols by name', () => {
    const v = viewFor(scenario(['Mountain'], {}), 'p2');
    const entries: LogEntry[] = Array.from({ length: MAX_SPOKEN + 2 }, (_, i) => ({ seq: 1000 + i, turn: 1, text: `Alice gains ${i + 1} life.` }));
    expect(announcementOf(spokenLogLines(v, entries))).toMatch(new RegExp(`Alice gains ${MAX_SPOKEN} life\\. And 2 more lines in the log\\.$`));
    expect(spokenLogLines(v, [{ seq: 1, turn: 1, text: 'Alice adds {G}.' }])).toEqual(['Alice adds one green mana.']);
  });
});
