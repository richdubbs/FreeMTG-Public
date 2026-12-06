/**
 * An untapped Signet ("{1}, {T}: Add {R}{W}.", CR 605.1a) with no other mana to pay its {1}: asking why it can't be used checked its cost, whose shortfall
 * words asked about the same Signet again, without end. The player's actions and view are read without a stack overflow.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, viewFor, type CardDef } from '../../src/index';
import { act, scenario } from '../m3/scenario';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));

describe('an untapped Signet with nothing to pay its {1}', () => {
  it('the actions and the view of its controller are read without looping', () => {
    const s = scenario(['Grizzly Bears'], { defs: [indexCard('Boros Signet')], p1: { battlefield: ['Boros Signet'], hand: ['Grizzly Bears'] } });
    expect(() => legalActions(s, 'p1')).not.toThrow();
    expect(() => viewFor(s, 'p1')).not.toThrow();
    expect(s.pending?.kind).toBe('priority');
  });
  it('the same with a mana creature that came in this turn, and a cast that the Signet would have to help pay', () => {
    const s = scenario(['Grizzly Bears', 'Llanowar Elves', 'Forest'], {
      defs: [indexCard('Boros Signet')],
      p1: { battlefield: ['Boros Signet', { name: 'Boros Signet', since: 1 }, { name: 'Llanowar Elves', since: 1 }], hand: ['Grizzly Bears'] },
    });
    expect(() => legalActions(s, 'p1')).not.toThrow();
    expect(() => viewFor(s, 'p1')).not.toThrow();
    const cast = legalActions(s, 'p1').find((a) => a.action.type === 'cast');
    if (cast) expect(() => act(s, cast.action)).not.toThrow();
  });
});
