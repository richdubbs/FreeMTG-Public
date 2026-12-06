/**
 * A wide board in one line: the player panel counts the creatures of each kind with their size after anthems ("6 Grizzly Bears 3/3 · 3 Llanowar Elves 2/2
 * · 1 other"), for both players, from eight creatures on; a crowded row scrolls and shortens names, so it can't be counted by eye.
 */
import { render } from '@testing-library/react';
import { viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { creatureKindsLine } from '../../src/board/creatureKinds';
import { scenario } from '../prompts/harness';

const wide = (bears: number) =>
  scenario(['Grizzly Bears', 'Llanowar Elves', 'Shivan Dragon', 'Glorious Anthem'], {
    p1: { battlefield: [...Array(bears).fill('Grizzly Bears'), 'Llanowar Elves', 'Llanowar Elves', 'Llanowar Elves', 'Shivan Dragon', 'Glorious Anthem'] },
  });

describe('creatures by kind on the player panel', () => {
  it('ten creatures under Glorious Anthem: counts and sizes, the same for both players', () => {
    const s = wide(6);
    const line = '6 Grizzly Bears 3/3 · 3 Llanowar Elves 2/2 · 1 other';
    expect(creatureKindsLine(viewFor(s, 'p1'), 'p1')).toBe(line);
    expect(creatureKindsLine(viewFor(s, 'p2'), 'p1')).toBe(line);
    const { container } = render(<GameBoard view={viewFor(s, 'p2')} />);
    const stat = container.querySelector('section.player-panel[data-player-id="p1"] .stat-creature-kinds');
    expect(stat).toBeNull();
  });
  it('fewer than eight creatures: no line', () => {
    expect(creatureKindsLine(viewFor(wide(3), 'p1'), 'p1')).toBeNull();
  });
});
