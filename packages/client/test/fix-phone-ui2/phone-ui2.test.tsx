/**
 * The game at phone width (390 x 844, touch): the prompt under the table at its whole height, a refusal brought into sight, cards that reach under the
 * step band still take a tap, finger-sized buttons, and the damage screen's one less / one more buttons. jsdom does no layout: the layout rules are
 * checked on the stylesheets; the layout itself was measured in Chromium at 390 x 844 with touch and at 1366 x 768.
 */
import { act as reactAct, fireEvent, render, screen, within } from '@testing-library/react';
import type { GameState } from '@openmtg/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView } from '../../src/connection/useGame';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { cssRules } from '../board/css';
import { cssOf } from '../css-rules';
import { declareAttackers, declareBlockers, find, findAll, passUntil, scenario, StateConnection, toDeclareAttackers, toDeclareBlockers } from '../prompts/harness';

const PHONE = '(max-width: 700px) and (min-height: 501px), (max-width: 1024px) and (orientation: portrait)';

/** The declarations of `selector` in board.css under the media prelude containing `media` (undefined: outside any @media). */
function boardDecl(selector: string, media?: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const r of cssRules()) {
    const inMedia = media === undefined ? r.media === undefined : r.media?.includes(media) === true;
    if (inMedia && r.selectors.includes(selector)) Object.assign(out, r.decls);
  }
  return out;
}

