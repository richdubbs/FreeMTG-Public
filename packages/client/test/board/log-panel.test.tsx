/**
 * Reading back through a long game's log: each turn starts with a band, the viewer's own lines and the other players' carry different marks that a legend
 * on the panel explains, a find box narrows the log to the lines that mention a card, turn 0 is named for what it holds, and while the reader is scrolled
 * down into the collapsed list new lines don't push the line being read out of it.
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { GameView, LogEntry } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { COLLAPSED_ENTRIES, logActor, searchLog, turnLabel } from '../../src/board/GameLog';
import { ALICE, BOB, playGame } from './fixtures';

describe('the game log panel in a long game', () => {
  const game = playGame(8);
  const view = [...game.captured].reverse().find((c) => c.view.viewer === ALICE)!.view;
  const name = (id: string) => view.players.find((p) => p.id === id)!.name;

  const openLog = (v: GameView) => {
    const r = render(<GameBoard view={v} />);
    fireEvent.click(screen.getByRole('button', { name: /^Log/ }));
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    return r;
  };

  it('starts each turn with a band and marks whose lines are whose, with a legend that says so', () => {
    const { container } = openLog(view);
    const bands = [...container.querySelectorAll('.log-entry.log-turn-start')];
    expect(bands.length).toBe(view.log.filter((e) => /^Turn \d+: /.test(e.text)).length);
    expect(bands.length).toBeGreaterThanOrEqual(4);
    expect(bands.every((b) => /Turn \d+: /.test(b.textContent ?? ''))).toBe(true);
    // a turn band carries the mark of the player whose turn it is
    const own = bands.find((b) => b.textContent!.includes(`: ${name(ALICE)}.`))!;
    const other = bands.find((b) => b.textContent!.includes(`: ${name(BOB)}.`))!;
    expect(own.classList.contains('log-by-own')).toBe(true);
    expect(other.classList.contains('log-by-other')).toBe(true);
    // a line that begins with a player's name is that player's
    const lines = [...container.querySelectorAll('.log-entry')];
    const alices = lines.filter((l) => l.querySelector('.log-text')!.textContent!.startsWith(`${name(ALICE)} `));
    const bobs = lines.filter((l) => l.querySelector('.log-text')!.textContent!.startsWith(`${name(BOB)} `));
    expect(alices.length).toBeGreaterThan(0);
    expect(bobs.length).toBeGreaterThan(0);
    expect(alices.every((l) => l.classList.contains('log-by-own'))).toBe(true);
    expect(bobs.every((l) => l.classList.contains('log-by-other'))).toBe(true);
    // the marks are explained in words on the panel, not in hover text
    const legend = container.querySelector('.log-legend')!;
    expect(legend.textContent).toMatch(/Your lines/);
    expect(legend.textContent).toMatch(/Other players' lines/);
    expect(legend.textContent).toMatch(/band starts each turn/);
  });

  it('names the player of a line by the longest matching name', () => {
    const v = { ...view, players: [{ ...view.players[0]!, name: 'Player 1' }, { ...view.players[1]!, name: 'Player 10' }] } as GameView;
    expect(logActor(v, 'Player 10 casts Shock.')).toBe(view.players[1]!.id);
    expect(logActor(v, 'Player 1 casts Shock.')).toBe(view.players[0]!.id);
    expect(logActor(v, 'Turn 4: Player 10 (an extra turn).')).toBe(view.players[1]!.id);
    expect(logActor(v, 'Shock deals 2 damage to Player 1.')).toBeNull();
  });

  it('finds the lines that mention a card', () => {
    const { container } = openLog(view);
    const all = container.querySelectorAll('.log-entry').length;
    fireEvent.change(screen.getByLabelText('Find a card or words in the log'), { target: { value: 'forest' } });
    const found = [...container.querySelectorAll('.log-entry')];
    expect(found.length).toBeGreaterThan(0);
    expect(found.length).toBeLessThan(all);
    expect(found.every((l) => /forest/i.test(l.textContent ?? ''))).toBe(true);
    expect(container.querySelector('.log-matches')!.textContent).toBe(`${found.length} lines mention "forest".`);
    fireEvent.change(screen.getByLabelText('Find a card or words in the log'), { target: { value: 'Nothing Like This' } });
    expect(container.querySelectorAll('.log-entry').length).toBe(0);
    expect(container.querySelector('.log-matches')!.textContent).toBe('No line mentions "Nothing Like This".');
    expect(searchLog(view.log, '  ').length).toBe(view.log.length);
  });

  it('names turn 0 for what it holds', () => {
    expect(turnLabel(0)).toBe('Before turn 1');
    expect(turnLabel(7)).toBe('Turn 7');
    const { container } = openLog(view);
    expect([...container.querySelectorAll('.log-filter option')].map((o) => o.textContent)).toContain('Before turn 1');
  });

  it('keeps the line being read in the collapsed list when new lines come in', () => {
    const r = render(<GameBoard view={view} />);
    fireEvent.click(screen.getByRole('button', { name: /^Log/ }));
    const list = r.container.querySelector<HTMLElement>('.log-list')!;
    const seqs = () => [...r.container.querySelectorAll<HTMLElement>('.log-entry')].map((e) => Number(e.dataset.seq));
    expect(seqs().length).toBe(COLLAPSED_ENTRIES);
    const oldest = seqs()[seqs().length - 1]!;
    // the reader scrolls down into the list
    list.scrollTop = 200;
    fireEvent.scroll(list);
    const last = view.log[view.log.length - 1]!;
    const more: LogEntry[] = Array.from({ length: 5 }, (_, i) => ({ seq: last.seq + 1 + i, turn: last.turn, text: `${view.players[1]!.name} passes.` }));
    act(() => r.rerender(<GameBoard view={{ ...view, log: [...view.log, ...more] }} />));
    expect(seqs()).toContain(oldest);
    expect(seqs()[0]).toBe(last.seq + 5);
    // back at the top, the list follows the latest lines again
    const list2 = r.container.querySelector<HTMLElement>('.log-list')!;
    list2.scrollTop = 0;
    fireEvent.scroll(list2);
    expect(seqs().length).toBe(COLLAPSED_ENTRIES);
    expect(seqs()).not.toContain(oldest);
  });
});
