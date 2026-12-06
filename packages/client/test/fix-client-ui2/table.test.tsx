/**
 * The game table keeps its choices reachable: "Target of" markers merge and stay a few lines, the hand's cards share their column however many there
 * are, the log drawer stops above the prompt's action buttons, the stack pile steps aside while the player chooses other objects, and the zoom's rules
 * text fits its box.
 */
import { render } from '@testing-library/react';
import { compileCard, viewFor, type OracleCard } from '@openmtg/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameBoard } from '../../src/board';
import { BoardContext } from '../../src/board/context';
import { GameLog, keepClearOfActions } from '../../src/board/GameLog';
import { TARGET_MARKERS_MAX, targetMarkers } from '../../src/board/Markers';
import { fitTextToBox } from '../../src/cards/FrameText';
import { castAuto, find, scenario } from '../../../engine/test/m3/scenario';
import { target } from '../../../engine/test/m5/cr-examples/helpers';
import { cssOf } from '../css-rules';

const zap = (name: string) =>
  compileCard({ name, layout: 'normal', mana_cost: '{R}', type_line: 'Instant', oracle_text: `${name} deals 1 damage to any target.`, cmc: 1, colors: ['R'] } as unknown as OracleCard);

/** Alice holds priority and casts `names` in order, each at Bob; the view of the result. */
function stackAtBob(names: string[]) {
  let s = scenario(['Mountain'], {
    defs: [zap('Zap A'), zap('Zap B'), zap('Zap C'), zap('Zap D')],
    p1: { battlefield: Array<string>(names.length).fill('Mountain'), hand: names },
  });
  for (const n of names) s = castAuto(s, n, { answers: [target('p2')] });
  return viewFor(s, 'p1');
}

describe('"Target of" markers', () => {
  it('one marker with a count for spells of one name', () => {
    const view = stackAtBob(['Zap A', 'Zap A', 'Zap A', 'Zap A', 'Zap A', 'Zap A']);
    expect(view.zones.stack).toHaveLength(6);
    expect(targetMarkers(view, view.zones.stack).map((m) => m.text)).toEqual(['Target of Zap A ×6']);
  });

  it('never more than TARGET_MARKERS_MAX lines: the rest share one', () => {
    const view = stackAtBob(['Zap A', 'Zap B', 'Zap B', 'Zap C', 'Zap D', 'Zap D', 'Zap D']);
    const texts = targetMarkers(view, view.zones.stack).map((m) => m.text);
    expect(texts.length).toBeLessThanOrEqual(TARGET_MARKERS_MAX);
    expect(texts).toEqual(['Target of Zap A', 'Target of Zap B ×2', 'Target of 4 more']);
    const three = stackAtBob(['Zap A', 'Zap B', 'Zap C']);
    expect(targetMarkers(three, three.zones.stack).map((m) => m.text)).toEqual(['Target of Zap A', 'Target of Zap B', 'Target of Zap C']);
  });

  it('the opponent\'s panel shows the merged marker', () => {
    const view = stackAtBob(['Zap A', 'Zap A', 'Zap A', 'Zap A']);
    const { container } = render(<GameBoard view={view} />);
    const markers = [...container.querySelectorAll('.marker-target')].map((m) => m.textContent);
    expect(markers).toEqual(['Target of Zap A ×4']);
  });
});

describe('the own hand', () => {
  it('its cards keep a readable width and overlap by the share of the column they lack, so a big hand never runs past it', () => {
    const css = cssOf('board/board.css');
    const rule = /\.hand-card \{[^}]*--hand-cw:\s*([^;]+);/.exec(css)![1]!;
    expect(rule).toBe('max(84px, min(var(--cw-hand), calc(100cqw - 8px)))');
    const overlap = /\.hand-card \+ \.hand-card \{[^}]*margin-left:\s*([^;]+);/.exec(css)![1]!;
    expect(overlap).toBe('min(-10px, calc((100cqw - 8px - var(--hand-n, 1) * var(--hand-cw)) / max(1, var(--hand-n, 1) - 1)))');
  });
});

describe('the log drawer', () => {
  afterEach(() => vi.restoreAllMocks());

  it('stops above the action buttons on the table it would cover', () => {
    const view = stackAtBob(['Zap A']);
    const rect = (left: number, top: number, right: number, bottom: number) => ({ left, top, right, bottom, width: right - left, height: bottom - top, x: left, y: top, toJSON: () => ({}) }) as DOMRect;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      if (this.classList.contains('board-main')) return rect(0, 44, 960, 720);
      if (this.classList.contains('table-actions')) return rect(750, 581, 948, 718);
      if (this.classList.contains('game-log')) return rect(530, 52, 952, 712);
      return rect(0, 0, 0, 0);
    });
    const main = document.createElement('div');
    main.className = 'board-main';
    const actions = document.createElement('div');
    actions.className = 'table-actions';
    main.appendChild(actions);
    const log = document.createElement('section');
    log.className = 'game-log';
    main.appendChild(log);
    document.body.appendChild(main);
    // no buttons on the table: the drawer keeps its own bottom
    keepClearOfActions(log)?.();
    expect(log.style.bottom).toBe('');
    actions.appendChild(document.createElement('button'));
    const stop = keepClearOfActions(log);
    expect(log.style.bottom).toBe(`${720 - 581 + 8}px`);
    stop?.();
    main.remove();
    // and the drawer itself renders in the board's context
    const { container } = render(
      <BoardContext.Provider value={{ view } as never}>
        <GameLog />
      </BoardContext.Provider>,
    );
    expect(container.querySelector('.game-log')).not.toBeNull();
  });
});

