/**
 * edh-j-170 (Commander effort, worker J170): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10).
 * Each test is named after the rule it checks, with its negative case. CR cites from memory, unverified.
 *
 *   CR 701.25a, 400.7, 305.1, 601.3, 118.9, 202.3   "You may play lands and cast spells from among cards in your graveyard you've surveilled this turn. If you cast a spell this way,
 *                                                  you pay life equal to its mana value rather than paying its mana cost." (Eye of Duskmantle)
 */
import { describe, expect, it } from 'vitest';
import { legalActions, type GameState, type ObjectId } from '../../../src/index';
import { act, find, scenario } from '../../m5/helpers';
import { answer } from '../../m3/scenario';
import { drive, resolveAll } from '../../m5/cr-examples/helpers';
import { synthetic } from '../../m6/costs/support';

const PT = { power: '2', toughness: '2' };
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const EYE = synthetic('Test Watcher', 'Creature — Eye', '{1}', "You may play lands and cast spells from among cards in your graveyard you've surveilled this turn. If you cast a spell this way, you pay life equal to its mana value rather than paying its mana cost.", PT);
const SURVEIL = synthetic('Test Peek', 'Sorcery', '{0}', 'Surveil 2.');
const MILL = synthetic('Test Grind', 'Sorcery', '{0}', 'Mill two cards.');
const BEAR = synthetic('Test Bear', 'Creature — Bear', '{2}', '', PT);
const OGRE = synthetic('Test Ogre', 'Creature — Ogre', '{3}{R}', '', { power: '4', toughness: '4' });
const BOLT = synthetic('Test Bolt', 'Instant', '{R}', 'Test Bolt deals 3 damage to any target.');
const XBOT = synthetic('Test Xbot', 'Artifact Creature — Construct', '{X}{R}', '', PT);
const BIG = synthetic('Test Colossus', 'Creature — Giant', '{8}{R}{R}', '', { power: '9', toughness: '9' });
const DEFS = [EYE, SURVEIL, MILL, BEAR, OGRE, BOLT, XBOT, BIG];
const yardPlays = (s: GameState): string[] =>
  legalActions(s, 'p1').filter((a) => (a.kind === 'cast' || a.kind === 'playLand') && s.objects[a.object!]?.zone === 'graveyard').map((a) => `${a.kind}:${nameOf(s, a.object!)}`).sort();
const start = (hand: string[], library: string[]): GameState => scenario(['Forest'], { p1: { library, battlefield: ['Test Watcher'], hand, graveyard: ['Test Bear'] }, defs: DEFS });
const chooseAll = (s: GameState, pick: (name: string) => boolean): GameState => {
  const d = s.pending!;
  expect(d.kind).toBe('chooseObjects');
  const opts = (d as unknown as { options: ObjectId[] }).options;
  return answer(s, { kind: 'chooseObjects', ids: opts.filter((id) => pick(nameOf(s, id))) });
};

/** Cast the Peek (surveil 2), choose the cards (by name) to put into the graveyard and let it finish. */
const peek = (s: GameState, pick: (name: string) => boolean): GameState => {
  let t = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Peek', 'hand', 'p1') }));
  t = resolveAll(t); // stops at the surveil choice
  t = chooseAll(t, pick);
  return resolveAll(drive(t));
};

describe('edh-j-170: the reading is automated', () => {
  it('the synthetic watcher compiles without a manual ability', () => {
    expect(EYE.faces[0]!.abilities.filter((a) => a.kind === 'manual')).toEqual([]);
  });
});

