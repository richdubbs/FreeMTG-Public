/**
 * Casting from the graveyard in the browser app (CR 601.3, 118.9, 702.34a, 307.1, 602.5d): the action menu shows what a way from the graveyard costs (flashback's
 * own cost, retrace's added discard), and the graveyard viewer says why a card with such a way can't be used right now (a flashback sorcery during combat,
 * unearth only as a sorcery), while a card that can be cast now gets no such note.
 */
import { fireEvent, render, screen, within } from '@testing-library/react';
import { compileCard, listLegalActions, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { click, find, pass, renderPrompt, scenario } from '../prompts/harness';

function card(name: string, type: string, text: string, cost: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Think Twice', 'Instant', 'Draw a card.\nFlashback {2}{U} (You may cast this card from your graveyard for its flashback cost. Then exile it.)', '{1}{U}'),
  card('Deep Analysis', 'Sorcery', 'Target player draws two cards.\nFlashback—{1}{U}, Pay 3 life.', '{3}{U}'),
  card('Mind Rot', 'Sorcery', 'Target player discards two cards.\nRetrace (You may cast this card from your graveyard by discarding a land card in addition to paying its other costs.)', '{2}{B}'),
  card('Dregscape Zombie', 'Creature — Zombie', 'Unearth {B} ({B}: Return this card from your graveyard to the battlefield. It gains haste. Exile it at the beginning of the next end step or if it would leave the battlefield. Unearth only as a sorcery.)', '{1}{B}', ['2', '1']),
];
const start = (): GameState =>
  scenario(['Island', 'Swamp', 'Forest'], { defs: DEFS, p1: { battlefield: [...Array(4).fill('Island'), ...Array(4).fill('Swamp')], graveyard: ['Think Twice', 'Deep Analysis', 'Mind Rot', 'Dregscape Zombie'], hand: ['Forest'] } });

describe('casting from the graveyard: the cost is shown, and a card that waits says why', () => {
  it('CR 118.9, 702.34a, 702.81a: the menu of a graveyard card names the cost of each way', async () => {
    const s = start();
    renderPrompt(s);
    await click(/^Think Twice/);
    expect(screen.getByRole('button', { name: 'Cast Think Twice with flashback ({2}{U})' })).toBeTruthy();
    await click(/^Mind Rot/);
    expect(screen.getByRole('button', { name: 'Cast Mind Rot (from your graveyard: its mana cost, and discard a land card)' })).toBeTruthy();
  });

  it('CR 307.1, 602.5d: during combat the graveyard viewer says why the sorcery and the unearth wait; the instant has no note', () => {
    let s = start();
    for (let i = 0; i < 40 && s.turn.step !== 'beginCombat'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('priority');
    const view = viewFor(s, 'p1');
    render(<GameBoard view={view} legalActions={listLegalActions(s, 'p1')} interaction={{ onObjectClick: () => {} }} />);
    fireEvent.click(screen.getByRole('button', { name: /^Alice's graveyard: 4 cards, 1 playable$/ }));
    const dialog = screen.getByRole('dialog', { name: "Alice's graveyard" });
    const noteOf = (name: string) => dialog.querySelector(`[data-object-id="${find(s, name, 'graveyard', 'p1')}"]`)!.closest('.zone-card-wait')?.querySelector('.zone-wait')?.textContent;
    expect(noteOf('Deep Analysis')).toBe('Not now: You can only cast a sorcery during your main phase.');
    expect(noteOf('Mind Rot')).toBe('Not now: You can only cast a sorcery during your main phase.');
    expect(noteOf('Dregscape Zombie')).toBe('Not now: You can only activate this ability during your main phase.');
    expect(noteOf('Think Twice')).toBeUndefined();
    expect(within(dialog).getAllByText(/^Not now:/)).toHaveLength(3);
  });

  it('another player\'s graveyard gets no notes', () => {
    let s = start();
    for (let i = 0; i < 40 && s.turn.step !== 'beginCombat'; i++) s = pass(s);
    render(<GameBoard view={viewFor(s, 'p2')} legalActions={[]} />);
    fireEvent.click(screen.getByRole('button', { name: /^Alice's graveyard: 4 cards$/ }));
    expect(screen.getByRole('dialog', { name: "Alice's graveyard" }).querySelector('.zone-wait')).toBeNull();
  });
});
