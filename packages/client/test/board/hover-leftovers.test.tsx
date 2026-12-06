/**
 * Explanations that were only in hover text, now visible (the app removes hover text, src/app/noHoverText.ts): the companion slot's note, the objectless
 * special action's line under the action bar, the mana pool's note, the card close-up's counters and printed values, a greyed-out player's reason in a
 * choice among players, the commander tax's note and the stack's order. Runs with the hover-text remover installed where a component is drawn.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { viewFor, type ChooseOptionDecision, type GameState, type ManaUnit } from '@openmtg/engine';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installNoHoverText } from '../../src/app/noHoverText';
import { GameBoard } from '../../src/board';
import { overlayLines, type Overlay } from '../../src/board/CardOverlay';
import { ManaPool } from '../../src/board/ManaPool';
import { MARK_HELP } from '../../src/board/markHelp';
import { createGame } from '@openmtg/engine';
import { clone } from '../../../engine/src/util/clone';
import { compiledDefs } from '../../../engine/test/fixtures';
import { act, put } from '../../../engine/test/m3/scenario';
import { act as mpAct, drive, find, mpScenario, resolveStack } from '../../../engine/test/m12/rules/helpers';
import { renderPrompt } from '../prompts/harness';
import { ALICE, editable, playGame } from './fixtures';

let stop: (() => void) | undefined;
beforeEach(() => {
  stop = installNoHoverText(document);
});
afterEach(() => {
  stop?.();
  stop = undefined;
  cleanup();
});

const LURRUS = 'Lurrus of the Dream-Den';

function companionGame(lands = 3): GameState {
  const deck = Array(40).fill('Plains') as string[];
  let s = clone(createGame({
    seed: 'hover-leftovers',
    players: [{ id: 'p1', name: 'Alice', deck, companion: LURRUS, stops: { fullControl: true } }, { id: 'p2', name: 'Bob', deck, stops: { fullControl: true } }],
    defs: compiledDefs(['Plains', 'Mountain', LURRUS]),
    options: { startingPlayer: 'p1', skipMulligans: true },
  }));
  for (let i = 0; i < lands; i++) put(s, 'p1', 'battlefield', 'Mountain');
  while (s.turn.step !== 'main1') s = act(s, { type: 'pass', player: s.pending!.player });
  return s;
}

describe('visible explanations that were hover-only', () => {
  it('the companion slot opens a note: how it is put into the hand, and where it is now', () => {
    render(<GameBoard view={viewFor(companionGame(), 'p2')} />);
    const where = screen.getByRole('button', { name: 'Companion (outside the game)' });
    expect(where.getAttribute('title')).toBeNull();
    fireEvent.click(where);
    const note = document.querySelector('[data-mark-note="companion"]')!;
    expect(note.textContent).toContain(MARK_HELP.companion.text);
    expect(note.textContent).toContain(`${LURRUS} is still outside the game.`);
    fireEvent.click(where);
    expect(document.querySelector('[data-mark-note]')).toBeNull();
  });

  it('the companion special action is explained in a line under the action bar', () => {
    renderPrompt(companionGame());
    const line = document.querySelector('.prompt-special-note')!;
    expect(line.textContent).toMatch(/^Companion: pay 3 and put Lurrus.*doesn't use the stack.*Once per game, in a main phase of your turn with an empty stack/);
  });

  it('the mana pool opens a note with the restriction in words and whether it empties', () => {
    const game = playGame(2);
    const c = game.captured.find((x) => x.view.viewer === ALICE && x.view.turn.activePlayer === ALICE && x.view.turn.step === 'main1')!;
    const units: ManaUnit[] = [{ type: 'G', restriction: { spells: { multicolored: true } } as ManaUnit['restriction'] }, { type: 'G' }];
    const v = editable(c.view);
    v.players = v.players.map((p) => (p.id === ALICE ? { ...p, manaPool: units } : p));
    render(<ManaPool pool={units} ownerName="Alice" view={v} owner={ALICE} />);
    fireEvent.click(screen.getByRole('button', { name: "What Alice's mana pool holds" }));
    const note = document.querySelector('[data-mark-note="manaPool"]')!;
    expect(note.textContent).toContain('1 {G}: This mana can be spent only in a restricted way.');
    expect(note.textContent).toContain('All of it empties when this step ends.');
  });

  it("the card close-up names each counter chip and the printed values behind a changed one", () => {
    const overlay: Overlay = {
      counters: [{ name: 'stun', n: 3, icon: 'S', count: '3', title: '' }, { name: '+1/+1', n: 2, icon: '+1/+1', count: '×2', title: '' }],
      pt: { power: { text: '4', tone: 'up' }, toughness: { text: '4', tone: 'up' }, title: '', printed: '2/2' },
    };
    expect(overlayLines(overlay).map((l) => l.text)).toEqual(['Counters: 3 stun, 2 +1/+1', 'Printed power/toughness: 2/2']);
    expect(overlayLines(null)).toEqual([]);
  });

  it('a greyed-out player in a choice among players says why, in visible text', () => {
    const SIEGE = 'Invasion of Tarkir // Defiant Thundermaw';
    let s = mpScenario({ cards: [SIEGE, 'Mountain'], zones: { p1: { hand: [SIEGE], battlefield: ['Mountain', 'Mountain'] } } });
    s = resolveStack(drive(mpAct(s, { type: 'cast', player: 'p1', card: find(s, SIEGE, 'hand', 'p1') })));
    const d = s.pending as ChooseOptionDecision;
    const greyed = { ...s, pending: { ...d, options: d.options.map((o) => (o.id === 'p4' ? { ...o, disabled: 'it has hexproof' } : o)) } } as GameState;
    renderPrompt(greyed);
    expect(document.querySelector('[data-reason-for="p4"]')!.textContent).toMatch(/^Not possible: Dan.*: it has hexproof$/);
  });
});
