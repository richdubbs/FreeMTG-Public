/**
 * "Empower Jace N" (CR 701.71a): the log says how many loyalty counters and on which planeswalker type ("Jace's Machinations: empower Jace 8."), not a bare
 * "empower.", and with a single Jace token there is no choice to make, so no "Alice chooses Jace Token." line.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { act, answer, find, passBoth, scenario } from '../m3/scenario';

function card(name: string, type: string, text: string, cost = '{0}', pt?: [string, string]): CardDef {
  return compileCard({ name, layout: 'normal', type_line: type, oracle_text: text, mana_cost: cost, colors: [], ...(pt ? { power: pt[0], toughness: pt[1] } : {}) } as OracleCard as never);
}
function cast(s0: GameState, name: string): GameState {
  let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') });
  while (s.pending && s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
  return s;
}
const lines = (s: GameState, from: number): string[] => s.log.slice(from).map((e) => e.text);

describe('empower Jace N: the log line', () => {
  const LESSON = card('Test Late Lesson', 'Sorcery', 'Empower Jace 2.');
  const STUDY = card('Test Long Study', 'Sorcery', 'Empower Jace 8.');
  it('names the type and the number, and no choice is logged with one Jace token', () => {
    let s = scenario([], { p1: { hand: ['Test Late Lesson', 'Test Long Study'] }, defs: [LESSON, STUDY] });
    let n = s.log.length;
    s = passBoth(cast(s, 'Test Late Lesson'));
    let got = lines(s, n);
    expect(got).toContain('Test Late Lesson: empower Jace 2.');
    expect(got.join('\n')).not.toMatch(/: empower\.$/m);
    expect(got.join('\n')).not.toMatch(/chooses Jace Token/);
    n = s.log.length;
    s = passBoth(cast(s, 'Test Long Study'));
    got = lines(s, n);
    expect(got).toContain('Test Long Study: empower Jace 8.');
    expect(got.join('\n')).not.toMatch(/chooses Jace Token/);
    const jace = Object.values(s.objects).find((o) => o.zone === 'battlefield' && s.defs[o.defId]?.name === 'Jace Token');
    expect(jace?.counters['loyalty']).toBe(10);
  });
});
