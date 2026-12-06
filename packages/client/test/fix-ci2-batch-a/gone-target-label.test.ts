/**
 * CR 707.10c, 608.2b: a copy of a spell keeps the targets it is given even when one is illegal; the new-targets question lists the original's current target
 * even when that creature has died. Its label says it is no longer on the battlefield, not "3 damage" as if it were still there.
 */
import { viewFor, type GameState } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { objectLabel } from '../../src/prompts/names';
import { act, answer, castAuto, find, pass, scenario } from '../../../engine/test/m3/scenario';

describe('a target that has left the battlefield, in a list of targets', () => {
  it('Twincast on a Lightning Bolt whose Grizzly Bears died: "Grizzly Bears (Bob\'s, no longer on the battlefield)"', () => {
    let s: GameState = scenario(['Lightning Bolt', 'Twincast', 'Grizzly Bears', 'Mountain', 'Island'], {
      p1: { hand: ['Lightning Bolt', 'Twincast'], battlefield: ['Mountain', 'Island', 'Island'] },
      p2: { hand: ['Lightning Bolt'], battlefield: ['Grizzly Bears', 'Mountain'] },
    });
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    const atBears = [{ kind: 'chooseTargets' as const, targets: [{ kind: 'object' as const, id: bears }] }];
    s = castAuto(s, 'Lightning Bolt', { answers: atBears });
    const bolt = s.zones.stack[0]!;
    s = castAuto(s, 'Twincast', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: bolt }] }] });
    s = pass(s);
    s = castAuto(s, 'Lightning Bolt', { player: 'p2', answers: atBears });
    // Bob's Bolt resolves: the Bears die; then Twincast resolves and asks for the copy's targets
    for (let i = 0; i < 20 && s.pending?.kind !== 'chooseTargets'; i++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
      else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [d.options.find((o) => /new/i.test(o.label))?.id ?? d.options[0]!.id] });
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    expect(s.objects[bears]).toBeUndefined();
    const d = s.pending!;
    if (d.kind !== 'chooseTargets') throw new Error('no target question');
    expect(d.objects).toContain(bears);
    expect(objectLabel(viewFor(s, 'p1'), bears)).toBe("Grizzly Bears (Bob's, no longer on the battlefield)");
  });
});
