/**
 * CR 601.2g-h, 605.3a: paying by hand with a filter land (an ability with a mana cost of its own): a selection whose mana can't pay the cost even before the filter's
 * own cost is taken out is refused at once, before the filter's own cost is asked; the chosen sources without a cost make their mana first, so the filter's own
 * question does not offer them again.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, type CardDef, type OracleCard, type PayCostDecision } from '../../src/index';
import { answer, act, find, scenario } from '../m3/scenario';

const synthetic = (name: string, type: string, cost: string, text: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', type_line: type, mana_cost: cost, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
const HEATH = synthetic('Test Heath', 'Land', '', '{T}: Add {C}.\n{W/B}, {T}: Add {W}{W}, {W}{B}, or {B}{B}.');
const MEREN = synthetic('Test Meren', 'Creature — Human Shaman', '{2}{B}{G}', '', ['3', '4']);

describe('pay by hand with a filter land (CR 601.2g-h, 605.3a)', () => {
  const start = () => scenario(['Swamp', 'Forest', 'Plains'], { defs: [HEATH, MEREN], p1: { hand: ['Test Meren'], battlefield: ['Swamp', 'Test Heath', 'Forest', 'Plains'] } });
  const sources = (d: PayCostDecision) => d.manaSources;

  it('the Heath ({B}{B}) and Forest for {2}{B}{G}: refused at once, no question for the Heath\'s own {W/B}', () => {
    const s = start();
    const pay = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Meren', 'hand', 'p1') });
    const srcs = sources(pay.pending as PayCostDecision);
    const heath = srcs.find((m) => m.objectId === find(s, 'Test Heath', 'battlefield') && m.manaCost !== undefined)!;
    const forest = srcs.find((m) => m.objectId === find(s, 'Forest', 'battlefield'))!;
    const r = applyAction(pay, { type: 'answer', player: 'p1', decisionId: pay.pending!.id, answer: { kind: 'payCost', auto: false, activations: [{ objectId: heath.objectId, abilityKey: heath.abilityKey, colors: ['B', 'B'] }, { objectId: forest.objectId, abilityKey: forest.abilityKey }] } } as never);
    expect(r.error?.message).toBe("The mana of the chosen sources ({G}{B}{B}) doesn't pay {2}{B}{G}.");
  });

  it('the full selection (Heath, Forest, Plains): the Heath\'s own {W/B} question offers only the Swamp, then Meren is cast', () => {
    const s = start();
    const pay = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Meren', 'hand', 'p1') });
    const srcs = sources(pay.pending as PayCostDecision);
    const heath = srcs.find((m) => m.objectId === find(s, 'Test Heath', 'battlefield') && m.manaCost !== undefined)!;
    const forest = srcs.find((m) => m.objectId === find(s, 'Forest', 'battlefield'))!;
    const plains = srcs.find((m) => m.objectId === find(s, 'Plains', 'battlefield'))!;
    let t = answer(pay, { kind: 'payCost', auto: false, activations: [{ objectId: heath.objectId, abilityKey: heath.abilityKey, colors: ['B', 'B'] }, { objectId: forest.objectId, abilityKey: forest.abilityKey }, { objectId: plains.objectId, abilityKey: plains.abilityKey }] });
    expect(t.pending?.kind).toBe('payCost');
    const inner = (t.pending as PayCostDecision).manaSources.map((m) => m.objectId);
    expect(inner).not.toContain(forest.objectId);
    expect(inner).not.toContain(plains.objectId);
    const swamp = (t.pending as PayCostDecision).manaSources.find((m) => m.objectId === find(s, 'Swamp', 'battlefield'))!;
    t = answer(t, { kind: 'payCost', auto: false, activations: [{ objectId: swamp.objectId, abilityKey: swamp.abilityKey }] });
    expect(t.zones.stack.length).toBe(1);
  });

  const CAIRNS = synthetic('Test Cairns', 'Land', '', '{T}: Add {C}.\n{B/R}, {T}: Add {B}{B}, {B}{R}, or {R}{R}.');
  const WHEELER = synthetic('Test Wheeler', 'Creature — Human Rogue', '{B}{B}{R}{R}', '', ['4', '3']);
  const SPRITE = synthetic('Test Sprite', 'Creature — Faerie', '{B}{B}', '', ['1', '1']);

  it('two Mountains and the Cairns ({B}{B}) for {B}{B}{R}{R}: Auto pay for the Cairns\' own {B/R} taps the Swamp, not the chosen {R}{R}', () => {
    const s = scenario(['Swamp', 'Mountain'], { defs: [CAIRNS, WHEELER], p1: { hand: ['Test Wheeler'], battlefield: ['Swamp', 'Test Cairns', 'Mountain', 'Mountain'] } });
    const pay = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Wheeler', 'hand', 'p1') });
    const srcs = sources(pay.pending as PayCostDecision);
    const cairns = srcs.find((m) => m.objectId === find(s, 'Test Cairns', 'battlefield') && m.manaCost !== undefined)!;
    const mountains = srcs.filter((m) => s.objects[m.objectId]?.defId === 'Mountain');
    let t = answer(pay, { kind: 'payCost', auto: false, activations: [...mountains.map((m) => ({ objectId: m.objectId, abilityKey: m.abilityKey })), { objectId: cairns.objectId, abilityKey: cairns.abilityKey, colors: ['B', 'B'] }] });
    for (let i = 0; i < 3 && t.pending?.kind === 'payCost'; i++) t = answer(t, { kind: 'payCost', auto: true });
    expect(t.zones.stack.length).toBe(1);
    expect(t.objects[find(s, 'Swamp', 'battlefield')]!.tapped).toBe(true);
    expect(t.players[0]!.manaPool).toHaveLength(0);
  });

  it('the Swamp and the Cairns ({B}{B}) for {B}{B}: the Swamp\'s {B} pays the Cairns\' own cost without a question', () => {
    const s = scenario(['Swamp', 'Mountain'], { defs: [CAIRNS, SPRITE], p1: { hand: ['Test Sprite'], battlefield: ['Swamp', 'Test Cairns', 'Mountain'] } });
    const pay = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Sprite', 'hand', 'p1') });
    if (pay.pending?.kind !== 'payCost') throw new Error('expected a payment question');
    const srcs = sources(pay.pending as PayCostDecision);
    const cairns = srcs.find((m) => m.objectId === find(s, 'Test Cairns', 'battlefield') && m.manaCost !== undefined)!;
    const swamp = srcs.find((m) => m.objectId === find(s, 'Swamp', 'battlefield'))!;
    const t = answer(pay, { kind: 'payCost', auto: false, activations: [{ objectId: swamp.objectId, abilityKey: swamp.abilityKey }, { objectId: cairns.objectId, abilityKey: cairns.abilityKey, colors: ['B', 'B'] }] });
    expect(t.pending?.kind).not.toBe('payCost');
    expect(t.zones.stack.length).toBe(1);
    expect(t.objects[find(s, 'Mountain', 'battlefield')]!.tapped).toBe(false);
  });
});
