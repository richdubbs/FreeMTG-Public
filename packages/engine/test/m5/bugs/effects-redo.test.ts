/** A negative X in "gets +X/+X" or "gets -X/-X" is 0; the constant factors of the amount ("-", "twice") are not part of X (CR 107.1b). */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type OracleCard } from '../../../src/index';
import { find, scenario } from '../../m3/scenario';
import { activate, cast, pt, resolveAll, target } from '../cr-examples/helpers';

function card(name: string, type: string, text: string, cost: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [] } as unknown as OracleCard);
}
const MEISHIN = { hand: Array(5).fill('Plains') as string[], battlefield: ['Meishin, the Mind Cage'] };

describe('"twice -X/-X" (CR 107.1b)', () => {
  const FALLOUT = card('Test Fallout', 'Sorcery', 'Each creature gets twice -X/-X until end of turn.', '{X}');
  it('X = 1 gives -2/-2, and the result may be negative (Craw Wurm under Meishin, 1/4 then -1/2)', () => {
    let s = scenario(['Craw Wurm', 'Meishin, the Mind Cage', 'Island'], { defs: [FALLOUT], p1: { hand: ['Test Fallout'], battlefield: ['Island'] }, p2: { ...MEISHIN, battlefield: ['Meishin, the Mind Cage', 'Craw Wurm'] } });
    const wurm = find(s, 'Craw Wurm', 'battlefield');
    expect(pt(s, wurm)).toEqual([1, 4]);
    s = resolveAll(cast(s, 'Test Fallout', [{ kind: 'chooseNumber', n: 1 }, { kind: 'payCost', auto: true }]));
    expect(pt(s, wurm)).toEqual([-1, 2]);
  });
});

describe('a doubling of a negative power keeps its sign, whatever the wording names (CR 107.1b, 701.10)', () => {
  const DOUBLE = card('Test Double', 'Instant', 'Double the power of target creature until end of turn.', '{0}');
  const ANIMIST = compileCard({ name: 'Test Animist', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Elf', oracle_text: '{0}: This creature gets +X/+0 until end of turn, where X is its power.', colors: [], keywords: [], power: '1', toughness: '6' } as unknown as OracleCard);
  const COLOSSUS = card('Test Colossus Pump', 'Instant', 'Target creature gets +X/+X until end of turn, where X is its power.', '{0}');
  const bearsUnderMeishin = (defs: CardDef[], hand: string[]) => scenario(['Grizzly Bears', 'Meishin, the Mind Cage'], { defs, p1: { hand, battlefield: ['Grizzly Bears'] }, p2: MEISHIN });
  for (const [name, d] of [['Test Double', DOUBLE]] as const) {
    it(`${name} on a -3/2 Grizzly Bears makes it -6/2`, () => {
      let s = bearsUnderMeishin([d], [name]);
      const bears = find(s, 'Grizzly Bears', 'battlefield');
      expect(pt(s, bears)).toEqual([-3, 2]);
      s = resolveAll(cast(s, name, [target(bears)]));
      expect(pt(s, bears)).toEqual([-6, 2]);
    });
  }
  it('"this creature gets +X/+0 where X is its power" at -4/6 makes it -8/6', () => {
    let s = scenario(['Meishin, the Mind Cage'], { defs: [ANIMIST], p1: { battlefield: ['Test Animist'] }, p2: MEISHIN });
    const animist = find(s, 'Test Animist', 'battlefield');
    expect(pt(s, animist)).toEqual([-4, 6]);
    s = resolveAll(activate(s, animist, []));
    expect(pt(s, animist)).toEqual([-8, 6]);
  });
  it('"+X/+X where X is its power" doubles the power only: the toughness part of a negative X is 0', () => {
    let s = bearsUnderMeishin([COLOSSUS], ['Test Colossus Pump']);
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    s = resolveAll(cast(s, 'Test Colossus Pump', [target(bears)]));
    expect(pt(s, bears)).toEqual([-6, 2]);
  });
});
