/**
 * What the computer takes when it searches its own library for a land (CR 701.23a): a basic land or fetch land search takes a land of a color the cards
 * in its hand still need (Rampant Growth, Evolving Wilds, Polluted Delta), not one more of a color it already has enough of.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type Action, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (name: string, cost: string, cmc: number, type: string, text: string, colors: string[] = []) =>
  compileCard({ name, layout: 'normal', mana_cost: cost, cmc, type_line: type, colors, color_identity: colors, keywords: [], oracle_id: 'test-' + name, oracle_text: text } as never);
const DEFS = [
  card('Rampant Growth', '{1}{G}', 2, 'Sorcery', 'Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.', ['G']),
  card('Evolving Wilds', '', 0, 'Land', '{T}, Sacrifice this land: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.'),
  card('Demonic Tutor', '{1}{B}', 2, 'Sorcery', 'Search your library for a card, put that card into your hand, then shuffle.', ['B']),
  card('Worldly Tutor', '{G}', 1, 'Instant', 'Search your library for a creature card, reveal it, then shuffle and put the card on top.', ['G']),
  card('Polluted Delta', '', 0, 'Land', '{T}, Pay 1 life, Sacrifice this land: Search your library for an Island or Swamp card, put it onto the battlefield, then shuffle.'),
];
const BASE = ['Forest', 'Island', 'Swamp', 'Mountain', 'Plains', 'Counterspell', 'Lightning Bolt', 'Shivan Dragon', 'Llanowar Elves', 'Grizzly Bears', 'Craw Wurm', 'Serra Angel', 'Air Elemental'];
const ai = (s: GameState): Action => { const v = viewFor(s, s.pending!.player); const a = chooseAction(v, v.pending!, 'tut'); return a; };
const names = (s: GameState, zone: string, p = 'p1') => Object.values(s.objects).filter((o) => o.zone === zone && o.owner === p).map((o) => s.defs[o.defId]!.name);
function turnOne(s: GameState): GameState {
  for (let i = 0; i < 150 && s.pending && s.turn.number === 1; i++) { const d = s.pending; s = act(s, d.player === 'p1' ? ai(s) : ({ type: 'pass', player: d.player } as Action)); }
  return s;
}
const go = (p1: any) => turnOne(scenario(BASE, { defs: DEFS, p1, p2: { battlefield: ['Grizzly Bears'] } }));

describe('a land search takes the color the hand needs', () => {
  it('Evolving Wilds with two Forests out and Counterspell, Air Elemental in hand: an Island', () => {
    const s = go({ hand: ['Counterspell', 'Air Elemental'], battlefield: ['Evolving Wilds', 'Forest', 'Forest'], library: ['Forest', 'Forest', 'Island', 'Forest', 'Forest'] });
    expect(names(s, 'battlefield').sort()).toEqual(['Forest', 'Forest', 'Island']);
  });
  it('Rampant Growth with two Forests out and Lightning Bolt in hand: a Mountain', () => {
    const s = go({ hand: ['Rampant Growth', 'Lightning Bolt', 'Shivan Dragon'], battlefield: ['Forest', 'Forest'], library: ['Forest', 'Forest', 'Forest', 'Mountain', 'Forest'] });
    expect(names(s, 'battlefield').sort()).toEqual(['Forest', 'Forest', 'Mountain']);
  });
  it('Polluted Delta with one Island out and Counterspell in hand: a second Island, not a Swamp', () => {
    const s = go({ hand: ['Counterspell'], battlefield: ['Polluted Delta', 'Island'], library: ['Swamp', 'Swamp', 'Island', 'Swamp'] });
    expect(names(s, 'battlefield').sort()).toEqual(['Island', 'Island']);
  });
  it('Demonic Tutor still takes a spell, not a land', () => {
    const s = go({ hand: ['Demonic Tutor'], battlefield: ['Swamp', 'Swamp'], library: ['Swamp', 'Grizzly Bears', 'Shivan Dragon', 'Llanowar Elves', 'Swamp'] });
    expect(names(s, 'hand')).toEqual(['Shivan Dragon']);
  });
});
