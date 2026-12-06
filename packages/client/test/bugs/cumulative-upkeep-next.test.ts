/**
 * A permanent with cumulative upkeep says what its next upkeep will ask (CR 702.24a): the cost once for each age counter it will have, added up, to its
 * controller and to the other players.
 */
import { describe, expect, it } from 'vitest';
import { viewFor } from '@openmtg/engine';
import { statusLines } from '../../src/cards/objectStatus';
import { scenario } from '../prompts/harness';
import { card } from '../../../engine/test/cloud/r3-cost/support';

const REMINDER = ' (At the beginning of your upkeep, put an age counter on this permanent, then sacrifice it unless you pay its upkeep cost for each age counter on it.)';
const REMORA = card('Mystic Remora', 'Enchantment', `Cumulative upkeep {1}${REMINDER}\nWhenever an opponent casts a noncreature spell, you may draw a card unless that player pays {4}.`);
const CHASM = card('Glacial Chasm', 'Land', `Cumulative upkeep—Pay 2 life.${REMINDER}\nCreatures you control can't attack.\nPrevent all damage that would be dealt to you.`);
const BRAID = card('Braid of Fire', 'Enchantment', `Cumulative upkeep—Add {R}.${REMINDER}`);

function lineOf(name: string, age: number, viewer: 'p1' | 'p2' = 'p1'): string | undefined {
  const s = scenario([], { p1: { battlefield: [{ name, counters: { age } }] }, p2: {}, defs: [REMORA, CHASM, BRAID] });
  const id = s.zones.battlefield.find((x) => s.objects[x]!.defId === name)!;
  const v = viewFor(s, viewer);
  return statusLines(v, v.objects[id]!).find((l) => l.key === 'cumulative')?.text;
}

describe('the next cumulative upkeep payment is on the permanent (CR 702.24a)', () => {
  it('Mystic Remora with two age counters: the next upkeep asks {3}', () => {
    expect(lineOf('Mystic Remora', 2)).toBe('Next upkeep: pay {3} or sacrifice it');
    expect(lineOf('Mystic Remora', 0)).toBe('Next upkeep: pay {1} or sacrifice it');
  });
  it('Glacial Chasm with one age counter: 4 life', () => {
    expect(lineOf('Glacial Chasm', 1)).toBe('Next upkeep: pay 4 life or sacrifice it');
  });
  it('Braid of Fire with two age counters: the cost once, with how many times', () => {
    expect(lineOf('Braid of Fire', 2)).toBe('Next upkeep: pay Add {R} (3 times) or sacrifice it');
  });
  it('the opponent sees it too, in their words', () => {
    expect(lineOf('Mystic Remora', 3, 'p2')).toBe('Next upkeep: {4} to keep it');
  });
});