describe('the rail under the table at phone width', () => {
  it('shows the prompt first and at its whole height; the rail scrolls as one (no 97px box of its own)', () => {
    expect(boardDecl('.board-side', PHONE)['overflow-y']).toBe('auto');
    const prompt = boardDecl('.board-side > .board-prompt', PHONE);
    expect(prompt.order).toBe('-1');
    expect(prompt.flex).toBe('none');
    expect(prompt.overflow).toBe('visible');
    expect(boardDecl('.board-side > .rail-top', PHONE).flex).toBe('none');
    expect(boardDecl('.rail-resize-y', PHONE).display).toBe('none');
    // the pile on the table near a creature's size, not twice it
    expect(boardDecl('.table-stack', PHONE)['--ts-cw']).toBe('calc(var(--cw-near) * 1.2)');
  });

  it('desktop widths keep the fixed halves: the prompt scrolls in its own box beside the table', () => {
    expect(boardDecl('.board-prompt')['overflow-y']).toBe('auto');
    expect(boardDecl('.board-side').overflow).toBe('hidden');
  });

  it('the game-over card gives its parts without an area the whole width (no one-letter column)', () => {
    expect(cssOf('game/game.css')).toMatch(/\.game-over > :not\(\.game-over-logo, \.game-over-title, \.game-over-reason\) \{\s*grid-column: 1 \/ -1;/);
  });
});

describe('the band across the middle of the table', () => {
  it('lets a click or tap through to a card under it (an attacker stepping forward, a crowded row)', () => {
    expect(boardDecl('.board-middle')['pointer-events']).toBe('none');
  });
});

describe('declaring blockers on a phone', () => {
  it('draws the far side over the viewer\'s taller row; an attacker takes the tap, the far side\'s other cards let it through', () => {
    const top = boardDecl(".game-board[data-decision='declareBlockers'] .board-top", PHONE);
    expect(top['z-index']).toBe('3');
    // only the far side's battlefield lets taps through: its piles, disc and the focused layout's strips keep theirs
    expect(top['pointer-events']).toBeUndefined();
    expect(boardDecl(".game-board[data-decision='declareBlockers'] .board-top .battlefield", PHONE)['pointer-events']).toBe('none');
    expect(cssOf('board/board.css')).toMatch(/\.game-board\[data-decision='declareBlockers'\] \.board-top \.battlefield :is\(\.board-card\.is-attacking, \.permanent-group\.is-attacking \.board-card\) \{\s*pointer-events: auto;/);
  });
});

describe('touch screens', () => {
  it('the prompt buttons and choices are at least 40px high', () => {
    const css = cssOf('prompts/prompts.css').replace(/\/\*[\s\S]*?\*\//g, '');
    const block = /@media \(pointer: coarse\) \{\s*\.prompt-actions button,\s*\.prompt-chip \{([^}]*)\}/.exec(css);
    expect(block).not.toBeNull();
    expect(block![1]).toMatch(/min-height: 40px/);
  });

  it('the log and game-over buttons are 40px high, and on a phone a stop dot takes a tap across its cell, not into the next', () => {
    expect(boardDecl('.game-board .log-toggle', '(pointer: coarse)')['min-height']).toBe('40px');
    expect(cssOf('game/game.css')).toMatch(/@media \(pointer: coarse\) \{\s*\.game-over button \{\s*min-height: 40px;/);
    const phoneTouch = '(pointer: coarse) and (max-width: 700px) and (min-height: 501px)';
    expect(boardDecl('.game-board .stop-toggle', phoneTouch).position).toBe('relative');
    // the 13px dot (2px border) grows 5px each way to 23px, inside a cell about 27px wide; a narrow side rail (dots 15px apart) keeps the plain dot
    expect(boardDecl('.game-board .stop-toggle::before', phoneTouch).inset).toBe('-5px -7px');
    expect(cssRules().filter((r) => r.media?.trim() === '@media (pointer: coarse)' || r.media?.trim() === '(pointer: coarse)').flatMap((r) => r.selectors)).not.toContain('.game-board .stop-toggle::before');
  });
});

function Board({ conn }: { conn: StateConnection }) {
  const view = useGameView(conn);
  return <GameBoard view={view} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
}

function renderOnBoard(state: GameState) {
  const conn = new StateConnection(state);
  return { conn, ...render(<PromptSelectionProvider store={new SelectionStore()}><Board conn={conn} /></PromptSelectionProvider>) };
}

describe('a refused answer', () => {
  afterEach(() => vi.restoreAllMocks());

  it('is brought into sight in the box that scrolls, so the player sees why nothing happened', async () => {
    const scrolled: Element[] = [];
    const had = Object.prototype.hasOwnProperty.call(Element.prototype, 'scrollIntoView');
    const before = (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    (Element.prototype as { scrollIntoView: (o?: unknown) => void }).scrollIntoView = function (this: Element) {
      scrolled.push(this);
    };
    try {
      const s = scenario(['Mountain', 'Lightning Bolt'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] } });
      const conn = new StateConnection(s);
      (conn as { act: StateConnection['act'] }).act = async () => ({ ok: false, error: { message: 'This declaration obeys 0 of the requirements.', rules: ['CR 509.1c'] } });
      render(<PromptBar connection={conn} armDelayMs={0} />);
      await reactAct(async () => {
        fireEvent.click(screen.getByRole('button', { name: /pass priority/i }));
      });
      const alert = screen.getByRole('alert');
      expect(alert.textContent).toContain('obeys 0 of the requirements');
      expect(scrolled).toContain(alert);
    } finally {
      if (had) (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView = before;
      else delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
    }
  });
});

describe('the damage screen on a touch screen', () => {
  function blockedBy(attacker: string, blockers: string[]): GameState {
    let s = scenario([attacker, ...blockers], { p1: { battlefield: [attacker] }, p2: { battlefield: blockers } });
    s = declareAttackers(toDeclareAttackers(s), [[find(s, attacker, 'battlefield', 'p1')]]);
    s = toDeclareBlockers(s);
    const a = find(s, attacker, 'battlefield', 'p1');
    s = declareBlockers(s, findAll(s, blockers[0]!, 'battlefield', 'p2').map((b) => [b, a] as [string, string]));
    return passUntil(s, (x) => x.pending?.kind === 'assignDamage', 'the damage assignment');
  }

  it('says how to do it with a finger and has a one less and a one more button under each creature', async () => {
    const s = blockedBy('Craw Wurm', ['Grizzly Bears', 'Grizzly Bears']);
    const { conn } = renderOnBoard(s);
    const st = document.querySelector<HTMLElement>('.prompt-stage')!;
    expect(st.textContent).toMatch(/Tap a creature or its \+ for one more damage, − for one less/);
    const amounts = () => [...st.querySelectorAll('.prompt-dmg-row .prompt-dmg-n')].map((n) => n.textContent);
    expect(amounts()).toEqual(['4', '2']);
    const less = within(st).getAllByRole('button', { name: /^One less damage to Grizzly Bears/ });
    const more = within(st).getAllByRole('button', { name: /^One more damage to Grizzly Bears/ });
    expect(less).toHaveLength(2);
    expect(more).toHaveLength(2);
    await reactAct(async () => {
      fireEvent.click(more[1]!);
    });
    expect(amounts()).toEqual(['3', '3']);
    await reactAct(async () => {
      fireEvent.click(less[0]!);
    });
    expect(amounts()).toEqual(['2', '3']);
    expect(st.querySelector('.prompt-dmg-total')!.textContent).toContain('1 left');
    await reactAct(async () => {
      fireEvent.click(more[0]!);
    });
    await reactAct(async () => {
      fireEvent.click(within(st).getByRole('button', { name: 'Assign damage' }));
    });
    const [b1, b2] = findAll(s, 'Grizzly Bears', 'battlefield', 'p2');
    expect(conn.lastAnswer()).toEqual({ kind: 'assignDamage', amounts: [{ id: b1, amount: 3 }, { id: b2, amount: 3 }] });
  });

  it('one less is off at 0 damage', () => {
    const s = blockedBy('Grizzly Bears', ['Grizzly Bears', 'Grizzly Bears']);
    renderOnBoard(s);
    const st = document.querySelector<HTMLElement>('.prompt-stage')!;
    const less = within(st).getAllByRole('button', { name: /^One less damage to Grizzly Bears/ }) as HTMLButtonElement[];
    expect(less.map((b) => b.disabled)).toEqual([false, true]);
  });

  it('with trample, what it attacks has the two buttons too', () => {
    const s = blockedBy('Colossal Dreadmaw', ['Grizzly Bears']);
    renderOnBoard(s);
    const target = document.querySelector<HTMLElement>('.prompt-dmg-target')!;
    expect(within(target).getAllByRole('button', { name: /^One (less|more) damage to / })).toHaveLength(2);
  });
});
