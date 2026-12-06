/**
 * Why a mana payment can't use a source (CR 106.6, 609.4, 107.4c, 107.4h): the denial for a card that can't be cast names the sources whose mana can't be
 * spent on it and what a {S} or {C} needs, and the payment decision lists the sources it leaves out (`PayCostDecision.unusableSources`).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, OracleCard, PayCostDecision } from '../../src/index';
import { castDenial, compileCard } from '../../src/index';
import { act, find, scenario } from '../m3/scenario';

const card = (name: string, cost: string, type: string, text: string, o: { pt?: [string, string]; colors?: string[] } = {}): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [], ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}) } as OracleCard);
const DEFS = [
  card('Pillar of the Paruns', '', 'Land', '{T}: Add one mana of any color. Spend this mana only to cast a multicolored spell.'),
  card('Myr Superion', '{2}', 'Artifact Creature — Myr', 'Spend only mana produced by creatures to cast this spell.', { pt: ['5', '6'] }),
  card('Snow-Covered Forest', '', 'Basic Snow Land — Forest', '({T}: Add {G}.)'),
  card('Thought-Knot Seer', '{3}{C}', 'Creature — Eldrazi', '({C} represents colorless mana.)\nWhen this creature enters, target opponent reveals their hand. You choose a nonland card from it and exile that card.\nWhen this creature leaves the battlefield, target opponent draws a card.', { pt: ['4', '4'] }),
  card('Rimescale Dragon', '{5}{R}{R}', 'Snow Creature — Dragon', 'Flying\n{2}{S}: Tap target creature and put an ice counter on it. ({S} can be paid with one mana from a snow source.)\nCreatures with ice counters on them don\'t untap during their controllers\' untap steps.', { pt: ['5', '5'], colors: ['R'] }),
];

describe('a mana payment says why a source can\'t pay', () => {
  it('CR 609.4: Myr Superion with two Mountains names the Mountains, not only "{2}"', () => {
    const s = scenario(['Mountain'], { defs: DEFS, p1: { battlefield: ['Mountain', 'Mountain'], hand: ['Myr Superion'] } });
    const d = castDenial(s, 'p1', find(s, 'Myr Superion', 'hand', 'p1'));
    expect(d?.message).toBe("You can't pay {2} with the mana you can produce. It takes mana only from some sources, so Mountain and Mountain can't pay for it.");
    expect(d?.rules).toContain('CR 609.4');
  });
  it('CR 106.6: Pillar of the Paruns\'s mana does not cast a one-color spell', () => {
    const s = scenario(['Mountain', 'Grizzly Bears'], { defs: DEFS, p1: { battlefield: ['Pillar of the Paruns', 'Mountain'], hand: ['Grizzly Bears'] } });
    expect(castDenial(s, 'p1', find(s, 'Grizzly Bears', 'hand', 'p1'))?.message).toBe("You can't pay {1}{G} with the mana you can produce. The mana of Pillar of the Paruns can't be spent on it (a spending restriction). It needs {G}, but none of your untapped mana sources can make green mana.");
  });
  it('CR 107.4c: {C} needs colorless mana (Thought-Knot Seer with four Forests)', () => {
    const s = scenario(['Forest'], { defs: DEFS, p1: { battlefield: ['Forest', 'Forest', 'Forest', 'Forest'], hand: ['Thought-Knot Seer'] } });
    expect(castDenial(s, 'p1', find(s, 'Thought-Knot Seer', 'hand', 'p1'))?.message).toBe("You can't pay {3}{C} with the mana you can produce. Each {C} must be paid with colorless mana.");
  });
  it('CR 107.4h: {S} needs mana from a snow source (Rimescale Dragon with plain Mountains)', () => {
    const s = scenario(['Mountain'], { defs: DEFS, p1: { battlefield: ['Rimescale Dragon', 'Mountain', 'Mountain', 'Mountain'] } });
    const r = (() => { try { act(s, { type: 'activate', player: 'p1', source: find(s, 'Rimescale Dragon', 'battlefield', 'p1'), ability: 'p:0:1' }); return ''; } catch (e) { return (e as Error).message; } })();
    expect(r).toContain('Each {S} must be paid with mana from a snow source.');
  });
  it('the payment of Grizzly Bears lists Pillar of the Paruns as a source that cannot pay', () => {
    const s = scenario(['Mountain', 'Forest', 'Grizzly Bears'], { defs: DEFS, p1: { battlefield: ['Pillar of the Paruns', 'Mountain', 'Forest'], hand: ['Grizzly Bears'] } });
    const t = act(s, { type: 'cast', player: 'p1', card: find(s, 'Grizzly Bears', 'hand', 'p1') });
    const d = t.pending as PayCostDecision;
    expect(d.kind).toBe('payCost');
    expect(d.manaSources.map((m) => m.label.split(':')[0])).toEqual(['Mountain', 'Forest']);
    expect(d.unusableSources).toEqual([{ objectId: find(s, 'Pillar of the Paruns', 'battlefield', 'p1'), name: 'Pillar of the Paruns', why: 'restriction' }]);
  });
});
