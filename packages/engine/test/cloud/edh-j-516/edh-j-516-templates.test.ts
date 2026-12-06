/**
 * edh-j-516: the readings of the round: the list of three groups returned to your hand (template eff.edhj516.return.toHand.lead.list), the "attacking" host of "Auras attached to attacking creatures
 * your opponents control", and the "other" of "Return to your hand all ... Then destroy all other ...". Each is played in edh-j-516-scenarios.test.ts; here the parse and the near misses (fail closed).
 */
import { describe, expect, it } from 'vitest';
import { card, full } from '../cmd3/helpers';

const spell = (text: string): ReturnType<typeof card> => card('Test Probe Spell', 'Instant', text);

describe('a list of three groups returned to your hand', () => {
  it('is read for groups you own', () => {
    expect(full(spell('Return to your hand all artifacts you own, all enchantments you own, and all lands you own.'))).toBe(true);
    expect(full(spell('Return to your hand all Auras you own, all creatures you own, and all Auras you own attached to creatures you control.'))).toBe(true);
  });
  it('near miss: groups you merely control go to their owners\' hands, two groups or another destination or a target stay as written', () => {
    expect(full(spell('Return to your hand all artifacts you control, all enchantments you control, and all lands you control.'))).toBe(false);
    expect(full(spell('Return to the battlefield all artifacts you own, all enchantments you own, and all lands you own.'))).toBe(false);
    expect(full(spell('Return to your hand target artifact you own, all enchantments you own, and all lands you own.'))).toBe(false);
  });
});

describe('Auras attached to attacking creatures', () => {
  it('is read with the controller', () => {
    expect(full(spell('Destroy all Auras attached to attacking creatures your opponents control.'))).toBe(true);
  });
  it('near miss: a host described by more than its kind, controller and attacking stays manual', () => {
    expect(full(spell('Destroy all Auras attached to attacking creatures with flying your opponents control.'))).toBe(false);
  });
});

describe('"other" after a return to hand', () => {
  it('is read when the sentence before returned groups of permanents and the sentence destroys groups', () => {
    expect(full(spell('Return to your hand all lands you own. Then destroy all other enchantments you control.'))).toBe(true);
  });
  it('near miss: without the return sentence, or with another instruction, "other" is still two candidates', () => {
    expect(full(spell('Destroy all other enchantments you control.'))).toBe(false);
    expect(full(spell('Tap up to two target enchantments. Return to your hand all lands you own. Then destroy all other enchantments.'))).toBe(false);
    expect(full(spell('Target creature gains "{T}: Return to your hand all lands you own. Then destroy all other creatures you control." until end of turn.'))).toBe(false);
    expect(full(spell('Return to your hand all lands you own. Then exile all other enchantments you control.'))).toBe(false);
  });
});
