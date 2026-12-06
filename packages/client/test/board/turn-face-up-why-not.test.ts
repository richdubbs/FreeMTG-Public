/**
 * A face-down permanent whose controller can't turn it face up now (its morph, megamorph, disguise or manifest cost can't be paid, CR 116.2b, 118.3) is
 * clickable and says why, like an activated ability that can't be used (abilityHints, unusablePermanents); the other player is told nothing (CR 708.5).
 */
import { describe, expect, it } from 'vitest';
import { viewFor } from '@openmtg/engine';
import { abilityHints, unusablePermanents } from '../../src/prompts/PriorityPrompt';
import { lands, putFaceDown, scenario, turnUpActions } from '../../../engine/test/m6/face-down/support';

describe('turning face up: why it is not offered', () => {
  it('a face-down Exalted Angel with only two Plains: the click explains the morph cost can\'t be paid; nothing for the opponent', () => {
    let s = scenario(['Exalted Angel', 'Plains'], { p1: { battlefield: lands('Plains', 2) } });
    let id: string;
    [s, id] = putFaceDown(s, 'p1', 'Exalted Angel');
    expect(turnUpActions(s)).toEqual([]);
    const v = viewFor(s, 'p1');
    expect(abilityHints(v, 'p1', id)).toEqual([
      '"Turn Exalted Angel face up (morph {2}{W}{W})" can\'t be done right now: You can\'t pay that cost now.',
    ]);
    expect(unusablePermanents(v, 'p1', new Set())).toContain(id);
    const theirs = viewFor(s, 'p2');
    expect(abilityHints(theirs, 'p2', id)).toEqual([]);
    expect(unusablePermanents(theirs, 'p2', new Set())).toEqual([]);
  });

  it('with four Plains it is offered and no reason is shown', () => {
    let s = scenario(['Exalted Angel', 'Plains'], { p1: { battlefield: lands('Plains', 4) } });
    let id: string;
    [s, id] = putFaceDown(s, 'p1', 'Exalted Angel');
    expect(turnUpActions(s).map((a) => a.label)).toEqual(['Turn Exalted Angel face up (morph {2}{W}{W})']);
    expect(abilityHints(viewFor(s, 'p1'), 'p1', id)).toEqual([]);
  });

  it('a manifested Island or Lightning Bolt: the click says only a creature card can be turned face up; nothing for the opponent', () => {
    let s = scenario(['Island', 'Lightning Bolt', 'Plains'], { p1: { battlefield: lands('Plains', 4) } });
    let island: string;
    let bolt: string;
    [s, island] = putFaceDown(s, 'p1', 'Island', { by: 'manifest', profile: 'plain' });
    [s, bolt] = putFaceDown(s, 'p1', 'Lightning Bolt', { by: 'cloak', profile: 'plain' });
    expect(turnUpActions(s)).toEqual([]);
    const v = viewFor(s, 'p1');
    expect(abilityHints(v, 'p1', island)).toEqual([
      '"Turn Island face up (manifested)" can\'t be done right now: Island is a land card, not a creature card, so it can\'t be turned face up; it stays a face-down 2/2 until it leaves the battlefield.',
    ]);
    expect(abilityHints(v, 'p1', bolt)).toEqual([
      '"Turn Lightning Bolt face up (cloaked)" can\'t be done right now: Lightning Bolt is an instant card, not a creature card, so it can\'t be turned face up; it stays a face-down 2/2 until it leaves the battlefield.',
    ]);
    expect(unusablePermanents(v, 'p1', new Set())).toEqual(expect.arrayContaining([island, bolt]));
    const theirs = viewFor(s, 'p2');
    expect(abilityHints(theirs, 'p2', island)).toEqual([]);
    expect(unusablePermanents(theirs, 'p2', new Set())).toEqual([]);
  });
});
