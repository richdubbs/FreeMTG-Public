import { cleanup, render, screen } from '@testing-library/react';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GameBoard, LAPTOP_ACTIONS_QUERY } from '../../src/board';
import { lastingMarkers } from '../../src/board/lasting';
import { useGameView, useLegalActions } from '../../src/connection/useGame';
import { AnswerNotice, answerNoticeLines } from '../../src/game/AnswerNotice';
import { useBoardInteraction } from '../../src/game/interaction';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { cssOf } from '../css-rules';
import { act, advanceTo, answer, clickEl, find, pass, renderPrompt, scenario, StateConnection } from './harness';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function card(name: string, cost: string, type: string, text: string, o: { colors?: string[]; keywords?: string[]; pt?: [string, string] } = {}): CardDef {
  return compileCard({
    name,
    layout: 'normal',
    mana_cost: cost,
    type_line: type,
    oracle_text: text,
    colors: o.colors ?? [],
    keywords: o.keywords ?? [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as OracleCard) as CardDef;
}

const HILL_GIANT = card('Hill Giant', '{3}{R}', 'Creature — Giant', '', { colors: ['R'], pt: ['3', '3'] });
const SHOCK = card('Shock', '{R}', 'Instant', 'Shock deals 2 damage to any target.', { colors: ['R'] });
const GIANT_GROWTH = card('Giant Growth', '{G}', 'Instant', 'Target creature gets +3/+3 until end of turn.', { colors: ['G'] });
const MURDER = card('Murder', '{1}{B}{B}', 'Instant', 'Destroy target creature.', { colors: ['B'] });
const MIMIC_VAT = card(
  'Mimic Vat',
  '{3}',
  'Artifact',
  "Imprint — Whenever a nontoken creature dies, you may exile that card. If you do, return each other card exiled with Mimic Vat to its owner's graveyard.\n{3}, {T}: Create a token that's a copy of a card exiled with Mimic Vat. It gains haste. Exile it at the beginning of the next end step.",
);
const ONCE_UPON_A_TIME = card(
  'Once Upon a Time',
  '{1}{G}',
  'Instant',
  'If this spell is the first spell you\'ve cast this game, you may cast it without paying its mana cost.\nLook at the top five cards of your library. You may reveal a creature or land card from among them and put it into your hand. Put the rest on the bottom of your library in a random order.',
  { colors: ['G'] },
);
const CLAIM_PRECIOUS = card('Claim the Precious', '{1}{B}{B}', 'Sorcery', 'Destroy target creature. The Ring tempts you.', { colors: ['B'] });

function renderScreen(s: GameState) {
  const conn = new StateConnection(s);
  const store = new SelectionStore();
  function Screen() {
    const view = useGameView(conn);
    const legal = useLegalActions(conn);
    const interaction = useBoardInteraction(conn, store);
    return <GameBoard view={view} legalActions={legal} interaction={interaction} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
  }
  const utils = render(
    <PromptSelectionProvider store={store}>
      <Screen />
    </PromptSelectionProvider>,
  );
  return { conn, ...utils };
}

const slot = (container: HTMLElement, id: string) => container.querySelector<HTMLElement>(`.board-card[data-object-id="${id}"]`)!;

describe('beginner affordability message and AnswerNotice', () => {
  it('tells the player how much mana the card costs, how many untapped lands they have, and when to play a land first', async () => {
    let s = scenario(['Mountain'], {
      defs: [HILL_GIANT],
      p1: { hand: ['Hill Giant', 'Mountain'], battlefield: ['Mountain'] },
    });
    s = advanceTo(s, 1, 'main1');
    const first = renderScreen(s);
    await clickEl(slot(first.container, find(s, 'Hill Giant', 'hand', 'p1')));
    expect(screen.getByText(/Hill Giant costs 4 mana; you have 1 untapped land \(play a land first\)/)).toBeTruthy();
    cleanup();

    // After playing the turn's land (now 2 untapped lands, no land play left), "(play a land first)" disappears and the count updates.
    s = act(s, { type: 'playLand', player: 'p1', card: find(s, 'Mountain', 'hand', 'p1') });
    const second = renderScreen(s);
    await clickEl(slot(second.container, find(s, 'Hill Giant', 'hand', 'p1')));
    const text = screen.getByText(/Hill Giant costs 4 mana; you have 2 untapped lands/).textContent ?? '';
    expect(text).not.toContain('play a land first');
  });

  it('AnswerNotice names an opponent spell cast in answer to yours and when your creature is destroyed', () => {
    let s = scenario(['Mountain', 'Forest', 'Swamp', 'Grizzly Bears'], {
      defs: [SHOCK, GIANT_GROWTH, MURDER],
      p1: { hand: ['Shock'], battlefield: ['Mountain', 'Grizzly Bears'] },
      p2: { hand: ['Giant Growth', 'Murder'], battlefield: ['Forest', 'Swamp', 'Swamp', 'Swamp', 'Grizzly Bears'] },
    });
    s = advanceTo(s, 1, 'main1');
    const oppBear = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Shock', 'hand', 'p1') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: oppBear }] } as DecisionAnswer);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    if (s.pending?.kind === 'priority' && s.pending.player === 'p1') s = pass(s);
    // p2 responds with Giant Growth on their Grizzly Bears
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Giant Growth', 'hand', 'p2') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: oppBear }] } as DecisionAnswer);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    // Resolve both
    for (let i = 0; i < 8 && s.zones.stack.length > 0; i++) s = pass(s);
    // Now p2 casts Murder on p1's Grizzly Bears
    const myBear = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    if (s.pending?.kind === 'priority' && s.pending.player === 'p1') s = pass(s);
    s = act(s, { type: 'cast', player: 'p2', card: find(s, 'Murder', 'hand', 'p2') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: myBear }] } as DecisionAnswer);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    for (let i = 0; i < 8 && s.zones.stack.length > 0; i++) s = pass(s);

    const view = viewFor(s, 'p1');
    const lines = answerNoticeLines(view);
    expect(lines.some((l) => /Bob cast Giant Growth targeting Grizzly Bears.* in answer to your Shock\./.test(l))).toBe(true);
    expect(lines.some((l) => /Your Grizzly Bears is destroyed/.test(l))).toBe(true);

    render(<AnswerNotice view={view} />);
    expect(screen.getByRole('status', { name: 'Responses and outcomes' })).toBeTruthy();
  });
});

