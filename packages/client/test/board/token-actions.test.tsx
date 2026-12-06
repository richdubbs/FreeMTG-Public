/**
 * Artifact tokens with abilities (CR 111.10): each action is labelled with its cost and effect (Powerstone's spending restriction included, CR 106.6), and
 * the payment prompt says before Auto pay is chosen which Treasure-like permanents it would sacrifice for mana (CR 605.3a), as it does for Phyrexian life.
 */
import { compileCard, legalActions, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { sacrificeList } from '../../src/prompts/PayCostPrompt';
import { act, castAuto, find, passBoth, renderPrompt, scenario } from '../prompts/harness';

const maker = (text: string, i: number) => compileCard({ name: `Test Maker ${i}`, layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', oracle_text: text } as never);

function withTokens(texts: string[], battlefield: string[], hand: string[]): GameState {
  const defs = texts.map(maker);
  let s: GameState = scenario(['Forest', 'Grizzly Bears'], { p1: { hand: [...defs.map((d) => d.name), ...hand], battlefield }, defs });
  for (const d of defs) s = passBoth(castAuto(s, d.name));
  return s;
}

describe('artifact token actions', () => {
  it('Treasure, Clue, Food, Powerstone, Gold, Junk and Incubator actions name their cost and effect', () => {
    const s = withTokens(['Create a Treasure token.', 'Create a Clue token.', 'Create a Food token.', 'Create a Powerstone token.', 'Create a Gold token.', 'Create a Junk token.', 'Incubate 2.'], ['Forest', 'Forest'], []);
    const labels = legalActions(s, 'p1').map((a) => a.label);
    expect(labels).toEqual(expect.arrayContaining([
      'Treasure Token: {T}, Sacrifice this token: Add one mana of any color.',
      'Clue Token: {2}, Sacrifice this token: Draw a card.',
      'Food Token: {2}, {T}, Sacrifice this token: You gain 3 life.',
      "Powerstone Token: {T}: Add {C}. This mana can't be spent to cast a nonartifact spell.",
      'Gold Token: Sacrifice this token: Add one mana of any color.',
      'Junk Token: {T}, Sacrifice this token: Exile the top card of your library. You may play that card this turn. Activate only as a sorcery.',
      'Incubator Token: {2}: Transform this token.',
    ]));
  });

  it('a payment that needs a Treasure says before Auto pay that it sacrifices one', () => {
    let s = withTokens(['Create a Treasure token.', 'Create a Treasure token.'], ['Forest'], ['Grizzly Bears']);
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Grizzly Bears', 'hand') });
    expect(s.pending?.kind).toBe('payCost');
    expect((s.pending as { autoSacrifices?: string[] }).autoSacrifices).toEqual(['Treasure Token']);
    const { container } = renderPrompt(s);
    expect(container.querySelector('.prompt-auto-sacrifice')?.textContent).toBe('Auto pay sacrifices Treasure Token for mana. To keep it, choose Pay by hand.');
  });

  it('no warning when lands pay and the Treasure is kept', () => {
    let s = withTokens(['Create a Treasure token.'], ['Forest', 'Forest'], ['Grizzly Bears']);
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Grizzly Bears', 'hand') });
    expect((s.pending as { autoSacrifices?: string[] }).autoSacrifices).toBeUndefined();
    const { container } = renderPrompt(s);
    expect(container.querySelector('.prompt-auto-sacrifice')).toBeNull();
  });

  it('several sacrificed permanents are counted by name', () => {
    expect(sacrificeList(['Treasure Token', 'Treasure Token', 'Lotus Petal'])).toBe('2 Treasure Tokens and Lotus Petal');
    expect(sacrificeList(['Lotus Petal', 'Lotus Petal'])).toBe('2 copies of Lotus Petal');
  });
});
