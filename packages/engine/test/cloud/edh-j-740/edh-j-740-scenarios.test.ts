/**
 * Round edh-j-740 (Commander replacement worker; code edhj740): the round's readings played through the engine with synthetic cards (invented names, design 6.10),
 * compiled by the game's default compiler. CR cites from memory, unverified.
 *
 *   CR 205.3, 302.1   the old type line "Summon <creature type>" (before Sixth Edition) is a creature of that type
 *   CR 603.6a         "comes into play" is "enters" (parser/front/text.ts#OLD_WORDING)
 *   CR 122.1, 602.2   a cost that sacrifices +1/+1 counters removes them from the permanent
 *   CR 603.7, 602.5d  "at end of turn" is a delayed trigger at the next end step; "Play this ability as a sorcery." is "Activate only as a sorcery."
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { parseTypeLine } from '../../../src/cards/faces';
import { activations, advanceTo, card, cast, drive, find, full, resolveAll, scenario } from '../r3-cost/support';
import { act } from '../../m3/scenario';

const TEXT = 'When Test Old Wyrm comes into play, put seven +1/+1 counters on it.\n{R}{R}{R}, Sacrifice two +1/+1 counters: Put three +1/+1 counters on Test Old Wyrm at end of turn. Play this ability as a sorcery.';
const WYRM = card('Test Old Wyrm', 'Summon Dragon', TEXT, '{0}', ['1', '1'], ['R']);
const ZERO = card('Test Zero Wyrm', 'Summon Dragon', TEXT.replaceAll('Test Old Wyrm', 'Test Zero Wyrm'), '{0}', ['0', '0'], ['R']); // the printed 0/0: it dies before its trigger resolves (CR 704.5f)
const counters = (s: GameState, name: string): number => s.objects[find(s, name, 'battlefield', 'p1')]!.counters['+1/+1'] ?? 0;
const MOUNTAINS = ['Mountain', 'Mountain', 'Mountain'];

describe('CR 205.3, 302.1: the old type line "Summon <type>"', () => {
  it('reads as a creature of that type; "Summon Legend" is a legendary creature', () => {
    expect(parseTypeLine('Summon Dragon')).toEqual({ supertypes: [], types: ['Creature'], subtypes: ['Dragon'] });
    expect(parseTypeLine('Summon Legend')).toEqual({ supertypes: ['Legendary'], types: ['Creature'], subtypes: [] });
    expect(parseTypeLine('Summon — Specter')).toEqual({ supertypes: [], types: ['Creature'], subtypes: ['Specter'] });
    expect(parseTypeLine('Creature — Dragon')).toEqual({ supertypes: [], types: ['Creature'], subtypes: ['Dragon'] });
  });
});

describe('CR 603.6a, 122.1, 603.7, 602.5d: Shichifukujin Dragon (old wording)', () => {
  it('is full', () => expect(full(WYRM), JSON.stringify(WYRM.automation)).toBe(true));

  it('comes into play with seven +1/+1 counters', () => {
    const s = resolveAll(cast(scenario(['Mountain'], { defs: [WYRM], p1: { hand: ['Test Old Wyrm'] } }), 'Test Old Wyrm'));
    expect(counters(s, 'Test Old Wyrm')).toBe(7);
  });

  it('the printed 0/0 dies as state-based actions are checked, before the counters arrive (CR 704.5f)', () => {
    const s = resolveAll(cast(scenario(['Mountain'], { defs: [ZERO], p1: { hand: ['Test Zero Wyrm'] } }), 'Test Zero Wyrm'));
    expect(s.zones.battlefield.some((id) => s.objects[id]!.defId === 'Test Zero Wyrm')).toBe(false);
  });

  it('the ability removes two counters as its cost and puts three on at the next end step (net +1)', () => {
    let s = scenario(['Mountain'], { defs: [WYRM], p1: { battlefield: [...MOUNTAINS, { name: 'Test Old Wyrm', counters: { '+1/+1': 7 } }] } });
    s = advanceTo(s, 1, 'main1');
    const a = activations(s, 'Test Old Wyrm')[0];
    expect(a).toBeDefined();
    s = drive(act(s, a!.action));
    s = resolveAll(s);
    expect(counters(s, 'Test Old Wyrm')).toBe(5); // paid: 7 - 2; the three come later
    s = advanceTo(s, 1, 'end');
    s = resolveAll(s);
    expect(counters(s, 'Test Old Wyrm')).toBe(8);
  });

  it('negative: with fewer than two counters the ability cannot be activated; and not at instant speed (only as a sorcery)', () => {
    const one = advanceTo(scenario(['Mountain'], { defs: [WYRM], p1: { battlefield: [...MOUNTAINS, { name: 'Test Old Wyrm', counters: { '+1/+1': 1 } }] } }), 1, 'main1');
    expect(activations(one, 'Test Old Wyrm')).toEqual([]);
    const two = advanceTo(scenario(['Mountain'], { defs: [WYRM], p1: { battlefield: [...MOUNTAINS, { name: 'Test Old Wyrm', counters: { '+1/+1': 7 } }] } }), 1, 'beginCombat');
    expect(activations(two, 'Test Old Wyrm')).toEqual([]);
  });
});
