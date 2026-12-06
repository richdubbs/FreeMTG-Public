/**
 * edh-m-5: the symbol {H} in "Whenever you cast a spell with {H} in its mana cost, ..." played through the engine with synthetic cards compiled by the
 * default compiler. CR 107.4, 202.1, 603.2 (cited from memory, unverified): {H} stands for any Phyrexian mana symbol (Scryfall ruling 2011-06-01), so a spell whose printed cost has one triggers it.
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type PlayerId, type ObjectId } from '../../../src/index';
import { act as mact, answer as manswer, mpScenario, pass as mpass } from '../../m12/rules/helpers';
import { card, full } from '../cmd3/helpers';

const inHand = (s: GameState, name: string, p: PlayerId = 'p1'): ObjectId => (s.zones.hand[p] ?? []).find((id) => s.objects[id]!.defId === name)!;
const EXTRACTOR = card('Test Rage Gem', 'Artifact', 'Whenever you cast a spell with {H} in its mana cost, this artifact deals damage equal to that spell\'s mana value to any target.');
const SPELL = card('Test Plain Spell', 'Sorcery', 'You gain 1 life.');
const PHY = card('Test Phyrexian Spell', 'Sorcery', 'You gain 1 life.', undefined, '{R/P}{R/P}');
const HPHY = card('Test Hybrid Phyrexian Spell', 'Sorcery', 'You gain 1 life.', undefined, '{W/U/P}');
const game = (): GameState => mpScenario({ defs: [EXTRACTOR, SPELL, PHY, HPHY], zones: { p1: { hand: ['Test Plain Spell', 'Test Phyrexian Spell', 'Test Hybrid Phyrexian Spell'], battlefield: ['Test Rage Gem'] } } });

describe('CR 107.4, 202.1, 603.2: whenever you cast a spell with {H} in its mana cost', () => {
  it('compiles full with a cast trigger on manaCostHasPhyrexian and damage equal to the spell\'s mana value', () => {
    expect(full(EXTRACTOR)).toBe(true);
    const j = JSON.stringify(EXTRACTOR.faces[0]!.abilities);
    expect(j).toContain('"manaCostHasPhyrexian":true');
    expect(j).toContain('"stat":"manaValue"');
  });
  // the cast, the trigger's target (the opponent) and the resolution of the whole stack
  const play = (name: string): GameState => {
    const s0 = game();
    let s = mact(s0, { type: 'cast', player: 'p1', card: inHand(s0, name) });
    for (let i = 0; i < 60 && s.pending && !s.result; i++) {
      const p = s.pending as unknown as { kind: string; objects?: ObjectId[]; min?: number };
      if (p.kind === 'chooseTargets') s = manswer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as never);
      else if (p.kind === 'payCost') s = manswer(s, { kind: 'payCost', auto: true } as never);
      else if (p.kind === 'priority') { if (s.zones.stack.length === 0) break; s = mpass(s); }
      else throw new Error(`unexpected ${p.kind}`);
    }
    return s;
  };
  it('a spell with a {R/P} in its cost triggers it: the opponent takes damage equal to the spell\'s mana value (2)', () => {
    const s = play('Test Phyrexian Spell');
    expect(s.players[1]!.life).toBe(game().players[1]!.life - 2);
  });
  it('a spell with a hybrid Phyrexian {W/U/P} is a Phyrexian symbol too: damage equal to its mana value (1)', () => {
    const s = play('Test Hybrid Phyrexian Spell');
    expect(s.players[1]!.life).toBe(game().players[1]!.life - 1);
  });
  it('negative: a spell with no Phyrexian symbol puts no trigger on the stack and nobody takes damage', () => {
    const s0 = game();
    const s1 = mact(s0, { type: 'cast', player: 'p1', card: inHand(s0, 'Test Plain Spell') });
    expect(s1.zones.stack.length).toBe(1); // the spell alone
    expect(s1.players[1]!.life).toBe(s0.players[1]!.life);
  });
});
