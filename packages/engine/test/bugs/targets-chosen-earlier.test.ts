/** CR 601.2c: while the later targets of a spell are chosen, the decision names the targets already chosen; CR 508.1: the attack line names what each creature attacks. */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';
import { declareAttackers, logHas, toDeclareAttackers } from '../m4/helpers';

type Targets = { kind: string; targetText?: string; objects?: string[]; chosenEarlier?: { text: string; targets: { kind: string; id: string }[] }[] };

describe('targets chosen earlier', () => {
  it('Savage Punch (a fight spell): the second question names the creature chosen for "target creature you control"', () => {
    let s: GameState = scenario(['Savage Punch', 'Forest', 'Grizzly Bears', 'Hill Giant'], {
      p1: { hand: ['Savage Punch'], battlefield: ['Forest', 'Forest', 'Grizzly Bears'] },
      p2: { battlefield: ['Hill Giant'] },
    });
    const mine = find(s, 'Grizzly Bears', 'battlefield', 'p1');
    const theirs = find(s, 'Hill Giant', 'battlefield', 'p2');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Savage Punch', 'hand', 'p1') });
    const first = s.pending as unknown as Targets;
    expect(first.kind).toBe('chooseTargets');
    expect(first.chosenEarlier).toBeUndefined();
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: mine }] });
    const second = s.pending as unknown as Targets;
    expect(second.kind).toBe('chooseTargets');
    expect(second.objects).toContain(theirs);
    expect(second.chosenEarlier).toEqual([{ text: 'target creature you control', targets: [{ kind: 'object', id: mine }] }]);
  });

  it('the attack line says "attacking" before the defender, so the name in brackets is not read as the controller', () => {
    const s0 = scenario(['Grizzly Bears'], { p1: { battlefield: ['Grizzly Bears'] } });
    const s = declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Grizzly Bears', 'battlefield')]]);
    expect(logHas(s, /^Alice attacks with Grizzly Bears \(attacking Bob\)\.$/, 'CR 508.1')).toBe(true);
  });
});
