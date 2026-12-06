/**
 * "You may" questions (CR 603.5, 608.2d, 118.12): an optional payment ("you may pay {1}. If you do, draw a card.") shows the ability's words, so the
 * player sees what paying gets them; a payment that can't be made is not asked; identical "may" triggers of one source ("whenever another creature
 * enters, you may gain 1 life", ten tokens at once) need no order question (CR 603.3b), only one yes/no question each.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, castAuto, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const ATTENDANT = card("Soul's Attendant", 'Creature — Human Cleric', 'Whenever another creature enters, you may gain 1 life.', '{W}', ['1', '1']);
const TEN = card('Ten Soldiers', 'Sorcery', 'Create ten 1/1 white Soldier creature tokens.', '{0}');
const PAY_DRAW = card('Pay Drawer', 'Enchantment', 'Whenever you cast a creature spell, you may pay {1}. If you do, draw a card.', '{0}');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const LIFE_DRAW = card('Life Payer', 'Creature — Wizard', 'When Life Payer enters, you may pay 2 life. If you do, draw a card.', '{0}', ['1', '1']);
const defs = [ATTENDANT, TEN, PAY_DRAW, BEAR, LIFE_DRAW];

/** Pass until a question that is not priority comes up (or the stack is empty). */
function untilAsked(s: GameState): GameState {
  for (let i = 0; i < 20 && s.pending && s.pending.kind === 'priority' && s.zones.stack.length > 0; i++) s = pass(s);
  return s;
}

describe('"you may" questions', () => {
  it('"you may pay {1}. If you do, draw a card.": the question says what paying does', () => {
    const s = untilAsked(castAuto(scenario([], { p1: { battlefield: ['Pay Drawer', 'Plains'], hand: ['Test Bear'] }, defs }), 'Test Bear'));
    expect(s.pending?.kind).toBe('yesNo');
    expect(s.pending?.prompt).toBe('Pay Drawer: pay {1}? (Whenever you cast a creature spell, you may pay {1}. If you do, draw a card.)');
  });
  it('"you may pay 2 life. If you do, draw a card.": the question says what paying does; paying is logged', () => {
    let s = untilAsked(castAuto(scenario([], { p1: { hand: ['Life Payer'] }, defs }), 'Life Payer'));
    expect(s.pending?.prompt).toBe('Life Payer: pay 2 life? (When Life Payer enters, you may pay 2 life. If you do, draw a card.)');
    s = answer(s, { kind: 'yesNo', yes: true });
    expect(s.log.some((l) => l.text === 'Alice pays 2 life.')).toBe(true);
  });
  it('a payment that can\'t be made is not asked, and the log says why', () => {
    const s = untilAsked(castAuto(scenario([], { p1: { battlefield: ['Pay Drawer'], hand: ['Test Bear'] }, defs }), 'Test Bear'));
    expect(s.pending?.kind).toBe('priority');
    expect(s.log.some((l) => l.text === "The ability of Pay Drawer resolves: Alice can't pay {1} with the mana they can produce.")).toBe(true);
  });
  it('ten identical "you may gain 1 life" triggers: no order question, one yes/no each, every answer logged', () => {
    let s = untilAsked(castAuto(scenario([], { p1: { battlefield: ["Soul's Attendant"], hand: ['Ten Soldiers'] }, defs }), 'Ten Soldiers'));
    let asked = 0;
    for (let i = 0; i < 40 && s.pending && (s.pending.kind !== 'priority' || s.zones.stack.length > 0); i++) {
      expect(s.pending.kind).not.toBe('order');
      if (s.pending.kind === 'yesNo') {
        expect(s.pending.prompt).toBe("Soul's Attendant: you may gain 1 life. Do you?");
        s = answer(s, { kind: 'yesNo', yes: asked % 2 === 0 });
        asked++;
      } else s = pass(s);
    }
    expect(asked).toBe(10);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(25);
    expect(s.log.filter((l) => l.text === "Alice chooses to: gain 1 life (Soul's Attendant).").length).toBe(5);
    expect(s.log.filter((l) => l.text === "Alice chooses not to: gain 1 life (Soul's Attendant).").length).toBe(5);
  });
});
