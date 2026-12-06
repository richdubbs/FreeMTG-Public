/**
 * Round edh-j-338: Vision Charm's land mode ("Choose a land type and a basic land type. Each land of the first chosen type becomes the second chosen type until end of turn.") played through the
 * engine with a synthetic spell (invented name, design 6.10) and the fixture basic lands. Rulings (Scryfall, 2004-10-04 / 2008): the land loses its old land types and the abilities they gave and
 * has the new basic type's ability (CR 305.7); the effect lasts until end of turn; only lands of the first type are changed (any controller). CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, getChars, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';

const CHARM = compileCard({ name: 'Test Shifting Charm', layout: 'normal', mana_cost: '{0}', type_line: 'Sorcery', oracle_text: 'Choose a land type and a basic land type. Each land of the first chosen type becomes the second chosen type until end of turn.', colors: [], keywords: [] } as unknown as OracleCard) as CardDef;
const subtypes = (s: GameState, id: string): string[] => [...getChars(s, id).subtypes].sort();
const landOf = (s: GameState, name: string, who: string, nth = 0): string => s.zones.battlefield.filter((id) => s.objects[id]!.controller === who && s.defs[s.objects[id]!.defId]!.name === name)[nth]!;

function play(first: string, second: string, bf: { p1?: string[]; p2?: string[] }): GameState {
  const s0 = scenario(['Mountain', 'Forest', 'Island'], { defs: [CHARM], p1: { hand: ['Test Shifting Charm'], battlefield: bf.p1 ?? [] }, p2: { battlefield: bf.p2 ?? [] } });
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Shifting Charm', 'hand', 'p1') });
  const names = [first, second];
  for (let g = 0; g < 30 && (s.pending?.kind !== 'priority' || s.zones.stack.length > 0); g++) {
    const d = s.pending!;
    if (d.kind === 'chooseName') s = answer(s, { kind: 'chooseName', name: names.shift()! } as never);
    else if (d.kind === 'chooseOption') {
      const want = names.shift()!;
      s = answer(s, { kind: 'chooseOption', ids: [(d.options.find((o) => o.label === want || o.id === want) ?? (() => { throw new Error(`no ${want}: ${d.options.map((o) => o.label).join('/')}`); })()).id] });
    } else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'priority') s = pass(s);
    else throw new Error(`unexpected ${d.kind}`);
  }
  return s;
}

describe('Vision Charm: "Choose a land type and a basic land type. Each land of the first chosen type becomes the second chosen type until end of turn." (CR 305.7, 613.1d)', () => {
  it('is automated', () => expect(CHARM.automation.level, JSON.stringify(CHARM.automation)).toBe('full'));
  it('every Mountain, whoever controls it, becomes an Island; Forests are untouched', () => {
    const s = play('Mountain', 'Island', { p1: ['Mountain', 'Forest'], p2: ['Mountain'] });
    expect(subtypes(s, landOf(s, 'Mountain', 'p1'))).toEqual(['Island']);
    expect(subtypes(s, landOf(s, 'Mountain', 'p2'))).toEqual(['Island']);
    expect(subtypes(s, landOf(s, 'Forest', 'p1'))).toEqual(['Forest']);
  });
  it('the old land type is replaced, not added to (a Mountain that became an Island is no Mountain)', () => {
    const s = play('Mountain', 'Island', { p1: ['Mountain'] });
    expect(subtypes(s, landOf(s, 'Mountain', 'p1'))).not.toContain('Mountain');
  });
  it('negative: choosing a type no land has changes nothing', () => {
    const s = play('Island', 'Forest', { p1: ['Mountain'] });
    expect(subtypes(s, landOf(s, 'Mountain', 'p1'))).toEqual(['Mountain']);
  });
});
