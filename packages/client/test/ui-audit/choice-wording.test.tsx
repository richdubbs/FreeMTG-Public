/**
 * Question wording on screen (CR 608.2d, 614.12a, 701.23a): "As Stuffy Doll enters, choose a player." marks the chooser's own chip "(you)"; a library search
 * that names its card ("... (1, for Demonic Tutor).") still says on the stage what is looked for.
 */
import { render, screen } from '@testing-library/react';
import { compileCard, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { searchSought } from '../../src/prompts/ChoicePrompts';
import { act, answer, find, renderPrompt, scenario } from '../prompts/harness';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
}
const DOLL = card('Stuffy Doll', 'Artifact Creature — Construct', 'Indestructible\nAs this creature enters, choose a player.\nWhenever this creature is dealt damage, it deals that much damage to the chosen player.\n{T}: This creature deals 1 damage to itself.', ['0', '1']);

function dollEntering(): GameState {
  let s = scenario([], { p1: { hand: ['Stuffy Doll'] }, defs: [DOLL] });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Stuffy Doll', 'hand', 'p1') });
  for (let i = 0; i < 10 && s.pending?.kind !== 'chooseOption'; i++) {
    const d = s.pending!;
    s = d.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : act(s, { type: 'pass', player: d.player });
  }
  return s;
}

describe('choice wording on screen', () => {
  it('Stuffy Doll: the chooser\'s own chip reads "Alice (you)", the other "Bob"', () => {
    const s = dollEntering();
    expect(s.pending?.kind).toBe('chooseOption');
    renderPrompt(s);
    expect(screen.getByRole('button', { name: 'Alice (you)' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Bob' })).toBeTruthy();
  });
  it('a search prompt that names its card still gives what is looked for', () => {
    expect(searchSought('Search your library for a card (1, for Demonic Tutor).')).toBe('a card');
    expect(searchSought('Search your library for up to two basic land cards (0 to 2, for Cultivate).')).toBe('up to two basic land cards');
  });
});
