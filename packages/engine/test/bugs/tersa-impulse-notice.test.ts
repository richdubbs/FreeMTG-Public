/**
 * Tersa Lightshatter (CR 603.4, 608.2d, 406.1, 400.7, 611.2c): "Whenever Tersa Lightshatter attacks, if there are seven or more cards in your graveyard, exile a
 * card at random from your graveyard. You may play that card this turn." The log says the card was chosen at random, `exiledPermittedFor` names the exiled
 * card to its owner only (the board's notice), and the card is played when the timing allows: an instant during combat, a land in the second main phase.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, ObjectId, OracleCard } from '../../src/index';
import { compileCard, exiledPermittedFor, viewFor } from '../../src/index';
import { answer, find, legal, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const TERSA = card('Tersa Lightshatter', 'Legendary Creature — Orc Wizard', 'Haste\nWhen Tersa Lightshatter enters, discard up to two cards, then draw that many cards.\nWhenever Tersa Lightshatter attacks, if there are seven or more cards in your graveyard, exile a card at random from your graveyard. You may play that card this turn.', { pt: ['3', '3'], cost: '{2}{R}' });
const playableNow = (s: GameState, id: ObjectId): boolean => legal(s, 'p1').some((a) => (a.action as { card?: ObjectId }).card === id);

/** Tersa attacks with seven copies of `kind` in the graveyard; the trigger resolves. */
function attack(kind: string): { s: GameState; exiled: ObjectId } {
  const filler = card('Test Filler', kind, '');
  let s: GameState = scenario([], { p1: { battlefield: ['Tersa Lightshatter'], graveyard: Array(7).fill('Test Filler') }, defs: [TERSA, filler] });
  for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
  s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Tersa Lightshatter', 'battlefield', 'p1'), defender: 'p2' }] } as DecisionAnswer);
  for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = pass(s);
  expect(s.zones.exile).toHaveLength(1);
  return { s, exiled: s.zones.exile[0]! };
}

describe('Tersa Lightshatter: the card exiled at random may be played this turn', () => {
  it('CR 608.2d: the log says the card was chosen at random; the notice names it to its owner only', () => {
    const { s, exiled } = attack('Artifact');
    expect(s.log.some((l) => /chooses Test Filler at random\./.test(l.text))).toBe(true);
    expect(exiledPermittedFor(viewFor(s, 'p1'), 'p1')).toEqual([exiled]);
    expect(exiledPermittedFor(viewFor(s, 'p2'), 'p2')).toEqual([]);
  });
  it('CR 305.2: a land waits for the second main phase', () => {
    let { s, exiled } = attack('Land');
    expect(playableNow(s, exiled)).toBe(false);
    expect(exiledPermittedFor(viewFor(s, 'p1'), 'p1')).toEqual([exiled]);
    for (let i = 0; i < 30 && s.turn.step !== 'main2'; i++) s = pass(s);
    expect(playableNow(s, exiled)).toBe(true);
  });
  it('CR 304.1: an instant may be cast during combat', () => {
    const { s, exiled } = attack('Instant');
    expect(playableNow(s, exiled)).toBe(true);
  });
});
