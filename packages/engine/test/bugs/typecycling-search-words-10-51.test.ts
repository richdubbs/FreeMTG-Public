/**
 * Typecycling and landcycling (CR 702.29e, 702.29f, 701.23a): the ability's text is only its keyword and cost ("Swampcycling {2}"), so the search question
 * names what the keyword looks for ("Search your library for a Swamp card (0 to 1, ...)") instead of a bare "Search your library". Plain cycling searches nothing.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, find, legal, pass, scenario } from '../m3/scenario';

function card(name: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{5}', type_line: 'Creature — Beast', oracle_text: text, colors: [], keywords: [], power: '2', toughness: '2' } as OracleCard);
}

/** p1 activates the only hand ability of `name` (cost {0} so no payment is asked), then both pass until the search question. */
function searchPrompt(name: string, text: string): string {
  let s: GameState = scenario(['Swamp', 'Island'], { defs: [card(name, text)], p1: { hand: [name], library: ['Swamp', 'Island'] } });
  const id = find(s, name, 'hand', 'p1');
  const a = legal(s, 'p1', 'activate').find((x) => x.object === id);
  expect(a).toBeDefined();
  s = act(s, a!.action);
  while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  for (let i = 0; i < 6 && s.pending?.kind !== 'chooseObjects'; i++) s = pass(s);
  expect(s.pending?.kind).toBe('chooseObjects');
  return (s.pending as unknown as { prompt: string }).prompt;
}

describe('typecycling and landcycling: the search question says what is looked for', () => {
  it('Swampcycling: "for a Swamp card"', () => {
    expect(searchPrompt('Test Swamp Cycler', 'Swampcycling {0}')).toBe('Search your library for a Swamp card (0 to 1, for Test Swamp Cycler).');
  });
  it('Islandcycling: "for an Island card"', () => {
    expect(searchPrompt('Test Island Cycler', 'Islandcycling {0}')).toBe('Search your library for an Island card (0 to 1, for Test Island Cycler).');
  });
  it('Basic landcycling: "for a basic land card"', () => {
    expect(searchPrompt('Test Basic Cycler', 'Basic landcycling {0}')).toBe('Search your library for a basic land card (0 to 1, for Test Basic Cycler).');
  });
});
