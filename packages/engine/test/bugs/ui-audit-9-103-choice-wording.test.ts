/**
 * Question wording (CR 401.4, 608.2d, 701.23a): a question asked while a spell resolves names the card that asks and speaks to the player asked in "you"
 * words. Brainstorm's put-back and order questions, Ponder's order question, Sea Gate Oracle's split and a library search (Demonic Tutor, Doomsday).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard } from '../../src/index';
import { act, answer, find, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [] } as unknown as OracleCard);
}
const BRAINSTORM = card('Brainstorm', 'Instant', 'Draw three cards, then put two cards from your hand on top of your library in any order.');
const PONDER = card('Ponder', 'Sorcery', 'Look at the top three cards of your library, then put them back in any order. You may shuffle.\nDraw a card.');
const ORACLE = card('Sea Gate Oracle', 'Creature — Human Wizard', 'When this creature enters, look at the top two cards of your library. Put one of them into your hand and the other on the bottom of your library.');
const TUTOR = card('Demonic Tutor', 'Sorcery', 'Search your library for a card, put that card into your hand, then shuffle.');
const DOOMSDAY = card('Doomsday', 'Sorcery', 'Search your library and graveyard for five cards and exile the rest. Put the chosen cards on top of your library in any order. You lose half your life, rounded up.');
const BEAR = card('Test Bear', 'Creature — Bear', '');
const ROCK = card('Test Rock', 'Artifact', '');
const DEFS = [BRAINSTORM, PONDER, ORACLE, TUTOR, DOOMSDAY, BEAR, ROCK];

/** Cast `name` from Alice's hand and pass until a question that is not priority or payment is pending. */
function ask(name: string): GameState {
  let s = scenario([], { p1: { hand: [name, 'Test Bear', 'Test Rock'], library: ['Test Bear', 'Test Rock', 'Plains', 'Test Bear', 'Test Rock', 'Plains'] }, defs: DEFS });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  for (let i = 0; i < 20; i++) {
    const d = s.pending!;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
    else break;
  }
  return s;
}
const prompt = (s: GameState): string => (s.pending as { prompt: string }).prompt;

describe('choice questions name the card and say "your"', () => {
  it('Brainstorm: "choose 2 to put on top of your library", then the order question names Brainstorm and your library', () => {
    let s = ask('Brainstorm');
    expect(prompt(s)).toBe('Brainstorm: choose 2 to put on top of your library');
    const d = s.pending as { options: string[] };
    const two = [d.options.find((id) => s.objects[id]!.defId === 'Test Bear')!, d.options.find((id) => s.objects[id]!.defId === 'Test Rock')!];
    s = answer(s, { kind: 'chooseObjects', ids: two } as DecisionAnswer);
    expect(s.pending?.kind).toBe('order');
    expect(prompt(s)).toBe('Brainstorm: put these cards in order, the first one nearest the top of your library.');
  });
  it('Ponder: the order question names Ponder', () => {
    const s = ask('Ponder');
    expect(s.pending?.kind).toBe('order');
    expect(prompt(s)).toBe('Ponder: put these cards in order, the first one nearest the top of your library.');
  });
  it('Sea Gate Oracle: "choose 1 to put into your hand (the rest go on the bottom of your library)"', () => {
    const s = ask('Sea Gate Oracle');
    expect(prompt(s)).toBe('Sea Gate Oracle: choose 1 to put into your hand (the rest go on the bottom of your library)');
  });
  it('a library search names the card that searches', () => {
    expect(prompt(ask('Demonic Tutor'))).toBe('Search your library for a card (1, for Demonic Tutor).');
    expect(prompt(ask('Doomsday'))).toBe('Search your library and graveyard (5, for Doomsday).');
  });
});
