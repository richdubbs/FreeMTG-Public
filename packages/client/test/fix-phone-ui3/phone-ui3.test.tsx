/**
 * Three and four players at phone width (390 x 844, touch): every seat's strip inside its seat (nothing past the table's edge, names before the turn order
 * words), a look at the top cards of a library that fits above its buttons and says it is a look, not a search, and a card zoom that a tap never leaves
 * over the table. jsdom does no layout: the layout rules are checked on the stylesheets; the layout itself was measured in Chromium at 390 x 844 with touch
 * and at 1366 x 768 with the mouse.
 */
import { act as reactAct, fireEvent, render } from '@testing-library/react';
import type { GameState } from '@openmtg/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameBoard } from '../../src/board';
import { TOUCH_ZOOM_MS } from '../../src/board/GameBoard';
import { fitSeats } from '../../src/board/table/SharedTable';
import { useGameView } from '../../src/connection/useGame';
import { isLibrarySearch, topOfLibrary } from '../../src/prompts/ChoicePrompts';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { cssRules } from '../board/css';
import { cssOf } from '../css-rules';
import { castAuto, drive, find, passUntil, scenario, StateConnection } from '../prompts/harness';

const PHONE = '(max-width: 700px) and (min-height: 501px), (max-width: 1024px) and (orientation: portrait)';
const TABLE_CSS = cssOf('board/table/table.css');

/** The declarations of `selector` in table.css, inside the @media whose prelude contains `media` (undefined: outside any). */
function tableDecl(selector: string, media?: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of cssRules(TABLE_CSS)) {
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
  return { conn, ...render(<PromptSelectionProvider store={new SelectionStore()}><Board conn={conn} /></PromptSelectionProvider>) };
}

/** The body of the phone @media block of table.css that holds the multiplayer seat rules. */
function phoneBlock(): string {
  const marker = ".game-board:not([data-layout='duel']) :is(.side-top, .seat-far) > .seat-hud {";
  const at = TABLE_CSS.indexOf(marker);
  expect(at).toBeGreaterThanOrEqual(0);
  const media = TABLE_CSS.lastIndexOf('@media', at);
  expect(TABLE_CSS.slice(media, TABLE_CSS.indexOf('{', media))).toContain(PHONE);
  let depth = 0;
  for (let i = TABLE_CSS.indexOf('{', media); i < TABLE_CSS.length; i++) {
    if (TABLE_CSS[i] === '{') depth++;
    else if (TABLE_CSS[i] === '}' && --depth === 0) return TABLE_CSS.slice(media, i + 1);
  }
  throw new Error('unclosed block');
}

/** The declarations of `selector` (exactly as written) inside `block`. */
function ruleIn(block: string, selector: string): string {
  const at = block.indexOf(`\n  ${selector} {`);
  expect(at, selector).toBeGreaterThanOrEqual(0);
  return block.slice(at, block.indexOf('}', at));
}

