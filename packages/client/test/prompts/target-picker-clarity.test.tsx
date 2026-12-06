/**
 * The target prompt (CR 601.2c, 115.1): "up to N targets" says how many are chosen and that the most is reached, and players offered as targets in a
 * 4-player game carry their life and hand size. Real engine games; real wordings (Arc Lightning, Mind Rot).
 */
import { act as rtlAct, fireEvent, render, screen } from '@testing-library/react';
import { compileCard, viewFor, type CardDef, type ChooseTargetsDecision, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { ChooseTargetsPrompt } from '../../src/prompts/ChoicePrompts';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { act, find, scenario } from '../../../engine/test/m3/scenario';
import { mpScenario } from '../../../engine/test/m12/rules/helpers';

function card(name: string, type: string, text: string, o: Record<string, unknown> = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...o } as unknown as OracleCard);
}
const ARC = card('Arc Lightning', 'Sorcery', 'Arc Lightning deals 3 damage divided as you choose among one, two, or three targets.');
const MIND_ROT = card('Mind Rot', 'Sorcery', 'Target player discards two cards.');
const BEARS = card('Grizzly Bears', 'Creature — Bear', '', { power: '2', toughness: '2' });
const SIEGE = card('Test Siege', 'Battle — Siege', '', { defense: '5' });
const JACE = card('Jace Beleren', 'Legendary Planeswalker — Jace', '+2: Each player draws a card.', { loyalty: '3' });

const show = (s: GameState) => {
  const view = viewFor(s, 'p1');
  const d = view.pending as ChooseTargetsDecision;
  expect(d.kind).toBe('chooseTargets');
  return render(<ChooseTargetsPrompt d={d} view={view} legal={[]} answer={() => {}} act={() => {}} busy={false} />);
};

describe('the target prompt', () => {
  it('Arc Lightning: every kind of target is offered, and the count of chosen targets is shown up to the most allowed', () => {
    let s: GameState = scenario([], {
      p1: { hand: ['Arc Lightning'] },
      p2: { battlefield: ['Grizzly Bears', { name: 'Jace Beleren', counters: { loyalty: 3 } }, { name: 'Test Siege', counters: { defense: 5 } }] },
      defs: [ARC, BEARS, SIEGE, JACE],
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Arc Lightning', 'hand', 'p1') });
    const { container } = show(s);
    const detail = () => container.querySelector('.prompt-detail')!.textContent;
    expect(detail()).toContain('0 of 3 chosen.');
    for (const n of [/^Bob/, /Grizzly Bears/, /Jace Beleren/, /Test Siege/]) expect(screen.getByRole('button', { name: n })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Grizzly Bears/ }));
    expect(detail()).toContain('1 of 3 chosen.');
    fireEvent.click(screen.getByRole('button', { name: /Jace Beleren/ }));
    fireEvent.click(screen.getByRole('button', { name: /Test Siege/ }));
    expect(detail()).toContain('3 of 3 chosen: click a chosen one to take it back first.');
    fireEvent.click(screen.getByRole('button', { name: /^Bob/ }));
    expect(screen.getByRole('button', { name: /^Bob/ }).getAttribute('aria-pressed')).toBe('false');
  });

  it('Mind Rot in a 4-player game: each player is offered with life and hand size; no count for a single target', () => {
    let s = mpScenario({ defs: [MIND_ROT], zones: { p1: { hand: ['Mind Rot'] }, p3: { hand: ['Plains', 'Plains'] } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Mind Rot', 'hand', 'p1') });
    const { container } = show(s);
    expect(screen.getByRole('button', { name: 'Alice (you, 20 life, 1 card in hand)' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Bob (20 life, 0 cards in hand)' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Carol (20 life, 2 cards in hand)' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Dan (20 life, 0 cards in hand)' })).toBeTruthy();
    expect(container.querySelector('.prompt-detail')!.textContent).toBe('Choose 1: target player. Only legal targets can be chosen.');
  });

  it('Arc Lightning: each chosen target is marked on the table, and once three are chosen the other candidates stop glowing', () => {
    let s: GameState = scenario([], {
      p1: { hand: ['Arc Lightning'] },
      p2: { battlefield: ['Grizzly Bears', { name: 'Jace Beleren', counters: { loyalty: 3 } }, { name: 'Test Siege', counters: { defense: 5 } }] },
      defs: [ARC, BEARS, SIEGE, JACE],
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Arc Lightning', 'hand', 'p1') });
    const view = viewFor(s, 'p1');
    const d = view.pending as ChooseTargetsDecision;
    const store = new SelectionStore();
    const press = (id: string) => rtlAct(() => store.click(id));
    render(
      <PromptSelectionProvider store={store}>
        <ChooseTargetsPrompt d={d} view={view} legal={[]} answer={() => {}} act={() => {}} busy={false} />
      </PromptSelectionProvider>,
    );
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    const jace = find(s, 'Jace Beleren', 'battlefield', 'p2');
    const siege = find(s, 'Test Siege', 'battlefield', 'p2');
    expect(store.snapshot().marks).toEqual({});
    expect([...store.snapshot().selectable].sort()).toEqual([...d.objects, ...d.players].sort());
    fireEvent.click(screen.getByRole('button', { name: /^Bob/ }));
    expect(store.snapshot().marks).toEqual({ p2: 'Chosen target 1 of 3' });
    press(bears);
    press(jace);
    expect(store.snapshot().marks).toEqual({ p2: 'Chosen target 1 of 3', [bears]: 'Chosen target 2 of 3', [jace]: 'Chosen target 3 of 3' });
    // the most are chosen: only the chosen ones stay clickable on the table (to take one back); the siege and Alice no longer glow
    expect([...store.snapshot().selectable].sort()).toEqual(['p2', bears, jace].sort());
    press(siege);
    expect(store.snapshot().selected.has(siege)).toBe(false);
    press(jace);
    expect(store.snapshot().marks).toEqual({ p2: 'Chosen target 1 of 3', [bears]: 'Chosen target 2 of 3' });
    expect(store.snapshot().selectable.has(siege)).toBe(true);
  });

  it('Mind Rot: the one chosen player is marked "Chosen target"', () => {
    let s = mpScenario({ defs: [MIND_ROT], zones: { p1: { hand: ['Mind Rot'] } } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Mind Rot', 'hand', 'p1') });
    const view = viewFor(s, 'p1');
    const store = new SelectionStore();
    const press = (id: string) => rtlAct(() => store.click(id));
    render(
      <PromptSelectionProvider store={store}>
        <ChooseTargetsPrompt d={view.pending as ChooseTargetsDecision} view={view} legal={[]} answer={() => {}} act={() => {}} busy={false} />
      </PromptSelectionProvider>,
    );
    press('p3');
    expect(store.snapshot().marks).toEqual({ p3: 'Chosen target' });
    press('p2');
    expect(store.snapshot().marks).toEqual({ p2: 'Chosen target' });
  });
});
