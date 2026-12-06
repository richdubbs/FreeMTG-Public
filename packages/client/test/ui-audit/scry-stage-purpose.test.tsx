// The board's stage for a scry or surveil says where the chosen cards go, as the prompt beside it does (CR 701.22a, 701.25a).
import { render } from '@testing-library/react';
import { compileCard, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView } from '../../src/connection/useGame';
import { lookPurpose } from '../../src/prompts/ChoicePrompts';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { castAuto, passUntil, scenario, StateConnection } from '../prompts/harness';

const OPT = compileCard({ name: 'Opt', layout: 'normal', mana_cost: '{U}', type_line: 'Instant', colors: ['U'], oracle_text: 'Scry 1.\nDraw a card.' } as OracleCard);
const SURVEIL = compileCard({ name: 'Test Surveil', layout: 'normal', mana_cost: '{U}', type_line: 'Instant', colors: ['U'], oracle_text: 'Surveil 2.' } as OracleCard);

function Board({ conn }: { conn: StateConnection }) {
  const view = useGameView(conn);
  return <GameBoard view={view} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
}

function stageFor(card: string): { title: string | null; sub: string } {
  let s: GameState = scenario(['Island', 'Grizzly Bears', 'Hill Giant'], {
    defs: [OPT, SURVEIL], p1: { hand: [card], battlefield: ['Island'], library: ['Grizzly Bears', 'Hill Giant', 'Island', 'Island'] },
  });
  s = castAuto(s, card);
  s = passUntil(s, (x) => x.pending?.kind === 'chooseObjects' && x.pending.player === 'p1', 'the look');
  const conn = new StateConnection(s);
  render(<PromptSelectionProvider store={new SelectionStore()}><Board conn={conn} /></PromptSelectionProvider>);
  const st = document.querySelector<HTMLElement>('.prompt-stage')!;
  return { title: st.getAttribute('aria-label'), sub: st.querySelector('.prompt-stage-sub')!.textContent ?? '' };
}

describe('scry and surveil on the stage', () => {
  it('Opt: the stage says the chosen card goes on the bottom', () => {
    const { title, sub } = stageFor('Opt');
    expect(title).toBe('Look at the top 1 card of your library');
    expect(sub).toBe('Choose up to 1 (0 chosen) from these cards. The cards you choose go on the bottom of your library; the others stay on top.');
  });
  it('Surveil 2: the stage says the chosen cards go into the graveyard', () => {
    expect(stageFor('Test Surveil').sub).toContain('The cards you choose go into your graveyard; the others stay on top.');
  });
  it('other looks keep their words', () => {
    expect(lookPurpose('Choose a card to put into your hand.')).toBeNull();
    expect(lookPurpose("Fateseal 2: choose the cards to put on the bottom of Bob's library, in order (the first one ends up highest).")).toBe("The cards you choose go on the bottom of Bob's library; the others stay on top.");
  });
});
