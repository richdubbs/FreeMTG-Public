/**
 * edh-j-312 scenarios (Commander lane edh-j): each new reading played through the engine with synthetic cards (invented names, design 6.10), with its negative case.
 * Rules (Comprehensive Rules 2026-09-25; cites from memory unless the record says otherwise):
 *   CR 700.3, 608.2d, 608.2g, 601.2a, 305.1, 118.9   "Exile the top five cards of your library. An opponent separates those cards into two piles. You may play lands and cast spells from one of those piles. If you cast a spell this way, you cast it without paying its mana cost." (Brilliant Ultimatum)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, card, find, full, lifeOf, scenario } from '../r3-cost/support';
import { answer, findAll, pass } from '../../m3/scenario';

const PLAINS = (n: number): string[] => Array(n).fill('Plains') as string[];

// ---- piles: play lands and cast spells from one of them ---------------------------------------------------------------------------------------------
type Decision = NonNullable<GameState['pending']>;
function castAndDrive(s0: GameState, name: string, reply: (d: Decision, s: GameState) => unknown): { s: GameState; seen: string[] } {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
  const seen: string[] = [];
  for (let g = 0; g < 80; g++) {
    const d = s.pending;
    if (d === null) break;
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); }
    else { seen.push(`${d.player}:${d.kind}`); s = answer(s, reply(d, s) as never); }
  }
  return { s, seen };
}

describe('CR 700.3, 608.2g, 305.1, 118.9: an opponent separates the exiled cards, you play lands and cast spells from one pile, the spells free (Brilliant Ultimatum)', () => {
  const RITE = card('Test Pile Rite', 'Sorcery', 'Exile the top five cards of your library. An opponent separates those cards into two piles. You may play lands and cast spells from one of those piles. If you cast a spell this way, you cast it without paying its mana cost.', '{1}');
  const GAIN = card('Test Costly Gain', 'Sorcery', 'You gain 3 life.', '{5}');
  const BEAR = card('Test Pile Bear', 'Creature — Bear', '', '{4}', ['2', '2']);
  const DEFS = [RITE, GAIN, BEAR];
  const board = () => scenario([], { defs: DEFS, p1: { battlefield: ['Plains'], hand: ['Test Pile Rite'], library: ['Test Costly Gain', 'Plains', 'Test Pile Bear', 'Plains', 'Test Pile Bear', 'Plains'] }, p2: {} });
  const reply = (pile: string, may = true) => (d: Decision): unknown => {
    if (d.kind === 'chooseObjects') return { kind: 'chooseObjects', ids: d.player === 'p2' ? [(d as { options: string[] }).options[0]!] : (d as { options: string[] }).options };
    if (d.kind === 'chooseOption') return { kind: 'chooseOption', ids: /pile/i.test(d.prompt) ? [pile] : may ? [(d as { options: { id: string }[] }).options[0]!.id] : [] };
    if (d.kind === 'yesNo') return { kind: 'yesNo', yes: may };
    return { kind: d.kind, ids: (d as { options?: { id: string }[] }).options?.map((o) => o.id) ?? [] };
  };
  it('is automated', () => { expect(full(RITE)).toBe(true); });
  it('the five top cards are exiled, split in two piles by the opponent, and you decide which one to play from', () => {
    const s0 = board();
    const before = s0.zones.library.p1!.length;
    const { s, seen } = castAndDrive(s0, 'Test Pile Rite', reply('pile1'));
    expect(seen[0]).toBe('p2:chooseObjects'); // the opponent separates
    expect(seen).toContain('p1:chooseOption'); // you choose a pile
    expect(s.zones.library.p1!.length).toBe(before - 5); // only five cards left the library
    expect(lifeOf(s)).toBe(23); // the five-mana sorcery of the first pile was cast without paying its mana cost
    expect(s.zones.exile.filter((id) => s.objects[id]!.owner === 'p1')).toHaveLength(4); // the other pile stays in exile
  });
  it('CR 305.1, 118.9: from the other pile the land is played (one land drop) and the creature spells are cast free; the first pile stays in exile', () => {
    const { s } = castAndDrive(board(), 'Test Pile Rite', reply('pile2'));
    expect(findAll(s, 'Plains', 'battlefield', 'p1')).toHaveLength(2); // your own and one played from the pile (the second land is beyond the land drop)
    expect(findAll(s, 'Test Pile Bear', 'battlefield', 'p1')).toHaveLength(2); // both creature spells cast free
    expect(lifeOf(s)).toBe(20); // the first pile was not played from
    expect(s.zones.exile.filter((id) => s.objects[id]!.owner === 'p1' && s.defs[s.objects[id]!.defId]!.name === 'Test Costly Gain')).toHaveLength(1);
  });
  it('negative: declining every card of the chosen pile plays nothing and leaves all five cards in exile', () => {
    const { s } = castAndDrive(board(), 'Test Pile Rite', reply('pile1', false));
    expect(lifeOf(s)).toBe(20); // the sorcery of the chosen pile was not cast
    expect(s.zones.exile.filter((id) => s.objects[id]!.owner === 'p1')).toHaveLength(5);
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p1')).toHaveLength(1);
  });
});
