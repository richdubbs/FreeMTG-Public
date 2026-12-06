/**
 * Hand size and big draws, real Oracle wordings:
 *  - Necropotence (CR 406.3, 402.3, 400.2): "Pay 1 life: Exile the top card of your library face down. Put that card into your hand at the beginning of your next
 *    end step." When the card comes to the hand its owner's log line names it; the other player reads "A card is put into Alice's hand."
 *  - Necropotence (CR 514.1, 701.9a): "Whenever you discard a card, exile that card from your graveyard." The cleanup discard exiles the discarded cards.
 *  - Library of Leng (CR 402.2, 614.1a): "You have no maximum hand size." and "If an effect causes you to discard a card, discard it, but you may put it on top
 *    of your library instead of into your graveyard." No cleanup discard; Careful Study's discards may go on top of the library.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { act, answer, castAuto, legal, pass, scenario } from '../m3/scenario';

const card = (name: string, type: string, text: string, cost: string): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
const NECRO = card('Necropotence', 'Enchantment', 'Skip your draw step.\nWhenever you discard a card, exile that card from your graveyard.\nPay 1 life: Exile the top card of your library face down. Put that card into your hand at the beginning of your next end step.', '{B}{B}{B}');
const LENG = card('Library of Leng', 'Artifact', 'You have no maximum hand size.\nIf an effect causes you to discard a card, discard it, but you may put it on top of your library instead of into your graveyard.', '{1}');
const FILLER = card('Test Card', 'Sorcery', '', '{5}');
const STUDY = card('Careful Study', 'Sorcery', 'Draw two cards, then discard two cards.', '{0}');
const DEFS = [NECRO, LENG, FILLER, STUDY];

/** Plays turn 1 out: every question gets the first legal answer ("yes" to a may), until turn 2 starts. */
function toTurnTwo(s: GameState, asked: string[] = []): GameState {
  for (let i = 0; i < 300 && s.turn.number === 1; i++) {
    const p = s.pending as { kind: string; prompt?: string; options?: string[]; min?: number; items?: { id: string }[] } | undefined;
    if (!p) break;
    if (p.kind !== 'priority') asked.push(`${p.kind}: ${p.prompt ?? ''}`);
    if (p.kind === 'priority') s = pass(s);
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options!.slice(0, p.min || 1) } as DecisionAnswer);
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true } as DecisionAnswer);
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items!.map((x) => x.id) } as DecisionAnswer);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as DecisionAnswer);
    else throw new Error(`unexpected question ${p.kind}`);
  }
  return s;
}
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;

describe('Necropotence', () => {
  it('the card put into the hand at the end step is named to its owner only', () => {
    let s = scenario([], { p1: { battlefield: ['Necropotence'] }, defs: DEFS });
    const ability = legal(s, 'p1').find((a) => /Pay 1 life/.test(a.label))!;
    s = toTurnTwo(act(s, ability.action));
    expect(s.zones.hand.p1!.map((id) => nameOf(s, id))).toEqual(['Plains']);
    const own = viewFor(s, 'p1').log.map((l) => l.text);
    const other = viewFor(s, 'p2').log.map((l) => l.text);
    expect(own).toContain("The ability of Necropotence resolves: Plains is put into its owner's hand.");
    expect(own.some((t) => /face-down card is put into/.test(t))).toBe(false);
    expect(other).toContain("The ability of Necropotence resolves: a card is put into Alice's hand.");
    expect(other.some((t) => /Plains is put/.test(t))).toBe(false);
  });

  it('CR 514.1: the cleanup discard exiles the discarded cards', () => {
    let s = scenario([], { p1: { battlefield: ['Necropotence'], hand: Array(9).fill('Test Card') }, defs: DEFS });
    const asked: string[] = [];
    s = toTurnTwo(s, asked);
    expect(asked).toContain('chooseObjects: Discard 2 cards (maximum hand size is 7).');
    expect(s.zones.hand.p1).toHaveLength(7);
    expect(s.zones.graveyard.p1).toHaveLength(0);
    expect(s.zones.exile.map((id) => nameOf(s, id))).toEqual(['Test Card', 'Test Card']);
  });
});

describe('Library of Leng', () => {
  it('no maximum hand size: nine cards are kept at cleanup', () => {
    let s = scenario([], { p1: { battlefield: ['Library of Leng'], hand: Array(9).fill('Test Card') }, defs: DEFS });
    const asked: string[] = [];
    s = toTurnTwo(s, asked);
    expect(asked.filter((a) => /maximum hand size/.test(a))).toEqual([]);
    expect(s.zones.hand.p1).toHaveLength(9);
  });

  it("an effect's discard may go on top of the library, asked for each card; with Necropotence nothing is exiled", () => {
    let s = scenario([], { p1: { battlefield: ['Library of Leng', 'Necropotence'], hand: ['Careful Study', 'Test Card', 'Test Card'] }, defs: DEFS });
    s = castAuto(s, 'Careful Study');
    const asked: string[] = [];
    s = toTurnTwo(s, asked);
    expect(asked.filter((a) => /^yesNo: Library of Leng/.test(a))).toHaveLength(2);
    expect(s.zones.library.p1!.slice(0, 2).map((id) => nameOf(s, id))).toEqual(['Test Card', 'Test Card']);
    expect(s.zones.graveyard.p1!.map((id) => nameOf(s, id))).toEqual(['Careful Study']);
    expect(s.zones.exile).toHaveLength(0);
  });
});
