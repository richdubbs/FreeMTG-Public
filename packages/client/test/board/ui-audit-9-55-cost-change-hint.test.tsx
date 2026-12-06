/**
 * A card in the player's hand names the permanents that make it cheaper or dearer to cast now (CR 601.2f): Ruby Medallion, Helm of Awakening (an
 * opponent's, it helps every player), Thalia, Guardian of Thraben. Real card wordings, driven with the real engine; the opponent's view of the hand has nothing.
 */
import { render, screen } from '@testing-library/react';
import type { CardDef, GameState, GameView, ObjectId, OracleCard } from '@openmtg/engine';
import { compileCard, viewFor } from '@openmtg/engine';
import { describe, expect, it } from 'vitest';
import { GameBoard } from '../../src/board';
import { countMarkers } from '../../src/board/counts';
import { find, pass, scenario } from '../../../engine/test/m3/scenario';

function card(name: string, cost: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [...new Set(cost.match(/[WUBRG]/g) ?? [])], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const DEFS = [
  card('Ruby Medallion', '{2}', 'Artifact', 'Red spells you cast cost {1} less to cast.'),
  card('Helm of Awakening', '{2}', 'Artifact', 'Spells cost {1} less to cast.'),
  card('Thalia, Guardian of Thraben', '{1}{W}', 'Legendary Creature — Human Soldier', 'First strike\nNoncreature spells cost {1} more to cast.', ['2', '1']),
  card('Goblin Piker', '{1}{R}', 'Creature — Goblin Warrior', 'Goblin Piker can\'t block.', ['2', '1']),
  card('Lava Spike', '{R}', 'Sorcery — Arcane', 'Lava Spike deals 3 damage to target player or planeswalker.'),
  card('Divination', '{2}{U}', 'Sorcery', 'Draw two cards.'),
  card('Frogmite', '{4}', 'Artifact Creature — Frog', 'Affinity for artifacts (This spell costs {1} less to cast for each artifact you control.)', ['2', '2']),
];
function toMain(s: GameState): GameState {
  for (let i = 0; i < 30 && !(s.turn.step === 'main1' && s.pending?.kind === 'priority'); i++) s = pass(s);
  return s;
}
const texts = (v: GameView, id: ObjectId): string[] => (v.objects[id] ? countMarkers(v, v.objects[id]).map((m) => m.text) : []);

describe('a cost change shown on the card in hand', () => {
  it('Ruby Medallion: the red card says it costs {1} less now; the blue card says nothing', () => {
    const s = toMain(scenario([], { p1: { battlefield: ['Ruby Medallion'], hand: ['Goblin Piker', 'Divination'] }, defs: DEFS }));
    const v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Goblin Piker', 'hand', 'p1'))).toEqual(['Costs {1} less now (Ruby Medallion)']);
    expect(texts(v, find(s, 'Divination', 'hand', 'p1'))).toEqual([]);
    render(<GameBoard view={v} />);
    expect(screen.getAllByText('Costs {1} less now (Ruby Medallion)').length).toBeGreaterThan(0);
  });

  it("an opponent's Helm of Awakening counts for the player's cards too; Thalia's tax shows as more", () => {
    const s = toMain(scenario([], { p1: { hand: ['Goblin Piker', 'Divination'] }, p2: { battlefield: ['Helm of Awakening', 'Thalia, Guardian of Thraben'] }, defs: DEFS }));
    const v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Goblin Piker', 'hand', 'p1'))).toEqual(['Costs {1} less now (Helm of Awakening)']);
    // Divination: {1} less from the Helm, {1} more from Thalia: no change in all, so nothing is shown
    expect(texts(v, find(s, 'Divination', 'hand', 'p1'))).toEqual([]);
    // the opponent does not see the player's hand, so nothing is shown there
    expect(texts(viewFor(s, 'p2'), find(s, 'Goblin Piker', 'hand', 'p1'))).toEqual([]);
  });

  it("a {R} spell can't go below its colored mana; affinity keeps its own line", () => {
    const s = toMain(scenario([], { p1: { battlefield: ['Ruby Medallion', 'Helm of Awakening'], hand: ['Lava Spike', 'Frogmite'] }, defs: DEFS }));
    const v = viewFor(s, 'p1');
    expect(texts(v, find(s, 'Lava Spike', 'hand', 'p1'))).toEqual([]);
    expect(texts(v, find(s, 'Frogmite', 'hand', 'p1'))).toEqual(['Affinity: costs {2} less now (2 artifacts you control)', 'Costs {3} less now (Helm of Awakening)']);
  });
});
