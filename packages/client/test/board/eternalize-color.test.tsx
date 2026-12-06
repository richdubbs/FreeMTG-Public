/**
 * A token copy of a card is drawn with that card's picture (CR 111.10, 707.2). Eternalize makes it black (CR 702.129a, 707.9b), so a blue card's eternalized
 * token says its color now; an embalmed white card stays white and says nothing.
 */
import { compileCard, legalActions, viewFor, type GameState, type OracleCard } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { layoutMarkers } from '../../src/board/Markers';
import { act, passBoth, scenario } from '../prompts/harness';

const CAT = compileCard({ name: 'Sacred Cat', layout: 'normal', mana_cost: '{W}', type_line: 'Creature — Cat', oracle_text: 'Lifelink\nEmbalm {W} ({W}, Exile this card from your graveyard: Create a token that\'s a copy of it, except it\'s a white Zombie Cat with no mana cost. Embalm only as a sorcery.)', colors: ['W'], keywords: [], power: '1', toughness: '1' } as OracleCard);
const COMBATANT = compileCard({ name: 'Proven Combatant', layout: 'normal', mana_cost: '{U}', type_line: 'Creature — Human Warrior', oracle_text: 'Eternalize {4}{U}{U} ({4}{U}{U}, Exile this card from your graveyard: Create a token that\'s a copy of it, except it\'s a 4/4 black Zombie Human Warrior with no mana cost. Eternalize only as a sorcery.)', colors: ['U'], keywords: [], power: '1', toughness: '1' } as OracleCard);

function activate(s0: GameState, label: RegExp): GameState {
  let s = act(s0, legalActions(s0, 'p1').find((x) => label.test(x.label ?? ''))!.action);
  for (let i = 0; i < 6 && s.pending?.kind === 'payCost'; i++) s = act(s, { type: 'answer', player: 'p1', decisionId: s.pending.id, answer: { kind: 'payCost', auto: true } } as never);
  return passBoth(s);
}
const markersOf = (s: GameState, name: string): string[] => {
  const v = viewFor(s, 'p2');
  const id = s.zones.battlefield.find((x) => s.objects[x]!.kind === 'token' && v.defs[s.objects[x]!.defId]?.name === name)!;
  return layoutMarkers(v, v.objects[id]!).map((m) => m.text);
};

describe('an embalmed or eternalized token says a color its picture does not show', () => {
  it('Proven Combatant eternalized: "Color now: black"; Sacred Cat embalmed: no color marker', () => {
    let s = scenario(['Plains', 'Island'], { p1: { graveyard: ['Sacred Cat', 'Proven Combatant'], battlefield: ['Plains', 'Island', 'Island', 'Island', 'Island', 'Island', 'Island'] }, defs: [CAT, COMBATANT] } as never);
    s = activate(activate(s, /Embalm/), /Eternalize/);
    expect(markersOf(s, 'Proven Combatant')).toContain('Color now: black');
    expect(markersOf(s, 'Sacred Cat').some((t) => t.startsWith('Color now'))).toBe(false);
  });
});
