/**
 * Commander group E, worker K=1, round edh-k-26: the pieces of this round played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's
 * default compiler. Alice (p1) is the active player of turn 1 and attacks; Bob (p2) is the defending player and makes the guesses.
 *
 *   CR 608.2c, 608.2d, 202.3, 601.2, 608.2g   "Whenever ~ attacks, choose a card in your hand. Defending player guesses whether that card's mana value is greater than the number of artifacts you
 *                                             control. If they guessed wrong, you may cast it without paying its mana cost. If you don't cast a spell this way, investigate."
 *                                             (The Seventh Doctor; Scryfall rulings: the guess is made without seeing the card, a land card can't be cast)
 * CR cites from memory, unverified: 608.2c, 608.2d, 202.3, 601.2, 608.2g.
 */
import { describe, expect, it } from 'vitest';
import { type GameState } from '../../../src/index';
import { answer, advanceTo, pass, scenario } from '../../m3/scenario';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';
import { card, full } from '../r3-cost/support';

const DOCTOR = card('Test Time Walker', 'Legendary Creature — Time Lord', 'Whenever Test Time Walker attacks, choose a card in your hand. Defending player guesses whether that card\'s mana value is greater than the number of artifacts you control. If they guessed wrong, you may cast it without paying its mana cost. If you don\'t cast a spell this way, investigate.', '{0}', ['3', '3'], ['W']);
const GEM = card('Test Gem', 'Artifact', '', '{0}');
const B0 = card('Test Cub', 'Creature — Bear', '', '{0}', ['1', '1']);
const B1 = card('Test Bear', 'Creature — Bear', '', '{1}{G}', ['2', '2'], ['G']);
const B3 = card('Test Grizzly', 'Creature — Bear', '', '{2}{G}', ['3', '3'], ['G']);
const LAND = card('Test Heath', 'Land', '');
const defs = [DOCTOR, GEM, B0, B1, B3, LAND];

const name = (s: GameState, id: string): string => s.objects[id]!.defId;
const onBf = (s: GameState, n: string): string[] => s.zones.battlefield.filter((id) => name(s, id) === n);
const clues = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1' && /Clue/.test(JSON.stringify(s.objects[id]!))).length;

/** p1 attacks with the creature while holding `hand` and controlling `gems` artifacts; `guess`: what p2 says ("greater"); `cast`: what p1 answers when offered the cast. Returns the state after everything resolves and who was asked what. */
function play(opts: { hand: string[]; gems?: number; guess: boolean; cast?: boolean }): { s: GameState; asked: { player: string; prompt: string }[] } {
  const gems = Array.from({ length: opts.gems ?? 0 }, () => 'Test Gem');
  let s = advanceTo(scenario([], { defs, p1: { battlefield: ['Test Time Walker', ...gems], hand: opts.hand } } as never), 1, 'main1');
  s = toDeclareAttackers(s);
  s = declareAttackers(s, [[onBf(s, 'Test Time Walker')[0]!]]);
  const asked: { player: string; prompt: string }[] = [];
  for (let guard = 0; guard < 30 && s.pending && s.pending.kind !== 'declareBlockers'; guard++) {
    const p = s.pending;
    if (p.kind === 'yesNo') {
      asked.push({ player: p.player, prompt: p.prompt });
      s = answer(s, { kind: 'yesNo', yes: p.player === 'p2' ? opts.guess : opts.cast ?? true });
    } else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((i) => i.id) });
    else if (p.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
    else break;
  }
  return { s, asked };
}

describe('"Defending player guesses whether that card\'s mana value is greater than the number of artifacts you control. If they guessed wrong, you may cast it without paying its mana cost. If you don\'t cast a spell this way, investigate." (CR 608.2c, 608.2d, 202.3; The Seventh Doctor)', () => {
  it('is fully automated', () => expect(full(DOCTOR)).toBe(true));
  it('the defending player (not the attacker) is asked, and the prompt does not give the mana value away', () => {
    const { asked } = play({ hand: ['Test Grizzly'], gems: 1, guess: true });
    expect(asked[0]!.player).toBe('p2');
    expect(asked[0]!.prompt).not.toMatch(/Grizzly/);
    expect(asked[0]!.prompt).toMatch(/greater than 1/); // the amount is the number of artifacts, read as the guess is made
  });
  it('a right guess ("greater", mana value 3 against 1 artifact): the card is not offered, you investigate', () => {
    const { s, asked } = play({ hand: ['Test Grizzly'], gems: 1, guess: true });
    expect(asked.map((a) => a.player)).toEqual(['p2']); // no cast question
    expect(onBf(s, 'Test Grizzly')).toHaveLength(0);
    expect(s.zones.hand.p1!.filter((id) => name(s, id) === 'Test Grizzly')).toHaveLength(1);
    expect(clues(s)).toBe(1);
  });
  it('a wrong guess ("not greater" against mana value 3 and 1 artifact): you may cast it free, and it enters; no Clue', () => {
    const { s, asked } = play({ hand: ['Test Grizzly'], gems: 1, guess: false, cast: true });
    expect(asked.map((a) => a.player)).toEqual(['p2', 'p1']);
    expect(onBf(s, 'Test Grizzly')).toHaveLength(1);
    expect(clues(s)).toBe(0);
  });
  it('a wrong guess and you decline the cast: "If you don\'t cast a spell this way" still investigates', () => {
    const { s } = play({ hand: ['Test Grizzly'], gems: 1, guess: false, cast: false });
    expect(onBf(s, 'Test Grizzly')).toHaveLength(0);
    expect(clues(s)).toBe(1);
  });
  it('"greater" is strict: mana value 2 against 2 artifacts is not greater, so a "greater" guess is wrong and the cast is offered', () => {
    const { s } = play({ hand: ['Test Bear'], gems: 2, guess: true, cast: true });
    expect(onBf(s, 'Test Bear')).toHaveLength(1);
    expect(clues(s)).toBe(0);
  });
  it('mana value 0 against no artifacts is not greater: "not greater" is right, you investigate', () => {
    const { s, asked } = play({ hand: ['Test Cub'], gems: 0, guess: false });
    expect(asked.map((a) => a.player)).toEqual(['p2']);
    expect(clues(s)).toBe(1);
  });
  it('the amount counts artifacts you control now: three artifacts make mana value 3 "not greater"', () => {
    const { s } = play({ hand: ['Test Grizzly'], gems: 3, guess: false });
    expect(clues(s)).toBe(1); // right guess
    expect(onBf(s, 'Test Grizzly')).toHaveLength(0);
  });
  it('a land card cannot be cast: even a wrong guess ends in a Clue, and the land stays in hand', () => {
    const { s } = play({ hand: ['Test Heath'], gems: 0, guess: false, cast: true });
    expect(onBf(s, 'Test Heath')).toHaveLength(0);
    expect(s.zones.hand.p1!.filter((id) => name(s, id) === 'Test Heath')).toHaveLength(1);
    expect(clues(s)).toBe(1);
  });
  it('an empty hand: there is no card, the guess can not be right and nothing is cast, you investigate', () => {
    const { s, asked } = play({ hand: [], gems: 0, guess: true });
    expect(asked.map((a) => a.player)).toEqual(['p2']); // the guess is still made (nothing can make it right); no cast follows
    expect(clues(s)).toBe(1);
  });
});
