/**
 * CR 612.1, 612.2, 608.2d: "replacing all instances of one <word> with another": the first question asks for the word to replace, the second for the word to put
 * in its place (naming the first), and the log says which replaces which.
 */
import { describe, expect, it } from 'vitest';
import { type GameState } from '../../../src/index';
import { cast, color, drive, find, islands, named, resolveTop, scenario, target } from '../../m6/text/support';

describe('text-changing spells say which word is which', () => {
  it('Magical Hack on Urborg: "the land type to replace", then "the land type to put in place of Swamp"', () => {
    let s: GameState = scenario(['Magical Hack', 'Bog Raiders', 'Island'], { p1: { hand: ['Magical Hack'], battlefield: [...islands(1), 'Bog Raiders'] } });
    s = resolveTop(cast(s, 'Magical Hack', [target(find(s, 'Bog Raiders', 'battlefield'))]));
    expect(s.pending).toMatchObject({ kind: 'chooseName' });
    expect((s.pending as any).prompt).toMatch(/choose the land type to replace/);
    s = drive(s, [named('Swamp')]);
    expect((s.pending as any).prompt).toMatch(/choose the land type to put in place of Swamp/);
    s = drive(s, [named('Island')]);
    expect(s.log.map((l) => l.text)).toContain('Alice chooses Island to replace Swamp.');
  });

  it('Sleight of Mind: colors by their names', () => {
    let s: GameState = scenario(['Sleight of Mind', 'Crusade', 'Island'], { p1: { hand: ['Sleight of Mind'], battlefield: islands(2) }, p2: { battlefield: ['Crusade'] } });
    s = resolveTop(cast(s, 'Sleight of Mind', [target(find(s, 'Crusade', 'battlefield', 'p2'))]));
    expect((s.pending as any).prompt).toMatch(/choose the color to replace/);
    s = drive(s, [color('W')]);
    expect((s.pending as any).prompt).toMatch(/choose the color to put in place of white/i);
    s = drive(s, [color('B')]);
    expect(s.log.map((l) => l.text).some((t) => /chooses black to replace white/i.test(t))).toBe(true);
  });
});
