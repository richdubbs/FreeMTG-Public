import { describe, expect, it } from 'vitest';
import { compiledDef } from '../fixtures/index';

const targetTexts = (name: string): string[] =>
  compiledDef(name).faces.flatMap((f) => f.abilities.flatMap((a: any) => [...(a.effect?.targets ?? []), ...(a.program?.targets ?? [])].map((t: any) => t.text as string)));

describe('target text with a self-reference', () => {
  it.each([
    ['Vodalian Mindsinger', "target creature with power less than ~'s power"],
    ['Old Man of the Sea', "target creature with power less than or equal to ~'s power"],
    ["Radha's Firebrand", "target creature defending player controls with power less than ~'s power"],
  ])('%s reads like the card, with no run of blanks', (name, text) => {
    const texts = targetTexts(name);
    expect(texts).toContain(text);
    for (const t of texts) expect(t).not.toMatch(/ {2,}/);
  });
});
