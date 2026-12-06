/**
 * CR 701.9c: a discarded card that a replacement puts into a hidden zone without revealing it (Library of Leng: on top of the library) has undefined characteristics, so a
 * "discards a land card" / "a creature card" / "a noncreature, nonland card" trigger (Waste Not) does not see it; "discards a card" (Megrim) still triggers. Into the
 * graveyard, or into exile by madness (face up, CR 702.35a), the types are seen as usual.
 */
import { describe, expect, it } from 'vitest';
import { act, card, cast, find, resolveAll, scenario } from '../cloud/r3-cost/support';

const VAULT = card('Test Lore Vault', 'Artifact', 'If an effect causes you to discard a card, discard it, but you may put it on top of your library instead of into your graveyard.');
const SHRED = card('Test Shred', 'Sorcery', 'Target player discards a card.');
const WATCH = card('Test Waste Watch', 'Enchantment', 'Whenever an opponent discards a creature card, you gain 1 life.\nWhenever an opponent discards a land card, you gain 2 life.\nWhenever an opponent discards a noncreature, nonland card, you gain 4 life.');
const GRIM = card('Test Grim Watch', 'Enchantment', 'Whenever an opponent discards a card, you gain 8 life.');
const BEAR = card('Test Bear', 'Creature — Bear', '', '{1}{G}', ['2', '2']);
const NOTE = card('Test Spare Note', 'Sorcery', 'You gain 1 life.');
const TEMPER = card('Test Madness Spark', 'Instant', 'Test Madness Spark deals 3 damage to any target.\nMadness {R}', '{2}{R}');
const IFBEAR = card('Test If Watch', 'Enchantment', "Whenever a player discards a card, if it's a creature card, you gain 3 life.");
const defs = [VAULT, SHRED, WATCH, GRIM, BEAR, NOTE, TEMPER, IFBEAR];
const tgt = { targets: [[{ kind: 'player' as const, id: 'p1' }]] };
const lifeOf = (s: { players: { id: string; life: number }[] }, p: string): number => s.players.find((x) => x.id === p)!.life;

describe('CR 701.9c: a discard put into a hidden zone without being revealed has no characteristics for discard triggers', () => {
  for (const [name, gain] of [['Plains', 2], ['Test Bear', 1], ['Test Spare Note', 4]] as const) {
    it(`${name} put on top of the library: only "discards a card" triggers`, () => {
      const s0 = scenario([], { p1: { battlefield: ['Test Lore Vault'], hand: ['Test Shred', name] }, p2: { battlefield: ['Test Waste Watch', 'Test Grim Watch'] }, defs });
      const id = find(s0, name, 'hand', 'p1');
      const s = resolveAll(cast(s0, 'Test Shred', tgt), { yes: [true], objects: [[id]] });
      expect(s.objects[s.zones.library.p1![0]!]!.defId).toBe(name);
      expect(lifeOf(s, 'p2')).toBe(28); // Grim Watch only
    });
    it(`${name} into the graveyard: its type is seen`, () => {
      const s0 = scenario([], { p1: { battlefield: ['Test Lore Vault'], hand: ['Test Shred', name] }, p2: { battlefield: ['Test Waste Watch', 'Test Grim Watch'] }, defs });
      const id = find(s0, name, 'hand', 'p1');
      const s = resolveAll(cast(s0, 'Test Shred', tgt), { yes: [false], objects: [[id]] });
      expect(lifeOf(s, 'p2')).toBe(28 + gain);
    });
  }
  it('an intervening "if" that checks the hidden card is false; into the graveyard it is true', () => {
    for (const [yes, gain] of [[true, 0], [false, 3]] as const) {
      const s0 = scenario([], { p1: { battlefield: ['Test Lore Vault'], hand: ['Test Shred', 'Test Bear'] }, p2: { battlefield: ['Test If Watch'] }, defs });
      const id = find(s0, 'Test Bear', 'hand', 'p1');
      const s = resolveAll(cast(s0, 'Test Shred', tgt), { yes: [yes], objects: [[id]] });
      expect(lifeOf(s, 'p2')).toBe(20 + gain);
    }
  });
  it('a madness card exiled face up instead (CR 702.35a): it is revealed, its type is seen', () => {
    const s0 = scenario([], { p1: { hand: ['Test Shred', 'Test Madness Spark'] }, p2: { battlefield: ['Test Waste Watch', 'Test Grim Watch'] }, defs });
    const id = find(s0, 'Test Madness Spark', 'hand', 'p1');
    const s = resolveAll(cast(s0, 'Test Shred', tgt), { yes: [false, false], objects: [[id]] });
    expect(s.zones.hand.p1!.length).toBe(0);
    expect(lifeOf(s, 'p2')).toBe(32); // Grim Watch 8 + noncreature, nonland 4
  });
});
void act;
