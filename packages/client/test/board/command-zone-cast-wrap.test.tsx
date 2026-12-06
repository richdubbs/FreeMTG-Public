/**
 * The command zone's Cast button ("Cast {2}{W} + {4} tax", CommandZone.tsx) once a commander owes tax: it is wider than its slot, and with two
 * commanders side by side (partners, a background) it ran over the other commander's place and tax and under the life disc. It now wraps inside its own
 * slot, in the board's small letters, under every look's button plate (the looks' button rules set a larger size and a single line).
 * jsdom does no layout, so the rules that keep it inside the slot are checked on the cascade.
 */
import { readdirSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { UI_ATTRIBUTE } from '../../src/profiles/profiles';
import { injectCss } from '../css-rules';

const THEME_CSS = readdirSync(path.resolve(__dirname, '../../src/theme'))
  .filter((f) => f.endsWith('.css'))
  .sort()
  .map((f) => `theme/${f}`);
const BOARD_CSS = ['board/board.css', 'board/arena.css', 'board/table/table.css'];

/** Two commanders in the viewer's command zone, the second one owing {4} tax, as CommandZone.tsx draws them. */
function commandZone(): HTMLButtonElement {
  document.body.innerHTML = `
    <div class="game-board"><div class="side-bottom"><div class="seat-cluster">
      <div class="command-zone" role="group">
        <div class="commander-slot is-away" role="group" aria-label="Bruse Tarl, Boorish Herder: Out of sight">
          <span class="command-card"></span>
          <span class="commander-info"><span class="commander-where">Out of sight</span><span class="commander-tax">Tax 4</span></span>
        </div>
        <div class="commander-slot is-home" role="group" aria-label="Ardenn, Intrepid Archaeologist: In the command zone">
          <span class="command-card"></span>
          <span class="commander-info">
            <span class="commander-where">In the command zone</span><span class="commander-tax">Tax 4</span>
            <button type="button" class="commander-cast">Cast <span class="board-mana-cost" role="img" aria-label="{2}{W}"></span> + <span class="board-mana-cost" role="img" aria-label="{4}"></span> tax</button>
          </span>
        </div>
      </div>
    </div></div></div>`;
  return document.querySelector('button.commander-cast')!;
}

let undo: (() => void) | undefined;
afterEach(() => {
  undo?.();
  undo = undefined;
  document.body.innerHTML = '';
  delete document.documentElement.dataset.ui;
});

describe('the command zone Cast button with commander tax stays inside its slot', () => {
  for (const ui of Object.values(UI_ATTRIBUTE)) {
    it(`look "${ui}": wraps, no wider than the slot, the board's small letters`, () => {
      // the app's order: main.tsx loads the looks' sheets, the board's come with GameBoard.tsx
      undo = injectCss(...THEME_CSS, ...BOARD_CSS);
      document.documentElement.dataset.ui = ui;
      const style = getComputedStyle(commandZone());
      expect(style.flexWrap).toBe('wrap');
      expect(style.maxWidth).toBe('100%');
      expect(style.whiteSpace).toBe('normal');
      expect(style.fontSize).toBe('10px');
    });
  }
});