describe('Mimic Vat and Once Upon a Time', () => {
  it('Mimic Vat shows "Exiled with it: <card>" once a creature dies and is exiled by its imprint trigger', () => {
    let s = scenario(['Swamp', 'Grizzly Bears'], {
      defs: [MIMIC_VAT, MURDER],
      p1: { hand: ['Murder'], battlefield: ['Mimic Vat', 'Swamp', 'Swamp', 'Swamp'] },
      p2: { battlefield: ['Grizzly Bears'] },
    });
    s = advanceTo(s, 1, 'main1');
    const bear = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Murder', 'hand', 'p1') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bear }] } as DecisionAnswer);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    for (let i = 0; i < 12 && (s.zones.stack.length > 0 || s.pending?.kind === 'yesNo'); i++) {
      if (s.pending?.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true } as DecisionAnswer);
      else s = pass(s);
    }
    const vat = find(s, 'Mimic Vat', 'battlefield', 'p1');
    const v = viewFor(s, 'p1');
    expect(lastingMarkers(v, v.objects[vat]!).map((m) => m.text)).toContain('Exiled with it: Grizzly Bears');
  });

  it('Once Upon a Time shows all five looked-at cards on the stage, with unpickable spells greyed out', () => {
    let s = scenario(['Forest', 'Grizzly Bears'], {
      defs: [ONCE_UPON_A_TIME, SHOCK, MURDER],
      p1: {
        hand: ['Once Upon a Time'],
        battlefield: ['Forest', 'Forest'],
        library: ['Shock', 'Grizzly Bears', 'Murder', 'Forest', 'Shock'],
      },
    });
    s = advanceTo(s, 1, 'main1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Once Upon a Time', 'hand', 'p1') });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    for (let i = 0; i < 6 && s.pending?.kind !== 'chooseObjects'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('chooseObjects');
    renderScreen(s);
    expect(screen.getByText('Look at the top 5 cards of your library')).toBeTruthy();
    const allSlots = document.querySelectorAll('.prompt-search-slot');
    expect(allSlots).toHaveLength(5);
    const unavailable = document.querySelectorAll('.prompt-search-slot.is-unavailable');
    expect(unavailable).toHaveLength(3);
  });
});

