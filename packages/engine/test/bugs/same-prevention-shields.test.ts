/**
 * CR 615.7, 616.1: two "prevent the next 3 damage" shields from two copies of Healing Salve on one player, with the same amount left, are one choice: the
 * damage is prevented by one of them without a question and the other stays for later damage. Shields that differ (amount left, or another effect) still ask.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { act, answer, find, life, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const D = [
  card('Healing Salve', 'Instant', 'Choose one —\n• Target player gains 3 life.\n• Prevent the next 3 damage that would be dealt to any target this turn.'),
  card('Lesser Salve', 'Instant', 'Prevent the next 2 damage that would be dealt to any target this turn.'),
  card('Test Bolt', 'Instant', 'Test Bolt deals 3 damage to any target.'),
];
function play(hand: string[]): { s: GameState; asked: string[][]; log: string[] } {
  let s: GameState = scenario([], { p1: { hand }, defs: D });
  const at = s.log.length;
  const asked: string[][] = [];
  for (const sp of hand) {
    s = act(s, { type: 'cast', player: 'p1', card: find(s, sp, 'hand', 'p1') } as never);
    for (let i = 0; i < 20 && s.pending && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); i++) {
      const p = s.pending as { kind: string; options?: { id: string; label: string }[] };
      if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [p.options!.find((o) => /^Prevent/.test(o.label))!.id] });
      else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] } as DecisionAnswer);
      else if (p.kind === 'chooseReplacement') { asked.push(p.options!.map((o) => o.label)); s = answer(s, { kind: 'chooseReplacement', id: p.options![0]!.id }); }
      else s = pass(s);
    }
  }
  return { s, asked, log: viewFor(s, 'p1').log.slice(at).map((l) => l.text) };
}

describe('two copies of the same prevention shield', () => {
  it('CR 616.1: two Healing Salve shields with 3 left each: no question; one prevents the Bolt, the other prevents the next Bolt', () => {
    const r = play(['Healing Salve', 'Healing Salve', 'Test Bolt', 'Test Bolt']);
    expect(r.asked).toEqual([]);
    expect(r.log.filter((l) => /^3 damage Test Bolt would deal to Alice is prevented \(Healing Salve\)\.$/.test(l))).toHaveLength(2);
    expect(life(r.s, 'p1')).toBe(20);
  });
  it('CR 616.1: shields that prevent different amounts still ask which applies first', () => {
    const r = play(['Healing Salve', 'Lesser Salve', 'Test Bolt']);
    expect(r.asked).toHaveLength(1);
    expect(r.asked[0]).toEqual(['Healing Salve: prevent the next 3 damage', 'Lesser Salve: prevent the next 2 damage']);
  });
});
