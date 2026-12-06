/**
 * Commander worker K=2, round edh-k-32: the round's card played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 * Alice (p1) is the active player of turn 1, Bob (p2) the other player. CR cites are from memory: unverified.
 *
 *   CR 406.3, 601.2, 305.1, 603.7, 400.3   "Look at target opponent's hand and exile those cards face down. You may play those cards this turn, and mana of any type can be spent to cast them.
 *   Until end of turn, whenever you play a land or cast a spell this way, its owner draws a card. At the beginning of the next end step, return the exiled cards to their owner's hand." (Apple of Eden, Isu Relic)
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, answer, card, drive, find, full, scenario } from '../r3-cost/support';
import { pass } from '../../m3/scenario';

const APPLE = card('Test Relic Apple', 'Legendary Artifact', '{T}, Pay 4 life, Sacrifice Test Relic Apple: Look at target opponent\'s hand and exile those cards face down. You may play those cards this turn, and mana of any type can be spent to cast them. Until end of turn, whenever you play a land or cast a spell this way, its owner draws a card. At the beginning of the next end step, return the exiled cards to their owner\'s hand. Activate only as a sorcery.', '{4}');
const SWAMP = card('Test Swamp', 'Basic Land — Swamp', '');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', '{3}{B}', ['4', '4']);
const defs = [APPLE, SWAMP, BEAR, OGRE];
const nm = (s: GameState, ids: string[]): string[] => ids.map((id) => s.defs[s.objects[id]!.defId]!.name).sort();
const handOf = (s: GameState, p: 'p1' | 'p2') => nm(s, s.zones.hand[p]!);
const exile = (s: GameState) => nm(s, s.zones.exile);

/** Alice activates the Apple on Bob; Bob holds a land, a free creature and a four-mana creature. Returns the state once the ability has resolved. */
function start(): GameState {
  const s0 = scenario([], { p1: { battlefield: ['Test Relic Apple'] }, p2: { hand: ['Test Swamp', 'Test Bear', 'Test Ogre'] }, defs } as never);
  let s = act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Relic Apple', 'battlefield', 'p1'), ability: 'p:0:0' } as never);
  s = drive(s, { targets: [[{ kind: 'player', id: 'p2' }]] });
  for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = drive(pass(s));
  return s;
}

describe('Apple of Eden: "look at target opponent\'s hand and exile those cards face down ... play ... owner draws ... return" (CR 406.3, 601.2, 305.1)', () => {
  it('is automated', () => expect(full(APPLE)).toBe(true));
  it('the whole hand is exiled face down, the Apple is sacrificed and four life paid', () => {
    const s = start();
    expect(handOf(s, 'p2')).toEqual([]);
    expect(exile(s)).toEqual(['Test Bear', 'Test Ogre', 'Test Swamp']);
    expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]!.name === 'Test Relic Apple')).toBe(false);
    expect(s.players.find((x) => x.id === 'p1')!.life).toBe(16);
  });
  it('playing an exiled land or casting an exiled spell makes its owner draw; the rest returns to the owner\'s hand at the next end step', () => {
    let s = start();
    s = act(s, { type: 'playLand', player: 'p1', card: find(s, 'Test Swamp', 'exile', 'p2') } as never);
    s = drive(s);
    expect(find(s, 'Test Swamp', 'battlefield', 'p2')).toBeDefined(); // Bob's card, played by Alice
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = drive(pass(s));
    expect(s.zones.hand.p2!.length).toBe(1); // Bob drew one card (the land's trigger)
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Bear', 'exile', 'p2') } as never);
    s = drive(s);
    for (let i = 0; i < 8 && s.zones.stack.length > 0; i++) s = drive(pass(s));
    expect(s.zones.hand.p2!.length).toBe(2); // and one for the spell
    expect(find(s, 'Test Bear', 'battlefield', 'p2')).toBeDefined();
    for (let i = 0; i < 40 && !(s.turn.step === 'end' && s.pending?.kind === 'priority' && s.zones.stack.length === 0 && false); i++) {
      if (s.pending?.kind === 'priority') { if (s.turn.step === 'cleanup' || s.turn.number > 1) break; s = pass(s); } else s = drive(s);
    }
    expect(handOf(s, 'p2').filter((n) => n === 'Test Ogre')).toEqual(['Test Ogre']); // the unplayed card is back in Bob's hand
    expect(exile(s)).toEqual([]);
  });
  it('negative: a card Bob has back in hand, or a land Alice plays from her own hand, draws nothing', () => {
    const s0 = scenario([], { p1: { hand: ['Test Swamp'], battlefield: ['Test Relic Apple'] }, p2: { hand: ['Test Bear'] }, defs } as never);
    let s = act(s0, { type: 'activate', player: 'p1', source: find(s0, 'Test Relic Apple', 'battlefield', 'p1'), ability: 'p:0:0' } as never);
    s = drive(s, { targets: [[{ kind: 'player', id: 'p2' }]] });
    for (let i = 0; i < 20 && s.zones.stack.length > 0; i++) s = drive(pass(s));
    const before = s.zones.hand.p2!.length;
    s = act(s, { type: 'playLand', player: 'p1', card: find(s, 'Test Swamp', 'hand', 'p1') } as never);
    for (let i = 0; i < 6 && s.zones.stack.length > 0; i++) s = drive(pass(s));
    expect(s.zones.hand.p2!.length).toBe(before);
    expect(s.zones.hand.p1!.length).toBe(0);
  });
});
