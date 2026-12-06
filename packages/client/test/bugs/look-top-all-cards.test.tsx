/**
 * "Look at the top six cards of your library. You may reveal a legendary creature card from among them" (Kolvori, God of Kinship; CR 701.20, 608.2d): the stage
 * shows all six cards looked at, the ones that can't be chosen dimmed, also when none can be chosen; before, it showed only the cards that could be chosen, and
 * nothing at all when none could.
 */
import { render } from '@testing-library/react';
import { compileCard, legalActions, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { useGameView } from '../../src/connection/useGame';
import { PromptBar } from '../../src/prompts/PromptBar';
import { PromptSelectionProvider, SelectionStore } from '../../src/prompts/selection';
import { act, pass, scenario, StateConnection } from '../prompts/harness';

function Board({ conn }: { conn: StateConnection }) {
  const view = useGameView(conn);
  return <GameBoard view={view} prompt={<PromptBar connection={conn} armDelayMs={0} />} />;
}

const SEEKER = compileCard({
  name: 'Test Seeker', layout: 'normal', mana_cost: '{0}', type_line: 'Artifact', colors: [], keywords: [],
  oracle_text: '{T}: Look at the top six cards of your library. You may reveal a legendary creature card from among them and put it into your hand. Put the rest on the bottom of your library in a random order.',
} as unknown as OracleCard);

function look(library: string[]): StateConnection {
  let s: GameState = scenario(['Grizzly Bears', 'Isamaru, Hound of Konda', 'Forest'], { defs: [SEEKER], p1: { battlefield: ['Test Seeker'], library } } as never);
  s = act(s, legalActions(s, 'p1').find((x) => x.action.type === 'activate' && x.label.includes('Look at the top six'))!.action);
  for (let i = 0; i < 4 && s.pending?.kind === 'priority'; i++) s = pass(s);
  expect(s.pending?.kind).toBe('chooseObjects');
  return new StateConnection(s);
}
function stage(conn: StateConnection): HTMLElement {
  render(
    <PromptSelectionProvider store={new SelectionStore()}>
      <Board conn={conn} />
    </PromptSelectionProvider>,
  );
  return document.querySelector<HTMLElement>('.prompt-stage')!;
}
const slots = (el: HTMLElement) => [...el.querySelectorAll('.prompt-search-slot')].map((e) => e.getAttribute('aria-label'));

describe('look at the top six: the stage shows every card looked at', () => {
  const lib = ['Grizzly Bears', 'Forest', 'Grizzly Bears', 'Forest', 'Grizzly Bears', 'Forest', 'Isamaru, Hound of Konda'];
  it('none can be chosen: six cards, all dimmed, and the stage says so', () => {
    const el = stage(look(lib));
    expect(el).not.toBeNull();
    expect(el.getAttribute('aria-label')).toBe('Look at the top 6 cards of your library');
    expect(slots(el)).toHaveLength(6);
    expect(slots(el).every((l) => /can't be chosen/.test(l ?? ''))).toBe(true);
    expect(el.textContent).toMatch(/None of these 6 cards can be chosen\./);
  });
  it('one can be chosen: all six shown, five dimmed', () => {
    const el = stage(look(['Isamaru, Hound of Konda', ...lib.slice(1, 6)]));
    expect(slots(el)).toHaveLength(6);
    expect(slots(el)[0]).toBe('Isamaru, Hound of Konda');
    expect(slots(el).filter((l) => /can't be chosen/.test(l ?? ''))).toHaveLength(5);
  });
});
