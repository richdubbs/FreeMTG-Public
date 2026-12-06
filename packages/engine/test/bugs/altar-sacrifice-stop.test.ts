/**
 * Auto-pass and sacrifice outlets that are mana abilities (CR 605.3a, 117.1, 701.21): Phyrexian Altar's "Sacrifice a creature: Add one mana of any color."
 * changes the game beyond the mana (the creature dies, death triggers, persist and undying), so it counts as something to do: a player with an Altar and a
 * creature gets priority when the opponent's removal is on the stack, as with Viscera Seer. A mana ability that only sacrifices its own source (a Treasure)
 * and a land's mana ability still do not stop the game.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, DEFAULT_STOPS, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { Game } from '../../src/core/game';
import { hasPriorityActions } from '../../src/core/legal';
import { castAuto, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [] } as OracleCard);
}
const PHYREXIAN = card('Phyrexian Altar', 'Artifact', 'Sacrifice a creature: Add one mana of any color.', '{3}');
const ASHNOD = card("Ashnod's Altar", 'Artifact', 'Sacrifice a creature: Add {C}{C}.', '{3}');
const TREASURE = card('Test Treasure', 'Artifact — Treasure', '{T}, Sacrifice this artifact: Add one mana of any color.', '{0}');
const DEFS = [PHYREXIAN, ASHNOD, TREASURE];
const STOPS = { ownTurn: [...DEFAULT_STOPS.ownTurn], opponentTurn: [...DEFAULT_STOPS.opponentTurn], fullControl: false };
const target = (id: string) => ({ kind: 'chooseTargets' as const, targets: [{ kind: 'object' as const, id }] });
const has = (s: GameState): boolean => hasPriorityActions(new Game(s, []), 'p1');

describe('a sacrifice outlet that is a mana ability counts for auto-pass', () => {
  it('Phyrexian Altar or Ashnod\'s Altar with a creature: something to do; without a creature, or a Treasure alone: nothing', () => {
    for (const altar of ['Phyrexian Altar', "Ashnod's Altar"]) {
      expect(has(scenario(['Grizzly Bears'], { defs: DEFS, stops: STOPS, p1: { battlefield: [altar, 'Grizzly Bears'] } }))).toBe(true);
      expect(has(scenario([], { defs: DEFS, stops: STOPS, p1: { battlefield: [altar] } }))).toBe(false);
    }
    expect(has(scenario(['Grizzly Bears'], { defs: DEFS, stops: STOPS, p1: { battlefield: ['Test Treasure', 'Grizzly Bears', 'Plains'] } }))).toBe(false);
  });

  it('the opponent casts Murder on the creature: the Altar\'s controller gets priority to sacrifice it in answer', () => {
    let s = scenario(['Grizzly Bears', 'Murder', 'Swamp'], {
      defs: DEFS,
      stops: STOPS,
      p1: { battlefield: ['Phyrexian Altar', 'Grizzly Bears'] },
      p2: { battlefield: ['Swamp', 'Swamp', 'Swamp'], hand: ['Murder'] },
    });
    s.players[1]!.stops = { ...STOPS, fullControl: true }; // the opponent always takes priority, so it can cast Murder in p1's main phase
    s = pass(s); // p1 passes in the main phase; p2 gets priority
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p2' });
    s = castAuto(s, 'Murder', { player: 'p2', answers: [target(find(s, 'Grizzly Bears', 'battlefield', 'p1'))] });
    if (s.pending?.kind === 'priority' && s.pending.player === 'p2') s = pass(s);
    expect(s.zones.stack).toHaveLength(1);
    expect(s.pending).toMatchObject({ kind: 'priority', player: 'p1' });
  });
});
