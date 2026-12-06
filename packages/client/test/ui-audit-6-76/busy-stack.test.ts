/**
 * A busy stack (twelve Impact Tremors triggers from Secure the Wastes, storm copies of Grapeshot), seen live at 1366x768 and on a phone: the name of a
 * stack entry beside its "Top" and "Copy" tags was cut to "Gra…" / "Impact Trem…", and the hot-seat "while you were away" notice listed the same
 * "puts Impact Tremors's triggered ability on the stack" line six times, pushing the question and the buttons out of sight on a phone.
 */
import type { GameView } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { awayLines } from '../../src/game/AwayNotice';
import { cssRules } from '../board/css';

const rule = (selector: string) => Object.assign({}, ...cssRules().filter((r) => r.media === undefined && r.selectors.includes(selector)).map((r) => r.decls)) as Record<string, string>;

describe('busy stack: the stack list', () => {
  it('a stack entry name wraps instead of being cut short beside its tags', () => {
    expect(rule('.stack-head')).toMatchObject({ 'flex-wrap': 'wrap' });
    expect(rule('.stack-head .stack-name')).toMatchObject({ 'white-space': 'normal' });
  });
});

describe('busy stack: while you were away', () => {
  const line = (seq: number, text: string) => ({ seq, turn: 9, text, level: 'action' as const });
  const players = [
    { id: 'p1', name: 'Alice' },
    { id: 'p2', name: 'Bob' },
  ];
  const trigger = "Alice puts Impact Tremors's triggered ability on the stack.";

  it('twelve identical trigger lines are told once with their count', () => {
    const log = [line(1, 'Alice casts Secure the Wastes with X = 4.'), ...Array.from({ length: 12 }, (_, i) => line(2 + i, trigger))];
    const view = { log, viewer: 'p2', result: null, players } as unknown as GameView;
    expect(awayLines(view, { player: 'p2', from: 0, to: 13 })).toEqual({ lines: ['Alice casts Secure the Wastes with X = 4.', `${trigger} (12 times)`], more: 0 });
  });

  it('only lines in a row are merged, and what does not fit is still counted line by line', () => {
    const log = [
      ...Array.from({ length: 3 }, (_, i) => line(1 + i, trigger)),
      ...Array.from({ length: 6 }, (_, i) => line(4 + i, `Alice casts Spell ${i}.`)),
      line(10, trigger),
    ];
    const view = { log, viewer: 'p2', result: null, players } as unknown as GameView;
    const r = awayLines(view, { player: 'p2', from: 0, to: 10 });
    expect(r.lines).toEqual(['Alice casts Spell 1.', 'Alice casts Spell 2.', 'Alice casts Spell 3.', 'Alice casts Spell 4.', 'Alice casts Spell 5.', trigger]);
    expect(r.more).toBe(4); // the three triggers and Spell 0
  });
});
