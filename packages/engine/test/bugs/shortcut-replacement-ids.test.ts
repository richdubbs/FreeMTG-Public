/**
 * CR 733.2a (checked against the 2026-09-25 text): a loop shortcut rebinds the ids its recorded answers carry. The answer to "which replacement effect first"
 * names the effect by an id that holds its source object ("foreign:o12:p:0:1:0"); that object is rebound like any other id, so a loop whose replacement
 * source is made anew or blinked each pass keeps going the same way.
 */
import { describe, expect, it } from 'vitest';
import { mapObjectIds } from '../../src/core/shortcut';

describe('shortcut id rebinding of replacement-effect answers', () => {
  const f = (id: string): string => (id === 'o5' ? 'o9' : id);
  it('rebinds the source object inside self: and foreign: candidate ids', () => {
    expect(mapObjectIds({ kind: 'chooseReplacement', id: 'foreign:o5:p:0:1:0' }, f)).toEqual({ kind: 'chooseReplacement', id: 'foreign:o9:p:0:1:0' });
    expect(mapObjectIds({ kind: 'chooseReplacement', id: 'self:o5:k:2' }, f)).toEqual({ kind: 'chooseReplacement', id: 'self:o9:k:2' });
    expect(mapObjectIds('rule:702.150a:o5', f)).toBe('rule:702.150a:o9');
    expect(mapObjectIds('rule:903.9b:o5:hand', f)).toBe('rule:903.9b:o9:hand');
    expect(mapObjectIds('rule:shield:destroy:o5', f)).toBe('rule:shield:destroy:o9');
  });
  it('leaves other ids alone, and returns the same value when nothing changes', () => {
    const a = { kind: 'chooseReplacement', id: 'effect:ce5' };
    expect(mapObjectIds(a, f)).toBe(a);
    const b = { kind: 'chooseReplacement', id: 'foreign:o7:p:0:1:0' };
    expect(mapObjectIds(b, f)).toBe(b);
    expect(mapObjectIds('o5', f)).toBe('o9');
  });
});
