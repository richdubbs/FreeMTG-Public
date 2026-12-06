/**
 * Why a spell can't be cast under "Each opponent can cast spells only any time they could cast a sorcery" (Teferi, Time Raveler; CR 101.2, 117.1a):
 * the reason names the card, with the real wording from the card index.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { castDenial, compileCard, type CardDef } from '../../src/index';
import { find, scenario } from '../m3/scenario';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));

describe('castDenial under Teferi, Time Raveler', () => {
  it('CR 101.2, 117.1a: an instant on the other player\'s turn names Teferi', () => {
    const s = scenario(['Island'], {
      p1: { hand: ['Ancestral Recall'], battlefield: ['Island', 'Island'] },
      p2: { battlefield: [{ name: 'Teferi, Time Raveler', counters: { loyalty: 4 } }] },
      defs: [indexCard('Teferi, Time Raveler'), indexCard('Ancestral Recall')],
    });
    const theirs = { ...s, turn: { ...s.turn, activePlayer: 'p2' } } as typeof s;
    expect(castDenial(theirs, 'p1', find(s, 'Ancestral Recall', 'hand', 'p1'))?.message)
      .toBe('You can only cast a spell (Teferi, Time Raveler says you can cast spells only any time you could cast a sorcery) during your own turn.');
    expect(castDenial(s, 'p1', find(s, 'Ancestral Recall', 'hand', 'p1'))).toBeNull();
  });
});
