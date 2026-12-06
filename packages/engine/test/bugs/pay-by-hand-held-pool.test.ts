/**
 * CR 601.2g-h, 605.3a: paying by hand with a mana ability that has a cost of its own (Opal Palace: "{1}, {T}: Add one mana of any color ..."): the sources
 * without a cost make their mana first, then the ability's own {1} is asked. Auto pay for that {1} taps another source instead of spending the floating mana
 * the first payment still needs (which made the payment refused, and the question came back unchanged).
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, type CardDef, type OracleCard, type PayCostDecision } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';

const synthetic = (name: string, type: string, cost: string, text: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', type_line: type, mana_cost: cost, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
const PRISM = synthetic('Test Prism Palace', 'Land', '', '{T}: Add {C}.\n{1}, {T}: Add one mana of any color.');
const MEREN = synthetic('Test Meren', 'Creature — Human Shaman', '{2}{B}{G}', '', ['3', '4']);

describe('pay by hand with Opal Palace-style mana, its own {1} paid automatically (CR 601.2g-h, 605.3a)', () => {
  const start = () => scenario(['Swamp', 'Forest', 'Plains', 'Mountain'], { defs: [PRISM, MEREN], p1: { hand: ['Test Meren'], battlefield: ['Swamp', 'Forest', 'Plains', 'Mountain', 'Test Prism Palace'] } });

  it('Swamp, Forest, Plains and the Palace ({R}) for {2}{B}{G}: Auto pay for the Palace\'s {1} taps the Mountain, and Meren is cast', () => {
    const s = start();
    const pay = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Meren', 'hand', 'p1') });
    const srcs = (pay.pending as PayCostDecision).manaSources;
    const of = (name: string) => srcs.find((m) => m.objectId === find(s, name, 'battlefield') && m.manaCost === undefined)!;
    const palace = srcs.find((m) => m.objectId === find(s, 'Test Prism Palace', 'battlefield') && m.manaCost !== undefined)!;
    const t = answer(pay, { kind: 'payCost', auto: false, activations: [of('Swamp'), of('Forest'), of('Plains')].map((m) => ({ objectId: m.objectId, abilityKey: m.abilityKey })).concat([{ objectId: palace.objectId, abilityKey: palace.abilityKey, color: 'R' } as never]) });
    expect(t.pending?.kind).toBe('payCost');
    expect((t.pending as PayCostDecision).costText).toBe('{1}');
    const r = applyAction(t, { type: 'answer', player: 'p1', decisionId: t.pending!.id, answer: { kind: 'payCost', auto: true } } as never);
    expect(r.error).toBeUndefined();
    expect(r.state.zones.stack.length).toBe(1);
    expect(r.state.objects[find(s, 'Mountain', 'battlefield')]!.tapped).toBe(true);
    expect(r.state.players.find((p) => p.id === 'p1')!.manaPool.length).toBe(0);
  });
});
