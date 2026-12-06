/**
 * Round edh-j-306: "Splice onto Arcane--An opponent gains 5 life." (CR 702.47a, 118.3, 119.3; CR cites from memory, unverified): the splice cost is the
 * cost part `opponentGainsLife`; paying it gives an opponent the life, and the spliced text is added to the spell.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const inHand = (s: GameState, name: string): boolean => s.zones.hand['p1']!.some((id) => s.defs[s.objects[id]!.defId]?.name === name);

function settle(s0: GameState, splice: boolean): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) {
    const d = s.pending!;
    if (d.kind === 'priority') s = pass(s);
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: splice });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: splice ? [(d as unknown as { options: string[] }).options[0]!] : [] });
    else throw new Error(`unexpected decision ${d.kind}`);
  }
  return s;
}
const run = (hand: string[], cast: string, splice: boolean): GameState => {
  const defs = [card('Test Host', 'Instant — Arcane', 'You gain 2 life.'), card('Test Plain', 'Instant', 'You gain 2 life.'),
    card('Test Jukai', 'Instant — Arcane', 'You gain 4 life.\nSplice onto Arcane—An opponent gains 5 life.')];
  const s0 = scenario([], { p1: { hand, battlefield: [] }, defs });
  return settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, cast, 'hand', 'p1') }), splice);
};

describe('splice cost: an opponent gains life', () => {
  it('is parsed and automated', () => {
    const c = card('Test Jukai', 'Instant — Arcane', 'You gain 4 life.\nSplice onto Arcane—An opponent gains 5 life.');
    expect(c.automation.level).toBe('full');
  });
  it('spliced: the opponent gains 5, the spell and the added text play, the card stays in hand', () => {
    const s = run(['Test Host', 'Test Jukai'], 'Test Host', true);
    expect(life(s, 'p2')).toBe(25);
    expect(life(s, 'p1')).toBe(26);
    expect(inHand(s, 'Test Jukai')).toBe(true);
  });
  it('declined: nobody gains anything extra (the negative case)', () => {
    const s = run(['Test Host', 'Test Jukai'], 'Test Host', false);
    expect(life(s, 'p2')).toBe(20);
    expect(life(s, 'p1')).toBe(22);
  });
  it('a spell that is not Arcane is offered no splice (the negative case)', () => {
    const s = run(['Test Plain', 'Test Jukai'], 'Test Plain', true);
    expect(life(s, 'p2')).toBe(20);
    expect(life(s, 'p1')).toBe(22);
  });
});
