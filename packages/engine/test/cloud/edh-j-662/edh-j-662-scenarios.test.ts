/**
 * Round edh-j-662: the reading "You may pay {0} rather than pay the power-up cost of the first power-up ability you activate during each of your turns." played through the
 * engine with synthetic cards (invented names, design 6.10), compiled by the game's default compiler.
 *
 *   CR 702.193a, 602.2b, 118.9, 601.2f  the first power-up ability of the turn costs nothing, the second pays its cost; only the controller's own turns; only power-up abilities
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../../src/index';
import { act, advanceTo, find, findAll, legal, scenario } from '../../m3/scenario';
import { card, full, settle } from '../cmd3/helpers';
import { resolveAll } from '../cmd3/helpers';

const SPIRIT = card('Test Spirit', 'Enchantment', 'When this enchantment enters, draw a card.\nYou may pay {0} rather than pay the power-up cost of the first power-up ability you activate during each of your turns.');
const BRUTE = card('Test Brute', 'Creature — Giant', 'Power-up — {2}{R}: Put a +1/+1 counter on this creature.', ['2', '2']);
const PING = card('Test Ping', 'Artifact', '{2}{R}: You gain 1 life.');
const DEFS = [SPIRIT, BRUTE, PING];

const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const abilities = (s: GameState, name: string, player: 'p1' | 'p2' = 'p1'): number =>
  legal(s, player, 'activate').filter((a) => a.object !== undefined && nameOf(s, a.object) === name).length;
const activateOf = (s: GameState, name: string, player: 'p1' | 'p2' = 'p1'): GameState =>
  resolveAll(settle(act(s, legal(s, player, 'activate').find((a) => a.object !== undefined && nameOf(s, a.object) === name)!.action)));

describe('CR 702.193a, 602.2b, 118.9: "You may pay {0} rather than pay the power-up cost of the first power-up ability you activate during each of your turns."', () => {
  it('the enchantment is fully automated', () => {
    expect(full(SPIRIT), JSON.stringify(SPIRIT.automation)).toBe(true);
  });
  it('the first power-up ability of the turn costs nothing with no mana at all; the second one needs its {2}{R}', () => {
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Spirit', 'Test Brute', 'Test Brute'] } });
    const [b1, b2] = findAll(s0, 'Test Brute', 'battlefield', 'p1') as [ObjectId, ObjectId];
    expect(abilities(s0, 'Test Brute')).toBeGreaterThan(0);
    const s1 = activateOf(s0, 'Test Brute');
    const counted = [b1, b2].map((b) => s1.objects[b]!.counters['+1/+1'] ?? 0).reduce((a, b) => a + b, 0);
    expect(counted).toBe(1);
    expect(abilities(s1, 'Test Brute')).toBe(0); // the second costs {2}{R} and there is no mana
  });
  it('negative: without the enchantment the power-up cost is paid as usual', () => {
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Brute'] } });
    expect(abilities(s0, 'Test Brute')).toBe(0);
  });
  it('negative: an ability that is not a power-up ability is not free', () => {
    const s0 = scenario([], { defs: DEFS, p1: { battlefield: ['Test Spirit', 'Test Ping'] } });
    expect(abilities(s0, 'Test Ping')).toBe(0);
  });
  it("negative: an opponent's power-up ability is not free (played on their own main phase, with and without mana)", () => {
    const mk = (lands: string[]): GameState => advanceTo(scenario(['Mountain'], { defs: DEFS, p1: { battlefield: ['Test Spirit'] }, p2: { battlefield: ['Test Brute', ...lands] } }), 2, 'main1');
    expect(abilities(mk([]), 'Test Brute', 'p2')).toBe(0);
    expect(abilities(mk(['Mountain', 'Mountain', 'Mountain']), 'Test Brute', 'p2')).toBe(1);
  });
});
