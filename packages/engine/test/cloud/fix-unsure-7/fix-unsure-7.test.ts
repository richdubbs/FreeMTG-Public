/**
 * Fixes from the testers' "Unsure" notes of bug board CI10.
 *
 *   CR 608.2d, 701.24a   a `may` whose only instruction is a shuffle ("You may shuffle.", Ponder) names the shuffle in its question
 *   CR 709.4             outside the stack a split card's name is both halves (the log said "draws Wear")
 *   CR 702.6a            a keyword granted inside a sentence ("have equip {0}", Puresteel Paladin) is shown as "Equip {0}"
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, labels, scenario } from '../../m3/scenario';
import { Game } from '../../../src/core/game';

const nameOf = (s: GameState, id: string): string => new Game(s).nameOf(id);

function card(name: string, type: string, text: string, cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [] } as OracleCard);
}

const PONDER = card('Test Ponder', 'Sorcery', 'Look at the top three cards of your library, then put them back in any order. You may shuffle.\nDraw a card.');
const prompt = (s: GameState): string => (s.pending as unknown as { prompt: string }).prompt;

describe('CR 608.2d: "You may shuffle." asks "do you shuffle your library?"', () => {
  it('Ponder: the optional question names the shuffle, and the log says the player chose to shuffle', () => {
    const lib = ['Island', 'Swamp', 'Plains', 'Forest', 'Mountain'];
    let s = scenario(lib, { p1: { hand: ['Test Ponder'], library: lib }, defs: [PONDER] });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Ponder', 'hand', 'p1') });
    for (let i = 0; i < 40 && s.pending && s.pending.kind !== 'yesNo'; i++) {
      const k = s.pending.kind;
      if (k === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (k === 'priority') s = act(s, { type: 'pass', player: s.pending.player });
      else if (k === 'order') s = answer(s, { kind: 'order', ids: (s.pending as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
      else throw new Error(`unexpected decision ${k}: ${prompt(s)}`);
    }
    expect(s.pending?.kind).toBe('yesNo');
    expect(prompt(s)).toBe('Test Ponder: do you shuffle your library?');
    const t = answer(s, { kind: 'yesNo', yes: true });
    expect(t.log.some((l) => l.text.includes('chooses to: shuffle their library (Test Ponder)'))).toBe(true);
  });
});

describe('CR 709.4: outside the stack a split card is named by both halves in the log', () => {
  it('a drawn Fire // Ice is "Fire // Ice" in the draw line; cast, the spell on the stack is "Fire"', () => {
    const s = scenario(['Fire // Ice', 'Island', 'Mountain'], { p1: { hand: ['Fire // Ice'], battlefield: ['Mountain', 'Mountain'], library: ['Fire // Ice', 'Island'] } });
    const inHand = find(s, 'Fire // Ice', 'hand', 'p1');
    expect(nameOf(s, inHand)).toBe('Fire // Ice');
    const t = act(s, { type: 'cast', player: 'p1', card: inHand, face: 0 } as never);
    const onStack = t.zones.stack.find((id) => t.objects[id]?.kind === 'card');
    expect(onStack).toBeDefined();
    expect(nameOf(t, onStack!)).toBe('Fire');
  });
});

describe('CR 702.6a: a keyword granted inside a sentence starts its own ability line with a capital', () => {
  it('Puresteel Paladin with metalcraft: Bonesplitter offers "Equip {1}" and the granted "Equip {0}", not "equip {0}"', () => {
    const cards = ['Puresteel Paladin', 'Bonesplitter', 'Sol Ring', 'Mox Diamond'];
    const s = scenario(cards, { p1: { battlefield: cards } });
    const ls = labels(s, 'p1').filter((l) => l.startsWith('Bonesplitter'));
    expect(ls.some((l) => l.includes('Equip {0}'))).toBe(true);
    expect(ls.some((l) => l.includes('equip {0}'))).toBe(false);
  });
});

describe('CR 709.4, 709.5c: a Room is named by both doors in hand, but on the battlefield by its own (unlocked) naming', () => {
  const ROOM = compileCard({
    name: 'Test Study // Test Gallery', layout: 'split', type_line: 'Enchantment — Room // Enchantment — Room', mana_cost: '{W} // {2}{W}', colors: [],
    card_faces: [
      { name: 'Test Study', type_line: 'Enchantment — Room', mana_cost: '{W}', oracle_text: 'When you unlock this door, you gain 3 life.' },
      { name: 'Test Gallery', type_line: 'Enchantment — Room', mana_cost: '{2}{W}', oracle_text: 'When you unlock this door, draw a card.' },
    ],
  } as unknown as OracleCard);
  it('in hand "Test Study // Test Gallery"; on the battlefield with the first door unlocked not both names', () => {
    const s = scenario([], { defs: [ROOM], p1: { hand: [ROOM.name], battlefield: [ROOM.name] } });
    expect(nameOf(s, find(s, ROOM.name, 'hand', 'p1'))).toBe('Test Study // Test Gallery');
    const id = find(s, ROOM.name, 'battlefield', 'p1');
    s.objects[id]!.unlocked = [0]; // test setup: the first door unlocked
    expect(nameOf(s, id)).toBe('Test Study');
  });
});
