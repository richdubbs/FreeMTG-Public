/** edh-j-664: the round's templates are registered, cite rules and carry examples and counter-examples (G9). */
import { describe, expect, it } from 'vitest';
import { TEMPLATE_SET } from '../../../src/parser/template-set';

const mine = TEMPLATE_SET.filter((t) => t.id.includes('.edhj664.'));
describe('edh-j-664 templates', () => {
  it('are registered, cite rules, have two examples and two counter-examples', () => {
    expect(mine.map((t) => t.id).sort()).toEqual(['eff.edhj664.reroll.stored', 'eff.edhj664.roll.store', 'sta.edhj664.self.pump.storedDiceSame']);
    for (const t of mine) {
      expect(t.cr.length).toBeGreaterThan(0);
      expect(t.examples.length).toBeGreaterThanOrEqual(2);
      expect(t.counterExamples.length).toBeGreaterThanOrEqual(2);
    }
  });
});
