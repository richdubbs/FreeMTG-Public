/**
 * Commander group F, part 18, round edh-h-38 (2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default
 * compiler (invented names, the cards' wordings, design 6.10), each with its negative cases. CR cites from memory (unverified).
 *
 *   CR 702.33a, 118.8, 614.12, 608.2h   "Kicker--{2}{B}, Discard a creature card. If this creature was kicked, it enters with flying and with X +1/+1 counters on it, where X is the discarded card's mana value."  (Dralnu's Pet)
 */
import { describe, expect, it } from 'vitest';
import { charsOfObject, hasKeyword } from '../../../src/rules/characteristics';
import type { GameState, ObjectId } from '../../../src/index';
import { card, cast, find, full, resolveAll, scenario } from '../r3-cost/support';

const PET = card('Test Pet', 'Creature — Beast', "Kicker--{0}, Discard a creature card.\nIf this creature was kicked, it enters with flying and with X +1/+1 counters on it, where X is the discarded card's mana value.", '{0}', ['1', '1']);
const BIG = card('Test Big', 'Creature — Giant', '', '{3}{G}', ['4', '4']);
const SMALL = card('Test Small', 'Creature — Elf', '', '{1}', ['1', '1']);
const SPELL = card('Test Charm', 'Sorcery', '', '{2}');
const defs = [PET, BIG, SMALL, SPELL];
const flying = (s: GameState, id: ObjectId): boolean => hasKeyword(charsOfObject(s, s.objects[id]!), 'flying');

describe('CR 702.33a, 614.12, 608.2h: "If this creature was kicked, it enters with flying and with X +1/+1 counters on it, where X is the discarded card\'s mana value."', () => {
  it('is automated', () => expect(full(PET)).toBe(true));
  it('kicked by discarding a four-mana-value creature card: it enters with four +1/+1 counters and flying', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Pet', 'Test Big'] }, p2: {} });
    const s = resolveAll(cast(s0, 'Test Pet', { yes: [true], objects: [[find(s0, 'Test Big', 'hand', 'p1')]] }));
    const pet = find(s, 'Test Pet', 'battlefield', 'p1');
    expect(s.objects[pet]!.counters['+1/+1']).toBe(4);
    expect(flying(s, pet)).toBe(true);
    expect(s.zones.graveyard.p1!.some((id) => s.objects[id]!.defId === 'Test Big')).toBe(true);
  });
  it('the count is the mana value of the card discarded: a one-mana creature card gives one counter', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Pet', 'Test Big', 'Test Small'] }, p2: {} });
    const s = resolveAll(cast(s0, 'Test Pet', { yes: [true], objects: [[find(s0, 'Test Small', 'hand', 'p1')]] }));
    expect(s.objects[find(s, 'Test Pet', 'battlefield', 'p1')]!.counters['+1/+1']).toBe(1);
  });
  it('the negative case: not kicked, no counters and no flying, and nothing is discarded', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Pet', 'Test Big'] }, p2: {} });
    const s = resolveAll(cast(s0, 'Test Pet', { yes: [false] }));
    const pet = find(s, 'Test Pet', 'battlefield', 'p1');
    expect(s.objects[pet]!.counters['+1/+1'] ?? 0).toBe(0);
    expect(flying(s, pet)).toBe(false);
    expect(s.zones.hand.p1!.some((id) => s.objects[id]!.defId === 'Test Big')).toBe(true);
  });
});