describe('CR 701.25a, 400.7, 305.1, 601.3, 118.9: cards you surveilled this turn, played for life', () => {
  it('offers the cards a surveil put into the graveyard this turn (a land to play, a spell to cast), not a card already there', () => {
    let s = start(['Test Peek'], ['Forest', 'Test Ogre', 'Test Bear', 'Forest']);
    expect(yardPlays(s)).toEqual([]); // the Bear has been there since before the turn
    s = peek(s, () => true);
    expect(yardPlays(s)).toEqual(['cast:Test Ogre', 'playLand:Forest']);
  });
  it('a card left on top of the library is not offered', () => {
    let s = start(['Test Peek'], ['Forest', 'Test Ogre', 'Test Bear', 'Forest']);
    s = peek(s, (n) => n === 'Test Ogre');
    expect(yardPlays(s)).toEqual(['cast:Test Ogre']);
  });
  it('negative: a mill (not a surveil) puts cards into the graveyard that are not offered', () => {
    let s = start(['Test Grind'], ['Forest', 'Test Ogre', 'Test Bear']);
    s = resolveAll(drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Grind', 'hand', 'p1') })));
    expect(yardPlays(s)).toEqual([]);
  });
  it('casting a surveilled spell costs life equal to its mana value instead of its mana cost', () => {
    let s = start(['Test Peek'], ['Test Ogre', 'Test Bear', 'Forest']);
    s = peek(s, () => true);
    const life = s.players.find((p) => p.id === 'p1')!.life;
    const ogre = find(s, 'Test Ogre', 'graveyard', 'p1');
    const tapped = s.zones.battlefield.filter((id) => s.objects[id]!.tapped).length;
    s = resolveAll(drive(act(s, { type: 'cast', player: 'p1', card: ogre })));
    expect(s.zones.battlefield.some((id) => nameOf(s, id) === 'Test Ogre')).toBe(true);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(life - 4); // mana value 4 ({3}{R}), no mana paid
    expect(s.zones.battlefield.filter((id) => s.objects[id]!.tapped).length).toBe(tapped);
  });
  it('playing a surveilled land puts it onto the battlefield', () => {
    let s = start(['Test Peek'], ['Forest', 'Test Bear', 'Forest']);
    s = peek(s, () => true);
    const forests = s.zones.battlefield.filter((id) => nameOf(s, id) === 'Forest').length;
    s = act(s, { type: 'playLand', player: 'p1', card: find(s, 'Forest', 'graveyard', 'p1') });
    expect(s.zones.battlefield.filter((id) => nameOf(s, id) === 'Forest').length).toBe(forests + 1);
    expect(yardPlays(s).filter((x) => x.startsWith('playLand'))).toEqual([]); // the one land play of the turn is spent
  });
  it('negative: with the land drop already used, a surveilled land is not offered (the spell still is)', () => {
    let s = start(['Test Peek', 'Forest'], ['Forest', 'Test Ogre', 'Test Bear']);
    s = act(s, { type: 'playLand', player: 'p1', card: find(s, 'Forest', 'hand', 'p1') });
    s = peek(s, () => true);
    expect(yardPlays(s)).toEqual(['cast:Test Ogre']);
  });
  it('negative: a spell whose mana value is more than your life cannot be cast this way', () => {
    let s = start(['Test Peek'], ['Test Colossus', 'Test Ogre', 'Test Bear']);
    s = peek(s, () => true);
    const life = s.players.find((p) => p.id === 'p1')!.life;
    expect(life).toBeGreaterThan(0);
    s = { ...s, players: s.players.map((p) => (p.id === 'p1' ? { ...p, life: 5 } : p)) } as GameState;
    expect(yardPlays(s)).toEqual(['cast:Test Ogre']); // mana value 10 > 5 life; mana value 4 is fine
  });
  it('an X spell is cast for life with X = 0 (CR 107.3b): 1 life for {X}{R}', () => {
    let s = start(['Test Peek'], ['Test Xbot', 'Test Bear', 'Forest']);
    s = peek(s, () => true);
    const life = s.players.find((p) => p.id === 'p1')!.life;
    s = resolveAll(drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Xbot', 'graveyard', 'p1') })));
    expect(s.zones.battlefield.some((id) => nameOf(s, id) === 'Test Xbot')).toBe(true);
    expect(s.players.find((p) => p.id === 'p1')!.life).toBe(life - 1);
  });
});
