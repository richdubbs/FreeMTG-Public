/**
 * A keyword with an amount of one reads as printed in the generated ability text (shown on the stack and in the log): Backup 1 "put a +1/+1 counter on
 * target creature", Fabricate 1 "create a 1/1 colorless Servo artifact creature token", Afterlife 1 "create a 1/1 white and black Spirit creature token";
 * Backup 2 keeps "put 2 +1/+1 counters".
 */
import { describe, expect, it } from 'vitest';
import { expandKeyword } from '../../src/keywords/expand';
import { keywordRegistry } from '../../src/keywords/registry';
import type { ExpandContext } from '../../src/keywords/types';
import type { KeywordAbilityDef } from '../../src/types/ability';

const ctx: ExpandContext = { granted: false, faceName: 'Test', types: ['Creature'], keyPrefix: 'k:0:0' };
const text = (keyword: string, printed: string, amount: number, extra: Partial<KeywordAbilityDef> = {}): string => {
  const kw = { kind: 'keyword', keyword, text: printed, amount, ...extra } as KeywordAbilityDef;
  return expandKeyword(keywordRegistry.get(keyword)!, kw, ctx).map((a) => (a as { text?: string }).text ?? '').join(' | ');
};

describe('keyword ability text with an amount of one', () => {
  it('Backup 1 puts "a +1/+1 counter" (CR 702.165a), Backup 2 puts "2 +1/+1 counters"', () => {
    expect(text('backup', 'Backup 1', 1, { below: [] })).toContain('put a +1/+1 counter on target creature.');
    expect(text('backup', 'Backup 1', 1, { below: [] })).not.toContain('1 +1/+1 counters');
    expect(text('backup', 'Backup 2', 2, { below: [] })).toContain('put 2 +1/+1 counters on target creature.');
  });
  it('Fabricate 1 and Afterlife 1 create "a" token', () => {
    expect(text('fabricate', 'Fabricate 1', 1)).toContain('put a +1/+1 counter on it. If you don\'t, create a 1/1 colorless Servo artifact creature token.');
    expect(text('afterlife', 'Afterlife 1', 1)).toContain('create a 1/1 white and black Spirit creature token with flying.');
  });
});
