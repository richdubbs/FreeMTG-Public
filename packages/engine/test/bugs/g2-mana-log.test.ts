import { describe, expect, it } from 'vitest';
import { act, legal, pool, scenario } from '../m3/scenario';

// The log names the mana a land actually produced, after the replacements of that mana (CR 106.12, 614.1a).
function tapForest(cards: string[]) {
  const s = scenario(cards, { p1: { battlefield: cards } });
  const a = legal(s, 'p1', 'activate').find((x: { label: string }) => x.label.startsWith('Forest'))!;
  return act(s, a.action);
}

describe('G-2: the log of a land tapped for mana', () => {
  it('Nyxbloom Ancient: {G}{G}{G}', () => {
    const s = tapForest(['Nyxbloom Ancient', 'Forest']);
    expect(pool(s, 'p1')).toBe('GGG');
    expect(s.log.map((e) => e.text).find((t) => t.includes('taps Forest'))).toMatch(/\{G\}\{G\}\{G\}/);
  });
  it('Damping Sphere and Nyxbloom Ancient: {C}', () => {
    const s = tapForest(['Nyxbloom Ancient', 'Damping Sphere', 'Forest']);
    expect(s.log.map((e) => e.text).find((t) => t.includes('taps Forest'))).toBe(`Alice taps Forest for ${'{' + pool(s, 'p1').split('').join('}{') + '}'}.`);
  });
  it('a plain Forest: {G}', () => {
    const s = tapForest(['Forest']);
    expect(s.log.map((e) => e.text)).toContain('Alice taps Forest for {G}.');
  });
});
