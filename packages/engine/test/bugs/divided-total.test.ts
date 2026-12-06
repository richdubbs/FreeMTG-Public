/**
 * CR 601.2d, 608.2c: the total a division of damage is announced with is the amount of the instruction that divides it. "~ deals damage equal to its power
 * divided as you choose" in a trigger about another creature: "its" is the source in the amount, so it is the source in the total too.
 */
import { describe, expect, it } from 'vitest';
import { defaultParseOptions, parseCard } from '../../src/parser/parse';
import { TEMPLATE_SET } from '../../src/parser/template-set';
import { ENGINE_CAPABILITIES } from '../../src/model/capabilities';
import { card } from '../m5/templates/support';

const OPTS = defaultParseOptions({ templates: [...TEMPLATE_SET], capabilities: ENGINE_CAPABILITIES });
const face = (text: string) => parseCard(card('Example Beast', 'Creature — Wizard', text, { power: '2', toughness: '2' }), OPTS).faces[0]!;

describe('the total of a divided damage', () => {
  it('is the amount of the damage step, with its pronouns read the same way', () => {
    for (const text of [
      'Whenever another creature dies, ~ deals damage equal to its power divided as you choose among any number of targets.',
      'When ~ dies, it deals damage equal to its power divided as you choose among any number of targets.',
    ]) {
      const f = face(text);
      const ab = f.abilities[0] as unknown as { effect: { targets: { divide?: { total: unknown } }[]; steps: { op: string; amount?: unknown }[] } };
      const step = ab.effect.steps.find((s) => s.op === 'damage');
      expect(step, text).toBeDefined();
      expect(ab.effect.targets[0]?.divide?.total, text).toEqual(step!.amount);
      expect(f.gate.every((g) => g.ok), text).toBe(true);
    }
    const f = face('Whenever another creature dies, ~ deals damage equal to its power divided as you choose among any number of targets.');
    const ab = f.abilities[0] as unknown as { effect: { targets: { divide?: { total: unknown } }[] } };
    expect(ab.effect.targets[0]?.divide?.total).toEqual({ q: 'stat', stat: 'power', of: { ref: 'self' } });
  });
});
