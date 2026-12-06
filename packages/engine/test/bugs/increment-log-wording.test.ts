/**
 * Increment (CR 702.191a): the trigger and "doesn't trigger" log lines quote the ability as the reminder text says it ("if the amount of mana spent to cast that
 * spell is greater than <name>'s power or toughness"), without a made-up "is a creature and" part.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, passBoth, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string], cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
function cast(s0: GameState, name: string): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
  while (s.pending && s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  return s;
}

describe('increment: the log wording', () => {
  const LECTURER = card('Test Lecturer', 'Creature — Human Wizard', 'Increment', ['1', '2']);
  const ONE = card('Test One', 'Sorcery', 'You gain 1 life.', undefined, '{1}');
  const TWO = card('Test Two', 'Sorcery', 'You gain 1 life.', undefined, '{2}');
  it('says "power or toughness" as the reminder text does, with no "is a creature and"', () => {
    let s = scenario(['Mountain'], { p1: { hand: ['Test One', 'Test Two'], battlefield: ['Test Lecturer', 'Mountain', 'Mountain', 'Mountain'] }, defs: [LECTURER, ONE, TWO] });
    const n = s.log.length;
    s = passBoth(cast(s, 'Test One'));
    s = cast(s, 'Test Two');
    const text = s.log.slice(n).map((l) => l.text).join('\n');
    expect(text).toContain('if the amount of mana spent to cast that spell is greater than Test Lecturer\'s power or toughness');
    expect(text).not.toMatch(/is a creature and/);
    expect(text).toMatch(/Test Lecturer's ability doesn't trigger/);
    expect(text).toMatch(/Test Lecturer triggers/);
  });
});
