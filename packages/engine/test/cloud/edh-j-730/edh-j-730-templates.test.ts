/**
 * Round edh-j-730: the color reading of "doesn't share a ... with a ... you control" (parser/holes/filter.ts#notSharesCreatureType) and its rendering (render/np.ts). Wordings are invented (design 6.10).
 */
import { describe, expect, it } from 'vitest';
import { card, full } from '../cmd3/helpers';

describe('edh-j-730: "that doesn\'t share a color with a creature you control"', () => {
  const trig = (tail: string): ReturnType<typeof card> => card('Test Hue Watcher', 'Enchantment', `Whenever an opponent casts a creature spell ${tail}, you draw a card.`);
  it('reads the singular set after "a", and renders it back', () => {
    expect(full(trig("that doesn't share a color with a creature you control"))).toBe(true);
  });
  it('near misses stay manual: every creature, no set, another quality', () => {
    expect(full(trig("that doesn't share a color with each creature you control"))).toBe(false);
    expect(full(trig("that doesn't share a color"))).toBe(false);
    expect(full(trig("that doesn't share a card type with a creature you control"))).toBe(false);
  });
});

describe('edh-j-730: "the chosen player controls a nontoken permanent of the chosen color"', () => {
  const PICK = 'As this enchantment enters, choose a color and an opponent.\n';
  const body = (pump: string, trig: string): ReturnType<typeof card> => card('Test Zeal Watcher', 'Enchantment', `${PICK}${pump}\n${trig}`);
  it('reads the condition after "as long as" and in a state trigger, "no ... permanents" the other way round', () => {
    expect(full(body('White creatures get +2/+1 as long as the chosen player controls a nontoken permanent of the chosen color.', 'When the chosen player controls no nontoken permanents of the chosen color, sacrifice this enchantment.'))).toBe(true);
  });
  it('near misses stay manual: tokens counted, another color word, another player', () => {
    expect(full(body('White creatures get +2/+1 as long as the chosen player controls a permanent of the chosen color.', 'When the chosen player controls no nontoken permanents of the chosen color, sacrifice this enchantment.'))).toBe(false);
    expect(full(body('White creatures get +2/+1 as long as the chosen player controls a nontoken permanent of the chosen type.', 'When the chosen player controls no nontoken permanents of the chosen color, sacrifice this enchantment.'))).toBe(false);
    expect(full(body('White creatures get +2/+1 as long as you control a nontoken permanent of the chosen color.', 'When the chosen player controls no permanents of the chosen color, sacrifice this enchantment.'))).toBe(false);
  });
});

