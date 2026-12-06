/**
 * A graveyard card that an effect gave flashback (Past in Flames: "Each instant and sorcery card in your graveyard gains flashback until end of turn",
 * CR 702.34a, 613.1f): the card's picture shows only its printed text, so the graveyard viewer says it under the card, in either player's graveyard. A card
 * with its own printed flashback gets no such note.
 */
import { fireEvent, render, screen } from '@testing-library/react';
import { compileCard, listLegalActions, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { act, answer, find, pass, scenario } from '../prompts/harness';

function card(name: string, type: string, text: string, cost: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const DEFS = [
  card('Past in Flames', 'Sorcery', 'Each instant and sorcery card in your graveyard gains flashback until end of turn. The flashback cost is equal to its mana cost.\nFlashback {4}{R}', '{3}{R}'),
  card('Lightning Bolt', 'Instant', 'Lightning Bolt deals 3 damage to any target.', '{R}'),
  card('Think Twice', 'Instant', 'Draw a card.\nFlashback {2}{U}', '{1}{U}'),
];

function afterPastInFlames(): GameState {
  let s = scenario(['Mountain', 'Island'], { defs: DEFS, p1: { battlefield: Array(6).fill('Mountain'), hand: ['Past in Flames'], graveyard: ['Lightning Bolt', 'Think Twice'] } });
  for (let i = 0; i < 10 && s.turn.step !== 'main1'; i++) s = pass(s);
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Past in Flames', 'hand', 'p1') });
  for (let i = 0; i < 5 && s.pending?.kind !== 'priority'; i++) s = answer(s, { kind: 'payCost', auto: true });
  for (let i = 0; i < 5 && s.zones.stack.length > 0; i++) s = pass(s);
  expect(s.zones.stack).toHaveLength(0);
  return s;
}
const noteOf = (s: GameState, dialog: HTMLElement, name: string) =>
  dialog.querySelector(`[data-object-id="${find(s, name, 'graveyard', 'p1')}"]`)!.closest('.zone-card-wait')?.querySelector('.zone-gained')?.textContent;

describe('graveyard viewer: a way from the graveyard an effect gave', () => {
  it('the opponent sees that Lightning Bolt has flashback now; Think Twice (printed flashback) gets no note', () => {
    const s = afterPastInFlames();
    render(<GameBoard view={viewFor(s, 'p2')} legalActions={[]} />);
    fireEvent.click(screen.getByRole('button', { name: /^Alice's graveyard/ }));
    const dialog = screen.getByRole('dialog', { name: "Alice's graveyard" });
    expect(noteOf(s, dialog, 'Lightning Bolt')).toBe('Has flashback from an effect');
    expect(noteOf(s, dialog, 'Think Twice')).toBeUndefined();
    expect(noteOf(s, dialog, 'Past in Flames')).toBeUndefined();
  });
  it('the owner sees it too, beside the Cast button', () => {
    const s = afterPastInFlames();
    render(<GameBoard view={viewFor(s, 'p1')} legalActions={listLegalActions(s, 'p1')} interaction={{ onObjectClick: () => {} }} />);
    fireEvent.click(screen.getByRole('button', { name: /^Alice's graveyard/ }));
    expect(noteOf(s, screen.getByRole('dialog', { name: "Alice's graveyard" }), 'Lightning Bolt')).toBe('Has flashback from an effect');
  });
});
