/**
 * edh-e-139 (Commander group E, round edh-e-139): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (from memory: unverified).
 *
 *   CR 603.10a, 603.4, 205.1b, 400.7   "When ~ dies, if ~ wasn't a Spirit, return ~ to the battlefield under your control. ~ is a Spirit in addition to ~'s other types." (Fang, Roku's Companion)
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../../src/index';
import { scenario, find } from '../../m3/scenario';
import { card, cast, full, resolveAll } from '../cmd3/helpers';
import { getChars } from '../../../src/rules/characteristics';

const obj = (id: ObjectId) => ({ kind: 'object' as const, id });
const onBf = (s: GameState, name: string, p = 'p1'): ObjectId => find(s, name, 'battlefield', p);
const gone = (s: GameState, name: string): boolean => s.zones.battlefield.every((id) => s.objects[id]!.defId !== name);
const SLAY = card('Test Slay', 'Instant', 'Destroy target creature.');

describe('CR 603.10a, 205.1b, 400.7: "When ~ dies, if ~ wasn\'t a Spirit, return ~ to the battlefield under your control. ~ is a Spirit in addition to ~\'s other types."', () => {
  const FANG = card('Test Fang', 'Legendary Creature — Dragon', "When ~ dies, if ~ wasn't a Spirit, return ~ to the battlefield under your control. ~ is a Spirit in addition to ~'s other types.", ['2', '2']);
  const SPIRITFANG = card('Test Ghost Fang', 'Creature — Spirit Dragon', "When ~ dies, if ~ wasn't a Spirit, return ~ to the battlefield under your control. ~ is a Spirit in addition to ~'s other types.", ['2', '2']);
  const game = (): GameState => scenario([], { defs: [FANG, SPIRITFANG, SLAY], p1: { battlefield: ['Test Fang', 'Test Ghost Fang'], hand: ['Test Slay', 'Test Slay'] } });
  it('is full', () => expect(full(FANG)).toBe(true));
  it('dies once: returns as a Spirit; dies again: stays dead', () => {
    let s = game();
    s = resolveAll(cast(s, 'Test Slay', { targets: [obj(onBf(s, 'Test Fang'))] }));
    expect(gone(s, 'Test Fang')).toBe(false);
    expect(getChars(s, onBf(s, 'Test Fang'))!.subtypes).toContain('Spirit');
    s = resolveAll(cast(s, 'Test Slay', { targets: [obj(onBf(s, 'Test Fang'))] }));
    expect(gone(s, 'Test Fang')).toBe(true);
  });
  it('last known information (CR 603.10a): a Spirit only because of another effect when it died does not return', () => {
    const ANTHEM = card('Test Haunt', 'Enchantment', 'Creatures you control are Spirits in addition to their other types.');
    let s = scenario([], { defs: [FANG, SLAY, ANTHEM], p1: { battlefield: ['Test Fang', 'Test Haunt'], hand: ['Test Slay'] } });
    s = resolveAll(cast(s, 'Test Slay', { targets: [obj(onBf(s, 'Test Fang'))] }));
    expect(gone(s, 'Test Fang')).toBe(true);
  });
  it('a creature that was already a Spirit does not return', () => {
    let s = game();
    s = resolveAll(cast(s, 'Test Slay', { targets: [obj(onBf(s, 'Test Ghost Fang'))] }));
    expect(gone(s, 'Test Ghost Fang')).toBe(true);
  });
});
