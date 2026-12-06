/**
 * The computer and a top card it knows (Courser of Kruphix reveals it; Ponder's "you may shuffle" declined leaves it known: CR 401.4, 701.24a): it does
 * not crack Evolving Wilds or a fetch land, whose shuffle throws away a good known top card, unless it needs the land's mana for a spell this turn; it
 * still cracks it when the known top is a card it does not want (before its draw) or the top is unknown. With Future Sight, a castable spell on top is
 * cast before the land in hand is played, so a land revealed under it can be the land play.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState, type OracleCard } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const card = (name: string, cost: string, type: string, text: string, pt?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
const DEFS = [
  card('Courser of Kruphix', '{1}{G}{G}', 'Enchantment Creature — Centaur', 'Play with the top card of your library revealed.\nYou may play lands from the top of your library.\nLandfall — Whenever a land you control enters, you gain 1 life.', ['2', '4']),
  card('Future Sight', '{2}{U}{U}{U}', 'Enchantment', 'Play with the top card of your library revealed.\nYou may play lands and cast spells from the top of your library.'),
  card('Evolving Wilds', '', 'Land', '{T}, Sacrifice this land: Search your library for a basic land card, put it onto the battlefield tapped, then shuffle.'),
  card('Windswept Heath', '', 'Land', '{T}, Pay 1 life, Sacrifice this land: Search your library for a Forest or Plains card, put it onto the battlefield, then shuffle.'),
  card('Ponder', '{U}', 'Sorcery', 'Look at the top three cards of your library, then put them back in any order. You may shuffle.\nDraw a card.'),
  card('Grizzly Bears', '{1}{G}', 'Creature — Bear', '', ['2', '2']),
  card('Craw Wurm', '{4}{G}{G}', 'Creature — Wurm', '', ['6', '4']),
];
type Side = { battlefield: string[]; hand: string[]; library: string[] };

/** The computer (p1) plays from its first main phase through `turns` turns (its turn 1, Bob's turn 2 passing, its turn 3); returns the log lines. */
function run(p1: Side, seed: string, turns = 1): string[] {
  let s: GameState = scenario(['Forest', 'Island'], { p1, defs: DEFS });
  for (let i = 0; i < 400 && s.pending && s.turn.number <= turns; i++) {
    const p = s.pending;
    if (p.player !== 'p1') { s = act(s, { type: 'pass', player: p.player }); continue; }
    const v = viewFor(s, 'p1');
    s = act(s, chooseAction(v, v.pending!, seed));
  }
  return s.log.map((l) => l.text);
}
const cracked = (lines: string[]): boolean => lines.some((l) => /activates (Evolving Wilds|Windswept Heath)/.test(l));
const SEEDS = Array.from({ length: 8 }, (_, i) => `seed${i}`);

describe('fix-ai-shuffle-awareness', () => {
  it('Courser shows Grizzly Bears on top, Evolving Wilds in hand: it plays the Wilds but does not crack it (the Bears would be shuffled away)', () => {
    for (const seed of SEEDS) {
      const lines = run({ battlefield: ['Courser of Kruphix', 'Forest'], hand: ['Evolving Wilds'], library: ['Grizzly Bears', 'Forest', 'Forest'] }, seed);
      expect(lines).toContain('Alice plays Evolving Wilds.');
      expect(cracked(lines)).toBe(false);
    }
  });

  it('Courser shows Craw Wurm on top with five lands and Windswept Heath out: it keeps the Heath, draws the Wurm and casts it next turn', () => {
    const lines = run({ battlefield: ['Courser of Kruphix', 'Forest', 'Forest', 'Forest', 'Forest', 'Forest', 'Windswept Heath'], hand: [], library: ['Craw Wurm', 'Forest', 'Forest'] }, 'seed0', 3);
    const crack = lines.findIndex((l) => /activates Windswept Heath/.test(l));
    expect(crack).toBeGreaterThan(lines.indexOf('Alice draws a card.'));
    expect(lines).toContain('Alice casts Craw Wurm.');
  });

  it('Ponder, the cards put back kept (no shuffle), Evolving Wilds out: the Wilds is not cracked after it that turn', () => {
    for (const seed of SEEDS) {
      const lines = run({ battlefield: ['Island', 'Evolving Wilds'], hand: ['Ponder'], library: ['Craw Wurm', 'Grizzly Bears', 'Forest', 'Forest', 'Forest'] }, seed);
      if (!lines.some((l) => /chooses not to: shuffle their library \(Ponder\)/.test(l))) continue;
      expect(cracked(lines.slice(lines.findIndex((l) => /casts Ponder/.test(l))))).toBe(false);
    }
  });

  it('guard: the known top is a land it does not need (seven lands out): it cracks the Heath, in the other player\'s turn, before its own draw', () => {
    const lines = run({ battlefield: ['Courser of Kruphix', ...Array(6).fill('Forest'), 'Windswept Heath'], hand: [], library: ['Forest', 'Forest', 'Forest'] }, 'seed0', 3);
    expect(cracked(lines)).toBe(true);
    expect(lines.findIndex((l) => /activates Windswept Heath/.test(l))).toBeLessThan(lines.indexOf('Alice draws a card.'));
  });

  it('guard: a good known top, but Grizzly Bears in hand needs the Heath\'s land this turn: it cracks the Heath and casts the Bears', () => {
    const lines = run({ battlefield: ['Courser of Kruphix', 'Forest', 'Windswept Heath'], hand: ['Grizzly Bears'], library: ['Grizzly Bears', 'Forest', 'Forest'] }, 'seed0');
    expect(cracked(lines)).toBe(true);
    expect(lines).toContain('Alice casts Grizzly Bears.');
  });

  it('guard: an unknown top card: Evolving Wilds is played and cracked as before', () => {
    expect(cracked(run({ battlefield: ['Forest'], hand: ['Evolving Wilds'], library: ['Grizzly Bears', 'Forest', 'Forest'] }, 'seed0'))).toBe(true);
  });

  it('Future Sight, Grizzly Bears on top and a Forest in hand: the Bears are cast first, the Forest revealed under them is the land play, the hand keeps its Forest', () => {
    for (const seed of SEEDS) {
      const lines = run({ battlefield: ['Future Sight', 'Forest', 'Forest'], hand: ['Forest'], library: ['Grizzly Bears', 'Forest'] }, seed).filter((l) => /^Alice (plays|casts) /.test(l));
      expect(lines).toEqual(['Alice casts Grizzly Bears from their library.', 'Alice plays Forest from their library.']);
    }
  });
});
