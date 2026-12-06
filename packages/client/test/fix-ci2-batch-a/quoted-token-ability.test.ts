/**
 * CR 201.5, 113.2c (unverified numbers): a "~" inside an ability a triggered ability quotes (the Pest's "When this token dies, you gain 1 life.") is the object
 * that has the quoted ability, not the source of the trigger: the stack panel reads it with the source card's Oracle words ("this token"), as the log does.
 */
import { viewFor, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { stackItems } from '../../src/board/model';
import { act, answer, find, scenario } from '../../../engine/test/m3/scenario';
import { defs } from '../../../engine/test/cloud/fix-ci2-batch-a/oracle';

describe('the stack panel: Sedgemoor Witch\'s trigger', () => {
  it('reads "with \\"When this token dies, you gain 1 life.\\"", not the Witch\'s name', () => {
    const s0 = scenario(['Lightning Bolt', 'Swamp', 'Mountain'], { defs: defs('Sedgemoor Witch'), p1: { battlefield: ['Sedgemoor Witch', 'Mountain'], hand: ['Lightning Bolt'] } });
    let s: GameState = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Lightning Bolt', 'hand') });
    for (let i = 0; i < 10 && s.pending?.kind !== 'priority'; i++) {
      const d = s.pending!;
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected ${d.kind}`);
    }
    const items = stackItems(viewFor(s, "p1"));
    const trigger = items.find((x) => x.kind === 'triggered');
    expect(trigger?.text).toContain('with "When this token dies, you gain 1 life."');
    expect(trigger?.text).not.toContain('When Sedgemoor Witch dies');
  });
});

describe('the stack panel: Urza\'s Saga chapter II', () => {
  it('reads the Construct\'s quoted ability with the Oracle words, not the Saga\'s name', async () => {
    const { sagaChapterII } = await import('../../../engine/test/cloud/fix-ci2-batch-a/saga-quoted.test');
    const s = sagaChapterII();
    const trigger = stackItems(viewFor(s, 'p1')).find((x) => x.kind === 'triggered');
    expect(trigger?.text).toContain("with 'This token gets +1/+1 for each artifact you control.'");
    expect(trigger?.text).toMatch(/^II — Urza's Saga gains/);
  });
});
