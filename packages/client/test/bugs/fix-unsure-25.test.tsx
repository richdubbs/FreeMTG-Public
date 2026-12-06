/** The stack panel's X for abilities, and the prompt's wording when the board is still showing the last move. */
import { render, screen, within } from '@testing-library/react';
import type { GameView } from '@openmtg/engine';
import { GameBoard } from '../../src/board';
import { describe, expect, it } from 'vitest';
import { stackItems } from '../../src/board';
import { BUSY_MESSAGE } from '../../src/connection/PacedConnection';
import { PromptBar } from '../../src/prompts/PromptBar';
import { ALICE, BOB, editable, playGame } from '../board/fixtures';
import { StateConnection, click, scenario } from '../prompts/harness';

describe('stack panel X', () => {
  const game = playGame(5, undefined, (s) => s.zones.stack.length > 0);
  const asAbility = (text: string) => {
    const v = editable(game.kept[0]!.view);
    const id = v.zones.stack[v.zones.stack.length - 1]!;
    const o = v.objects[id]!;
    v.objects[id] = { ...o, kind: 'ability', stack: { ...o.stack!, kind: 'triggered', x: 0, inline: { text } } } as typeof o;
    return stackItems(v)[0]!;
  };
  it('an ability whose text has no X (cascade) shows no X', () => {
    expect(asAbility('When you cast this spell, cascade.').x).toBeUndefined();
  });
  it('an ability with no known text keeps its X', () => {
    expect(asAbility('').x).toBe(0);
  });
  it('an ability whose text uses X shows it', () => {
    expect(asAbility('It deals X damage to any target.').x).toBe(0);
  });
});

describe('prompt refusal wording', () => {
  const board = () => scenario(['Mountain', 'Lightning Bolt'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain'] } });
  it('the board still animating says "Wait", not "Not allowed"', async () => {
    const conn = new StateConnection(board());
    (conn as { act: StateConnection['act'] }).act = async () => ({ ok: false, error: { message: BUSY_MESSAGE, rules: [] } });
    render(<PromptBar connection={conn} armDelayMs={0} />);
    await click('Pass priority');
    const alert = screen.getByRole('alert').textContent ?? '';
    expect(alert).toContain('Wait:');
    expect(alert).not.toContain('Not allowed');
  });
  it('a rules refusal still says "Not allowed"', async () => {
    const conn = new StateConnection(board());
    (conn as { act: StateConnection['act'] }).act = async () => ({ ok: false, error: { message: 'Not now.', rules: ['CR 117.1'] } });
    render(<PromptBar connection={conn} armDelayMs={0} />);
    await click('Pass priority');
    expect(screen.getByRole('alert').textContent).toContain('Not allowed:');
  });
});

describe('player panel: who decides', () => {
  it('CR 509.1, 724.1: a decision Alice makes for Bob (Master Warcraft) lights Alice, not Bob', () => {
    const game = playGame(5);
    const c = game.captured.find((x) => x.turn === 5 && x.step === 'main1')!;
    const v = editable(c.view);
    v.pending = { kind: 'priority', id: 'd-x', player: BOB, decidedBy: ALICE, prompt: 'Your blockers' } as GameView['pending'];
    const { container } = render(<GameBoard view={v} />);
    const panel = (p: string) => container.querySelector<HTMLElement>(`.player-panel[data-player-id="${p}"]`)!;
    expect(panel(ALICE).querySelector('.badge-deciding')).not.toBeNull();
    expect(panel(BOB).querySelector('.badge-deciding')).toBeNull();
  });
});
