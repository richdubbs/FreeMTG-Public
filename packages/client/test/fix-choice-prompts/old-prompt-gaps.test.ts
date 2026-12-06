/**
 * The choice and payment questions keep OK off for answers the engine refuses: "pay 2 life" for the symbols an effect lists (CR 107.4f, 119.4), "divide up
 * to N" (CR 601.2d), card-name kinds (CR 201.3), the planeswalker a trampler attacks (CR 702.19c), "every creature attacks" (CR 508.1b).
 */
import { describe, expect, it } from 'vitest';
import type { AssignDamageDecision, DeclareAttackersDecision } from '@openmtg/engine';
import { phyrexianIndices } from '../../src/prompts/payCost';
import { divisionProblem } from '../../src/prompts/DamagePrompts';
import { nameableNames } from '../../src/prompts/cardNames';
import { assignmentProblem, attackProblem } from '../../src/prompts/combat';

describe('the old prompt gaps stay closed', () => {
  it('the symbols in lifeSymbols can be paid with life (K\'rrik)', () => {
    expect(phyrexianIndices('{2}{B}{B}', [1, 2])).toEqual([1, 2]);
    expect(phyrexianIndices('{2}{B}{B}')).toEqual([]);
  });
  it('"up to" accepts less than the total, an exact division does not', () => {
    expect(divisionProblem(5, [1, 2], true)).toBeNull();
    expect(divisionProblem(5, [1, 2])).toMatch(/2 left/);
  });
  it('a creature card name offers creature names only', () => {
    const bear = { name: 'Grizzly Bears', faces: [{ name: 'Grizzly Bears', types: ['Creature'] }] };
    const bolt = { name: 'Lightning Bolt', faces: [{ name: 'Lightning Bolt', types: ['Instant'] }] };
    expect([bear, bolt].flatMap((c) => nameableNames(c, 'creature'))).toEqual(['Grizzly Bears']);
    expect([bear, bolt].flatMap((c) => nameableNames(c, 'noncreatureNonland'))).toEqual(['Lightning Bolt']);
  });
  it('damage to the attacked planeswalker needs lethal on every blocker first', () => {
    const d = { kind: 'assignDamage', attacker: 'a', amount: 4, canTrample: true, recipients: [{ id: 'b', lethal: 2 }, { id: 'pw', lethal: 3, attacked: true }, { id: 'p2', lethal: 0, trampleTarget: true }] } as unknown as AssignDamageDecision;
    expect(assignmentProblem(d, { b: 1, pw: 3 })).toBe('With trample, every blocker needs lethal damage before any goes to the planeswalker it attacks.');
    expect(assignmentProblem(d, { b: 2, pw: 2 })).toBeNull();
  });
  it('"each of these creatures attacks" refuses a declaration that leaves one out', () => {
    const d = { kind: 'declareAttackers', allAttack: true, candidates: [{ id: 'x', defenders: ['p2'] }, { id: 'y', defenders: ['p2'] }] } as unknown as DeclareAttackersDecision;
    expect(attackProblem(d, ['x'], (id) => id)).toMatch(/^Each of these creatures attacks .*choose what y attacks\.$/);
    expect(attackProblem(d, ['x', 'y'], (id) => id)).toBeNull();
  });
});
