/** X-6: the prompts of payment options and "any number" costs are whole sentences and name the kind of object the cost asks for (CR 702.51a, 702.82a, 601.2b). */
import { describe, expect, it } from 'vitest';
import { filterNoun, partText } from '../../../src/rules/cost';
import { act, find, scenario } from '../../m3/scenario';

describe('X-6: cost-help prompts', () => {
  it('convoke asks one sentence', () => {
    let s = scenario(['Angel of Salvation', 'Plains', 'Grizzly Bears', 'Serra Angel', 'Llanowar Elves'], {
      p1: { hand: ['Angel of Salvation'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains', { name: 'Serra Angel', since: 1 }, { name: 'Grizzly Bears', since: 1 }, { name: 'Llanowar Elves', since: 1 }] },
    });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Angel of Salvation', 'hand', 'p1') });
    const prompt = (s.pending as { prompt?: string }).prompt ?? '';
    expect(prompt).not.toMatch(/color\. to pay/);
    expect(prompt).toBe("Tap untapped creatures you control to pay part of Angel of Salvation (each pays for {1} or for one mana of that creature's color)? Choose up to 3 (none to pay all the mana).");
  });
  it('an "any number" cost names the objects', () => {
    expect(partText({ kind: 'tapUntapped', filter: { types: ['Creature'], controller: 'you' }, count: 0, any: true } as never)).toBe('Tap any number of untapped creatures you control');
    expect(partText({ kind: 'sacrifice', filter: { types: ['Creature'], controller: 'you' }, count: 0, any: true } as never)).toBe('Sacrifice any number of creatures you control');
    expect(partText({ kind: 'sacrifice', filter: { controller: 'you', power: { op: '<=', value: 2 } }, count: 0, any: true } as never)).toBe('Sacrifice any number of cards or permanents');
  });
  it('nouns', () => {
    expect(filterNoun({ types: ['Land'] }, 1)).toBe('land');
    expect(filterNoun({ types: ['Creature'], subtypes: ['Goblin'] }, 2)).toBe('Goblin creatures');
    expect(filterNoun({ types: ['Artifact', 'Creature'] }, 2)).toBeNull();
    expect(filterNoun({ controller: 'you' }, 2)).toBeNull();
    expect(filterNoun({ subtypes: ['Elf'] }, 2)).toBe('Elves');
    expect(filterNoun({ types: ['Creature'], zone: 'graveyard' } as never, 2)).toBe('creature cards');
  });
});
