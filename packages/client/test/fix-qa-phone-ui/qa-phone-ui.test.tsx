/**
 * Screen layout at phone, tablet and desktop sizes (the browser app): the action buttons on a phone, the attack and block marks under a narrow card, the
 * question's room while attackers or blockers are declared, the game-over card, the log at phone width, the row of lands and other permanents, counter
 * badges in a crowded row, the LCARS frame in a game, the 130% text size on a phone, the Phyrexian life choices and the damage stage on a phone.
 * jsdom does no layout: the layout rules are checked on the stylesheets and the markup; the layout itself was measured in Chromium at 390 x 664
 * (iPhone 13, touch), 360 x 640, 390 x 844, 844 x 390, 768 x 1024, 1280 x 720, 1366 x 768 and 1920 x 1080.
 */
import { render, screen } from '@testing-library/react';
import type { GameState } from '@openmtg/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameBoard } from '../../src/board';
import { PHONE_ACTIONS_QUERY } from '../../src/board/GameBoard';
import { MarkerStrip, promptMark } from '../../src/board/Markers';
import { useGameView } from '../../src/connection/useGame';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { cssRules, type CssRule } from '../board/css';
import { cssOf } from '../css-rules';
import { scenario, StateConnection } from '../prompts/harness';

const BOARD = cssRules(cssOf('board/board.css'));
const PROMPTS = cssRules(cssOf('prompts/prompts.css'));
const GAME = cssRules(cssOf('game/game.css'));
const PHONE = '(max-width: 700px) and (min-height: 501px), (max-width: 1024px) and (orientation: portrait)';

/** The merged declarations of the rules for `selector` (exactly as written) whose @media/@container prelude contains `media` (undefined: outside any). */
function decl(rules: CssRule[], selector: string, media?: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of rules) {
    const inMedia = media === undefined ? r.media === undefined : r.media?.includes(media) === true;
    if (inMedia && r.selectors.includes(selector)) Object.assign(out, r.decls);
  }
  return out;
}

function Board({ conn }: { conn: StateConnection }) {
  const view = useGameView(conn);
  return <GameBoard view={view} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
}

function renderOnBoard(state: GameState) {
  const conn = new StateConnection(state);
  return render(
    <PromptSelectionProvider store={new SelectionStore()}>
      <Board conn={conn} />
    </PromptSelectionProvider>,
  );
}

/** The body of the first rule written exactly as `selector {` in `css` (for selectors with commas inside :is(), which the rule list splits). */
function body(css: string, selector: string, after = 0): string {
  const at = css.indexOf(`${selector} {`, after);
  expect(at, selector).toBeGreaterThanOrEqual(0);
  return css.slice(at, css.indexOf('}', at));
}

/** A window whose media queries answer `phone` for the phone query (jsdom has no matchMedia). */
function stubMedia(phone: boolean) {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: phone && q === PHONE_ACTIONS_QUERY, media: q, addEventListener() {}, removeEventListener() {} }));
}

afterEach(() => vi.unstubAllGlobals());

describe('on a phone the action buttons are in the prompt under the table, so the hand, the own life and Pass priority are on screen', () => {
  const state = () => scenario(['Mountain', 'Lightning Bolt'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] } });

  it('a phone (upright, or sideways under 500px high): Pass priority is drawn in the prompt, the table keeps no plate of buttons', () => {
    expect(PHONE_ACTIONS_QUERY).toBe('(max-width: 700px), (max-height: 500px)');
    stubMedia(true);
    renderOnBoard(state());
    const pass = screen.getByRole('button', { name: /^Pass priority/i });
    expect(pass.closest('.board-prompt')).not.toBeNull();
    expect(pass.closest('.table-actions')).toBeNull();
    expect(document.querySelector('.table-actions')!.childElementCount).toBe(0);
  });

  it('a wider window also keeps the prompt buttons in the right side panel, never on the table', () => {
    stubMedia(false);
    renderOnBoard(state());
    const pass = screen.getByRole('button', { name: /^Pass priority/i });
    expect(pass.closest('.board-prompt')).not.toBeNull();
    expect(pass.closest('.table-actions')).toBeNull();
  });

  it('a phone held sideways: the board is the window\'s height (no 520px minimum that made the game scroll) and the prompt comes first in the rail', () => {
    expect(decl(BOARD, '.game-board', '(max-height: 500px)')['min-height']).toBe('0');
    const prompt = decl(BOARD, '.board-side > .board-prompt', '(max-height: 500px)');
    expect(prompt.order).toBe('-1');
    expect(prompt.flex).toBe('none');
    expect(decl(BOARD, '.board-side', '(max-height: 500px)')['overflow-y']).toBe('auto');
  });
});

