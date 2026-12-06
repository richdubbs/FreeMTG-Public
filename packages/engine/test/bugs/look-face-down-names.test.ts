/**
 * CR 406.3, 701.20e: a player who looks at cards they exiled face down knows them; their own log line names them, while the other players read "looks at 2 cards".
 * "Exile any number of cards from your hand face down. ... Then look at the exiled cards and put them on top of your library in any order." (Scroll Rack)
 */
import { describe, expect, it } from 'vitest';
import { answer } from '../m3/scenario';
import { legalActions, type GameState } from '../../src/index';
import { act, card, drive, find, passBoth, scenario } from '../cloud/r3-cost/support';

const BEAR = card('Test Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const WOLF = card('Test Wolf', 'Creature — Wolf', '', '{0}', ['2', '2']);
const RACK = card('Test Rack', 'Artifact', '{1}, {T}: Exile any number of cards from your hand face down. Put that many cards from the top of your library into your hand. Then look at the exiled cards and put them on top of your library in any order.', '{1}');

describe('a look at face-down exiled cards (CR 406.3, 701.20e; Scroll Rack)', () => {
  it("the looker's own log names the cards; the public line only counts them", () => {
    const s0 = scenario([], { p1: { hand: ['Test Bear', 'Test Wolf'], battlefield: ['Test Rack'] }, p2: {}, defs: [RACK, BEAR, WOLF] });
    s0.players[0]!.manaPool.push({ type: 'C' } as never);
    const rack = find(s0, 'Test Rack', 'battlefield', 'p1');
    const la = legalActions(s0, 'p1').find((a) => a.kind === 'activate' && !a.isMana && a.object === rack)!;
    let s: GameState = passBoth(drive(act(s0, la.action)));
    s = answer(s, { kind: 'chooseObjects', ids: [find(s0, 'Test Bear', 'hand', 'p1'), find(s0, 'Test Wolf', 'hand', 'p1')] });
    for (let g = 0; g < 8 && s.pending && s.pending.kind !== 'priority'; g++) {
      if (s.pending.kind === 'order') s = answer(s, { kind: 'order', ids: s.pending.items.map((i) => i.id) });
      else s = drive(s);
    }
    const look = s.log.find((l) => /^Alice looks at /.test(l.text))!;
    expect(look.text).toBe('Alice looks at 2 cards.');
    expect(look.privateText?.players).toEqual(['p1']);
    expect(look.privateText?.text).toMatch(/^Alice looks at (Test Bear, Test Wolf|Test Wolf, Test Bear)\.$/);
  });
});
