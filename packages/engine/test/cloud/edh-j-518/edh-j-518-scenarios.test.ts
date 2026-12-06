/**
 * Commander round edh-j-518: the engine behavior of the round, played through the engine with synthetic cards (design 6.10).
 *
 *   CR 101.4, 406.1, 608.2d, 400.7   "Each player exiles X permanents they control and/or cards from their hand." (Descent into Madness): each player in turn order chooses that many objects
 *                           from the permanents they control and the cards in their own hand (all of them when they have fewer), and the chosen objects are exiled together
 * CR cites not checked against the Comprehensive Rules text: the record lists them as unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../../src/index';
import { answer, castAuto, find, passBoth, scenario } from '../../m3/scenario';

function card(name: string, type: string, text: string, cost = '{0}', extra: Partial<OracleCard> = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...extra } as OracleCard);
}
const zoneOf = (s: GameState, name: string, owner: string): string[] => Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === name && o.owner === owner).map((o) => o.zone);

const options = (s: GameState): string[] => ((s.pending as unknown as { options?: string[] }) ?? {}).options ?? [];

describe('CR 101.4, 406.1, 608.2d: "Each player exiles two permanents they control and/or cards from their hand." (eff.edhj518.eachPlayer.exiles.permanentsAndOrHand; Descent into Madness)', () => {
  const SPELL = card('Test Purge', 'Sorcery', 'Each player exiles two permanents they control and/or cards from their hand.');
  const ART = card('Test Trinket', 'Artifact', '');
  const CARD = card('Test Tome', 'Sorcery', 'You gain 1 life.');
  const GRAVE = card('Test Relic', 'Artifact', '');
  const defs = [SPELL, ART, CARD, GRAVE];
  const start = (p1: string[], p1bf: string[], p2: string[], p2bf: string[], p2gy: string[] = []): GameState =>
    passBoth(castAuto(scenario([], { p1: { hand: ['Test Purge', ...p1], battlefield: p1bf }, p2: { hand: p2, battlefield: p2bf, graveyard: p2gy }, defs }), 'Test Purge'));

  it('is parsed and automated', () => {
    expect(SPELL.automation.level).toBe('full');
  });
  it('each player chooses among their own permanents and hand cards, in turn order; only their own objects are offered and exiled', () => {
    let s = start(['Test Tome', 'Test Tome'], ['Test Trinket'], ['Test Tome'], ['Test Trinket', 'Test Trinket'], ['Test Relic']);
    expect(s.pending?.player).toBe('p1');
    expect(options(s).length).toBe(3); // p1's Trinket and p1's two hand cards; never p2's objects
    const trinket1 = find(s, 'Test Trinket', 'battlefield', 'p1');
    s = answer(s, { kind: 'chooseObjects', ids: [trinket1, options(s).find((x) => x !== trinket1)!] });
    expect(s.pending?.player).toBe('p2');
    expect(options(s).length).toBe(3); // two Trinkets and the hand card, not the graveyard card
    expect(options(s)).not.toContain(find(s, 'Test Relic', 'graveyard', 'p2'));
    s = answer(s, { kind: 'chooseObjects', ids: [find(s, 'Test Tome', 'hand', 'p2'), find(s, 'Test Trinket', 'battlefield', 'p2')] });
    expect(zoneOf(s, 'Test Trinket', 'p1')).toEqual(['exile']);
    expect(zoneOf(s, 'Test Tome', 'p1').sort()).toEqual(['exile', 'hand']);
    expect(zoneOf(s, 'Test Tome', 'p2')).toEqual(['exile']);
    expect(zoneOf(s, 'Test Trinket', 'p2').sort()).toEqual(['battlefield', 'exile']);
    expect(zoneOf(s, 'Test Relic', 'p2')).toEqual(['graveyard']);
  });
  it('a player with no more than the number exiles all of them without choosing (CR 608.2d); nothing of the opponent is touched', () => {
    const s = start([], [], ['Test Tome'], [], ['Test Relic']);
    expect(s.pending?.kind).toBe('priority');
    expect(zoneOf(s, 'Test Tome', 'p2')).toEqual(['exile']);
    expect(zoneOf(s, 'Test Relic', 'p2')).toEqual(['graveyard']);
    expect(zoneOf(s, 'Test Purge', 'p1')).toEqual(['graveyard']);
  });
  it('a number read as the effect resolves ("where X is ..."): X permanents and/or cards each, counted once for all players', () => {
    const X = card('Test Reckoning', 'Sorcery', 'Each player exiles X permanents they control and/or cards from their hand, where X is the number of cards in your graveyard.');
    expect(X.automation.level).toBe('full');
    const s0 = scenario([], { p1: { hand: ['Test Reckoning'], graveyard: ['Test Relic'] }, p2: { hand: ['Test Tome'], battlefield: ['Test Trinket', 'Test Trinket'] }, defs: [...defs, X] });
    const s = passBoth(castAuto(s0, 'Test Reckoning'));
    // X = 1 once the spell has left the stack? it is read as it resolves: the spell is still on the stack, so p1's graveyard holds one card
    expect(s.pending?.kind).toBe('chooseObjects');
    expect(s.pending?.player).toBe('p2');
    expect((s.pending as unknown as { min: number }).min).toBe(1);
  });
});
