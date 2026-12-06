/**
 * "For the first time each turn" (Shimmering Glasskite) reads the turn's history: an earlier "becomes the target" entry whose target is a spell (Counterspell)
 * or a player (Lightning Bolt at a player) is about no permanent, so it is not the source becoming the target; the earlier targeting of the source still
 * counts and the second targeting does not trigger (CR 603.2, 603.2c, 115.1).
 */
import { describe, expect, it } from 'vitest';
import { type DecisionAnswer, type GameState } from '../../src/index';
import { find, pass, scenario } from '../m3/scenario';
import { answer } from '../m3/scenario';
import { cast, target } from '../m5/cr-examples/helpers';

/** Pass priority, answering yes/no with no and paying automatically, until the stack is empty. */
function settle(s: GameState): GameState {
  let t = s;
  for (let i = 0; i < 60 && (t.zones.stack.length > 0 || (t.pending && t.pending.kind !== 'priority')); i++) {
    const d = t.pending!;
    if (d.kind === 'priority') t = pass(t);
    else if (d.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') t = answer(t, { kind: 'yesNo', yes: false });
    else if (d.kind === 'order') t = answer(t, { kind: 'order', ids: d.items.map((x) => x.id) } as DecisionAnswer);
    else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
  }
  return t;
}

const board = (): GameState => pass(scenario(['Shimmering Glasskite', 'Lightning Bolt', 'Counterspell', 'Mountain', 'Island'], {
  p1: { battlefield: ['Shimmering Glasskite'] },
  p2: { hand: ['Lightning Bolt', 'Lightning Bolt', 'Lightning Bolt', 'Counterspell'], battlefield: [...Array(6).fill('Mountain'), 'Island', 'Island'] } }));

const toP2 = (s: GameState): GameState => (s.pending?.player === 'p1' && s.pending.kind === 'priority' ? pass(s) : s);

describe('Shimmering Glasskite triggers only the first time it becomes the target each turn', () => {
  it('a Counterspell aimed at a spell in between: the third Bolt resolves', () => {
    let s = board();
    expect(s.pending?.player).toBe('p2');
    s = settle(cast(s, 'Lightning Bolt', [target(find(s, 'Shimmering Glasskite', 'battlefield'))], 'p2'));
    expect(s.zones.battlefield).toContain(find(s, 'Shimmering Glasskite', 'battlefield'));
    s = toP2(s);
    s = cast(s, 'Lightning Bolt', [target('p1')], 'p2');
    s = settle(cast(s, 'Counterspell', [target(find(s, 'Lightning Bolt', 'stack'))], 'p2'));
    s = toP2(s);
    s = settle(cast(s, 'Lightning Bolt', [target(find(s, 'Shimmering Glasskite', 'battlefield'))], 'p2'));
    expect(s.log.some((l) => /can't tell whether this is the first time/.test(l.text))).toBe(false);
    expect(s.zones.graveyard.p1!.map((id) => s.defs[s.objects[id]!.defId]!.name)).toContain('Shimmering Glasskite');
  });

  it('a Bolt aimed at a player in between: the third Bolt resolves', () => {
    let s = board();
    s = settle(cast(s, 'Lightning Bolt', [target(find(s, 'Shimmering Glasskite', 'battlefield'))], 'p2'));
    s = toP2(s);
    s = settle(cast(s, 'Lightning Bolt', [target('p1')], 'p2'));
    s = toP2(s);
    s = settle(cast(s, 'Lightning Bolt', [target(find(s, 'Shimmering Glasskite', 'battlefield'))], 'p2'));
    expect(s.log.some((l) => /can't tell whether this is the first time/.test(l.text))).toBe(false);
    expect(s.zones.graveyard.p1!.map((id) => s.defs[s.objects[id]!.defId]!.name)).toContain('Shimmering Glasskite');
  });
});
