/**
 * CR 602.5e, 605.3a (cites from memory, unverified): Lion's Eye Diamond's mana ability says "Activate only as an instant", so unlike other mana abilities
 * it can't be activated while a spell's costs are being paid; it is activated with priority (discarding the hand), and the spell is then paid from the
 * pool. A spell that only the Diamond's mana could pay for is therefore not offered.
 */
import { describe, expect, it } from 'vitest';
import { legalActions } from '../../src/index';
import { scenario } from '../m3/scenario';

const labels = (s: ReturnType<typeof scenario>) => legalActions(s, 'p1').map((a) => a.label);

describe("Lion's Eye Diamond: only as an instant, never while paying a cost", () => {
  it('Hill Giant ({3}{R}) with three Mountains and a Diamond is not offered; the Diamond itself can be activated', () => {
    const s = scenario(['Hill Giant', 'Mountain', "Lion's Eye Diamond"], { p1: { hand: ['Hill Giant'], battlefield: ['Mountain', 'Mountain', 'Mountain', "Lion's Eye Diamond"] } });
    expect(labels(s)).not.toContain('Cast Hill Giant');
    expect(labels(s).some((l) => l.includes("Lion's Eye Diamond"))).toBe(true);
  });
  it('with four Mountains it is offered (control)', () => {
    const s = scenario(['Hill Giant', 'Mountain'], { p1: { hand: ['Hill Giant'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain'] } });
    expect(labels(s)).toContain('Cast Hill Giant');
  });
});
