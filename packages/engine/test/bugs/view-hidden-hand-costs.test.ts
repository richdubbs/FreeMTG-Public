/**
 * A player's view (CR 400.2) shows the other players' hand cards as blank cards with no definition. Costs that pick cards from your own hand
 * (discard, reveal, exile from your hand) must be judged on that view as on the full game: the opponent's blank cards are never yours, and a
 * description that asks for a characteristic of a blank card is not met.
 */
import { describe, expect, it } from 'vitest';
import { legalActions, viewFor } from '../../src/index';
import { findObjects, NO_ENV } from '../../src/rules/filter';
import { scenario } from '../m3/scenario';

const labels = (as: readonly unknown[]): string[] => as.map((a) => JSON.stringify(a)).sort();

describe('legal actions on a player view with a discard / reveal cost', () => {
  it('Netter en-Dal (discard a card as a cost) on the battlefield, the opponent holding a card', () => {
    const s = scenario(['Netter en-Dal', 'Plains', 'Grizzly Bears', 'Lightning Bolt'],
      { p1: { hand: ['Grizzly Bears'], battlefield: ['Netter en-Dal', 'Plains', 'Plains'] }, p2: { hand: ['Lightning Bolt'] } });
    const full = legalActions(s, 'p1');
    const view = legalActions(viewFor(s, 'p1') as never, 'p1');
    expect(full.some((a) => a.kind === 'activate')).toBe(true);
    expect(labels(view)).toEqual(labels(full));
  });

  it('Maximize Altitude (jump-start: discard a card) in the graveyard, the opponent holding a card', () => {
    const s = scenario(['Maximize Altitude', 'Plains', 'Island', 'Grizzly Bears', 'Lightning Bolt'],
      { p1: { hand: ['Grizzly Bears'], battlefield: ['Grizzly Bears', 'Island', 'Island'], graveyard: ['Maximize Altitude'] }, p2: { hand: ['Lightning Bolt'] } });
    const full = legalActions(s, 'p1');
    const view = legalActions(viewFor(s, 'p1') as never, 'p1');
    expect(full.some((a) => a.kind === 'cast')).toBe(true);
    expect(labels(view)).toEqual(labels(full));
  });

  it('Pumpkin Bombs (discard two cards) on the battlefield, the opponent holding cards', () => {
    const s = scenario(['Pumpkin Bombs', 'Grizzly Bears', 'Lightning Bolt'],
      { p1: { hand: ['Grizzly Bears', 'Grizzly Bears'], battlefield: ['Pumpkin Bombs'] }, p2: { hand: ['Lightning Bolt', 'Lightning Bolt'] } });
    expect(labels(legalActions(viewFor(s, 'p1') as never, 'p1'))).toEqual(labels(legalActions(s, 'p1')));
  });

  it('a blank card matches on what the viewer knows of it (zone, owner) and never on a characteristic', () => {
    const s = scenario(['Grizzly Bears', 'Lightning Bolt'], { p1: { hand: ['Grizzly Bears'] }, p2: { hand: ['Lightning Bolt', 'Lightning Bolt'] } });
    const v = viewFor(s, 'p1') as never;
    const ctx = { you: 'p1', env: NO_ENV } as never;
    expect(findObjects(v, { zone: 'hand', owner: 'opponent' } as never, ctx)).toHaveLength(2);
    expect(findObjects(v, { zone: 'hand', owner: 'opponent', types: ['Instant'] } as never, ctx)).toHaveLength(0);
    expect(findObjects(v, { zone: 'hand', owner: 'you' } as never, ctx)).toHaveLength(1);
  });
});

describe('blank cards in a set of descriptions, and a pitch cost', () => {
  it('a description of the set that can be judged is met whatever the order', () => {
    const s = scenario(['Lightning Bolt', 'Forest'], { p2: { hand: ['Lightning Bolt', 'Forest'] } });
    const v = viewFor(s, 'p1') as never;
    const ctx = { you: 'p1', env: NO_ENV } as never;
    expect(findObjects(v, { zone: 'hand', owner: 'opponent', anyOf: [{ types: ['Land'] }, { isCard: true }] } as never, ctx)).toHaveLength(2);
    expect(findObjects(v, { zone: 'hand', owner: 'opponent', anyOf: [{ isCard: true }, { types: ['Land'] }] } as never, ctx)).toHaveLength(2);
    expect(findObjects(v, { zone: 'hand', owner: 'opponent', anyOf: [{ types: ['Land'] }, { types: ['Instant'] }] } as never, ctx)).toHaveLength(0);
  });

  it('Endurance in hand (exile a green card from your hand as a cost), the opponent holding cards', () => {
    const s = scenario(['Endurance', 'Llanowar Elves', 'Lightning Bolt', 'Forest'],
      { p1: { hand: ['Endurance', 'Llanowar Elves'], battlefield: ['Forest'] }, p2: { hand: ['Lightning Bolt', 'Lightning Bolt'] } });
    expect(labels(legalActions(viewFor(s, 'p1') as never, 'p1'))).toEqual(labels(legalActions(s, 'p1')));
  });
});
