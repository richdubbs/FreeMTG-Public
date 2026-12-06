/** H8 (CR 615.7): a counted prevention shield says "the next N"; a shield whose uses, amount or batch change the engine's budget has no such words, so the gate refuses it. */
import { describe, expect, it } from 'vitest';
import type { AbilityDef } from '../../../src/types/ability';
import { renderGate } from '../../../src/index';

const line = 'Prevent the next 3 damage that would be dealt to any target this turn.';
const ability = (shield: unknown, body: Record<string, unknown> = {}): AbilityDef => ({
  kind: 'spell', text: '',
  effect: { targets: [{ id: 't1', kind: 'anyTarget', min: 1, max: 1, text: 'any target' }], steps: [{ op: 'effect', duration: { d: 'endOfTurn' }, effects: [{ s: 'replace',
    replaces: { ev: 'damage', recipient: { object: { is: { ref: 'target', id: 't1' } }, player: { ref: 'target', id: 't1' } } }, body: { b: 'prevent', amount: 3, ...body }, shield }] }] },
} as unknown as AbilityDef);
const ok = (a: AbilityDef): boolean => renderGate(a, [line], { selfNames: ['Healing Salve'] }).ok;

describe('H8: counted prevention shields', () => {
  it('the plain shield passes', () => expect(ok(ability({ uses: 'all' }))).toBe(true));
  it.each([
    ['uses 1', { uses: 1 }], ['uses 2', { uses: 2 }], ['amount 1', { uses: 'all', amount: 1 }], ['amount 7', { uses: 'all', amount: 7 }], ['batch', { uses: 'all', batch: true }],
  ])('refuses %s', (_n, shield) => expect(ok(ability(shield))).toBe(false));
  it.each([['perSource'], ['oncePerBatch'], ['sumPerBatch']])('refuses body.%s', (k) => expect(ok(ability({ uses: 'all' }, { [k]: true }))).toBe(false));
});
