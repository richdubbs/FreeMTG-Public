/**
 * L13: bullet lines under a keyword line are text the keyword does not cover. The card must not be "full" with the bullets dropped: the bullets become a
 * manual ability (fail closed), the keyword stays.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type OracleCard } from '../../src/index';

const oc = (name: string, type_line: string, oracle_text: string) => compileCard({ name, layout: 'normal', mana_cost: '{1}{U}', type_line, oracle_text, colors: ['U'], keywords: [] } as unknown as OracleCard);

describe('L13: a keyword line followed by bullets', () => {
  for (const kw of ['Flash', 'Storm', 'Convoke']) {
    it(`${kw} over two bullets: not full, the bullets are manual, the keyword is kept`, () => {
      const d = oc('Test Bullets', 'Instant', `${kw}\n• Counter target spell.\n• Draw two cards.`);
      expect(d.automation.level).not.toBe('full');
      const abilities = d.faces[0]!.abilities as unknown as { kind: string; keyword?: string; text: string }[];
      expect(abilities.some((a) => a.kind === 'keyword' && a.keyword === kw.toLowerCase())).toBe(true);
      expect(abilities.some((a) => a.kind === 'manual' && /Counter target spell/.test(a.text) && /Draw two cards/.test(a.text))).toBe(true);
    });
  }
  it('a plain keyword line is unchanged', () => {
    const d = oc('Test Plain', 'Instant', 'Flash\nDraw two cards.');
    expect(d.automation.level).toBe('full');
  });
});
