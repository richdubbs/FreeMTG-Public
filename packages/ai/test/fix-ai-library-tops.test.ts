/**
 * The computer and a card it may play from the top of its library (Future Sight, Courser of Kruphix, Vizier of the Menagerie, Garruk's Horde, Bolas's
 * Citadel: CR 305.1, 601.2): with the same card in hand and on top, it plays the one on top, so the hand keeps its copy. Before, the seed picked one.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (name: string, cost: string, type: string, text: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
const DEFS = [
  card('Future Sight', '{2}{U}{U}{U}', 'Enchantment', 'Play with the top card of your library revealed.\nYou may play lands and cast spells from the top of your library.'),
  card('Courser of Kruphix', '{1}{G}{G}', 'Enchantment Creature — Centaur', 'Play with the top card of your library revealed.\nYou may play lands from the top of your library.\nLandfall — Whenever a land you control enters, you gain 1 life.', ['2', '4']),
  card('Vizier of the Menagerie', '{3}{G}', 'Creature — Naga Cleric', 'You may look at the top card of your library any time.\nYou may cast creature spells from the top of your library.\nYou can spend mana of any type to cast creature spells.', ['3', '4']),
  card('Grizzly Bears', '{1}{G}', 'Creature — Bear', '', ['2', '2']),
];

/** p1 (the computer) plays its first turn; the lines saying what it played or cast. */
function plays(p1: { battlefield: string[]; hand: string[]; library: string[] }, seed: string): string[] {
  let s: GameState = scenario(['Forest'], { p1, defs: DEFS });
  for (let i = 0; i < 80 && s.pending && s.turn.number === 1; i++) {
    const p = s.pending;
    if (p.player !== 'p1') { s = act(s, { type: 'pass', player: p.player }); continue; }
    const v = viewFor(s, 'p1');
    s = act(s, chooseAction(v, v.pending!, seed));
  }
  return s.log.filter((l) => /^Alice (plays|casts) /.test(l.text)).map((l) => l.text);
}
const SEEDS = Array.from({ length: 12 }, (_, i) => `seed${i}`);

describe('fix-ai-library-tops', () => {
  it('Courser of Kruphix, a Forest in hand and one on top: the land comes from the top, whatever the seed', () => {
    for (const seed of SEEDS) expect(plays({ battlefield: ['Courser of Kruphix', 'Forest', 'Forest'], hand: ['Forest'], library: ['Forest'] }, seed)[0]).toBe('Alice plays Forest from their library.');
  });

  it('Future Sight, Grizzly Bears in hand and on top, two lands: the Bears come from the top, then the next top card is the land drop', () => {
    for (const seed of SEEDS) {
      const lines = plays({ battlefield: ['Future Sight', 'Forest', 'Forest'], hand: ['Grizzly Bears'], library: ['Grizzly Bears', 'Forest'] }, seed);
      expect(lines).toEqual(['Alice casts Grizzly Bears from their library.', 'Alice plays Forest from their library.']);
    }
  });

  it('Vizier of the Menagerie (top card seen by its owner only): the creature comes from the top', () => {
    for (const seed of SEEDS) expect(plays({ battlefield: ['Vizier of the Menagerie', 'Forest', 'Forest'], hand: ['Grizzly Bears'], library: ['Grizzly Bears'] }, seed)[0]).toBe('Alice casts Grizzly Bears from their library.');
  });

  it('guard: a land in hand the hand needs is still played when the top card is a spell', () => {
    expect(plays({ battlefield: ['Courser of Kruphix', 'Forest'], hand: ['Forest'], library: ['Grizzly Bears'] }, 'seed0')[0]).toBe('Alice plays Forest.');
  });
});
