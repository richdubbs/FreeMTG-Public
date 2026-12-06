/**
 * The bot with land destruction (CR 701.8):
 *  - "{T}, Sacrifice this: Destroy target land" (Strip Mine, Wasteland, Ghost Quarter, Field of Ruin, Tectonic Edge) is traded for an opponent's utility
 *    land (Gaea's Cradle, Urza's Saga, Mutavault, Maze of Ith), never for a basic land and never aimed at its own land;
 *  - Stone Rain and Sinkhole are cast while the opponent has few lands, not on a basic land late in the game.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

const card = (name: string, type_line: string, mana_cost: string, oracle_text: string): CardDef => compileCard({ name, layout: 'normal', type_line, mana_cost, oracle_text, colors: [], keywords: [] } as unknown as OracleCard);
const land = (n: string, t: string): CardDef => card(n, 'Land', '', t);
const defs = [
  land('Strip Mine', '{T}: Add {C}.\n{T}, Sacrifice Strip Mine: Destroy target land.'),
  land('Wasteland', '{T}: Add {C}.\n{T}, Sacrifice Wasteland: Destroy target nonbasic land.'),
  land('Ghost Quarter', '{T}: Add {C}.\n{T}, Sacrifice Ghost Quarter: Destroy target land. Its controller may search their library for a basic land card, put it onto the battlefield, then shuffle.'),
  land('Tectonic Edge', '{T}: Add {C}.\n{1}, {T}, Sacrifice Tectonic Edge: Destroy target nonbasic land. Activate only if an opponent controls four or more lands.'),
  card('Stone Rain', 'Sorcery', '{2}{R}', 'Destroy target land.'),
  card('Sinkhole', 'Sorcery', '{B}{B}', 'Destroy target land.'),
];
const cards = ['Plains', 'Forest', 'Mountain', 'Swamp', "Gaea's Cradle", "Urza's Saga", 'Mutavault', 'Maze of Ith', 'Field of Ruin'];
const lib = ['Plains', 'Plains', 'Plains', 'Mountain', 'Swamp'];

/** Play through turn 3: the bot (p2) makes every decision; p1 passes priority, never attacks or blocks, and lets the bot answer its other questions. */
function play(s: GameState): { s: GameState; used: string[] } {
  const used: string[] = [];
  for (let n = 0; n < 300 && s.pending && s.turn.number <= 3; n++) {
    const d = s.pending;
    if (d.player === 'p2') {
      const a = chooseAction(viewFor(s, 'p2'), d, 'seed');
      if (a.type === 'activate' || a.type === 'cast') used.push(s.defs[s.objects[(a as { source?: string; card?: string }).source ?? (a as { card: string }).card]!.defId]!.name);
      s = act(s, a);
    } else if (d.kind === 'declareAttackers') s = act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } });
    else if (d.kind === 'declareBlockers') s = act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareBlockers', blocks: [] } });
    else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
    else s = act(s, chooseAction(viewFor(s, 'p1'), d, 'seed'));
  }
  return { s, used };
}
const has = (s: GameState, who: string, name: string): boolean => s.zones.battlefield.some((id) => s.objects[id]!.controller === who && s.defs[s.objects[id]!.defId]?.name === name);

describe('a land that destroys a land is traded for a utility land', () => {
  for (const killer of ['Strip Mine', 'Wasteland', 'Ghost Quarter', 'Field of Ruin', 'Tectonic Edge']) {
    for (const target of ["Gaea's Cradle", "Urza's Saga", 'Mutavault', 'Maze of Ith']) {
      it(`${killer} destroys the opponent's ${target}`, () => {
        const { s, used } = play(scenario(cards, { defs, stops: AI_STOPS, p1: { battlefield: [target, 'Plains', 'Plains', 'Plains'], library: lib }, p2: { battlefield: [killer, 'Mountain', 'Mountain'], library: lib } }));
        expect(used).toContain(killer);
        expect(has(s, 'p1', target)).toBe(false);
        expect(has(s, 'p2', 'Mountain')).toBe(true);
      });
    }
    it(`${killer} is kept against basic lands only`, () => {
      const { s, used } = play(scenario(cards, { defs, stops: AI_STOPS, p1: { battlefield: ['Forest', 'Plains', 'Plains', 'Plains'], library: lib }, p2: { battlefield: [killer, 'Mountain', 'Mountain'], library: lib } }));
      expect(used).not.toContain(killer);
      expect(has(s, 'p2', killer)).toBe(true);
    });
  }

  it('Strip Mine is never aimed at the bot\'s own Mutavault', () => {
    const { s, used } = play(scenario(cards, { defs, stops: AI_STOPS, p1: { battlefield: ['Plains', 'Plains'], library: lib }, p2: { battlefield: ['Strip Mine', 'Mutavault', 'Mountain'], library: lib } }));
    expect(used).not.toContain('Strip Mine');
    expect(has(s, 'p2', 'Mutavault')).toBe(true);
  });
});

describe('land destruction spells', () => {
  it('Stone Rain is cast on one of the opponent\'s two lands', () => {
    const { s, used } = play(scenario(cards, { defs, stops: AI_STOPS, p1: { battlefield: ['Plains', 'Forest'], library: lib }, p2: { battlefield: ['Mountain', 'Mountain', 'Mountain'], hand: ['Stone Rain'], library: lib } }));
    expect(used).toContain('Stone Rain');
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1').length).toBe(1);
  });

  it('Sinkhole is cast early', () => {
    const { used } = play(scenario(cards, { defs, stops: AI_STOPS, p1: { battlefield: ['Plains', 'Forest'], library: lib }, p2: { battlefield: ['Swamp', 'Swamp'], hand: ['Sinkhole'], library: lib } }));
    expect(used).toContain('Sinkhole');
  });

  it('Stone Rain aims at Gaea\'s Cradle rather than a Plains', () => {
    const { s } = play(scenario(cards, { defs, stops: AI_STOPS, p1: { battlefield: ["Gaea's Cradle", 'Plains', 'Plains', 'Plains', 'Plains'], library: lib }, p2: { battlefield: ['Mountain', 'Mountain', 'Mountain'], hand: ['Stone Rain'], library: lib } }));
    expect(has(s, 'p1', "Gaea's Cradle")).toBe(false);
  });

  it('Stone Rain is not cast on a basic land once the opponent has five', () => {
    const { used } = play(scenario(cards, { defs, stops: AI_STOPS, p1: { battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Forest'], library: lib }, p2: { battlefield: ['Mountain', 'Mountain', 'Mountain'], hand: ['Stone Rain'], library: lib } }));
    expect(used).not.toContain('Stone Rain');
  });
});
