/**
 * A card exiled at random from a player's hand (CR 608.2d, 400.2, 406.3), with the real Oracle text of Elkin Lair and Crabomination: the log says the card was
 * picked at random and from whose hand; the hand's owner reads its name, the other players read "1 card" until it is in exile (a public zone, named there);
 * the cards left in the hand are never named to anyone else; Elkin Lair's "may play that card this turn" is offered to the hand's owner only.
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, OracleCard } from '../../src/index';
import { compileCard, exiledPermittedFor, viewFor } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
const HAND = ['Test Amber', 'Test Basalt', 'Test Coral'];
const FILLER = [...HAND, 'Test Dune', 'Test Ember'].map((n) => card(n, 'Artifact', ''));
const ELKIN = card('Elkin Lair', 'World Enchantment', "At the beginning of each player's upkeep, that player exiles a card at random from their hand. The player may play that card this turn. At the beginning of the next end step, if the player hasn't played the card, they put it into their graveyard.");
const CRAB = card('Crabomination', 'Creature — Crab Demon', 'When this creature enters, target opponent exiles the top card of their library, a card at random from their graveyard, and a card at random from their hand. You may cast a spell from among cards exiled this way without paying its mana cost.', ['5', '5']);
const lines = (s: GameState, v: 'p1' | 'p2', at: number): string[] => viewFor(s, v).log.slice(at).map((l) => l.text);
/** The hand cards still in Bob's hand. */
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const kept = (s: GameState): string[] => HAND.filter((n) => s.zones.exile.every((id) => nameOf(s, id) !== n));

describe('a card exiled at random from a hand', () => {
  it('Elkin Lair: the pick says at random and whose hand; the other hand cards stay hidden; the owner may play it', () => {
    let s: GameState = scenario([], { p1: { battlefield: ['Elkin Lair'] }, p2: { hand: HAND, library: Array(5).fill('Test Ember') }, defs: [ELKIN, ...FILLER] });
    const at = s.log.length;
    for (let i = 0; i < 60 && s.zones.exile.length === 0; i++) s = pass(s);
    expect(s.turn.activePlayer).toBe('p2');
    expect(s.zones.exile).toHaveLength(1);
    const exiled = s.zones.exile[0]!;
    const name = nameOf(s, exiled);
    expect(lines(s, 'p1', at)).toContain("1 card is chosen at random from Bob's hand.");
    expect(lines(s, 'p2', at)).toContain(`${name} is chosen at random from Bob's hand.`);
    expect(lines(s, 'p1', at)).toContain(`${name} is put into exile.`);
    for (const other of kept(s)) expect(lines(s, 'p1', at).filter((t) => t.includes(other))).toEqual([]);
    expect(exiledPermittedFor(viewFor(s, 'p2'), 'p2')).toEqual([exiled]);
    expect(exiledPermittedFor(viewFor(s, 'p1'), 'p1')).toEqual([]);
  });

  it('Crabomination: the hand pick is told apart from the graveyard pick', () => {
    let s: GameState = scenario([], { p1: { hand: ['Crabomination'] }, p2: { hand: HAND, graveyard: ['Test Dune'], library: ['Test Ember'] }, defs: [CRAB, ...FILLER] });
    const at = s.log.length;
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Crabomination', 'hand', 'p1') });
    if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    for (let i = 0; i < 12 && s.zones.exile.length === 0; i++) {
      if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
      else s = pass(s);
    }
    expect(s.zones.exile).toHaveLength(3);
    const p1 = lines(s, 'p1', at);
    expect(p1).toContain('Alice chooses Test Dune at random.');
    expect(p1).toContain("1 card is chosen at random from Bob's hand.");
    expect(lines(s, 'p2', at).filter((t) => /^Test (Amber|Basalt|Coral) is chosen at random from Bob's hand\.$/.test(t))).toHaveLength(1);
    expect(kept(s)).toHaveLength(2);
    for (const other of kept(s)) expect(p1.some((t) => t.includes(other))).toBe(false);
  });
});
