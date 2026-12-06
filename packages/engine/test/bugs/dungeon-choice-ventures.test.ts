/**
 * Venture into the dungeon (CR 701.49a, 309.2a): the dungeon choice names, for each dungeon, how many ventures complete it (the rooms on its shortest path
 * to the bottommost room, CR 309.5a, 309.6), not only its number of rooms: Lost Mine of Phandelver has 7 rooms but is completed in 4 ventures.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type OracleCard } from '../../src/index';
import { DUNGEONS } from '../../src/core/dungeon-data';
import { venturesToComplete } from '../../src/core/dungeons';
import { act, find, pass, scenario } from '../m3/scenario';

const DELVER: CardDef = compileCard({ name: 'Test Delver', layout: 'normal', type_line: 'Creature — Human Rogue', oracle_text: '{0}: Venture into the dungeon.', mana_cost: '{0}', power: '1', toughness: '1' } as OracleCard as never);

describe('the dungeon choice says how many ventures complete each dungeon', () => {
  it('shortest paths: Mad Mage 7, Lost Mine 4, Tomb 3, Undercity 5', () => {
    const by = Object.fromEntries(DUNGEONS.map((d) => [d.name, venturesToComplete(d)]));
    expect(by).toEqual({ 'Dungeon of the Mad Mage': 7, 'Lost Mine of Phandelver': 4, 'Tomb of Annihilation': 3, Undercity: 5 });
  });
  it('the question offered to the player names the rooms and the ventures', () => {
    const s0 = scenario([], { defs: [DELVER], p1: { battlefield: ['Test Delver'] } });
    let s = act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Delver', 'battlefield', 'p1'), ability: 'p:0:0' });
    for (let i = 0; i < 4 && s.pending?.kind === 'priority'; i++) s = pass(s);
    const d = s.pending;
    expect(d?.kind).toBe('chooseOption');
    const labels = d?.kind === 'chooseOption' ? d.options.map((o) => o.label) : [];
    expect(labels.find((l) => l.startsWith('Lost Mine of Phandelver'))).toMatch(/^Lost Mine of Phandelver \(7 rooms, 4 ventures to complete it; first: Cave Entrance — Scry 1\.\)$/);
    expect(labels.find((l) => l.startsWith('Tomb of Annihilation'))).toMatch(/\(5 rooms, 3 ventures to complete it;/);
    expect(labels.some((l) => l.startsWith('Undercity'))).toBe(false);
  });
});
