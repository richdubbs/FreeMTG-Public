/**
 * CR 105.1, 608.2d (cites from memory, unverified): the log names a chosen color by its name ("chooses red"), not by its mana letter ("chooses R").
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { cast, drive, find, resolveAll, scenario } from '../m6/copy/support';
import { activate } from '../m5/cr-examples/helpers';

describe('a color chosen as a spell resolves is logged by its name', () => {
  it('Wash Out: "Player chooses red."', () => {
    let s: GameState = scenario(['Wash Out', 'Island', 'Hill Giant'], {
      p1: { hand: ['Wash Out'], battlefield: ['Island', 'Island', 'Island', 'Island'] },
      p2: { battlefield: ['Hill Giant'] },
    });
    s = cast(s, 'Wash Out');
    s = resolveAll(s);
    expect(s.pending?.kind).toBe('chooseColor');
    s = drive(s, [{ kind: 'chooseColor', color: 'R' }]);
    const lines = s.log.map((l) => l.text);
    expect(lines.some((t) => / chooses red \(Wash Out\)\.$/.test(t))).toBe(true);
    expect(lines.some((t) => / chooses R\.$/.test(t))).toBe(false);
  });

  it('Blessed Breath: protection from the color of your choice is logged "chooses red"', () => {
    let s: GameState = scenario(['Blessed Breath', 'Plains', 'Grizzly Bears'], { p1: { hand: ['Blessed Breath'], battlefield: ['Plains', 'Plains', 'Plains', 'Grizzly Bears'] } });
    s = cast(s, 'Blessed Breath', [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield') }] } as never]);
    s = resolveAll(s);
    expect(s.pending?.kind).toBe('chooseColor');
    s = drive(s, [{ kind: 'chooseColor', color: 'R' }]);
    const lines = s.log.map((l) => l.text);
    expect(lines.some((t) => / chooses red \(Blessed Breath\)\.$/.test(t))).toBe(true);
    expect(lines.some((t) => / chooses R\.$/.test(t))).toBe(false);
  });

  it('Scuttlemutt: several colors chosen at once are logged by their names ("chooses white, blue")', () => {
    let s: GameState = scenario(['Scuttlemutt', 'Grizzly Bears'], { p1: { battlefield: ['Scuttlemutt', 'Grizzly Bears'] } });
    s = activate(s, find(s, 'Scuttlemutt', 'battlefield'), [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield') }] } as never], /color/i);
    s = resolveAll(s);
    const d = s.pending as { kind: string; options?: { id: string }[] } | undefined;
    expect(d?.kind).toBe('chooseOption');
    s = drive(s, [{ kind: 'chooseOption', ids: ['W', 'U'] }]);
    const lines = s.log.map((l) => l.text);
    expect(lines.some((t) => / chooses white, blue \(Scuttlemutt\)\.$/.test(t))).toBe(true);
  });
});
