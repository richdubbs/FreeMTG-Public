/**
 * What resolves next: on a phone and on a tablet held upright the rail sits under the table with the prompt first, and the stack list started with the
 * oldest entry, so the one that resolves next was the last row, below the screen's edge; it was tagged only "Top", and what "top" means was said only in
 * hover text. The list now starts with the next to resolve there, the tag reads "Resolves next" everywhere, and a visible line says what the top is.
 */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { TOP_BADGE } from '../../src/board/StackPanel';
import { cssRules } from '../board/css';
import { ALICE, playGame } from '../board/fixtures';
import { inStack, stackDetails } from '../board/stack-zoom';

const PHONE = '@media (max-width: 700px) and (min-height: 501px), (max-width: 1024px) and (orientation: portrait)';
const SIDEWAYS = '@media (max-height: 500px)';
const listDir = (media?: string) =>
  cssRules()
    .filter((r) => r.media === media && r.selectors.includes('.stack-list') && r.decls['flex-direction'] !== undefined)
    .map((r) => r.decls['flex-direction'])
    .at(-1);

describe('stack order: the next to resolve is where the eye starts', () => {
  it('beside the table (laptop) the list keeps the next to resolve at its bottom, just above the prompt', () => {
    expect(listDir()).toBe('column-reverse');
  });

  it('under the table (phone, tablet upright) and on a phone held sideways, where the prompt comes first, the list starts with the next to resolve', () => {
    expect(listDir(PHONE)).toBe('column');
    expect(listDir(SIDEWAYS)).toBe('column');
  });
});

describe('stack order: the words', () => {
  const game = playGame(6, undefined, (s) => s.zones.stack.length > 0);
  const k = game.kept.find((x) => x.view.viewer === ALICE)!;

  it('the top of the stack is tagged "Resolves next" in its details, and only it', () => {
    render(<GameBoard view={k.view} cardsMayOverlap />);
    const all = stackDetails();
    expect(all.length).toBeGreaterThan(0);
    expect(all[0]!.dataset.stackId).toBe(k.view.zones.stack.at(-1));
    expect(all[0]!.querySelector('.badge-top')?.textContent).toBe(TOP_BADGE);
    expect(TOP_BADGE).toBe('Resolves next');
    expect(inStack('.badge-top')).toHaveLength(1);
  });

  it('once the game is over (a spell won it as it resolved, CR 104.1) nothing is tagged "Resolves next"', () => {
    render(<GameBoard view={{ ...k.view, result: { winner: ALICE, reason: 'Alice wins the game.' } }} cardsMayOverlap />);
    expect(inStack('.badge-top')).toHaveLength(0);
  });
});

describe('stack order: room for the order line', () => {
  it('beside the table the panel keeps room for the order line on top of the whole top card, so its "Resolves next" tag is never scrolled away', () => {
    const last = cssRules().filter((r) => r.media === undefined && r.selectors.includes('.stack-panel:not(.is-empty)') && r.decls['min-height'] !== undefined).at(-1);
    expect(last?.decls['min-height']).toBe('min(100%, calc(var(--stack-cw) * var(--ratio) + 52px + 36px))');
  });
});
