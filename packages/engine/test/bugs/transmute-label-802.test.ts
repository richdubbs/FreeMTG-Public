/**
 * Transmute (CR 702.53a): the menu button of a card's transmute ability reads as printed, "Test Memory: Transmute {1}{B}{B}" (as cycling's does), not the whole
 * reminder text, which at laptop width ran under the priority buttons. The ability still searches for a card with the same mana value.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [] } as OracleCard);
}
const MEMORY = card('Test Memory', 'Instant', 'You gain 1 life.\nTransmute {1}{B}{B} ({1}{B}{B}, Discard this card: Search your library for a card with the same mana value as this card, reveal it, put it into your hand, then shuffle. Transmute only as a sorcery.)', '{1}{B}');
const TWO = card('Test Two', 'Sorcery', 'You gain 2 life.', '{1}{B}');
const THREE = card('Test Three', 'Sorcery', 'You gain 3 life.', '{2}{B}');

describe('transmute: the button reads as printed', () => {
  const s0 = scenario(['Swamp'], { p1: { hand: ['Test Memory'], battlefield: ['Swamp', 'Swamp', 'Swamp'], library: ['Test Three', 'Test Two'] }, defs: [MEMORY, TWO, THREE] });
  const memory = find(s0, 'Test Memory', 'hand', 'p1');
  const transmute = legalActions(s0, 'p1').find((a) => a.object === memory && a.kind === 'activate');
  it('"Test Memory: Transmute {1}{B}{B}"', () => {
    expect(transmute?.label).toBe('Test Memory: Transmute {1}{B}{B}');
  });
  it('it still finds only a card with the same mana value', () => {
    let s: GameState = act(s0, transmute!.action);
    for (let i = 0; i < 20 && s.pending; i++) {
      const d = s.pending as { kind: string; options?: string[]; min?: number };
      if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'priority') { if (!s.zones.stack.length) break; s = pass(s); }
      else if (d.kind === 'chooseObjects') { expect(d.options!.map((id) => s.defs[s.objects[id]!.defId]!.name)).toEqual(['Test Two']); s = answer(s, { kind: 'chooseObjects', ids: [d.options![0]!] }); }
      else throw new Error(`unexpected ${d.kind}`);
    }
    expect(s.zones.hand['p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name)).toEqual(['Test Two']);
  });
});
