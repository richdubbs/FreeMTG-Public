/**
 * CR 603.4: an intervening "if" that is false does not trigger, and the log quotes the clause. A source whose name has a comma (Katara, Bending Prodigy:
 * "At the beginning of your end step, if Katara is tapped, put a +1/+1 counter on her.") is quoted whole, not cut at the comma of its name.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { answer, pass, scenario } from '../m3/scenario';

const KATARA: CardDef = compileCard({
  name: 'Katara, Bending Prodigy', layout: 'normal', mana_cost: '{2}{U}', type_line: 'Legendary Creature — Human Warrior Ally', colors: ['U'], keywords: ['Waterbend'], power: '2', toughness: '3',
  oracle_text: 'At the beginning of your end step, if Katara is tapped, put a +1/+1 counter on her.\nWaterbend {6}: Draw a card. (While paying a waterbend cost, you can tap your artifacts and creatures to help. Each one pays for {1}.)',
} as OracleCard);

describe('a name with a comma in the "doesn\'t trigger" log line', () => {
  it('CR 603.4: an untapped Katara at the end step: the whole condition is quoted', () => {
    let s: GameState = scenario([], { p1: { battlefield: ['Katara, Bending Prodigy'] }, defs: [KATARA] });
    for (let i = 0; i < 40 && !s.log.some((l) => /doesn't trigger/.test(l.text)); i++) s = s.pending?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] } as DecisionAnswer) : pass(s);
    const line = s.log.find((l) => /doesn't trigger/.test(l.text));
    expect(line?.text).toBe('Katara, Bending Prodigy\'s ability doesn\'t trigger: "if Katara, Bending Prodigy is tapped" is not true.');
  });
});
