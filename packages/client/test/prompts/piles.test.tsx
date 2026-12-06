/**
 * Fact or Fiction (CR 608.2d) on screen, driven with the real engine: the player who separates sees each card's pile and both piles named as they stand;
 * the player who chooses sees both piles' cards on the stage and chooses one by clicking it.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import type { CardDef, GameState, OracleCard } from '@openmtg/engine';
import { compileCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView } from '../../src/connection/useGame';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { act, castAuto, scenario } from '../../../engine/test/m3/scenario';
import { StateConnection } from './harness';

function Board({ conn }: { conn: StateConnection }) {
  const view = useGameView(conn);
  return <GameBoard view={view} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
}
const renderOnBoard = (state: GameState) => render(<PromptSelectionProvider store={new SelectionStore()}><Board conn={new StateConnection(state)} /></PromptSelectionProvider>);

const fof: CardDef = compileCard({ name: 'Fact or Fiction', layout: 'normal', mana_cost: '{3}{U}', type_line: 'Instant', colors: ['U'], keywords: [], oracle_text: 'Reveal the top five cards of your library. An opponent separates those cards into two piles. Put one pile into your hand and the other into your graveyard.' } as OracleCard);
const LIBRARY = ['Serra Angel', 'Lightning Bolt', 'Craw Wurm', 'Counterspell', 'Grizzly Bears'];

/** `caster` casts Fact or Fiction; the state at the separating question. */
function atSeparation(caster: 'p1' | 'p2'): GameState {
  let s = scenario([...LIBRARY, 'Island'], { defs: [fof], [caster]: { hand: ['Fact or Fiction'], battlefield: ['Island', 'Island', 'Island', 'Island'], library: LIBRARY } });
  if (caster === 'p2') while (s.pending && s.pending.player !== 'p2') s = act(s, { type: 'pass', player: s.pending.player });
  s = castAuto(s, 'Fact or Fiction', { player: caster });
  for (let i = 0; i < 10 && s.pending && !(s.pending.kind === 'chooseObjects' && /two piles/.test(s.pending.prompt)); i++) s = act(s, { type: 'pass', player: s.pending.player });
  expect(s.pending?.kind).toBe('chooseObjects');
  return s;
}

describe('Fact or Fiction on screen', () => {
  it('separating: every card says its pile, and the piles are named as they stand', () => {
    const s = atSeparation('p2');
    expect(s.pending!.player).toBe('p1');
    renderOnBoard(s);
    expect(screen.getByText('Separate these cards into two piles')).toBeTruthy();
    expect(screen.getAllByText(/^Pile 1: no cards\. Pile 2: Serra Angel, Lightning Bolt, Craw Wurm, Counterspell, Grizzly Bears\.$/).length).toBeGreaterThan(0);
    const stage = screen.getByRole('group', { name: 'Cards you can choose' });
    fireEvent.click(within(stage).getByRole('button', { name: /^Serra Angel/ }));
    expect(screen.getAllByText(/^Pile 1: Serra Angel\. Pile 2: Lightning Bolt, Craw Wurm, Counterspell, Grizzly Bears\.$/).length).toBeGreaterThan(0);
    expect(within(stage).getAllByText('Pile 1')).toHaveLength(1);
    expect(within(stage).getAllByText('Pile 2')).toHaveLength(4);
  });

  it('choosing: both piles are on the stage with their cards, and a click on a pile chooses it', () => {
    let s = atSeparation('p1');
    const d = s.pending!;
    const serra = (d as { options: string[] }).options.find((id) => s.objects[id]!.defId === 'Serra Angel')!;
    s = act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'chooseObjects', ids: [serra] } });
    expect(s.pending?.kind).toBe('chooseOption');
    expect(s.pending!.player).toBe('p1');
    renderOnBoard(s);
    const piles = screen.getByRole('group', { name: 'Piles' });
    const shown = [...piles.querySelectorAll('.prompt-pile')].map((row) => [...row.querySelectorAll('[data-stage-id]')].map((e) => s.objects[e.getAttribute('data-stage-id')!]!.defId));
    expect(shown).toEqual([['Serra Angel'], ['Lightning Bolt', 'Craw Wurm', 'Counterspell', 'Grizzly Bears']]);
    fireEvent.click(within(piles).getByRole('button', { name: 'Pile 2: 4 cards' }));
    expect(within(piles).getByRole('button', { name: 'Pile 2: 4 cards' }).getAttribute('aria-pressed')).toBe('true');
  });
});
