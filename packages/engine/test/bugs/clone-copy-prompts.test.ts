/**
 * The wording of copy prompts. A Clone's "enter as a copy" choice names the entering card once (CR 707.5, 614.12a); the questions and target choices for a
 * copy's new targets (Twincast, CR 707.10c) and for new targets of a spell (Redirect, CR 115.7d) say what the spell targets now (targets are public, CR 601.2c).
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard, type TargetChoice } from '../../src/index';
import { act, answer, find, passBoth, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard);
}
function cast(s0: GameState, name: string, targets: TargetChoice[] = []): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
  while (s.pending && s.pending.kind !== 'priority') {
    if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets });
    else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else break;
  }
  return s;
}
const promptOf = (s: GameState): string => (s.pending as { prompt?: string } | undefined)?.prompt ?? '';
const IMAGE = card('Test Image', 'Creature — Illusion', 'You may have this creature enter as a copy of any creature on the battlefield, except it\'s an Illusion in addition to its other types and it has "When this creature becomes the target of a spell or ability, sacrifice it."', ['0', '0']);
const BOLT = card('Test Bolt', 'Instant', 'Test Bolt deals 3 damage to any target.');
const TWIN = card('Test Twincast', 'Instant', 'Copy target instant or sorcery spell. You may choose new targets for the copy.');
const REDIRECT = card('Test Redirect', 'Instant', 'You may choose new targets for target spell.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);

describe('CR 707.5, 614.12a: the "enter as a copy" choice names the entering card once', () => {
  it('Phantasmal Image: "You may choose what Test Image enters as a copy of."', () => {
    const s0 = scenario([], { p1: { hand: ['Test Image'], battlefield: ['Test Bear'] }, defs: [IMAGE, BEAR] });
    const s = passBoth(cast(s0, 'Test Image'));
    expect(s.pending?.kind).toBe('chooseObjects');
    expect(promptOf(s)).toBe('You may choose what Test Image enters as a copy of.');
  });
});

describe('CR 707.10c, 115.7d: choosing new targets says what the spell targets now', () => {
  for (const [C, yesNo, choose] of [
    [TWIN, 'Choose new targets for the copy of Test Bolt? Now it targets Bob.', 'Choose the targets of the copy (any target). Now it targets Bob.'],
    [REDIRECT, 'Choose new targets for Test Bolt? Now it targets Bob.', 'Choose the targets of Test Bolt (any target). Now it targets Bob.'],
  ] as const) {
    it(`${C.name}: the question and the target choice name the current target`, () => {
      const s0 = scenario([], { p1: { hand: ['Test Bolt', C.name] }, p2: { battlefield: ['Test Bear'] }, defs: [BOLT, C, BEAR] });
      let s = cast(s0, 'Test Bolt', [{ kind: 'player', id: 'p2' }]);
      const bolt = s.zones.stack[s.zones.stack.length - 1]!;
      s = passBoth(cast(s, C.name, [{ kind: 'object', id: bolt }]));
      expect(s.pending?.kind).toBe('yesNo');
      expect(promptOf(s)).toBe(yesNo);
      s = answer(s, { kind: 'yesNo', yes: true });
      expect(s.pending?.kind).toBe('chooseTargets');
      expect(promptOf(s)).toBe(choose);
    });
  }
  it('Twincast on a Bolt aimed at a creature that is gone: the target is "a target that is gone"', () => {
    const s0 = scenario([], { p1: { hand: ['Test Bolt', 'Test Twincast'] }, p2: { battlefield: ['Test Bear'] }, defs: [BOLT, TWIN, BEAR] });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    let s = cast(s0, 'Test Bolt', [{ kind: 'object', id: bear }]);
    const bolt = s.zones.stack[s.zones.stack.length - 1]!;
    s = cast(s, 'Test Twincast', [{ kind: 'object', id: bolt }]);
    s = { ...s, objects: Object.fromEntries(Object.entries(s.objects).filter(([id]) => id !== bear)), zones: { ...s.zones, battlefield: s.zones.battlefield.filter((id) => id !== bear) } };
    s = passBoth(s);
    expect(promptOf(s)).toBe('Choose new targets for the copy of Test Bolt? Now it targets a target that is gone.');
  });
  it('Twincast on a Bolt whose creature died in response: the gone target is named from its last known information', () => {
    const s0 = scenario([], { p1: { hand: ['Test Bolt', 'Test Bolt', 'Test Twincast'] }, p2: { battlefield: ['Test Bear'] }, defs: [BOLT, TWIN, BEAR] });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    let s = cast(s0, 'Test Bolt', [{ kind: 'object', id: bear }]);
    const bolt = s.zones.stack[s.zones.stack.length - 1]!;
    s = cast(s, 'Test Twincast', [{ kind: 'object', id: bolt }]);
    s = cast(s, 'Test Bolt', [{ kind: 'object', id: bear }]);
    s = passBoth(s); // the second Bolt resolves: the Bear dies
    expect(s.objects[bear]).toBeUndefined();
    s = passBoth(s); // Twincast resolves
    expect(promptOf(s)).toBe('Choose new targets for the copy of Test Bolt? Now it targets Test Bear, which left the battlefield.');
  });
});
