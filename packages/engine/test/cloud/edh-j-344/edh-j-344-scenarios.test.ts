/**
 * edh-j-344 (Commander replacement worker): the round's readings played through applyAction with synthetic cards (invented names, design 6.10).
 * CR cites from memory, unverified.
 *
 *   CR 603.7, 603.10a, 110.2, 400.7   "Each creature has "When this creature dies, choose target opponent. That player puts this card from its owner's graveyard onto the battlefield under
 *                                      their control at the beginning of the next end step."" (Endless Whispers)
 */
import { describe, expect, it } from 'vitest';
import { automated, card, cast, p2, passTo, scenario } from '../edh-next-73/support';
import type { GameState, ObjectId } from '../../../src/index';

const WHISPERS = card('Test Whisper Shrine', 'Enchantment', 'Each creature has "When this creature dies, choose target opponent. That player puts this card from its owner\'s graveyard onto the battlefield under their control at the beginning of the next end step."');
const BEAR = card('Test Grey Bear', 'Creature — Bear', '', ['2', '2']);
const DOOM = card('Test Quick Doom', 'Instant', 'Destroy target creature.', undefined, '{0}');
const DEFS = [WHISPERS, BEAR, DOOM];
const idOf = (s: GameState, name: string, zone: 'battlefield' | 'graveyard'): ObjectId | undefined =>
  (zone === 'battlefield' ? s.zones.battlefield : [...s.zones.graveyard.p1!, ...s.zones.graveyard.p2!]).find((id) => s.objects[id]!.defId === name);

describe('CR 603.7, 110.2: "Each creature has \'When this creature dies, choose target opponent. That player puts this card ... under their control at the beginning of the next end step.\'"', () => {
  it('is automated', () => { expect(automated(WHISPERS)).toBe(true); });
  it('a creature that dies comes back at the next end step under the chosen opponent\'s control', () => {
    let s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Whisper Shrine', 'Test Grey Bear'], hand: ['Test Quick Doom'] } });
    const bear = idOf(s, 'Test Grey Bear', 'battlefield')!;
    s = cast(s, 'Test Quick Doom', { targets: [[{ kind: 'object', id: bear }], [p2]] });
    expect(idOf(s, 'Test Grey Bear', 'graveyard')).toBeDefined();
    s = passTo(s, (g) => idOf(g, 'Test Grey Bear', 'battlefield') !== undefined);
    const back = idOf(s, 'Test Grey Bear', 'battlefield')!;
    expect(s.objects[back]!.controller).toBe('p2');
    expect(s.objects[back]!.owner).toBe('p1');
    expect(s.turn.step).toBe('end');
  });
  it('negative: it does not return before the end step', () => {
    let s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Whisper Shrine', 'Test Grey Bear'], hand: ['Test Quick Doom'] } });
    const bear = idOf(s, 'Test Grey Bear', 'battlefield')!;
    s = cast(s, 'Test Quick Doom', { targets: [[{ kind: 'object', id: bear }], [p2]] });
    expect(idOf(s, 'Test Grey Bear', 'battlefield')).toBeUndefined();
  });
  it('negative: without the enchantment a dying creature stays in the graveyard', () => {
    let s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Grey Bear'], hand: ['Test Quick Doom'] } });
    const bear = idOf(s, 'Test Grey Bear', 'battlefield')!;
    s = cast(s, 'Test Quick Doom', { targets: [[{ kind: 'object', id: bear }]] });
    s = passTo(s, (g) => g.turn.step === 'end');
    expect(idOf(s, 'Test Grey Bear', 'battlefield')).toBeUndefined();
    expect(idOf(s, 'Test Grey Bear', 'graveyard')).toBeDefined();
  });
});
