/**
 * Triggers that do nothing say why in the log (CR 603.4, 603.3d, 608.2b), and a "you may" trigger names its source and its action in its question
 * (CR 603.5, 608.2d). Tersa Lightshatter with six cards in the graveyard: "Whenever Tersa Lightshatter attacks, if there are seven or more cards in your
 * graveyard, ..." does not trigger, and the log quotes the condition that was not met.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
}
const TERSA = card('Tersa Lightshatter', 'Legendary Creature — Orc Wizard', 'Haste\nWhen Tersa Lightshatter enters, discard up to two cards, then draw that many cards.\nWhenever Tersa Lightshatter attacks, if there are seven or more cards in your graveyard, exile a card at random from your graveyard. You may play that card this turn.', { pt: ['3', '3'], cost: '{2}{R}' });
const FILLER = card('Test Filler', 'Artifact', '');
const HUNTER = card('Test Hunter', 'Creature — Human', 'Whenever Test Hunter attacks, destroy target creature an opponent controls.', { pt: ['2', '2'] });
const SCHOLAR = card('Test Scholar', 'Creature — Human', 'Whenever Test Scholar attacks, you may draw a card.', { pt: ['2', '2'] });

function attackWith(s: GameState, name: string): GameState {
  for (let i = 0; i < 60 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s);
  return answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, name, 'battlefield', 'p1'), defender: 'p2' }] } as DecisionAnswer);
}

describe('a trigger that does nothing says why', () => {
  it('CR 603.4: Tersa with six cards in the graveyard does not trigger, and the log quotes the condition', () => {
    let s: GameState = scenario([], { p1: { battlefield: ['Tersa Lightshatter'], graveyard: Array(6).fill('Test Filler') }, defs: [TERSA, FILLER] });
    s = attackWith(s, 'Tersa Lightshatter');
    expect(s.zones.stack).toHaveLength(0);
    expect(s.zones.exile).toHaveLength(0);
    const line = s.log.find((l) => /doesn't trigger/.test(l.text));
    expect(line?.text).toBe('Tersa Lightshatter\'s ability doesn\'t trigger: "if there are seven or more cards in your graveyard" is not true.');
    expect(line?.rules).toEqual(['CR 603.4']);
  });
  it('CR 603.4: with seven cards it triggers and no such line is written', () => {
    let s: GameState = scenario([], { p1: { battlefield: ['Tersa Lightshatter'], graveyard: Array(7).fill('Test Filler') }, defs: [TERSA, FILLER] });
    s = attackWith(s, 'Tersa Lightshatter');
    expect(s.log.some((l) => /doesn't trigger/.test(l.text))).toBe(false);
    expect(s.log.some((l) => /Tersa Lightshatter triggers/.test(l.text))).toBe(true);
  });
  it('CR 603.3d: a trigger with no legal target is removed from the stack, and the log says so', () => {
    let s: GameState = scenario([], { p1: { battlefield: ['Test Hunter'] }, defs: [HUNTER] });
    s = attackWith(s, 'Test Hunter');
    expect(s.log.some((l) => /Test Hunter's triggered ability is removed from the stack: there is no legal target/.test(l.text))).toBe(true);
  });
  it('CR 603.5: a "you may" attack trigger asks with its source and its action named', () => {
    let s: GameState = scenario([], { p1: { battlefield: ['Test Scholar'], library: ['Test Filler', 'Test Filler'] }, defs: [SCHOLAR, FILLER] });
    s = attackWith(s, 'Test Scholar');
    for (let i = 0; i < 6 && s.pending?.kind !== 'yesNo'; i++) s = pass(s);
    expect(s.pending?.kind).toBe('yesNo');
    expect(s.pending?.prompt).toMatch(/^Test Scholar: .*draw a card/);
  });
});
