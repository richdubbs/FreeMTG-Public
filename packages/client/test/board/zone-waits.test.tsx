/**
 * Why a card outside the hand can't be cast now, in the browser app: the graveyard viewer gives a plain card no note and gives flashback's real reason (the
 * mana), and the exile viewer says why a card foretold or plotted this turn waits (CR 702.34a, 702.143a, 702.170d).
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { compileCard, listLegalActions, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { drive } from '../../../engine/test/m5/cr-examples/helpers';
import { act, scenario } from '../prompts/harness';

function card(name: string, type: string, text: string, cost: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Divination', 'Sorcery', 'Draw two cards.', '{2}{U}'),
  card('Faithless Looting', 'Sorcery', 'Draw two cards, then discard two cards.\nFlashback {2}{R} (You may cast this card from your graveyard for its flashback cost. Then exile it.)', '{R}'),
  card('Saw It Coming', 'Instant', 'Counter target spell.\nForetell {1}{U} (During your turn, you may pay {2} and exile this card from your hand face down. Cast it on a later turn for its foretell cost.)', '{1}{U}{U}'),
];
const board = (s: GameState) => render(<GameBoard view={viewFor(s, 'p1')} legalActions={listLegalActions(s, 'p1')} interaction={{ onObjectClick: () => {} }} />);

describe('the zone viewers say why a card outside the hand waits', () => {
  it('graveyard: no note on Divination; Faithless Looting names the mana it lacks', () => {
    const s = scenario(['Island'], { defs: DEFS, p1: { graveyard: ['Divination', 'Faithless Looting'], battlefield: ['Island', 'Island'] } });
    board(s);
    fireEvent.click(screen.getByRole('button', { name: /^Alice's graveyard: 2 cards$/ }));
    const dialog = screen.getByRole('dialog', { name: "Alice's graveyard" });
    expect(within(dialog).getAllByText(/^Not now:/).map((e) => e.textContent)).toEqual(["Not now: You can't pay {2}{R} with the mana you can produce. It needs {R}, but none of your untapped mana sources can make red mana."]);
  });

  it('exile: a card foretold this turn says it can be cast on a later turn', () => {
    let s = scenario(['Island'], { defs: DEFS, p1: { hand: ['Saw It Coming'], battlefield: ['Island', 'Island', 'Island'] } });
    const foretell = listLegalActions(s, 'p1').find((a) => a.label === 'Foretell Saw It Coming ({2})')!;
    s = drive(act(s, foretell.action));
    expect(s.zones.exile).toHaveLength(1);
    board(s);
    fireEvent.click(screen.getByRole('button', { name: /^Alice's exile: 1 card$/ }));
    const dialog = screen.getByRole('dialog', { name: "Alice's exile" });
    expect(within(dialog).getAllByText(/^Not now:/).map((e) => e.textContent)).toEqual(['Not now: It was foretold this turn: it can be cast on a later turn.']);
  });
});
