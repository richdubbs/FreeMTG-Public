/**
 * Creatures of one name in combat read apart in a list of choices (a target for Giant Growth among five Grizzly Bears): the blockers say whom they block and
 * an attacker says it attacks, so a player who does not see the board can tell them from their namesakes. Driven with the real engine.
 */
import { viewFor, type DecisionAnswer } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { distinctLabels } from '../../src/prompts/names';
import { answer, pass, scenario } from '../../../engine/test/m3/scenario';

describe('labels of creatures in combat', () => {
  it('CR 506.4, 509.1: two of three Grizzly Bears block: they say so; the attacker beside an untapped namesake says it attacks', () => {
    let s = scenario(['Grizzly Bears'], {
      p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] },
      p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] },
    });
    const mine = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1');
    const theirs = s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2');
    for (let i = 0; i < 12 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('declareAttackers');
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: mine[0]!, defender: 'p2' }] } as DecisionAnswer);
    for (let i = 0; i < 6 && s.pending?.kind !== 'declareBlockers'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('declareBlockers');
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: theirs[0]!, attacker: mine[0]! }, { blocker: theirs[1]!, attacker: mine[0]! }] } as DecisionAnswer);
    const labels = distinctLabels(viewFor(s, 'p1'), [...mine, ...theirs]);
    expect(labels[mine[0]!]).toBe('Grizzly Bears (tapped, attacking)');
    expect(labels[mine[1]!]).toBe('Grizzly Bears');
    expect(labels[theirs[0]!]).toBe("Grizzly Bears (Bob's, blocking Grizzly Bears) #1");
    expect(labels[theirs[1]!]).toBe("Grizzly Bears (Bob's, blocking Grizzly Bears) #2");
    expect(labels[theirs[2]!]).toBe("Grizzly Bears (Bob's)");
  });

  it('out of combat, or with no namesake in the list, nothing is added', () => {
    const s = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] } });
    const ids = s.zones.battlefield;
    expect(Object.values(distinctLabels(viewFor(s, 'p1'), ids))).toEqual(['Grizzly Bears #1', 'Grizzly Bears #2']);
  });
});
