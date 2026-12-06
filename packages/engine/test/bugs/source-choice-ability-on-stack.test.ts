/**
 * "A red source of your choice" (CR 609.7a, from memory, unverified): an ability on the stack is offered only as a stand-in for its source when that
 * source is not itself on offer (it left its zone); an ability whose source is still a permanent that can be chosen is not a second choice for it.
 */
import { describe, expect, it } from 'vitest';
import { find, pass, scenario } from '../m3/scenario';
import { activate, resolveAll } from '../m5/cr-examples/helpers';

describe('Circle of Protection: Red with a red planeswalker\'s ability on the stack', () => {
  it('offers Chandra, Torch of Defiance, not also her ability on the stack', () => {
    const CHANDRA = 'Chandra, Torch of Defiance';
    let s = scenario(['Circle of Protection: Red', CHANDRA, 'Plains', 'Mountain'], {
      p1: { battlefield: [{ name: CHANDRA, counters: { loyalty: 4 } }, 'Mountain'] },
      p2: { battlefield: ['Circle of Protection: Red', 'Plains', 'Plains', 'Plains'] } });
    const chandra = find(s, CHANDRA, 'battlefield', 'p1');
    s = activate(s, chandra, [], /deals 2 damage to each opponent/);
    expect(s.zones.stack).toHaveLength(1);
    s = pass(s);
    s = activate(s, find(s, 'Circle of Protection: Red', 'battlefield', 'p2'), []);
    s = pass(s); s = pass(s);
    // Chandra is the one red source: chosen without a question (before, her ability on the stack was offered beside her)
    const offered = s.pending?.kind === 'chooseObjects' ? s.pending.options : [chandra];
    expect(offered).toEqual([chandra]);
    expect(s.zones.stack).toHaveLength(1);
    const life = s.players[1]!.life;
    s = resolveAll(s, [{ kind: 'yesNo', yes: false }, { kind: 'yesNo', yes: false }]);
    expect(s.zones.stack).toHaveLength(0);
    expect(s.log.some((l) => /2 damage .*prevented/.test(l.text))).toBe(true);
    expect(s.players[1]!.life).toBe(life); // the 2 damage from Chandra is prevented
  });
});
