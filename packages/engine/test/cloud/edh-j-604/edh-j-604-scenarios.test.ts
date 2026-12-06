/**
 * Round edh-j-604 (code edhj604): the readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10). The dice
 * are the state's seeded generator; each test reads the result rolled from the game's log and checks what the rules do with THAT result. CR cites are from memory (unverified).
 *
 *   CR 706.2, 701.20a, 607.2, 603.2, 603.2h   "Whenever you roll a die, you may reveal the top card of your library. Do this only once each turn. Whenever you reveal a card with mana
 *                               value less than the result this way, you may exile it. If you do, you may play it this turn." (Priority Boarding)
 */
import { describe, expect, it } from 'vitest';
import { card, cast, full, resolveAll, scenario } from '../r3-cost/support';
import { legal } from '../../m3/scenario';
import type { GameState } from '../../../src/index';

const rolled = (s: GameState): number[] => s.log.flatMap((l) => { const m = /rolls a d\d+: (\d+)\./.exec(l.text); return m ? [Number(m[1])] : []; });
const SEEDS = Array.from({ length: 24 }, (_, i) => `b${i}`);

const BOARD = card('Test Boarding Pass', 'Enchantment', 'Whenever you roll a die, you may reveal the top card of your library. Do this only once each turn. Whenever you reveal a card with mana value less than the result this way, you may exile it. If you do, you may play it this turn.', '{0}');
const ROLL = card('Test Die Thrower', 'Sorcery', 'Roll a d6.');
const MID = card('Test Mid Card', 'Sorcery', '', '{3}');
const CHEAP = card('Test Cheap Card', 'Sorcery', '', '{1}');
const FILL = ['A', 'B', 'C'].map((c) => card(`Test Filler ${c}`, 'Sorcery', '', '{0}'));
const defs = [BOARD, ROLL, MID, CHEAP, ...FILL];
const start = (seed: string, lib: string[] = ['Test Mid Card', 'Test Cheap Card', 'Test Filler A', 'Test Filler B']): GameState =>
  scenario([], { seed, defs, p1: { hand: ['Test Die Thrower', 'Test Die Thrower'], battlefield: ['Test Boarding Pass'], library: lib } });
const inZone = (s: GameState, name: string, zone: 'library' | 'exile', p = 'p1'): boolean => s.zones[zone as 'exile'] !== undefined && (Array.isArray(s.zones[zone as 'exile']) ? (s.zones[zone as 'exile'] as string[]) : (s.zones[zone] as unknown as Record<string, string[]>)[p]!).some((id) => s.objects[id]?.defId === name);
const libTop = (s: GameState): string => s.objects[s.zones.library.p1![0]!]!.defId;

describe('CR 706.2, 607.2: Priority Boarding (the reveal this way is judged against the result of the roll that caused it)', () => {
  it('is full', () => { expect(full(BOARD)).toBe(true); });
  it('reveals the top card; a card with mana value below the result may be exiled and played, any other stays on top', () => {
    let below = false, notBelow = false;
    for (const seed of SEEDS) {
      const r = rolled(resolveAll(cast(start(seed), 'Test Die Thrower', { yes: [false] }), { yes: [false] }))[0]!;
      const s = resolveAll(cast(start(seed), 'Test Die Thrower', { yes: [true, true, true] }), { yes: [true, true, true] });
      if (3 < r) { below = true; expect(inZone(s, 'Test Mid Card', 'exile'), `${seed} roll ${r}`).toBe(true); expect(libTop(s), seed).toBe('Test Cheap Card'); }
      else { notBelow = true; expect(inZone(s, 'Test Mid Card', 'exile'), `${seed} roll ${r}`).toBe(false); expect(libTop(s), seed).toBe('Test Mid Card'); }
    }
    expect([below, notBelow]).toEqual([true, true]);
  });
  it('negative: declining the reveal reveals and exiles nothing', () => {
    for (const seed of SEEDS.slice(0, 8)) {
      const s = resolveAll(cast(start(seed), 'Test Die Thrower', { yes: [false] }), { yes: [false] });
      expect(libTop(s), seed).toBe('Test Mid Card');
      expect(inZone(s, 'Test Mid Card', 'exile'), seed).toBe(false);
    }
  });
  it('do this only once each turn: once the reveal was taken, a second roll the same turn reveals nothing; declining the first reveal leaves it available', () => {
    const reveals = (s: GameState): number => s.log.filter((l) => /reveals Test /.test(l.text)).length;
    for (const seed of SEEDS.slice(0, 8)) {
      const first = resolveAll(cast(start(seed), 'Test Die Thrower', { yes: [true] }), { yes: [true] });
      expect(reveals(first), seed).toBe(1);
      const second = resolveAll(cast(first, 'Test Die Thrower', { yes: [true] }), { yes: [true] });
      expect(rolled(second), seed).toHaveLength(2);
      expect(reveals(second), `${seed} the second roll`).toBe(1);
      const declined = resolveAll(cast(start(seed), 'Test Die Thrower', { yes: [false] }), { yes: [false] });
      expect(reveals(declined), seed).toBe(0);
      const again = resolveAll(cast(declined, 'Test Die Thrower', { yes: [true] }), { yes: [true] });
      expect(reveals(again), `${seed} declined first`).toBe(1);
    }
  });
  it('the exiled card may be played this turn (a free card is legal to cast from exile); the unexiled one is not castable from the library', () => {
    const lib = ['Test Filler A', 'Test Filler B', 'Test Filler C'];
    for (const seed of SEEDS.slice(0, 6)) {
      const s = resolveAll(cast(start(seed, lib), 'Test Die Thrower', { yes: [true, true, true] }), { yes: [true, true, true] });
      const exiled = s.zones.exile.find((id) => s.objects[id]!.defId === 'Test Filler A');
      expect(exiled, seed).toBeDefined();
      expect(legal(s, 'p1', 'cast').some((a) => a.object === exiled), seed).toBe(true);
      const b = s.zones.library.p1!.find((id) => s.objects[id]!.defId === 'Test Filler B')!;
      expect(legal(s, 'p1', 'cast').some((a) => a.object === b), seed).toBe(false);
    }
  });
});
