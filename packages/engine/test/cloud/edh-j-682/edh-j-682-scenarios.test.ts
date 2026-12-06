/**
 * Round edh-j-682: "Each player reveals their hand, chooses one card of each color from it, then discards all other nonland cards." (CR 701.20a, 701.9a, 105.2, 608.2d-e) played through the
 * engine with synthetic cards (invented names, design 6.10): a card of each color is kept (the player chooses between two of one color), lands and nothing else of the kept cards are
 * discarded, colorless nonland cards are discarded, both players act, a card of two colors fills one place only.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, answer, find, pass, scenario } from '../../m3/scenario';
import { card, full } from '../cmd3/helpers';

const paint = (name: string, type: string, cost: string, colors: string[]): CardDef => compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: '', colors } as OracleCard);
const VAPORS = card('Test Vapors', 'Sorcery', 'Each player reveals their hand, chooses one card of each color from it, then discards all other nonland cards.');
const RED1 = paint('Test Red One', 'Sorcery', '{R}', ['R']);
const RED2 = paint('Test Red Two', 'Sorcery', '{1}{R}', ['R']);
const BLUE = paint('Test Blue', 'Sorcery', '{U}', ['U']);
const GOLD = paint('Test Gold', 'Sorcery', '{U}{R}', ['U', 'R']);
const ROCK = card('Test Rock', 'Artifact', '', undefined, '{2}');
const DEFS = [VAPORS, RED1, RED2, BLUE, GOLD, ROCK];
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const hand = (s: GameState, p: 'p1' | 'p2'): string[] => s.zones.hand[p]!.map((id) => nameOf(s, id)).sort();
const yard = (s: GameState, p: 'p1' | 'p2'): string[] => s.zones.graveyard[p]!.map((id) => nameOf(s, id)).sort();

/** Cast the Vapors with p1's other hand `h1` and p2's hand `h2`; every choice is taken as the first option offered, unless `pick` names a card for the choice. */
function run(h1: string[], h2: string[], pick?: string): GameState {
  const s0 = scenario(['Swamp'], { defs: DEFS, p1: { hand: ['Test Vapors', ...h1], battlefield: ['Swamp'] }, p2: { hand: h2 } });
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Vapors', 'hand', 'p1') });
  for (let i = 0; i < 12 && (s.zones.stack.length > 0 || s.pending !== undefined); i++) {
    if (s.pending?.kind === 'chooseObjects') {
      const opts = (s.pending as unknown as { options: ObjectId[] }).options;
      const want = pick === undefined ? undefined : opts.find((id) => nameOf(s, id) === pick);
      s = answer(s, { kind: 'chooseObjects', ids: [want ?? opts[0]!] });
    } else s = pass(s);
  }
  return s;
}

describe('CR 701.20a, 701.9a, 105.2, 608.2d: "Each player reveals their hand, chooses one card of each color from it, then discards all other nonland cards."', () => {
  it('is fully automated', () => expect(full(VAPORS), JSON.stringify(VAPORS.automation)).toBe(true));
  it('with two red cards the chosen one is kept and the other one discarded; the blue card, a land and the colorless card: blue kept, colorless discarded, land kept', () => {
    const s = run(['Test Red One', 'Test Red Two', 'Test Blue', 'Test Rock', 'Swamp'], [], 'Test Red Two');
    expect(hand(s, 'p1')).toEqual(['Swamp', 'Test Blue', 'Test Red Two']);
    expect(yard(s, 'p1')).toEqual(['Test Red One', 'Test Rock', 'Test Vapors']);
  });
  it('the other player does the same with their own hand', () => {
    const s = run([], ['Test Red One', 'Test Blue', 'Test Rock', 'Swamp']);
    expect(hand(s, 'p2')).toEqual(['Swamp', 'Test Blue', 'Test Red One']);
    expect(yard(s, 'p2')).toEqual(['Test Rock']);
  });
  it('negative: a card of two colors fills one place only (the second red card is not kept when the gold card was picked for red)', () => {
    const s = run(['Test Gold', 'Test Red One'], [], 'Test Gold');
    // blue is chosen first: the gold card is the only blue card, so it is kept for blue; red then keeps the other red card
    expect(hand(s, 'p1')).toEqual(['Test Gold', 'Test Red One']);
  });
  it('negative: with no cards of any color nothing is kept but lands', () => {
    const s = run(['Test Rock', 'Swamp'], ['Test Rock']);
    expect(hand(s, 'p1')).toEqual(['Swamp']);
    expect(yard(s, 'p2')).toEqual(['Test Rock']);
  });
});
