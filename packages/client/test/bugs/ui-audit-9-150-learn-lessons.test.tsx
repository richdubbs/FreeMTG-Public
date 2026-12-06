/**
 * Learn (CR 701.48a, 400.11b): the Lessons the player owns outside the game are offered by name; no copy of them is on the board to look at, so each Lesson
 * option shows the card's mana cost, type line and rules text under it. Real Oracle wordings (Igneous Inspiration, Introduction to Prophecy, Elemental
 * Summoning).
 */
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { act, answer, find, passBoth, renderPrompt, scenario } from '../prompts/harness';
import { manaCostName } from '../../src/cards';

function card(name: string, type: string, text: string, cost: string): CardDef {
  return compileCard({ name, layout: 'normal', type_line: type, oracle_text: text, mana_cost: cost, colors: [] } as OracleCard as never);
}
const REMINDER = '(You may reveal a Lesson card you own from outside the game and put it into your hand, or discard a card to draw a card.)';
const IGNEOUS = card('Igneous Inspiration', 'Sorcery', `Igneous Inspiration deals 3 damage to any target.\nLearn. ${REMINDER}`, '{0}');
const PROPHECY = card('Introduction to Prophecy', 'Sorcery — Lesson', 'Scry 2, then draw a card.', '{3}');
const ELEMENTAL = card('Elemental Summoning', 'Sorcery — Lesson', 'Create a 4/4 blue and red Elemental creature token.', '{3}{U/R}{U/R}');

function learning(): GameState {
  let s = scenario([], { p1: { hand: ['Igneous Inspiration', 'Igneous Inspiration'] }, defs: [IGNEOUS, PROPHECY, ELEMENTAL] });
  s.outside = { p1: [PROPHECY.id, ELEMENTAL.id], p2: [] };
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Igneous Inspiration', 'hand', 'p1') });
  if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
  while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  return passBoth(s);
}

describe('learn: each Lesson outside the game is shown with its cost, type and text', () => {
  it('the learn question lists the Lessons with what they do', () => {
    const s = learning();
    expect(s.pending?.kind).toBe('chooseOption');
    renderPrompt(s);
    const options = screen.getByRole('group', { name: 'Options' });
    const prophecy = within(options).getByTestId(`outside-card-lesson:${PROPHECY.id}`);
    expect(prophecy.textContent).toContain('Sorcery — Lesson');
    expect(prophecy.textContent).toContain('Scry 2, then draw a card.');
    expect(within(prophecy).getByRole('img', { name: manaCostName('{3}') })).toBeTruthy();
    const elemental = within(options).getByTestId(`outside-card-lesson:${ELEMENTAL.id}`);
    expect(elemental.textContent).toContain('Create a 4/4 blue and red Elemental creature token.');
    // the other outcomes keep their plain label
    expect(within(options).getByRole('button', { name: 'Discard a card, then draw a card' })).toBeTruthy();
    expect(within(options).getByRole('button', { name: 'Do neither' })).toBeTruthy();
    expect(within(options).queryAllByTestId(/^outside-card-/)).toHaveLength(2);
  });
});
