/**
 * CR 601.2g-h, 601.3: the automatic payment keeps the colors the player's other castable cards ask for: a card in the graveyard with retrace or flashback
 * counts as a card in the hand does. Chemister's Insight ({3}{U}) is paid with the Plains, not the only Mountain, while a red retrace card waits in the graveyard.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';

const JAB: CardDef = compileCard({ name: 'Test Retrace Jab', layout: 'normal', mana_cost: '{R}', type_line: 'Sorcery', oracle_text: 'Test Retrace Jab deals 1 damage to any target.\nRetrace (You may cast this card from your graveyard by discarding a land card in addition to paying its other costs.)', colors: ['R'], keywords: ['Retrace'] } as unknown as OracleCard);
const BACK: CardDef = compileCard({ name: 'Test Flashback Jab', layout: 'normal', mana_cost: '{U}', type_line: 'Sorcery', oracle_text: 'Test Flashback Jab deals 1 damage to any target.\nFlashback {R}', colors: ['U'], keywords: ['Flashback'] } as unknown as OracleCard);

function castAuto(s0: GameState, name: string, zone: 'hand' | 'graveyard' = 'hand'): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, zone) });
  for (let i = 0; i < 10 && s.pending?.kind === 'payCost'; i++) s = answer(s, { kind: 'payCost', auto: true });
  return s;
}
const mountainUntapped = (s: GameState): boolean => s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Mountain' && !s.objects[id]!.tapped);
const LANDS = ['Mountain', 'Island', 'Plains', 'Island', 'Island'];

describe('CR 601.2g-h: automatic payment with a castable card in the graveyard', () => {
  it("jump-start Chemister's Insight from the graveyard with a retrace card there too: the Mountain is kept", () => {
    const s0 = scenario(["Chemister's Insight", 'Island', 'Plains', 'Mountain', 'Rest in Peace', 'Counterspell'], { defs: [JAB], p1: { hand: ['Mountain', 'Island'], graveyard: ['Test Retrace Jab', "Chemister's Insight"], battlefield: ['Mountain', 'Island', 'Plains', 'Island', 'Island'] } });
    const s = castAuto(s0, "Chemister's Insight", 'graveyard');
    expect(s.zones.stack.length).toBe(1);
    expect(mountainUntapped(s)).toBe(true);
  });
  it('a retrace card ({R}) in the graveyard: the Mountain is kept', () => {
    const s0 = scenario(["Chemister's Insight", 'Island', 'Plains', 'Mountain'], { defs: [JAB], p1: { hand: ["Chemister's Insight", 'Mountain'], graveyard: ['Test Retrace Jab'], battlefield: LANDS } });
    const s = castAuto(s0, "Chemister's Insight");
    expect(s.zones.stack.length).toBe(1);
    expect(mountainUntapped(s)).toBe(true);
  });
  it('a flashback card whose flashback cost is {R}: the Mountain is kept', () => {
    const s0 = scenario(["Chemister's Insight", 'Island', 'Plains', 'Mountain'], { defs: [BACK], p1: { hand: ["Chemister's Insight"], graveyard: ['Test Flashback Jab'], battlefield: LANDS } });
    const s = castAuto(s0, "Chemister's Insight");
    expect(mountainUntapped(s)).toBe(true);
  });
});
