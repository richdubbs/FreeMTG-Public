/**
 * What a player is told about costs: the effects that change a spell's total cost (Thalia, Guardian of Thraben, CR 601.2f) are named in the payment decision and
 * the log; `castDenial` says why a card in the hand can't be cast now (CR 601.2h, 117.1a); an optional cost's question names what it costs (kicker, CR 601.2b,
 * 702.33a); and a cast with an alternative cost lists its price (evoke, overload, CR 118.9).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard, PayCostDecision } from '../../src/index';
import { castDenial, compileCard } from '../../src/index';
import { act, advanceTo, answer, find, legal, scenario } from '../m3/scenario';

const MULLDRIFTER = compileCard({
  name: 'Mulldrifter', layout: 'normal', mana_cost: '{4}{U}', type_line: 'Creature — Elemental', colors: ['U'], keywords: ['Flying', 'Evoke'], power: '2', toughness: '2',
  oracle_text: "Flying\nWhen Mulldrifter enters, draw two cards.\nEvoke {2}{U} (You may cast this spell for its evoke cost. If you do, it's sacrificed when it enters.)",
} as OracleCard) as CardDef;

const toBob: DecisionAnswer = { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] };

function boltUnderThalia(): GameState {
  let s = scenario(['Lightning Bolt', 'Mountain', 'Thalia, Guardian of Thraben'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Mountain'] }, p2: { battlefield: ['Thalia, Guardian of Thraben'] } });
  s = advanceTo(s, 1, 'main1');
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand', 'p1') });
  return answer(s, toBob);
}

describe('cost explanations', () => {
  it('CR 601.2f: the payment decision and the log name the effect that raised the cost', () => {
    const s = boltUnderThalia();
    const d = s.pending as PayCostDecision;
    expect(d.costText).toBe('{1}{R}');
    expect(d.costChanges).toEqual([{ source: 'Thalia, Guardian of Thraben', text: 'Noncreature spells cost {1} more to cast.', kind: 'increase' }]);
    const after = answer(s, { kind: 'payCost', auto: true });
    expect(after.log.some((l) => l.text === 'The total cost of Lightning Bolt is changed by Thalia, Guardian of Thraben ("Noncreature spells cost {1} more to cast.").')).toBe(true);
  });

  it('no cost change: the decision says none', () => {
    let s = scenario(['Lightning Bolt', 'Mountain'], { p1: { hand: ['Lightning Bolt'], battlefield: ['Mountain', 'Mountain'] } });
    s = advanceTo(s, 1, 'main1');
    s = answer(act(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand', 'p1') }), toBob);
    expect((s.pending as PayCostDecision).costChanges).toBeUndefined();
  });

  it('CR 601.2h, 117.1a: castDenial says why a card in the hand is not offered', () => {
    let s = scenario(['Lightning Bolt', 'Grizzly Bears', 'Mountain'], { p1: { hand: ['Lightning Bolt', 'Grizzly Bears'], battlefield: ['Mountain'] } });
    s = advanceTo(s, 1, 'main1');
    expect(castDenial(s, 'p1', find(s, 'Lightning Bolt', 'hand', 'p1'))).toBeNull();
    expect(castDenial(s, 'p1', find(s, 'Grizzly Bears', 'hand', 'p1'))?.message).toBe("You can't pay {1}{G} with the mana you can produce. It needs {G}, but none of your untapped mana sources can make green mana.");
    s = advanceTo(s, 2, 'upkeep');
    expect(castDenial(s, 'p1', find(s, 'Grizzly Bears', 'hand', 'p1'))?.message).toMatch(/during your own turn/);
  });

  it('CR 601.2b, 702.33a: the kicker question says what the kicker costs', () => {
    let s = scenario(['Burst Lightning', 'Mountain'], { p1: { hand: ['Burst Lightning'], battlefield: Array(5).fill('Mountain') } });
    s = advanceTo(s, 1, 'main1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Burst Lightning', 'hand', 'p1') });
    expect(s.pending).toMatchObject({ kind: 'yesNo', prompt: 'Pay the kicker cost {4} for Burst Lightning?' });
  });

  it('CR 118.9: a cast with an alternative cost carries its price; the ordinary cast does not', () => {
    let s = scenario(['Island'], { p1: { hand: ['Mulldrifter'], battlefield: Array(5).fill('Island') }, defs: [MULLDRIFTER] });
    s = advanceTo(s, 1, 'main1');
    const casts = legal(s, 'p1', 'cast').map((a) => [a.label, a.cost]);
    expect(casts).toEqual([['Cast Mulldrifter', undefined], ['Cast Mulldrifter (evoke)', '{2}{U}']]);
  });
});
