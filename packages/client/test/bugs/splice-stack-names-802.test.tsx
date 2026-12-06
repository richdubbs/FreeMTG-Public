/**
 * Splice (CR 702.47b): the stack entry of a spell with a card spliced onto it says which card and what its text adds, since the card picture shows only the
 * spell's own text ("Paid splice 2 times" told neither).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { stackItems } from '../../src/board/model';
import { act, find, scenario } from '../../../engine/test/m3/scenario';

const card = (name: string, text: string) => compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: 'Instant — Arcane', oracle_text: text, colors: [], keywords: [] } as unknown as OracleCard);
const defs = [card('Test Arcane Drain', 'Target player loses 1 life.'), card('Test Splice Zap', 'Test Splice Zap deals 2 damage to any target.\nSplice onto Arcane {0}')];

/** p1 casts Test Arcane Drain with Test Splice Zap in hand, splicing it when `splice`; every target is p2. */
function cast(splice: boolean): GameState {
  let s = scenario([], { p1: { hand: ['Test Arcane Drain', 'Test Splice Zap'] }, defs });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Arcane Drain', 'hand', 'p1') });
  for (let i = 0; i < 10 && s.pending && s.pending.kind !== 'priority'; i++) {
    const d = s.pending as { kind: string; id: string };
    const ans = d.kind === 'yesNo' ? { kind: 'yesNo', yes: splice }
      : d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }
      : d.kind === 'payCost' ? { kind: 'payCost', auto: true } : null;
    if (ans === null) throw new Error(`unexpected ${d.kind}`);
    s = act(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: ans as never });
  }
  return s;
}
const castWith = (s: GameState): string | undefined => stackItems(viewFor(s, 'p2')).find((i) => i.kind === 'spell')?.castWith;

describe('the stack names the card spliced onto a spell', () => {
  it('a card spliced onto the spell: the entry names the card and its text', () => {
    expect(castWith(cast(true))).toBe('Spliced onto it: Test Splice Zap ("Test Splice Zap deals 2 damage to any target.")');
  });
  it('without a splice it says nothing more', () => {
    expect(castWith(cast(false))).toBeUndefined();
  });
});
