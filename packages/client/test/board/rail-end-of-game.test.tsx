/**
 * End-of-game side rail layout: when `view.result` ends the game (`data-over` on `.game-board`), `.board-side` resets `--rail-prompt-grow` to `1`
 * so a stored `railPromptShare` (`0.2` to `0.8`) never leaves `flex-grow` below `1` and stops `.board-prompt` partway down with empty rail underneath;
 * an empty stack panel, the stop rows for future turns and the vertical split handle also hide so the game-over panel gets the rail's height.
 */
import { render } from '@testing-library/react';
import { viewFor } from '@openmtg/engine';
import { afterEach, describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { SettingsStore, resetSettingsStoreForTests, settingsStore } from '../../src/settings/settings';
import { concede, mpScenario } from '../../../engine/test/m12/rules/helpers';
import { cssOf } from '../css-rules';
import { memoryStorage } from '../game-fixtures';
import { cssRules, type CssRule } from './css';

const BOARD_CSS = cssOf('board/board.css');
const BOARD = cssRules(BOARD_CSS);
const GAME = cssRules(cssOf('game/game.css'));

function decl(rules: CssRule[], selector: string, media?: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of rules) {
    const inMedia = media === undefined ? r.media === undefined : r.media?.includes(media) === true;
    if (inMedia && r.selectors.includes(selector)) Object.assign(out, r.decls);
  }
  return out;
}

afterEach(() => resetSettingsStoreForTests());

describe('end-of-game rail height', () => {
  it('extends .board-prompt to the bottom of .board-side even when railPromptShare is stored under 1', () => {
    resetSettingsStoreForTests(new SettingsStore(memoryStorage()));
    settingsStore().update({ railPromptShare: 0.4 });
    let s = concede(mpScenario({ players: 3 }), 'p2').state;
    s = concede(s, 'p3').state;
    expect(s.result?.winner).toBe('p1');

    const { container } = render(<GameBoard view={viewFor(s, 'p1')} />);
    const board = container.querySelector<HTMLElement>('.game-board')!;
    expect(board.hasAttribute('data-over')).toBe(true);
    expect(board.style.getPropertyValue('--rail-prompt-grow')).toBe('0.4');

    expect(decl(BOARD, '.board-prompt').flex).toBe('1 1 0');

    // Phone rails keep flex: none on .board-prompt so the rail scrolls as one under the table.
    expect(decl(BOARD, '.board-side > .board-prompt', '(max-height: 500px)').flex).toBe('none');
  });

  it('gives empty stack and stop-light height in .board-side to the game-over panel and stretches the prompt slot', () => {
    expect(decl(BOARD, '.game-board[data-over] .stack-panel.is-empty').display).toBe('none');
    expect(decl(BOARD, '.game-board[data-over] .phase-bar .full-control').display).toBe('none');
    expect(decl(BOARD, '.game-board[data-over] .rail-resize-y').display).toBe('none');
    expect(BOARD_CSS).toMatch(/\.game-board\[data-over\] \.phase-bar > :is\(\.stop-row, \.stop-caption\)/);
    expect(decl(BOARD, '.game-board[data-over] .board-side > .phase-bar > .stop-row', '(max-width: 28rem)').display).toBe('none');

    const slot = decl(GAME, '.game-prompt-slot:has(> .game-over)');
    expect(slot.flex).toBe('none');
    expect(slot['min-height']).toBe('100%');
    expect(decl(GAME, '.game-prompt-slot:has(> .game-over) > .game-notices').order).toBe('2');
  });
});
