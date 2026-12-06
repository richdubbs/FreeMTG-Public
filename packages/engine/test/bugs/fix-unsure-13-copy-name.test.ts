/** CR 707.2 (cited from memory, unverified): a copy's name is a copiable value, so the log and target lists name a Clone that copies Serra Angel as "Serra Angel". */
import { describe, expect, it } from 'vitest';
import { cast, drive, find, looks, pick, resolveAll, scenario, target } from '../m6/copy/support';

describe('a copy is named as what it copies', () => {
  it('a Lightning Bolt aimed at a Clone copying Serra Angel logs "targeting Serra Angel"', () => {
    let s = scenario(['Clone', 'Serra Angel', 'Island', 'Mountain', 'Lightning Bolt'], {
      p1: { hand: ['Clone', 'Lightning Bolt'], battlefield: ['Island', 'Island', 'Island', 'Island', 'Mountain'] }, p2: { battlefield: ['Serra Angel'] },
    });
    s = cast(s, 'Clone');
    s = resolveAll(s);
    for (let i = 0; i < 4 && s.pending && s.pending.kind !== 'priority'; i++) {
      if (s.pending.kind === 'chooseObjects') s = drive(s, [pick(find(s, 'Serra Angel', 'battlefield', 'p2'))]);
      else break;
    }
    s = resolveAll(s);
    const clone = find(s, 'Clone', 'battlefield', 'p1');
    expect(looks(s, clone).name).toBe('Serra Angel');
    const from = s.log.length;
    s = cast(s, 'Lightning Bolt');
    if (s.pending?.kind === 'chooseTargets') s = drive(s, [target(clone)]);
    const lines = s.log.slice(from).map((l) => l.text).join('\n');
    expect(lines).toMatch(/Lightning Bolt targeting Serra Angel/);
    expect(lines).not.toMatch(/targeting Clone/);
  });
});
