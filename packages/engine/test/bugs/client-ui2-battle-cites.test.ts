/**
 * The battle rules are cited by the numbers of the current Comprehensive Rules: the protector CR 310.9, Sieges CR 310.12 (unverified).
 * The edition before numbered them 310.8 and 310.11; no line about a protector, a battle or a Siege may cite those numbers.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(__dirname, '../../..');
const DIRS = ['engine/src', 'ai/src', 'engine/test', 'ai/test'].map((d) => path.join(ROOT, d));

function* files(dir: string): Generator<string> {
  for (const n of readdirSync(dir)) {
    const p = path.join(dir, n);
    if (statSync(p).isDirectory()) yield* files(p);
    else if (/\.(ts|tsx|json)$/.test(n) && !p.endsWith('client-ui2-battle-cites.test.ts')) yield p;
  }
}

describe('battle rule cites', () => {
  it('no line about battles cites the old numbers 310.8 or 310.11', () => {
    const hits: string[] = [];
    for (const d of DIRS) for (const f of files(d)) {
      readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
        if (/\b310\.(8|11)[a-z]?\b/.test(line) && /protect|battle|siege/i.test(line)) hits.push(`${path.relative(ROOT, f)}:${i + 1}`);
      });
    }
    expect(hits).toEqual([]);
  });
});