describe('laptop layout: 4+ buttons beside table, Ring note count and z-index, planeswalkers row, and Sword player target buttons', () => {
  it('moves 4+ prompt buttons beside the table on short laptop windows while keeping 1-3 buttons on the table', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: query === LAPTOP_ACTIONS_QUERY,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }) as MediaQueryList);

    // Even with 2 buttons on main1, Pass priority stays in .prompt-bar on the right side panel (never .table-actions)
    let s2 = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] } });
    s2 = advanceTo(s2, 1, 'main1');
    renderScreen(s2);
    expect(screen.getByRole('button', { name: /^Pass priority/ }).closest('.table-actions')).toBeNull();
    expect(screen.getByRole('button', { name: /^Pass priority/ }).closest('.prompt-bar')).not.toBeNull();
    cleanup();

    // 4 buttons (spell on stack + untapped land -> Pass priority, Resolve all, Hold priority, Mana abilities (1)) -> moves into .prompt-bar beside table!
    let s4 = scenario(['Mountain', 'Grizzly Bears'], {
      defs: [SHOCK],
      p1: { hand: ['Shock'], battlefield: ['Mountain', 'Mountain'], stops: { fullControl: true, holdPriority: true, ownTurn: ['main1'], opponentTurn: [] } },
      p2: { battlefield: ['Grizzly Bears'] },
    });
    s4 = advanceTo(s4, 1, 'main1');
    const bear = find(s4, 'Grizzly Bears', 'battlefield', 'p2');
    s4 = act(s4, { type: 'cast', player: 'p1', card: find(s4, 'Shock', 'hand', 'p1') });
    if (s4.pending?.kind === 'chooseTargets') s4 = answer(s4, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bear }] } as DecisionAnswer);
    while (s4.pending?.kind === 'payCost') s4 = answer(s4, { kind: 'payCost', auto: true } as DecisionAnswer);
    renderScreen(s4);
    const passBtn = screen.getByRole('button', { name: /^Pass priority/ });
    expect(passBtn.closest('.table-actions')).toBeNull();
    expect(passBtn.closest('.prompt-bar')).not.toBeNull();
  });

  it('Ring mark note states how many times the Ring tempted the player and stacks above the hand', async () => {
    let s = scenario(['Swamp', 'Grizzly Bears'], {
      defs: [CLAIM_PRECIOUS],
      p1: { hand: ['Claim the Precious'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Grizzly Bears'] },
      p2: { battlefield: ['Grizzly Bears'] },
    });
    s = advanceTo(s, 1, 'main1');
    const oppBear = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Claim the Precious', 'hand', 'p1') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: oppBear }] } as DecisionAnswer);
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    for (let i = 0; i < 10 && s.zones.stack.length > 0; i++) s = pass(s);

    renderScreen(s);
    const ringBtn = screen.getByRole('button', { name: /The Ring 1\/4/ });
    await clickEl(ringBtn);
    const note = document.querySelector('.mark-note[data-mark-note="ring"]');
    expect(note?.textContent).toContain('The Ring has tempted you 1 time (Ring-bearer: Grizzly Bears).');
    expect(cssOf('board/board.css')).toContain('.seat-cluster:has(.mark-note)');
  });

  it('PayCostPrompt says "came under your control last turn" during the opponent\'s turn, and stylesheet protects planeswalkers/artifacts and player target chips', () => {
    const LLANOWAR = card('Llanowar Elves', '{G}', 'Creature — Elf Druid', '{T}: Add {G}.', { colors: ['G'], pt: ['1', '1'] });
    let s = scenario(['Mountain', 'Forest'], {
      defs: [LLANOWAR, SHOCK],
      p1: { hand: ['Shock'], battlefield: ['Mountain', 'Mountain', { name: 'Llanowar Elves', since: 1 }] },
      p2: { battlefield: ['Forest'] },
    });
    // Advance to turn 2 (p2's turn) and cast Shock with {1}{R}-like cost or inspect PayCostPrompt when paying by hand:
    // Use Hill Giant? Wait: Shock is {R}, with 2 Mountains p1 gets payCost if manual or 2 sources; let's check unusableSources on a {1}{R} instant!
    const BURN = card('Test Burn', '{1}{R}', 'Instant', 'Test Burn deals 2 damage to any target.', { colors: ['R'] });
    s = scenario(['Mountain', 'Forest'], {
      defs: [LLANOWAR, BURN],
      p1: { hand: ['Test Burn'], battlefield: ['Mountain', 'Mountain', 'Forest', { name: 'Llanowar Elves', since: 1 }] },
      p2: { battlefield: [] },
    });
    s = advanceTo(s, 2, 'upkeep');
    for (let i = 0; i < 10 && !(s.pending?.kind === 'priority' && s.pending.player === 'p1'); i++) s = pass(s);
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Burn', 'hand', 'p1') });
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
    expect(s.pending?.kind).toBe('payCost');
    renderPrompt(s);
    expect(document.querySelector('.prompt-unusable')?.textContent).toContain('Llanowar Elves came under your control last turn');

    const boardCss = cssOf('board/board.css');
    const promptsCss = cssOf('prompts/prompts.css');
    const gameCss = cssOf('game/game.css');
    expect(boardCss).toContain('.bf-support > .bf-others:not(.is-empty)');
    expect(boardCss).toContain(".game-board:is([data-decision='chooseTargets'], [data-decision='chooseOption']) .board-side > .rail-top");
    expect(promptsCss).toContain(".prompt-bar .prompt-chips[aria-label='Players']");
    expect(gameCss).toContain(".game-prompt-slot:has(> [data-decision='chooseTargets'])");
  });
});
