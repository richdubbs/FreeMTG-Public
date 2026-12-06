/**
 * The stack entry says which optional extra cost a spell was cast with (CR 601.2b, 118.8): buyback (the card returns to its owner's hand, CR 702.27a)
 * and entwine (CR 702.42a), as it already did for kicker; a spell cast without one says nothing more.
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '@openmtg/engine';
import { stackItems } from '../../src/board/model';
import { act, find, scenario } from '../../../engine/test/m3/scenario';

/** p1 casts `name` with these lands, answering each yes/no with `yes` and each target question with a permanent of p2's (or p2). */
function cast(name: string, lands: string[], yes: boolean, p2: string[]): GameState {
  let s = scenario([name, ...lands, ...p2], { p1: { battlefield: lands, hand: [name] }, p2: { battlefield: p2 } });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending as { kind: string; id: string; objects?: string[]; min?: number; options?: unknown[] };
    const ans = d.kind === 'yesNo' ? { kind: 'yesNo', yes }
      : d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: d.objects?.length ? [{ kind: 'object', id: d.objects.find((o) => s.objects[o]!.controller === 'p2') ?? d.objects[0]! }] : [{ kind: 'player', id: 'p2' }] }
      : d.kind === 'payCost' ? { kind: 'payCost', auto: true } : null;
    if (ans === null) throw new Error(`unexpected ${d.kind}`);
    s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: ans as never });
  }
  return s;
}
const castWith = (s: GameState): string | undefined => stackItems(viewFor(s, 'p2')).find((i) => i.kind === 'spell')?.castWith;

describe('the stack names the optional extra cost a spell was cast with', () => {
  it('Capsize with buyback: the opponent reads that it returns to its owner\'s hand', () => {
    const s = cast('Capsize', Array<string>(6).fill('Island'), true, ['Grizzly Bears']);
    expect(castWith(s)).toBe("Paid buyback: returns to its owner's hand as it resolves");
  });
  it('Capsize without buyback says nothing more', () => {
    const s = cast('Capsize', Array<string>(6).fill('Island'), false, ['Grizzly Bears']);
    expect(castWith(s)).toBeUndefined();
  });
  it('Burst Lightning kicked still reads "Kicked"', () => {
    const s = cast('Burst Lightning', Array<string>(5).fill('Mountain'), true, ['Grizzly Bears']);
    expect(castWith(s)).toBe('Kicked');
  });
});