describe('three or four players at phone width: the seats\' strips', () => {
  const far = ".game-board:not([data-layout='duel']) :is(.side-top, .seat-far) > .seat-hud";

  it('on the far half the hand takes a row of its own and the piles wrap, so nothing runs past the seat (two players keep their board)', () => {
    const block = phoneBlock();
    expect(ruleIn(block, far)).toMatch(/grid-template-columns: minmax\(0, 1fr\);/);
    expect(ruleIn(block, `${far} .piles`)).toMatch(/flex-wrap: wrap;[\s\S]*min-width: 0;/);
    expect(ruleIn(block, `${far} .hand`)).toMatch(/max-width: 100%;/);
    // only in that block: desktop widths keep their strips as they are
    expect(TABLE_CSS.split(far + ' {').length).toBe(2);
  });

  it('on the near half the strip stays one line; its piles may take two lines beside the disc before it is drawn smaller', () => {
    const block = phoneBlock();
    const near = ".game-board:not([data-layout='duel']) .seat-near > .seat-hud";
    expect(ruleIn(block, `${near} .piles`)).toMatch(/flex-wrap: wrap;[\s\S]*max-width: calc\(var\(--pile-w\) \* 5\);/);
    expect(block).not.toContain(`${near} {`);
  });

  it('across the top, three seats share the width: smaller discs and piles there only, the disc and the piles on separate lines when they must', () => {
    const block = phoneBlock();
    const top = ruleIn(block, ".game-board[data-layout='acrossTop']:is([data-seats='3'], [data-seats='4']) .board-top");
    expect(top).toMatch(/--disc: 34px;/);
    expect(top).toMatch(/--pile-w: 18px;/);
    expect(ruleIn(block, ".game-board[data-layout='acrossTop'] .board-top > .side-top > .seat-hud .seat-cluster")).toMatch(/flex-wrap: wrap;/);
  });

  it('a seat\'s name is cut last: the turn order words ("after next") give way first', () => {
    const rel = tableDecl('.seat-rel');
    expect(rel['flex-shrink']).toBe('1000');
    expect(rel['min-width']).toBe('0');
    expect(rel['text-overflow']).toBe('ellipsis');
  });

  it('a small card\'s name breaks between words, never inside one ("Fore st")', () => {
    const name = ruleIn(phoneBlock(), ".game-board:not([data-layout='duel']) .cf-name");
    expect(name).toMatch(/word-break: normal;/);
    expect(name).toMatch(/overflow-wrap: normal;/);
  });

  it('a strip wider than its seat on the shared table is drawn smaller as a whole; one that fits is left alone', () => {
    const plane = document.createElement('div');
    plane.innerHTML = '<section class="seat seat-near"><div class="side-bar seat-hud"></div></section><section class="seat seat-far"><div class="side-bar seat-hud"></div></section>';
    const [wide, fits] = [...plane.querySelectorAll<HTMLElement>('.seat-hud')];
    // the over-wide strip: 238px of content in 162px; the zoom makes its own box wider in its own units, as a browser does
    Object.defineProperty(wide!, 'clientWidth', { get: () => Math.round(162 / (Number(wide!.style.zoom) || 1)) });
    Object.defineProperty(wide!, 'scrollWidth', { get: () => Math.max(238, Math.round(162 / (Number(wide!.style.zoom) || 1))) });
    Object.defineProperty(fits!, 'clientWidth', { get: () => 170 });
    Object.defineProperty(fits!, 'scrollWidth', { get: () => 170 });
    fitSeats(plane);
    const z = Number(wide!.style.zoom);
    expect(z).toBeGreaterThan(0.6);
    expect(z).toBeLessThanOrEqual(162 / 238);
    expect(wide!.scrollWidth).toBeLessThanOrEqual(wide!.clientWidth + 2);
    expect(fits!.style.zoom).toBe('');
  });
});

