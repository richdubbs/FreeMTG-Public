/**
 * Searching a library (CR 701.23a, 701.23b): the searcher's prompt says what the search looks for, in the card's words ("Search your library for a basic land
 * card (0 to 1)."); a search for "a card" (no stated quality) must find one; the other player's log names no card a hidden search found; the shuffle is logged;
 * Aven Mindcensor limits the cards offered to the top four. Real wordings: Demonic Tutor, Rampant Growth, Bribery, Worldly Tutor, Aven Mindcensor.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, viewFor } from '../../src/index';
import { answer, castAuto, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(type.includes('Creature') ? { power: '2', toughness: '2' } : {}) } as OracleCard);
}
const TEXT: Record<string, [string, string]> = {
  'Demonic Tutor': ['Sorcery', 'Search your library for a card, put that card into your hand, then shuffle.'],
  'Rampant Growth': ['Sorcery', 'Search your library for a basic land card, put that card onto the battlefield tapped, then shuffle.'],
  Bribery: ['Sorcery', "Search target opponent's library for a creature card and put that card onto the battlefield under your control. Then that player shuffles."],
  // Field of Ruin's search, worded for each player ("searches ..., puts it ..."), on a sorcery so no land has to be destroyed first
  'Ruin Search': ['Sorcery', 'Each player searches their library for a basic land card, puts it onto the battlefield, then shuffles.'],
  'Worldly Tutor': ['Instant', 'Search your library for a creature card, reveal it, then shuffle and put the card on top.'],
  'Each Finds a Land': ['Sorcery', 'Each player searches their library for a basic land card, puts it onto the battlefield, then shuffles.'],
};
const MINDCENSOR = card('Aven Mindcensor', 'Creature — Bird Wizard', 'Flash\nFlying\nIf an opponent would search a library, that player searches the top four cards of that library instead.');

type Search = { kind: string; prompt: string; min: number; max: number; options: string[] };
function search(name: string, mindcensor = false): GameState {
  const defs = [card(name, ...TEXT[name]!), card('Bear', 'Creature — Bear', ''), MINDCENSOR];
  let s = scenario(['Forest', 'Island', 'Lightning Bolt'], {
    p1: { hand: [name], library: ['Forest', 'Bear', 'Island', 'Lightning Bolt'] },
    p2: { library: ['Bear', 'Forest', 'Bear'], battlefield: mindcensor ? ['Aven Mindcensor'] : [] },
    defs,
  });
  s = castAuto(s, name, name === 'Bribery' ? { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer] } : {});
  for (let i = 0; i < 6 && s.pending?.kind !== 'chooseObjects'; i++) s = pass(s);
  expect(s.pending?.kind).toBe('chooseObjects');
  return s;
}
const take = (s: GameState): GameState => answer(s, { kind: 'chooseObjects', ids: (s.pending as unknown as Search).options.slice(0, 1) } as DecisionAnswer);
const lines = (s: GameState, p: 'p1' | 'p2'): string[] => viewFor(s, p).log.map((l) => l.text);

describe('searching a library: the prompt says what is looked for', () => {
  it('Rampant Growth: "for a basic land card", fail to find allowed (CR 701.23b); the opponent only waits', () => {
    const s = search('Rampant Growth');
    const d = viewFor(s, 'p1').pending as unknown as Search;
    expect(d.prompt).toBe('Search your library for a basic land card (0 to 1, for Rampant Growth).');
    expect(d.min).toBe(0);
    expect((viewFor(s, 'p2').pending as unknown as Search).prompt).toBe('Waiting for the other player to decide.');
  });
  it('Demonic Tutor: "for a card" must find one; the opponent log hides the card; the shuffle is logged', () => {
    let s = search('Demonic Tutor');
    const d = s.pending as unknown as Search;
    expect(d.prompt).toBe('Search your library for a card (1, for Demonic Tutor).');
    expect(d.min).toBe(1);
    s = take(s);
    expect(lines(s, 'p2')).toContain('Alice searches their library and finds a card.');
    expect(lines(s, 'p2').some((l) => /finds (Forest|Bear|Island|Lightning Bolt)/.test(l))).toBe(false);
    expect(lines(s, 'p1')).toContain('Alice shuffles their library.');
    expect(lines(s, 'p2')).toContain('Alice shuffles their library.');
  });
  it("Bribery: the opponent's library is named and only the searcher is asked", () => {
    let s = search('Bribery');
    expect((s.pending as unknown as Search).prompt).toBe("Search Bob's library for a creature card (0 to 1, for Bribery).");
    s = take(s);
    expect(lines(s, 'p2')).toContain("Alice searches Bob's library and finds a card.");
    expect(lines(s, 'p2')).toContain('Bob shuffles their library.');
  });
  it('Worldly Tutor: "reveal it" names the card to the opponent', () => {
    let s = search('Worldly Tutor');
    expect((s.pending as unknown as Search).prompt).toBe('Search your library for a creature card (0 to 1, for Worldly Tutor).');
    s = take(s);
    expect(lines(s, 'p2')).toContain('Alice searches their library and finds Bear, revealing it.');
  });
  it('"Each player searches ..., puts it ..." (Field of Ruin\'s wording): the prompt stops before "puts"', () => {
    const s = search('Each Finds a Land');
    expect((s.pending as unknown as Search).prompt).toBe('Search your library for a basic land card (0 to 1, for Each Finds a Land).');
  });
  it('Field of Ruin\'s "each player searches ..., puts it ...": the prompt stops at the card sought, for each searcher in turn (CR 101.4)', () => {
    let s = search('Ruin Search');
    expect((s.pending as unknown as Search).prompt).toBe('Search your library for a basic land card (0 to 1, for Ruin Search).');
    s = take(s);
    expect(s.pending?.kind).toBe('chooseObjects');
    expect((s.pending as unknown as Search & { player: string }).player).toBe('p2');
    expect((s.pending as unknown as Search).prompt).toBe('Search your library for a basic land card (0 to 1, for Ruin Search).');
  });
  it('Aven Mindcensor: only the top four cards are offered, and the log says so', () => {
    const s = search('Demonic Tutor', true);
    const d = s.pending as unknown as Search;
    expect(d.options).toEqual(s.zones.library.p1!.slice(0, 4));
    expect(lines(s, 'p1')).toContain('Aven Mindcensor: Alice searches only the top 4 cards of that library.');
  });
});
