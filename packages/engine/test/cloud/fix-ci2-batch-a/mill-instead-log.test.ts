/**
 * CR 614.1a, 614.6: under Rest in Peace a card that would be put into a graveyard is exiled instead: the event is replaced, so the log has one line per card,
 * the "instead" one, never also a plain "is put into exile." line (Satyr Wayfinder's "Put the rest into your graveyard").
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';
import { defs } from './oracle';

describe('CR 614.6: Satyr Wayfinder under Rest in Peace', () => {
  it('each card of the rest is logged once, "is put into exile instead (Rest in Peace)"', () => {
    const s0 = scenario(['Rest in Peace', 'Forest', 'Lightning Bolt', 'Grizzly Bears'], {
      defs: defs('Satyr Wayfinder'),
      p1: { hand: ['Satyr Wayfinder'], battlefield: ['Rest in Peace', 'Forest', 'Forest'], library: ['Lightning Bolt', 'Grizzly Bears', 'Forest', 'Lightning Bolt'] },
    });
    const before = s0.log.length;
    let s: GameState = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Satyr Wayfinder', 'hand') });
    for (let i = 0; i < 30 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); i++) {
      const d = s.pending!;
      if (d.kind === 'priority') s = act(s, { type: 'pass', player: d.player });
      else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: d.options.slice(0, d.min) });
      else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
      else throw new Error(`unexpected ${d.kind}: ${d.prompt}`);
    }
    const log = s.log.slice(before).map((l) => l.text);
    const exiled = log.filter((l) => /is put into exile/.test(l));
    expect(s.zones.graveyard.p1).toEqual([]);
    expect(exiled).toHaveLength(4); // one line for each of the four cards revealed (no land is kept)
    expect(exiled.filter((l) => !/instead \(Rest in Peace\)/.test(l))).toEqual([]);
  });
});