/** Gonti, Lord of Luxury: "When Gonti enters, look at the top four cards of target opponent's library, exile one of them face down, ..." */
function gonti(): GameState {
  let s = scenario(['Gonti, Lord of Luxury', 'Swamp', 'Grizzly Bears', 'Lightning Bolt', 'Forest', 'Island'], {
    p1: { hand: ['Gonti, Lord of Luxury'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp'] },
    p2: { library: ['Lightning Bolt', 'Grizzly Bears', 'Forest', 'Lightning Bolt', 'Island', 'Island'] },
  });
  s = castAuto(s, 'Gonti, Lord of Luxury');
  s = passUntil(s, (x) => x.pending?.kind === 'chooseTargets', "Gonti's target");
  s = drive(s, [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }]);
  return passUntil(s, (x) => x.pending?.kind === 'chooseObjects' && x.pending.player === 'p1', "Gonti's choice");
}

describe('looking at the top cards of a library (Gonti, Lord of Luxury, CR 701.20; not a search, CR 701.23)', () => {
  it('the stage says it is a look at the top four, and fits the four cards in rows above its buttons', () => {
    const s = gonti();
    renderOnBoard(s);
    const st = document.querySelector<HTMLElement>('.prompt-stage')!;
    expect(st.getAttribute('aria-label')).toBe("Look at the top 4 cards of Bob's library");
    expect(st.querySelector('.prompt-stage-sub')!.textContent).toBe('Choose 1 (0 chosen) from these cards.');
    expect(st.textContent).not.toMatch(/Search/);
    const box = st.querySelector<HTMLElement>('.prompt-search')!;
    expect(box.style.getPropertyValue('--search-n')).toBe('4');
    expect(box.style.getPropertyValue('--search-rows')).toBe('2');
    expect(st.querySelectorAll('.prompt-search-slot')).toHaveLength(4);
  });

  it('tells a search from a look by what the engine asks', () => {
    expect(isLibrarySearch({ prompt: 'Search your library (0 to 1).', rules: ['CR 701.23a'] })).toBe(true);
    expect(isLibrarySearch({ prompt: 'Choose a card', rules: ['CR 701.23b'] })).toBe(true);
    expect(isLibrarySearch({ prompt: "Gonti, Lord of Luxury: choose 1 to put into exile (the rest go on the bottom of Player 2's library)", rules: ['CR 608.2d'] })).toBe(false);
    // a source or player whose name holds the word is not a search
    expect(isLibrarySearch({ prompt: 'Search for Azcanta: choose a card', rules: ['CR 608.2d'] })).toBe(true);
    expect(isLibrarySearch({ prompt: 'Searcher\'s Gonti: choose 1 to put into exile', rules: ['CR 608.2d'] })).toBe(false);
    const s = gonti();
    const d = s.pending!;
    expect(d.kind === 'chooseObjects' && isLibrarySearch(d)).toBe(false);
  });

  it('names the top cards only when the choice is among exactly them', () => {
    const s = gonti();
    const view = { zones: { library: { p2: ['a', 'b', 'c', 'd', 'e'] } } } as unknown as Parameters<typeof topOfLibrary>[0];
    expect(topOfLibrary(view, 'p2', ['c', 'a', 'd', 'b'])).toBe(4);
    expect(topOfLibrary(view, 'p2', ['a', 'c'])).toBeNull();
    // a library with no more cards than the look takes: all of it is the top
    expect(topOfLibrary(view, 'p2', ['a', 'b', 'c', 'd', 'e'])).toBe(5);
    expect(topOfLibrary(view, 'p2', ['a', 'z'])).toBeNull();
    expect(s.pending?.kind).toBe('chooseObjects');
  });

  it('on a narrow stage the cards are sized to fit every row above the buttons (down to 64px, then the box scrolls)', () => {
    const prompts = cssOf('prompts/prompts.css');
    const narrow = cssRules(prompts).filter((r) => r.media?.includes('(max-width: 600px)'));
    const body = narrow.find((r) => r.selectors.includes('.prompt-stage-body:has(> .prompt-search)'));
    expect(body?.decls['container-type']).toBe('size');
    const search = narrow.find((r) => r.selectors.includes('.prompt-stage-body > .prompt-search'));
    const w = (search?.decls['--search-w'] ?? '').replace(/\s+/g, ' ');
    // the larger of: all the cards in one row (Gonti's four), and three to a row in as many rows as that takes, each row with room for the artist and the mark
    expect(w).toMatch(/^max\( 64px, min\(calc\(\(100cqw - \(var\(--search-n, 1\) - 1\) \* 10px\) \/ var\(--search-n, 1\)\), calc\(\(100cqh - 72px\) \/ 1\.4\)\),/);
    expect(w).toContain('min(calc((100cqw - 20px) / 3), calc((100cqh - 12px - (var(--search-rows, 1) - 1) * 10px - var(--search-rows, 1) * 60px) / (var(--search-rows, 1) * 1.4)))');
    // a chosen card stays lifted when pointed at or focused
    const chosen = narrow.find((r) => r.selectors.includes('.prompt-stage-body > .prompt-search .prompt-search-slot.is-selected:hover'));
    expect(chosen?.decls.transform).toBe('translateY(-10px) scale(1.08)');
  });
});

describe('the card zoom on a touch screen', () => {
  afterEach(() => vi.useRealTimers());

  function pointer(target: EventTarget, type: string, pointerType: string): void {
    // jsdom has no PointerEvent: a mouse event with the pointer's type is what the listener reads.
    const ev = new MouseEvent(type, { bubbles: true, cancelable: true });
    Object.defineProperty(ev, 'pointerType', { value: pointerType });
    target.dispatchEvent(ev);
  }

  const zoomed = () => document.querySelector('.zoom:not(.zoom-empty)');

  function board() {
    const s = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] } });
    renderOnBoard(s);
    const id = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    return document.querySelector<HTMLElement>(`.board-card[data-object-id="${id}"]`)!;
  }

  it('a tap does not leave the zoom open (the mouse events a browser sends after a tap are not a pointer resting on the card)', async () => {
    const card = board();
    await reactAct(async () => {
      pointer(card, 'pointerdown', 'touch');
      pointer(card, 'pointerup', 'touch');
      fireEvent.mouseOver(card);
      fireEvent.mouseDown(card);
      fireEvent.focus(card);
      fireEvent.mouseUp(card);
      fireEvent.click(card);
    });
    expect(zoomed()).toBeNull();
  });

  it('a finger held on the card shows it large until the finger lifts', async () => {
    vi.useFakeTimers();
    const card = board();
    await reactAct(async () => {
      pointer(card, 'pointerdown', 'touch');
    });
    expect(zoomed()).toBeNull();
    await reactAct(async () => {
      vi.advanceTimersByTime(TOUCH_ZOOM_MS + 10);
    });
    expect(zoomed()).not.toBeNull();
    // the browser's long-press menu does not open over it
    const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    card.dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(true);
    await reactAct(async () => {
      pointer(card, 'pointerup', 'touch');
      fireEvent.mouseOver(card);
    });
    expect(zoomed()).toBeNull();
  });

  it('lifting a finger that held a card to read it does not also play, cast or choose it', async () => {
    vi.useFakeTimers();
    const card = board();
    const clicked = vi.fn();
    card.addEventListener('click', clicked);
    await reactAct(async () => {
      pointer(card, 'pointerdown', 'touch');
      vi.advanceTimersByTime(TOUCH_ZOOM_MS + 10);
    });
    expect(zoomed()).not.toBeNull();
    await reactAct(async () => {
      pointer(card, 'pointerup', 'touch');
      fireEvent.click(card);
    });
    expect(clicked).not.toHaveBeenCalled();
    // the next tap is a tap again
    await reactAct(async () => {
      pointer(card, 'pointerdown', 'touch');
      pointer(card, 'pointerup', 'touch');
      fireEvent.click(card);
    });
    expect(clicked).toHaveBeenCalledTimes(1);
  });

  it('a finger that moves is a drag, not a hold', async () => {
    vi.useFakeTimers();
    const card = board();
    await reactAct(async () => {
      const down = new MouseEvent('pointerdown', { bubbles: true, clientX: 10, clientY: 10 });
      Object.defineProperty(down, 'pointerType', { value: 'touch' });
      card.dispatchEvent(down);
      const move = new MouseEvent('pointermove', { bubbles: true, clientX: 40, clientY: 10 });
      Object.defineProperty(move, 'pointerType', { value: 'touch' });
      card.dispatchEvent(move);
      vi.advanceTimersByTime(TOUCH_ZOOM_MS + 10);
    });
    expect(zoomed()).toBeNull();
  });

  it('a card back (another player\'s hidden hand) shows nothing when held', async () => {
    vi.useFakeTimers();
    const s = scenario(['Grizzly Bears'], { p2: { hand: ['Grizzly Bears'] } });
    renderOnBoard(s);
    const back = document.querySelector<HTMLElement>('.hand-back[data-face="down"]')!;
    expect(back).not.toBeNull();
    await reactAct(async () => {
      pointer(back, 'pointerdown', 'touch');
      vi.advanceTimersByTime(TOUCH_ZOOM_MS + 10);
    });
    expect(zoomed()).toBeNull();
  });

  it('a short tap never shows it', async () => {
    vi.useFakeTimers();
    const card = board();
    await reactAct(async () => {
      pointer(card, 'pointerdown', 'touch');
      vi.advanceTimersByTime(TOUCH_ZOOM_MS - 100);
      pointer(card, 'pointerup', 'touch');
      vi.advanceTimersByTime(TOUCH_ZOOM_MS);
    });
    expect(zoomed()).toBeNull();
  });

  it('with a mouse the zoom still follows the pointer (also after a tap on a screen that has both)', async () => {
    const card = board();
    await reactAct(async () => {
      pointer(card, 'pointerdown', 'touch');
      pointer(card, 'pointerup', 'touch');
      pointer(window, 'pointermove', 'mouse');
      fireEvent.mouseOver(card);
    });
    expect(zoomed()).not.toBeNull();
  });
});
