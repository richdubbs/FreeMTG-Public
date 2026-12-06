import { describe, expect, it } from 'vitest';
import { confirmLeave, LEAVE_QUESTION } from '../src/leave';

describe('closing the window while a game is in progress', () => {
  it('asks, and Leave lets the window close (the page cancelled its unload)', () => {
    let prevented = 0;
    let asked = 0;
    const left = confirmLeave({ preventDefault: () => prevented++ }, (o) => {
      asked++;
      expect(o.message).toBe('Leave this game?');
      return 0;
    });
    expect([left, asked, prevented]).toEqual([true, 1, 1]);
  });

  it('Stay (or closing the question) keeps the window open', () => {
    let prevented = 0;
    expect(confirmLeave({ preventDefault: () => prevented++ }, () => LEAVE_QUESTION.cancelId ?? 1)).toBe(false);
    expect(prevented).toBe(0);
  });

  it('says the game is kept as a replay', () => {
    expect(LEAVE_QUESTION.detail).toMatch(/kept as a replay/);
    expect(LEAVE_QUESTION.detail).not.toMatch(/not saved/);
  });
});
