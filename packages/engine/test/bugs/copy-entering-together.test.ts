/**
 * "Enter as a copy of a creature" (CR 707.5, 614.12a; from memory, unverified; Clone ruling: a creature entering at the same time as Clone can't be copied):
 * the choice is made before the objects that enter at the same time are on the battlefield, so none of them is offered.
 */
import { describe, expect, it } from 'vitest';
import { getChars } from '../../src/index';
import { answer, find, scenario } from '../m3/scenario';
import { cast, resolveAll } from '../m5/cr-examples/helpers';

describe('a Clone returning together with other creatures', () => {
  it('Living Death: Grizzly Bears, then Clone, and Hill Giant return together: Clone is offered none of them', () => {
    let s = scenario(['Living Death', 'Clone', 'Grizzly Bears', 'Hill Giant', 'Swamp'], {
      p1: { hand: ['Living Death'], graveyard: ['Grizzly Bears', 'Clone'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp'] },
      p2: { graveyard: ['Hill Giant'] } });
    s = cast(s, 'Living Death', []);
    s = resolveAll(s, []);
    const p = s.pending;
    // every creature returns at the same time: Clone has nothing it can copy, so it is not asked
    expect(p?.kind === 'chooseObjects' ? p.options.map((id) => getChars(s, id).name) : []).toEqual([]);
    expect(s.log.some((l) => /Clone enters without copying anything/.test(l.text))).toBe(true);
  });
});

describe('copies returning together ask once each and never offer each other', () => {
  it('Living Death: a Clone and a Phantasmal Image in each graveyard, nothing on the battlefield: no copy question at all, each enters as itself', () => {
    let s = scenario(['Living Death', 'Clone', 'Phantasmal Image', 'Swamp'], {
      p1: { hand: ['Living Death'], graveyard: ['Clone', 'Phantasmal Image'], battlefield: ['Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp'] },
      p2: { graveyard: ['Phantasmal Image', 'Clone'] } });
    s = cast(s, 'Living Death', []);
    s = resolveAll(s, []);
    expect(s.pending?.kind).not.toBe('chooseObjects');
    expect(s.log.filter((l) => /enters without copying anything/.test(l.text))).toHaveLength(4);
    expect(s.log.some((l) => /enters as a copy of/.test(l.text))).toBe(false);
  });

  it('Patriarch\'s Bidding returning two Spark Doubles: one question each, offering only the creature their controller already had', () => {
    let s = scenario(["Patriarch's Bidding", 'Spark Double', 'Hill Giant', 'Grizzly Bears', 'Swamp'], {
      p1: { hand: ["Patriarch's Bidding"], graveyard: ['Spark Double', 'Spark Double'], battlefield: ['Hill Giant', 'Swamp', 'Swamp', 'Swamp', 'Swamp', 'Swamp'] },
      p2: { battlefield: ['Grizzly Bears'] } });
    const giant = find(s, 'Hill Giant', 'battlefield', 'p1');
    s = cast(s, "Patriarch's Bidding", []);
    const asked: string[][] = [];
    for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'priority') { s = resolveAll(s, []); continue; }
      if (d.kind === 'chooseName') { s = answer(s, { kind: 'chooseName', name: 'Illusion' }); continue; }
      if (d.kind === 'chooseObjects') {
        asked.push(d.options.map((id) => getChars(s, id).name));
        s = answer(s, { kind: 'chooseObjects', ids: d.options.includes(giant) ? [giant] : [] });
        continue;
      }
      throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    expect(asked).toEqual([['Hill Giant'], ['Hill Giant']]);
  });
});
