/**
 * The words of an optional ("you may") question and of its log line (CR 608.2d: the player chooses whether to take the optional action and is told which).
 *
 *   CR 608.2d            a `may` worded from the card's sentence asks that sentence and logs its option
 *   CR 608.2d            a `may` whose option is named (a token) logs that option, not a shuffle
 *   CR 608.2d, 701.24a   "You may shuffle." still logs "shuffle their library"
 *   CR 701.44a           explore's optional move names the revealed card and the graveyard
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, cost = '{0}'): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [] } as OracleCard);
}
const prompt = (s: GameState): string => (s.pending as unknown as { prompt: string }).prompt;

/** Casts `name` from p1's hand and answers everything up to the first yes/no question. */
function toQuestion(s: GameState, name: string): GameState {
  s = act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  for (let i = 0; i < 60 && s.pending && s.pending.kind !== 'yesNo'; i++) {
    const k = s.pending.kind;
    if (k === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (k === 'priority') s = act(s, { type: 'pass', player: s.pending.player });
    else throw new Error(`unexpected decision ${k}: ${prompt(s)}`);
  }
  expect(s.pending?.kind).toBe('yesNo');
  return s;
}

const LIB = ['Island', 'Swamp', 'Plains', 'Forest', 'Mountain'];

describe('CR 608.2d: the optional question says what the option is', () => {
  it('a sentence-worded may ("You may discard a card. If you do, draw two cards.") asks that sentence and logs its option', () => {
    const LOOT = card('Test Loot', 'Sorcery', 'You may discard a card. If you do, draw two cards.');
    let s = scenario(LIB, { p1: { hand: ['Test Loot', 'Island'], library: LIB }, defs: [LOOT] });
    s = toQuestion(s, 'Test Loot');
    expect(prompt(s)).not.toContain('the optional part of the effect');
    expect(prompt(s)).toContain('you may discard a card.');
    const t = answer(s, { kind: 'yesNo', yes: false });
    expect(t.log.some((l) => l.text.includes('chooses not to: discard a card (Test Loot)'))).toBe(true);
  });

  it('a player who can\'t take the option is logged with the option\'s words ("can\'t do it, so doesn\'t: discard a card")', () => {
    const LOOT = card('Test Loot', 'Sorcery', 'You may discard a card. If you do, draw two cards.');
    let s = scenario(LIB, { p1: { hand: ['Test Loot'], library: LIB }, defs: [LOOT] });
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Loot', 'hand', 'p1') });
    for (let i = 0; i < 60 && s.pending && s.pending.kind !== 'yesNo' && !s.log.some((l) => l.text.includes("can't do it")); i++) {
      const k = s.pending.kind;
      if (k === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (k === 'priority') s = act(s, { type: 'pass', player: s.pending.player });
      else throw new Error(`unexpected decision ${k}: ${prompt(s)}`);
    }
    expect(s.log.some((l) => l.text.includes("can't do it, so doesn't: discard a card (Test Loot)."))).toBe(true);
  });

  it('a named option (a token) is logged as that option, not as a shuffle', () => {
    const BEAST = card('Test Beast Call', 'Sorcery', 'You may create a 4/4 green Beast creature token.');
    let s = scenario(LIB, { p1: { hand: ['Test Beast Call'], library: LIB }, defs: [BEAST] });
    s = toQuestion(s, 'Test Beast Call');
    expect(prompt(s)).toBe('Test Beast Call: do you create a 4/4 green Beast creature token?');
    const t = answer(s, { kind: 'yesNo', yes: true });
    expect(t.log.some((l) => l.text.includes('chooses to: create a 4/4 green Beast creature token (Test Beast Call)'))).toBe(true);
    expect(t.log.some((l) => l.text.includes('shuffle their library'))).toBe(false);
  });

  it('CR 701.24a: "You may shuffle." still logs "shuffle their library"', () => {
    const PONDER = card('Test Ponder', 'Sorcery', 'You may shuffle.\nDraw a card.');
    let s = scenario(LIB, { p1: { hand: ['Test Ponder'], library: LIB }, defs: [PONDER] });
    s = toQuestion(s, 'Test Ponder');
    expect(prompt(s)).toBe('Test Ponder: do you shuffle your library?');
    const t = answer(s, { kind: 'yesNo', yes: true });
    expect(t.log.some((l) => l.text.includes('chooses to: shuffle their library (Test Ponder)'))).toBe(true);
  });
});

describe('CR 701.44a: explore asks whether to put the revealed nonland card into the graveyard', () => {
  it('Merfolk Branchwalker revealing Llanowar Elves asks "do you put Llanowar Elves into your graveyard?"', () => {
    const BRANCH = compileCard({ name: 'Merfolk Branchwalker', layout: 'normal', mana_cost: '{0}', type_line: 'Creature — Merfolk Scout', oracle_text: 'When this creature enters, it explores.', power: '2', toughness: '1', colors: [] } as OracleCard);
    const lib = ['Llanowar Elves', 'Forest', 'Forest'];
    let s = scenario(['Llanowar Elves', 'Forest'], { p1: { hand: ['Merfolk Branchwalker'], library: lib }, defs: [BRANCH] });
    s = toQuestion(s, 'Merfolk Branchwalker');
    expect(prompt(s)).toBe('Merfolk Branchwalker: do you put Llanowar Elves into your graveyard?');
    const t = answer(s, { kind: 'yesNo', yes: true });
    expect(t.log.some((l) => l.text.includes('chooses to: put Llanowar Elves into their graveyard (Merfolk Branchwalker)'))).toBe(true);
    expect(t.log.some((l) => l.text.includes('the optional part of the effect'))).toBe(false);
  });
});
