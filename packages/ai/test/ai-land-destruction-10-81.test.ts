/**
 * The bot with a land-destruction deck (CR 701.8):
 *  - "Destroy all lands" (Armageddon, Ravages of War) is cast when the bot's creatures that survive it hit clearly harder than the opponent's, never on
 *    an empty board and never while the opponent's creatures are the bigger ones (however many more lands the opponent has);
 *  - between two utility lands, a land-destruction spell takes the one that is the opponent's only source of a color;
 *  - Boom ("destroy target land you control and target land you don't control") picks the opponent's land as a land-destruction spell does (a utility
 *    land, their only source of a color) and gives up the bot's least useful land.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

const card = (name: string, type_line: string, mana_cost: string, oracle_text: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', type_line, mana_cost, oracle_text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as unknown as OracleCard);
const defs = [
  card('Armageddon', 'Sorcery', '{3}{W}', 'Destroy all lands.'),
  card('Ravages of War', 'Sorcery', '{3}{W}', 'Destroy all lands.'),
  card('Stone Rain', 'Sorcery', '{2}{R}', 'Destroy target land.'),
  card('Boom', 'Sorcery', '{1}{R}', 'Destroy target land you control and target land you don\'t control.'),
  card('Plateau', 'Land — Mountain Plains', '', '({T}: Add {R} or {W}.)'),
  card('Savannah Lions', 'Creature — Cat', '{W}', '', ['2', '1']),
  card('Underground Sea', 'Land — Island Swamp', '', '({T}: Add {U} or {B}.)'),
  card('Celestial Colonnade', 'Land', '', 'Celestial Colonnade enters tapped.\n{T}: Add {W} or {U}.\n{3}{W}{U}: Until end of turn, Celestial Colonnade becomes a 4/4 white and blue Elemental creature with flying and vigilance. It\'s still a land.'),
];
const cards = ['Plains', 'Island', 'Swamp', 'Mountain', 'Mutavault', 'Grizzly Bears', 'Serra Angel'];
const lib = ['Plains', 'Plains', 'Plains', 'Mountain', 'Swamp'];
const BOT_LANDS = ['Plains', 'Plains', 'Mountain', 'Mountain'];

/** Play through turn 3: the bot (p2) makes every decision; p1 passes priority, never attacks or blocks, and lets the bot answer its other questions. */
function play(s: GameState): { s: GameState; used: string[] } {
  const used: string[] = [];
  for (let n = 0; n < 300 && s.pending && s.turn.number <= 3; n++) {
    const d = s.pending;
    if (d.player === 'p2') {
      const a = chooseAction(viewFor(s, 'p2'), d, 'seed');
      if (a.type === 'cast') used.push(s.defs[s.objects[(a as { card: string }).card]!.defId]!.name);
      s = act(s, a);
    } else if (d.kind === 'declareAttackers') s = act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [] } });
    else if (d.kind === 'declareBlockers') s = act(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareBlockers', blocks: [] } });
    else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
    else s = act(s, chooseAction(viewFor(s, 'p1'), d, 'seed'));
  }
  return { s, used };
}
const lands = (s: GameState, who: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === who && (s.defs[s.objects[id]!.defId]?.faces[0]?.types ?? []).includes('Land')).map((id) => s.defs[s.objects[id]!.defId]!.name);
const go = (p1: string[], p2: string[], spell: string) => play(scenario(cards, { defs, stops: AI_STOPS, p1: { battlefield: p1, library: lib }, p2: { battlefield: p2, hand: [spell], library: lib } }));

describe('"destroy all lands" is cast only when ahead on board', () => {
  for (const spell of ['Armageddon', 'Ravages of War']) {
    it(`${spell}: three creatures against none, four lands each: cast`, () => {
      const { s, used } = go(['Island', 'Island', 'Swamp', 'Swamp'], [...BOT_LANDS, 'Savannah Lions', 'Savannah Lions', 'Grizzly Bears'], spell);
      expect(used).toContain(spell);
      expect(lands(s, 'p1')).toEqual([]);
    });
    it(`${spell}: no creatures on either side: kept`, () => {
      const { used } = go(['Island', 'Island', 'Swamp', 'Swamp'], BOT_LANDS, spell);
      expect(used).not.toContain(spell);
    });
    it(`${spell}: the opponent has a Serra Angel and twice the lands, the bot two Lions: kept`, () => {
      const { used } = go(['Island', 'Island', 'Swamp', 'Swamp', 'Island', 'Island', 'Swamp', 'Swamp', 'Serra Angel'], [...BOT_LANDS, 'Savannah Lions', 'Savannah Lions'], spell);
      expect(used).not.toContain(spell);
    });
    it(`${spell}: one Lion against nothing (too little to win with): kept`, () => {
      const { used } = go(['Island', 'Island', 'Swamp', 'Swamp'], [...BOT_LANDS, 'Savannah Lions'], spell);
      expect(used).not.toContain(spell);
    });
  }
});

describe('which land a land-destruction spell takes', () => {
  it('Stone Rain takes Celestial Colonnade (the only blue source) over Mutavault', () => {
    const { s, used } = go(['Plains', 'Plains', 'Mutavault', 'Celestial Colonnade'], ['Mountain', 'Mountain', 'Mountain'], 'Stone Rain');
    expect(used).toContain('Stone Rain');
    expect(lands(s, 'p1')).toContain('Mutavault');
    expect(lands(s, 'p1')).not.toContain('Celestial Colonnade');
  });

  it('Boom takes Mutavault rather than a Plains', () => {
    const { s, used } = go(['Plains', 'Plains', 'Plains', 'Mutavault'], ['Mountain', 'Mountain', 'Plateau'], 'Boom');
    expect(used).toContain('Boom');
    expect(lands(s, 'p1')).not.toContain('Mutavault');
  });

  it('Boom takes Underground Sea (the only black source) rather than the Island', () => {
    const { s, used } = go(['Island', 'Underground Sea'], ['Mountain', 'Mountain', 'Plateau'], 'Boom');
    expect(used).toContain('Boom');
    expect(lands(s, 'p1')).toEqual(['Island']);
  });

  it('Boom gives up a Mountain the bot has two more of, not its Plateau', () => {
    const { s } = go(['Plains', 'Plains', 'Plains', 'Mutavault'], ['Mountain', 'Mountain', 'Mountain', 'Plateau'], 'Boom');
    expect(lands(s, 'p2')).toContain('Plateau');
    expect(lands(s, 'p2').filter((n) => n === 'Mountain').length).toBe(2);
  });
});
