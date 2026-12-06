/**
 * CR 702.133a, 702.34a: a spell cast with jump-start or flashback is exiled as it leaves the stack. The log says so, as it does for aftermath.
 */
import { describe, expect, it } from 'vitest';
import { listLegalActions, type GameState } from '../../../src/index';
import { act, answer, find, scenario } from '../../m4/helpers';

function castFromGraveyard(s0: GameState, name: string): GameState {
  const id = find(s0, name, 'graveyard', 'p1');
  const a = listLegalActions(s0, 'p1').find((x) => x.action.type === 'cast' && (x.action as { card?: string }).card === id)!;
  let s = act(s0, a.action);
  for (let i = 0; i < 30 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
    const d = s.pending!;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) });
    else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
  }
  return s;
}

describe('CR 702.133a, 702.34a: the log of a spell exiled as it leaves the stack', () => {
  it("jump-start: Chemister's Insight is exiled, and the log says so", () => {
    const s0 = scenario(["Chemister's Insight", 'Island'], { p1: { graveyard: ["Chemister's Insight"], hand: ['Island'], battlefield: ['Island', 'Island', 'Island', 'Island'] } });
    const s = castFromGraveyard(s0, "Chemister's Insight");
    expect(s.zones.exile.some((id) => s.defs[s.objects[id]!.defId]!.name === "Chemister's Insight")).toBe(true);
    expect(s.log.map((l) => l.text)).toContain("Chemister's Insight is exiled as it leaves the stack.");
  });
  it('flashback: Think Twice is exiled, and the log says so', () => {
    const s0 = scenario(['Think Twice', 'Island'], { p1: { graveyard: ['Think Twice'], battlefield: ['Island', 'Island', 'Island'] } });
    const s = castFromGraveyard(s0, 'Think Twice');
    expect(s.log.map((l) => l.text)).toContain('Think Twice is exiled as it leaves the stack (flashback).');
  });
  it('negative: cast from the hand, it goes to the graveyard with no such line', () => {
    let s = scenario(['Think Twice', 'Island'], { p1: { hand: ['Think Twice'], battlefield: ['Island', 'Island'] } });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Think Twice', 'hand', 'p1') });
    for (let i = 0; i < 20 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) { const d = s.pending!; s = d.kind === 'payCost' ? answer(s, { kind: 'payCost', auto: true }) : act(s, { type: 'pass', player: d.player }); }
    expect(s.log.some((l) => /exiled as it leaves the stack/.test(l.text))).toBe(false);
  });
});
