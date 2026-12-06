/**
 * Cumulative upkeep (CR 702.24a): the upkeep question names the total to pay this time. A cost that is not mana is added up ("pay 4 life" for two age counters
 * of Glacial Chasm) or written once with how many times ("Add {R} (2 times)"), not repeated in a list ("pay 2 life, Pay 2 life"); the log uses the same words.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, life, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [] } as unknown as OracleCard);
}
const CHASM = card('Glacial Chasm', 'Land', "Cumulative upkeep—Pay 2 life. (At the beginning of your upkeep, put an age counter on this permanent, then sacrifice it unless you pay its upkeep cost for each age counter on it.)\nWhen this land enters, sacrifice a land.\nCreatures you control can't attack.\nPrevent all damage that would be dealt to you.", '');
const BRAID = card('Braid of Fire', 'Enchantment', 'Cumulative upkeep—Add {R}. (At the beginning of your upkeep, put an age counter on this permanent, then sacrifice it unless you pay its upkeep cost for each age counter on it.)', '{1}{R}');
const REMORA = card('Mystic Remora', 'Enchantment', 'Cumulative upkeep {1} (At the beginning of your upkeep, put an age counter on this permanent, then sacrifice it unless you pay its upkeep cost for each age counter on it.)\nWhenever an opponent casts a noncreature spell, you may draw a card unless that player pays {4}.', '{U}');

/** `name` on Alice's battlefield with one age counter; play until her next upkeep asks whether she pays. */
function upkeepQuestion(name: string, def: CardDef): GameState {
  let s: GameState = scenario(['Island'], { defs: [def], p1: { battlefield: [{ name, counters: { age: 1 }, since: 1 }, 'Island', 'Island', 'Island'] } });
  for (let i = 0; i < 80 && s.pending?.kind !== 'yesNo'; i++) {
    if (s.pending?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] } as DecisionAnswer);
    else s = pass(s);
  }
  expect(s.pending?.kind).toBe('yesNo');
  return s;
}
const prompt = (s: GameState): string => (s.pending as { prompt: string }).prompt;
const logText = (s: GameState): string => s.log.map((l) => l.text).join('\n');

describe('Cumulative upkeep: the question names the total to pay', () => {
  it('Glacial Chasm, two age counters: "pay 4 life", and paying it costs 4 life', () => {
    const s = upkeepQuestion('Glacial Chasm', CHASM);
    expect(prompt(s)).toMatch(/^Glacial Chasm: pay 4 life\? /);
    expect(prompt(s)).toMatch(/sacrifice it unless you pay/);
    const before = life(s, 'p1');
    const t = answer(s, { kind: 'yesNo', yes: true } as DecisionAnswer);
    expect(life(t, 'p1')).toBe(before - 4);
    expect(logText(t)).toMatch(/Alice pays 4 life\./);
  });
  it('Glacial Chasm declined: the log says what was not paid, and the land is sacrificed', () => {
    const t = answer(upkeepQuestion('Glacial Chasm', CHASM), { kind: 'yesNo', yes: false } as DecisionAnswer);
    expect(logText(t)).toMatch(/Alice doesn't pay 4 life\.\nAlice sacrifices Glacial Chasm\./);
  });
  it('Braid of Fire: "Add {R} (2 times)", not a repeated list', () => {
    const s = upkeepQuestion('Braid of Fire', BRAID);
    expect(prompt(s)).toMatch(/^Braid of Fire: Add \{R\} \(2 times\)\? /);
    const t = answer(s, { kind: 'yesNo', yes: false } as DecisionAnswer);
    expect(logText(t)).toMatch(/Alice doesn't pay the cost: add \{R\} \(2 times\)\./);
  });
  it('Mystic Remora: mana is added up ("pay {2}")', () => {
    expect(prompt(upkeepQuestion('Mystic Remora', REMORA))).toMatch(/^Mystic Remora: pay \{2\}\? /);
  });
});
