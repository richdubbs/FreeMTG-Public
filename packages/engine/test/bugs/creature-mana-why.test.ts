/**
 * Mana from creatures in a payment: a creature whose {T} mana ability summoning sickness stops (CR 302.6; Llanowar Elves the turn it arrives, a creature given
 * "{T}: Add one mana of any color." by Cryptolith Rite) is named in the "can't cast" denial and in `PayCostDecision.unusableSources`; Springleaf Drum's
 * "Tap an untapped creature you control" is not {T} of that creature, so it still pays; convoke's log line says the creatures were tapped and what is left.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, OracleCard, PayCostDecision } from '../../src/index';
import { castDenial, compileCard } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';

const card = (name: string, cost: string, type: string, text: string, colors: string[] = []): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors, keywords: [] } as unknown as OracleCard);
const DEFS = [
  card('Cryptolith Rite', '{1}{G}', 'Enchantment', 'Creatures you control have "{T}: Add one mana of any color."', ['G']),
  card('Springleaf Drum', '{1}', 'Artifact', '{T}, Tap an untapped creature you control: Add one mana of any color.'),
  card('Stoke the Flames', '{2}{R}{R}', 'Instant', "Convoke (Your creatures can help cast this spell. Each creature you tap while casting this spell pays for {1} or one mana of that creature's color.)\nStoke the Flames deals 4 damage to any target.", ['R']),
];
const SICK = 'came under your control this turn, so its {T} mana abilities can\'t be used yet (summoning sickness).';

describe('mana from creatures says why a creature can\'t pay', () => {
  it('CR 302.6: Grizzly Bears with a Forest and a Llanowar Elves that arrived this turn names the Elves', () => {
    const s = scenario(['Forest', 'Llanowar Elves', 'Grizzly Bears'], { p1: { battlefield: ['Forest', { name: 'Llanowar Elves', since: 1 }], hand: ['Grizzly Bears'] } });
    const d = castDenial(s, 'p1', find(s, 'Grizzly Bears', 'hand', 'p1'));
    expect(d?.message).toBe(`You can't pay {1}{G} with the mana you can produce. Llanowar Elves ${SICK}`);
    expect(d?.rules).toContain('CR 302.6');
  });
  it('the payment of Grizzly Bears lists the summoning-sick Elves as a source that cannot pay', () => {
    const s = scenario(['Forest', 'Llanowar Elves', 'Grizzly Bears'], { p1: { battlefield: ['Forest', 'Forest', { name: 'Llanowar Elves', since: 1 }], hand: ['Grizzly Bears'] } });
    const d = act(s, { type: 'cast', player: 'p1', card: find(s, 'Grizzly Bears', 'hand', 'p1') }).pending as PayCostDecision;
    expect(d.manaSources.map((m) => m.label.split(':')[0])).toEqual(['Forest', 'Forest']);
    expect(d.unusableSources).toEqual([{ objectId: find(s, 'Llanowar Elves', 'battlefield', 'p1'), name: 'Llanowar Elves', why: 'sick' }]);
  });
  it('Cryptolith Rite: the creature that arrived this turn is named, the older one pays', () => {
    const s = scenario(['Forest', 'Llanowar Elves', 'Grizzly Bears'], { defs: DEFS, p1: { battlefield: ['Cryptolith Rite', 'Forest', { name: 'Grizzly Bears', since: 1 }, 'Llanowar Elves'], hand: ['Grizzly Bears'] } });
    const d = act(s, { type: 'cast', player: 'p1', card: find(s, 'Grizzly Bears', 'hand', 'p1') }).pending as PayCostDecision;
    expect(d.manaSources.map((m) => m.label.split(':')[0])).toContain('Llanowar Elves');
    expect(d.unusableSources).toEqual([{ objectId: find(s, 'Grizzly Bears', 'battlefield', 'p1'), name: 'Grizzly Bears', why: 'sick' }]);
  });
  it('Springleaf Drum taps a summoning-sick creature as its cost, so the creature is not named and the log says it was tapped', () => {
    const s = scenario(['Forest', 'Grizzly Bears'], { defs: DEFS, p1: { battlefield: ['Springleaf Drum', 'Forest', { name: 'Grizzly Bears', since: 1 }], hand: ['Grizzly Bears'] } });
    const t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Grizzly Bears', 'hand', 'p1') });
    expect((t.pending as PayCostDecision).unusableSources).toBeUndefined();
    const paid = answer(t, { kind: 'payCost', auto: true });
    expect(paid.log.map((e) => e.text)).toContain("Alice taps Grizzly Bears (cost of Springleaf Drum's mana ability).");
  });
  it('CR 702.51a: convoke logs the creatures tapped and the mana left to pay', () => {
    const s = scenario(['Mountain', 'Llanowar Elves', 'Grizzly Bears'], { defs: DEFS, p1: { battlefield: ['Mountain', 'Mountain', { name: 'Llanowar Elves', since: 1 }, 'Grizzly Bears'], hand: ['Stoke the Flames'] } });
    let t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Stoke the Flames', 'hand', 'p1') });
    t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    t = answer(t, { kind: 'chooseObjects', ids: [find(s, 'Llanowar Elves', 'battlefield', 'p1'), find(s, 'Grizzly Bears', 'battlefield', 'p1')] });
    expect(t.log.map((e) => e.text)).toContain('Alice pays part of Stoke the Flames by tapping Llanowar Elves and Grizzly Bears (convoke). {R}{R} is left to pay.');
  });
});
