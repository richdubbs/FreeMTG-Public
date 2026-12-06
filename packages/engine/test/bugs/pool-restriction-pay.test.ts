/**
 * A payment says which floating mana can't pay for it (CR 106.6: Pillar of the Paruns's mana for a one-color spell) and which sources are snow (CR 107.4h),
 * so the pay prompt doesn't count mana the engine won't spend (`PayCostDecision.unusablePool`, `manaSources[].snow`).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, GameState, OracleCard, PayCostDecision } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, find, legal, pass, pool, scenario } from '../m3/scenario';

const card = (name: string, type: string, text: string): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '', type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
const DEFS = [
  card('Pillar of the Paruns', 'Land', '{T}: Add one mana of any color. Spend this mana only to cast a multicolored spell.'),
  card('Snow-Covered Forest', 'Basic Snow Land — Forest', '({T}: Add {G}.)'),
];

/** Alice in her first main phase with {G} from Pillar of the Paruns floating, a Mountain and a Snow-Covered Forest untapped, Grizzly Bears in hand. */
function floatingPillar(): GameState {
  let s: GameState = scenario(['Mountain', 'Grizzly Bears'], { defs: DEFS, p1: { battlefield: ['Pillar of the Paruns', 'Mountain', 'Snow-Covered Forest'], hand: ['Grizzly Bears'] } });
  for (let i = 0; i < 20 && !(s.turn.step === 'main1' && s.pending?.player === 'p1'); i++) s = pass(s);
  s = act(s, legal(s, 'p1').find((a) => /^Pillar/.test(a.label))!.action);
  s = answer(s, { kind: 'chooseColor', color: 'G' });
  expect(pool(s, 'p1')).toBe('G');
  return s;
}

describe('the payment names floating mana that cannot pay and snow sources', () => {
  it('CR 106.6: the Pillar\'s {G} in the pool is marked as unusable for Grizzly Bears', () => {
    const s = floatingPillar();
    const d = act(s, { type: 'cast', player: 'p1', card: find(s, 'Grizzly Bears', 'hand', 'p1') }).pending as PayCostDecision;
    expect(d.kind).toBe('payCost');
    expect(d.unusablePool).toEqual([0]);
  });
  it('CR 107.4h: the Snow-Covered Forest is marked snow, the Mountain is not', () => {
    const s = floatingPillar();
    const d = act(s, { type: 'cast', player: 'p1', card: find(s, 'Grizzly Bears', 'hand', 'p1') }).pending as PayCostDecision;
    expect(d.manaSources.map((m) => [m.label.split(':')[0], m.snow === true])).toEqual([['Mountain', false], ['Snow-Covered Forest', true]]);
  });
  it('unrestricted floating mana is not marked', () => {
    let s: GameState = scenario(['Forest', 'Grizzly Bears'], { p1: { battlefield: ['Forest', 'Forest'], hand: ['Grizzly Bears'] } });
    for (let i = 0; i < 20 && !(s.turn.step === 'main1' && s.pending?.player === 'p1'); i++) s = pass(s);
    s = act(s, legal(s, 'p1').find((a) => /^Forest/.test(a.label))!.action);
    const d = act(s, { type: 'cast', player: 'p1', card: find(s, 'Grizzly Bears', 'hand', 'p1') }).pending as PayCostDecision;
    expect(d.unusablePool).toBeUndefined();
  });
});