describe('the zoom\'s rules text', () => {
  it('shrinks until it fits its box', () => {
    const parent = document.createElement('div');
    const el = document.createElement('div');
    parent.appendChild(el);
    document.body.appendChild(parent);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((e: Element) => ({ fontSize: e === el ? '12px' : '20px' }) as CSSStyleDeclaration);
    Object.defineProperty(el, 'clientHeight', { get: () => 188 });
    // the text's height follows its type size: 209 px at the class's size
    Object.defineProperty(el, 'scrollHeight', { get: () => Math.round((209 * (el.style.fontSize ? parseFloat(el.style.fontSize) * 20 : 12)) / 12) });
    fitTextToBox(el);
    expect(el.scrollHeight).toBeLessThanOrEqual(el.clientHeight);
    expect(parseFloat(el.style.fontSize)).toBeLessThan(0.6);
    vi.restoreAllMocks();
    parent.remove();
  });
});

describe('the stack pile on the table', () => {
  it('steps aside while the player chooses objects off the stack, and not while they hold priority', () => {
    let s = scenario(['Mountain', 'Grizzly Bears'], { defs: [zap('Zap A')], p1: { battlefield: ['Mountain', 'Mountain', 'Grizzly Bears'], hand: ['Zap A', 'Zap A'] } });
    s = castAuto(s, 'Zap A', { answers: [target('p2')] });
    const view = viewFor(s, 'p1');
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    const priority = render(<GameBoard view={view} interaction={{ selectable: [bears], onObjectClick: () => {} }} />);
    expect(priority.container.querySelector('.table-stack')!.classList.contains('is-aside')).toBe(false);
    priority.unmount();
    const choosing = { ...view, pending: { ...view.pending!, kind: 'chooseTargets' } } as typeof view;
    const { container } = render(<GameBoard view={choosing} interaction={{ selectable: [bears, 'p2'], onObjectClick: () => {} }} />);
    expect(container.querySelector('.table-stack')!.classList.contains('is-aside')).toBe(true);
    const css = cssOf('board/board.css');
    expect(css).toMatch(/\.table-stack\.is-aside \.table-stack-item:not\(\.hl-selectable, \.hl-selected\),\s*\.table-stack\.is-aside \.table-stack-count \{\s*pointer-events: none;/);
  });
});

describe('the game-over card in the rail', () => {
  it('puts the logo above the result when the rail is narrow, so the result keeps the rail\'s width', () => {
    expect(cssOf('board/board.css')).toMatch(/\.board-prompt \{[^}]*container: board-prompt \/ inline-size;/);
    const css = cssOf('game/game.css');
    const narrow = /@container board-prompt \(max-width: 22rem\) \{([\s\S]*?)\n\}/.exec(css)?.[1] ?? '';
    expect(narrow).toMatch(/\.game-over \{\s*grid-template-columns: minmax\(0, 1fr\);\s*grid-template-areas:\s*'logo'\s*'title'\s*'reason'/);
  });
});

describe('the action plate on the table', () => {
  it('lets the pointer through its glass to cards under it; only its controls take clicks', () => {
    const css = cssOf('board/board.css');
    expect(css).toMatch(/\.table-actions,\s*\.table-actions \* \{\s*pointer-events: none;\s*\}/);
    expect(css).toMatch(/\.table-actions :is\(button, input, select, textarea, label, a, \[role='button'\], \[tabindex\]\) \{\s*pointer-events: auto;\s*\}/);
  });
});

describe('the exile window (CR 406.3)', () => {
  it('shows a face-down exiled card the viewer may look at (Gonti), marked face down', async () => {
    const { fireEvent, screen, within } = await import('@testing-library/react');
    const fx = await import('../board/fixtures');
    const game = fx.playGame(6);
    const isBobBear = (v: ReturnType<typeof viewFor>, id: string) => v.objects[id]!.owner === fx.BOB && v.defs[v.objects[id]!.defId]?.name === 'Test Bear';
    const c = game.captured.find((x) => x.view.viewer === fx.ALICE && x.view.zones.battlefield.some((id) => isBobBear(x.view, id)))!;
    const v = fx.editable(c.view);
    const bear = v.objects[v.zones.battlefield.find((id) => isBobBear(v, id))!]!;
    v.zones.battlefield = v.zones.battlefield.filter((id) => id !== bear.id);
    v.zones.exile = [...v.zones.exile, bear.id];
    v.objects[bear.id] = { ...bear, zone: 'exile', faceDown: true, tapped: false };
    const spy = (p: { def: { name: string } | null; faceDown: boolean }) => <span className="spy" data-def={p.def?.name ?? 'back'} data-face-down={String(p.faceDown)} />;
    render(<GameBoard view={v} renderCard={spy as never} />);
    fireEvent.click(screen.getAllByRole('button', { name: /exile: 1 card/ })[0]!);
    const dialog = screen.getByRole('dialog');
    const card = dialog.querySelector<HTMLElement>(`.board-card[data-object-id="${bear.id}"]`)!;
    expect(card.getAttribute('data-face')).toBe('up');
    expect(card.querySelector('.spy')!.getAttribute('data-def')).toBe('Test Bear');
    expect(within(card).getByText('Face down (you may look at it)')).toBeTruthy();
  });
});
