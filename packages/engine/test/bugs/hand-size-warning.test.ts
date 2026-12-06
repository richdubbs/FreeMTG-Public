/**
 * Maximum hand size (CR 402.2, 514.1). In the active player's postcombat main phase and end step, a hand above the maximum is named in that player's priority
 * prompt with the number of cards the cleanup step will discard. The changed maximum is used: Spellbook (no maximum, no warning) and Jin-Gitaxias, Core Augur
 * ("reduced by seven": maximum 0). The other player's discards to hand size are in both players' logs, card names included.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { advanceTo, answer, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const SPELLBOOK = card('Spellbook', 'Artifact', 'You have no maximum hand size.', '{0}');
const JIN = card('Jin-Gitaxias, Core Augur', 'Legendary Creature — Phyrexian Praetor', "Flash\nAt the beginning of your end step, draw seven cards.\nEach opponent's maximum hand size is reduced by seven.", '{8}{U}{U}');
const defs = [SPELLBOOK, JIN];
const promptOf = (s: GameState): string => (s.pending as { prompt?: string } | null)?.prompt ?? '';

describe('hand size: the warning before the end of the turn and the changed maximum', () => {
  it('nine cards: the postcombat main phase and end step prompts say two will be discarded; not before, not for the other player', () => {
    let s = scenario(['Lightning Bolt'], { p1: { hand: Array(9).fill('Lightning Bolt') }, defs });
    expect(promptOf(s)).toBe('Alice: Precombat main phase. Take an action or pass.');
    s = advanceTo(s, 1, 'main2');
    expect(promptOf(s)).toBe('Alice: Postcombat main phase. Take an action or pass. You have 9 cards in hand: at the end of the turn you discard 2 (maximum hand size is 7).');
    s = advanceTo(s, 1, 'end');
    expect(s.pending?.player).toBe('p1');
    expect(promptOf(s)).toMatch(/End step\. Take an action or pass\. You have 9 cards in hand: at the end of the turn you discard 2 /);
    s = pass(s);
    expect(promptOf(s)).toBe("Bob: Alice's end step. Take an action or pass.");
    s = pass(s);
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p1', min: 2, max: 2 });
    expect(promptOf(s)).toBe('Discard 2 cards (maximum hand size is 7).');
  });

  it('seven cards: no warning', () => {
    let s = scenario(['Lightning Bolt'], { p1: { hand: Array(7).fill('Lightning Bolt') }, defs });
    s = advanceTo(s, 1, 'main2');
    expect(promptOf(s)).toBe('Alice: Postcombat main phase. Take an action or pass.');
  });

  it('Spellbook: no maximum hand size, so no warning and no discard', () => {
    let s = scenario(['Lightning Bolt'], { p1: { hand: Array(9).fill('Lightning Bolt'), battlefield: ['Spellbook'] }, defs });
    s = advanceTo(s, 1, 'main2');
    expect(promptOf(s)).toBe('Alice: Postcombat main phase. Take an action or pass.');
    for (let i = 0; i < 40 && s.turn.activePlayer === 'p1'; i++) {
      expect(s.pending?.kind).not.toBe('chooseObjects');
      s = pass(s);
    }
    expect(s.zones.hand.p1).toHaveLength(9);
  });

  it("Jin-Gitaxias, Core Augur: the opponent's maximum is 0, in the warning and in the cleanup prompt", () => {
    let s = scenario(['Lightning Bolt'], { p1: { hand: Array(3).fill('Lightning Bolt') }, p2: { battlefield: ['Jin-Gitaxias, Core Augur'] }, defs });
    s = advanceTo(s, 1, 'main2');
    expect(promptOf(s)).toBe('Alice: Postcombat main phase. Take an action or pass. You have 3 cards in hand: at the end of the turn you discard 3 (maximum hand size is 0).');
    for (let i = 0; i < 20 && s.pending?.kind !== 'chooseObjects'; i++) s = pass(s);
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p1', min: 3, max: 3 });
    expect(promptOf(s)).toBe('Discard 3 cards (maximum hand size is 0).');
  });

  it("the other player's discards to hand size are in both logs with the cards' names", () => {
    let s = scenario(['Lightning Bolt', 'Grizzly Bears'], { p2: { hand: [...Array(8).fill('Lightning Bolt'), 'Grizzly Bears'] }, defs });
    for (let i = 0; i < 80 && !(s.pending?.kind === 'chooseObjects' && s.pending.player === 'p2'); i++) {
      const d = s.pending;
      if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else s = pass(s);
    }
    expect(promptOf(s)).toBe('Discard 3 cards (maximum hand size is 7).'); // nine, and Bob's draw
    const d = s.pending as { options: string[] };
    const bears = d.options.find((id) => s.objects[id]!.defId === 'Grizzly Bears')!;
    s = answer(s, { kind: 'chooseObjects', ids: [bears, ...d.options.filter((id) => id !== bears).slice(0, 2)] } as DecisionAnswer);
    for (const p of ['p1', 'p2'] as const) {
      const lines = viewFor(s, p).log.map((l) => l.text).filter((t) => / to hand size\.$/.test(t));
      expect(lines).toEqual(expect.arrayContaining(['Bob discards Grizzly Bears to hand size.', 'Bob discards Lightning Bolt to hand size.']));
      expect(lines).toHaveLength(3);
    }
  });
});
