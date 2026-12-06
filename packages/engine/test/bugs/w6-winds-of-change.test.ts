/**
 * "Each player shuffles the cards from their hand into their library, then draws that many cards" (Winds of Change, Molten Psyche): every player shuffles
 * first, then each player draws as many cards as they put into their library (CR 608.2c, 101.4, 701.24a; unverified). A card one player is given while
 * another draws (Alms Collector) is not shuffled away by a shuffle that comes after it.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, renderAbility, renderGate, type GameState, type OracleCard } from '../../src/index';
import { answer, scenario } from '../m5/helpers';
import { cast } from '../m5/cr-examples/helpers';
import { pass } from '../m3/scenario';

const WINDS = compileCard({ name: 'Test Winds', layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', colors: [], keywords: [],
  oracle_text: 'Each player shuffles the cards from their hand into their library, then draws that many cards.' } as OracleCard);

function settle(s: GameState): GameState {
  for (let i = 0; i < 60; i++) {
    const d = s.pending as { kind: string } | null;
    if (!d || (d.kind === 'priority' && s.zones.stack.length === 0)) return s;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else throw new Error(`unexpected ${d.kind}`);
  }
  return s;
}

describe('Winds of Change (its Oracle text): every player shuffles, then each player draws that many', () => {
  it("with the opponent's Alms Collector: the card Alms Collector gives its controller stays in their hand", () => {
    let s = scenario(['Island', 'Alms Collector'], { defs: [WINDS],
      p1: { hand: ['Test Winds', 'Island', 'Island', 'Island'], battlefield: ['Island'] },
      p2: { hand: ['Island', 'Island'], battlefield: ['Alms Collector'] },
    });
    s = settle(cast(s, 'Test Winds'));
    // Alice shuffles 3 and draws 3: Alms Collector replaces it (Alice and Bob each draw one); Bob shuffled 2 before that and draws 2
    expect({ alice: s.zones.hand.p1!.length, bob: s.zones.hand.p2!.length }).toEqual({ alice: 1, bob: 3 });
    const bobDrawn = s.players.find((p) => p.id === 'p2')!.turnStats.drawn ?? [];
    expect(bobDrawn.length).toBe(3);
    expect(bobDrawn.every((id) => s.zones.hand.p2!.includes(id))).toBe(true);
  }, 60_000);

  it('without a replacement: each player ends with as many cards as they had, every one drawn by the spell', () => {
    let s = scenario(['Island', 'Grizzly Bears'], { defs: [WINDS],
      p1: { hand: ['Test Winds', 'Island', 'Grizzly Bears'], battlefield: ['Island'] },
      p2: { hand: ['Island', 'Island', 'Island', 'Grizzly Bears'] },
    });
    s = settle(cast(s, 'Test Winds'));
    expect({ alice: s.zones.hand.p1!.length, bob: s.zones.hand.p2!.length }).toEqual({ alice: 2, bob: 4 });
    for (const p of ['p1', 'p2'] as const) {
      const drawn = s.players.find((x) => x.id === p)!.turnStats.drawn ?? [];
      expect(s.zones.hand[p]!.every((id) => drawn.includes(id))).toBe(true);
    }
  }, 60_000);

  it('the Oracle text compiles fully automated', () => { expect(WINDS.automation.level).toBe('full'); });

  const TEXT = 'Each player shuffles the cards from their hand into their library, then draws that many cards.';
  const SCTX = { selfNames: ['Test Card'], selfTypes: ['Sorcery'] };
  const spell = (steps: unknown[]) => ({ kind: 'spell', effect: { steps, targets: [] } }) as never;
  const each = { ref: 'bound', name: 'each' };
  const all = { ref: 'each', who: 'player' };
  it('renders the printed wording; a draw inside each player\'s loop (one player draws before the next shuffles) is refused by the gate', () => {
    const steps = [
      { op: 'move', what: { ref: 'each', filter: { zone: 'hand' } }, to: { zone: 'library' }, as: 'b1' },
      { op: 'shuffle', who: all },
      { op: 'forEach', over: all, as: 'each', do: [{ op: 'draw', who: each, count: { q: 'resultCount', step: 'b1', which: { owner: each } } }] },
    ];
    expect(renderAbility(spell(steps), SCTX).join(' ')).toBe(TEXT);
    const inLoop = [{ op: 'forEach', over: all, as: 'each', do: [
      { op: 'move', what: { ref: 'each', filter: { zone: 'hand', owner: each } }, to: { zone: 'library', owner: each }, as: 'b1' },
      { op: 'shuffle', who: each },
      { op: 'draw', who: each, count: { q: 'resultCount', step: 'b1' } },
    ] }];
    expect(renderGate(spell(inLoop), [TEXT], SCTX).ok).toBe(false);
    // a draw of every card any player shuffled (no "which") is not "that many"
    const total = structuredClone(steps); (total[2] as { do: { count: unknown }[] }).do[0]!.count = { q: 'resultCount', step: 'b1' };
    expect(renderGate(spell(total), [TEXT], SCTX).ok).toBe(false);
  });
});
