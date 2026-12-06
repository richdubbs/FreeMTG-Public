/**
 * edh-j-617: the round's reading played through the engine with synthetic cards compiled by the game's default compiler (invented names, the card's wording, design 6.10), in four-player games.
 *
 *   CR 608.2d, 101.4, 202.3, 110.2a   "Each player chooses a card in their hand. Then each player reveals their chosen card. The owner of each creature card revealed this way with the lowest
 *                                     mana value puts it onto the battlefield." (Stronghold Gambit; the revealed creature cards with the lowest mana value among them enter, all of them when tied,
 *                                     each under its owner's control; a noncreature card or a higher creature stays in hand; a player with no card in hand chooses nothing). CR cites from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act, answer, find, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, cost: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: cost, type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as never);
}
const GAMBIT = card('Test Gambit', 'Sorcery', 'Each player chooses a card in their hand. Then each player reveals their chosen card. The owner of each creature card revealed this way with the lowest mana value puts it onto the battlefield.', '{0}');
const C1 = card('Test One', 'Creature — Bear', '', '{1}', ['1', '1']);
const C1B = card('Test OneB', 'Creature — Bear', '', '{1}', ['1', '1']);
const C3 = card('Test Three', 'Creature — Bear', '', '{2}{G}', ['3', '3']);
const C5 = card('Test Five', 'Creature — Bear', '', '{4}{G}', ['5', '5']);
const RING = card('Test Trinket', 'Artifact', '', '{0}');
const full = (d: CardDef): boolean => d.automation.level === 'full' && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));

/** p1 casts the spell; every player picks the named card of their hand (a player with only one card is not asked). */
function play(picks: Record<PlayerId, string>, zones: Record<string, { hand: string[] }>): GameState {
  let s = mpScenario({ players: 4, defs: [GAMBIT, C1, C1B, C3, C5, RING], zones: zones as never });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Gambit', 'hand', 'p1') });
  for (let g = 0; g < 60 && s.pending && !(s.pending.kind === 'priority' && s.zones.stack.length === 0); g++) {
    const p = s.pending;
    if (p.kind === 'chooseObjects') {
      const want = picks[p.player]!;
      s = answer(s, { kind: 'chooseObjects', ids: [p.options.find((id) => s.objects[id]!.defId === want)!] });
    } else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'priority') s = pass(s);
    else throw new Error(`unexpected ${p.kind}`);
  }
  return s;
}
const onField = (s: GameState, name: string, who: PlayerId): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === name && s.objects[id]!.controller === who);
const inHand = (s: GameState, name: string, who: PlayerId): number => (s.zones.hand[who] ?? []).filter((id) => s.objects[id]!.defId === name).length;

describe('CR 608.2d, 202.3 (Stronghold Gambit): the revealed creature cards with the lowest mana value enter under their owners\' control', () => {
  it('is automated', () => expect(full(GAMBIT)).toBe(true));
  it('only the lowest creature enters; higher creatures stay in hand', () => {
    const s = play({ p1: 'Test Three', p2: 'Test One', p3: 'Test Five', p4: 'Test Three' }, { p1: { hand: ['Test Gambit', 'Test Three', 'Test Trinket'] }, p2: { hand: ['Test One', 'Test Trinket'] }, p3: { hand: ['Test Five', 'Test Trinket'] }, p4: { hand: ['Test Three', 'Test Trinket'] } });
    expect(onField(s, 'Test One', 'p2').length).toBe(1);
    expect(onField(s, 'Test Three', 'p1').length + onField(s, 'Test Three', 'p4').length + onField(s, 'Test Five', 'p3').length).toBe(0);
    expect(inHand(s, 'Test Three', 'p1')).toBe(1);
    expect(inHand(s, 'Test Five', 'p3')).toBe(1);
  });
  it('a tie for the lowest: every tied creature enters, each under its owner', () => {
    const s = play({ p1: 'Test One', p2: 'Test OneB', p3: 'Test Five', p4: 'Test Trinket' }, { p1: { hand: ['Test Gambit', 'Test One', 'Test Trinket'] }, p2: { hand: ['Test OneB', 'Test Trinket'] }, p3: { hand: ['Test Five', 'Test Trinket'] }, p4: { hand: ['Test Trinket', 'Test Three'] } });
    expect(onField(s, 'Test One', 'p1').length).toBe(1);
    expect(onField(s, 'Test OneB', 'p2').length).toBe(1);
    expect(onField(s, 'Test Five', 'p3').length).toBe(0);
  });
  it('a noncreature card with a lower mana value does not stop the creatures: only creature cards are compared', () => {
    const s = play({ p1: 'Test Trinket', p2: 'Test Three', p3: 'Test Five', p4: 'Test Trinket' }, { p1: { hand: ['Test Gambit', 'Test Trinket', 'Test One'] }, p2: { hand: ['Test Three', 'Test One'] }, p3: { hand: ['Test Five', 'Test One'] }, p4: { hand: ['Test Trinket', 'Test One'] } });
    expect(onField(s, 'Test Three', 'p2').length).toBe(1);
    expect(onField(s, 'Test Five', 'p3').length).toBe(0);
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Trinket')).toBe(false);
  });
  it('no creature card revealed: nothing enters', () => {
    const s = play({ p1: 'Test Trinket', p2: 'Test Trinket', p3: 'Test Trinket', p4: 'Test Trinket' }, { p1: { hand: ['Test Gambit', 'Test Trinket', 'Test One'] }, p2: { hand: ['Test Trinket', 'Test One'] }, p3: { hand: ['Test Trinket', 'Test One'] }, p4: { hand: ['Test Trinket', 'Test One'] } });
    expect(s.zones.battlefield.length).toBe(0);
  });
  it('a player with no card in hand chooses nothing and the rest go on', () => {
    const s = play({ p1: 'Test Three', p2: 'Test One', p3: 'Test Five' }, { p1: { hand: ['Test Gambit', 'Test Three', 'Test Trinket'] }, p2: { hand: ['Test One', 'Test Trinket'] }, p3: { hand: ['Test Five', 'Test Trinket'] }, p4: { hand: [] } });
    expect(onField(s, 'Test One', 'p2').length).toBe(1);
    expect(inHand(s, 'Test Three', 'p1')).toBe(1);
  });
});