describe('what the plate of buttons covered on a phone', () => {
  it('with no plate on the table the viewer\'s battlefield keeps its height; nothing on the table is drawn over a button any more', () => {
    // The plate was the table's tallest part at phone width (Pass, Hold, Mana abilities, Repeat...: 174-182px): it squeezed the viewer's battlefield to
    // 0-9px (their own cards drawn over the opponent's), the stack pile covered it in a four-player game, and it covered the viewer's energy count.
    stubMedia(true);
    renderOnBoard(scenario(['Mountain', 'Lightning Bolt'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] } }));
    expect(document.querySelector('.table-actions button')).toBeNull();
    expect(document.querySelector('.board-prompt .prompt-actions button')).not.toBeNull();
  });
});

describe('Cancel drawn in the prompt on a phone', () => {
  it('is not pinned to the bottom edge, where the main row covered it', () => {
    expect(body(cssOf('prompts/prompts.css'), '.prompt-actions.prompt-cancel:not(.prompt-on-table, .prompt-on-stage)')).toMatch(/position: static;/);
  });
});

describe('a pending attack or block under a narrow card', () => {
  it('reads as the sword or the shield and the name, never "attacki / ng"', () => {
    const atk = promptMark('attacking Player 2');
    expect(atk).toMatchObject({ kind: 'pending', icon: '⚔︎', short: 'Player 2', text: 'attacking Player 2' });
    const blk = promptMark("blocking Goblin Instigator (Player 1's, tapped) #1");
    expect(blk).toMatchObject({ icon: '🛡︎', short: "Goblin Instigator (Player 1's, tapped) #1" });
    expect(promptMark('must attack')).toEqual({ key: 'prompt', kind: 'pending', text: 'must attack', rule: 'Your choice in the current decision, not made yet' });
    render(<MarkerStrip markers={[atk]} />);
    const li = document.querySelector('.marker')!;
    expect(li.classList.contains('has-short')).toBe(true);
    expect(li.querySelector('.marker-text')!.textContent).toBe('Player 2');
    expect(li.querySelector('.sr-only')!.textContent).toBe('attacking Player 2');
  });

  it('the marker is the card\'s width, at most two lines broken between words only', () => {
    const m = decl(BOARD, '.marker.has-short');
    expect(m.contain).toBe('inline-size');
    expect(m.width).toBe('100%');
    expect(m['-webkit-line-clamp']).toBe('2');
    expect(m['overflow-wrap']).toBe('normal');
    expect(m.overflow).toBe('hidden');
    expect(decl(BOARD, '.marker-strip:has(> .has-short)')['align-self']).toBe('stretch');
  });
});

describe('the rail gives the stack\'s empty half to the prompt while attackers or blockers are declared and after the game', () => {
  it('the upper half takes only its content then', () => {
    const sel = ".game-board:is([data-decision='declareAttackers'], [data-decision='declareBlockers'], [data-over]) .board-side > .rail-top";
    const rail = body(cssOf('board/board.css'), sel);
    expect(rail).toMatch(/flex: 0 1 auto;/);
    // a game can end with objects on the stack: the stack keeps at most half the rail
    expect(rail).toMatch(/max-height: 50%;/);
  });

  it('the two lists of creatures never give up their rows to the list of picked blocks', () => {
    // the prompts package styles its own lists (the board's stylesheet never names a prompts class); the prompt sits in the board's rail
    const lists = body(cssOf('prompts/prompts.css'), ".prompt-bar[data-decision='declareAttackers'] .prompt-chips,\n.prompt-bar[data-decision='declareBlockers'] .prompt-chips");
    expect(lists).toMatch(/flex-shrink: 0;/);
    expect(lists).toMatch(/max-height: 132px;/);
  });

  it('the game-over card is never shorter than what it holds (Watch / Keep replay and the replay options were cut at 1366 x 768)', () => {
    expect(decl(GAME, '.game-over').flex).toBe('none');
    expect(decl(GAME, '.game-prompt-slot:has(> .game-over)').flex).toBe('none');
  });
});

describe('the log at phone width', () => {
  it('takes the table\'s width, and is hidden while a decision is drawn on the stage', () => {
    const log = decl(BOARD, '.game-log', PHONE);
    expect(log.left).toBe('8px');
    expect(log.width).toBe('auto');
    expect(decl(BOARD, '.decision-stage:not(:empty) ~ .game-log').display).toBe('none');
    const css = cssOf('board/board.css');
    const coarse = css.indexOf('@media (pointer: coarse) {');
    expect(body(css, '  .game-log :is(.log-expand, .log-close)', coarse)).toMatch(/min-height: 40px;/);
  });
});

describe('the viewer\'s strip at phone width never widens the battlefield past the screen', () => {
  it('the piles\' column is at most the side\'s width and the strip wraps', () => {
    expect(decl(BOARD, '.side-bottom:not(.table-hud)', PHONE)['grid-template-columns']).toBe('minmax(0, max-content) minmax(0, 1fr)');
    expect(decl(BOARD, '.side-bottom:not(.table-hud) .seat-cluster', PHONE)['flex-wrap']).toBe('wrap');
  });
});

describe('counter badges stay inside the card', () => {
  it('the badges are bounded by the card; the icon gives way, the count never does', () => {
    expect(decl(BOARD, '.card-counters').right).toBe('4%');
    expect(decl(BOARD, '.card-counter')['max-width']).toBe('100%');
    const icon = decl(BOARD, '.card-counter-icon');
    expect(icon['min-width']).toBe('0');
    expect(icon.overflow).toBe('hidden');
    expect(decl(BOARD, '.card-counter-n').flex).toBe('none');
  });
});

describe('the LCARS frame in a game', () => {
  it('with no sidebar on the screen the frame keeps no room for it', () => {
    const lcars = cssRules(cssOf('theme/lcars.css'));
    const d = decl(lcars, ":root[data-ui='lcars'] .app:not(:has(> .app-nav))", '(min-width: 761px)');
    expect(d['padding-left']).toBe('0');
    expect(d['padding-top']).toBe('0');
  });
});

describe('the 130% text size on a phone', () => {
  it('a screen header wraps its actions and Back keeps its size; the stops table and the game bar are narrower on a phone', () => {
    const styles = cssOf('theme/styles.css');
    expect(body(styles, '\n.screen-header')).toMatch(/flex-wrap: wrap;/);
    expect(body(styles, '\n.screen-back')).toMatch(/flex: none;/);
    const settings = cssRules(cssOf('settings/settings.css'));
    expect(decl(settings, '.settings-stops td', '(max-width: 480px)')['padding-inline']).toBe('4px');
    const game = cssOf('game/game.css');
    expect(body(game, '  .game-bar-actions button', game.indexOf('@media (max-width: 480px)'))).toMatch(/padding: 4px 8px;/);
  });
});

describe('paying by hand, each "pay with 2 life" is a row with a box big enough to hit', () => {
  it('one choice per line, a 20px box, 44px high on a touch screen', () => {
    expect(decl(PROMPTS, '.prompt-phyrexian')['flex-direction']).toBe('column');
    expect(decl(PROMPTS, '.prompt-phyrexian label').display).toBe('flex');
    expect(decl(PROMPTS, ".prompt-phyrexian input[type='checkbox']").width).toBe('20px');
    expect(decl(PROMPTS, '.prompt-phyrexian label', '(pointer: coarse)')['min-height']).toBe('44px');
  });
});

describe('assigning damage on a phone', () => {
  it('the pictures are sized from the stage\'s width and height, so three creatures and the player stand side by side with their - and +', () => {
    const d = decl(PROMPTS, '.prompt-dmg-stage', '(max-width: 600px)');
    expect(d['--dmg-w']).toBe('clamp(44px, min(calc((100cqw - 150px) / 4), calc((100cqh - 250px) / 2.2)), 24cqh)');
    expect(decl(PROMPTS, '.prompt-dmg-row', '(max-width: 600px)').gap).toBe('8px');
    expect(decl(PROMPTS, '.prompt-stage-body:has(> .prompt-dmg-stage)', '(max-width: 600px)')['scrollbar-width']).toBe('thin');
  });
});
