/**
 * The order of replacement effects (CR 616.1): when every applicable effect is the same effect of the same kind of source (several Leylines of the Void,
 * several Underrealm Liches), whichever is applied first gives the same result, so the affected player is not asked. Effects of different players still are.
 */
import { describe, expect, it } from 'vitest';
import { answer, castAuto, pass, passBoth, scenario, zoneNames } from '../m3/scenario';
import type { GameState } from '../../src';

const exileNames = (s: GameState, p: 'p1' | 'p2'): string[] => s.zones.exile.filter((id) => s.objects[id]!.owner === p).map((id) => s.objects[id]!.defId);

describe('CR 616.1: equal replacement effects need no order', () => {
  it('Lightning Bolt cast into two opposing Leylines of the Void goes to exile with no question', () => {
    let s = scenario(['Leyline of the Void', 'Lightning Bolt', 'Mountain'], {
      p1: { battlefield: ['Mountain'], hand: ['Lightning Bolt'] },
      p2: { battlefield: ['Leyline of the Void', 'Leyline of the Void'] },
    });
    s = castAuto(s, 'Lightning Bolt', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }] });
    s = passBoth(s);
    expect(s.pending?.kind).not.toBe('chooseReplacement');
    expect(exileNames(s, 'p1')).toContain('Lightning Bolt');
    expect(zoneNames(s, 'graveyard', 'p1')).not.toContain('Lightning Bolt');
  });

  it('a draw under two Underrealm Liches asks no order and is replaced once', () => {
    let s = scenario(['Underrealm Lich', 'Mountain'], { p1: { battlefield: ['Underrealm Lich', 'Underrealm Lich'] } });
    const before = s.zones.library.p1!.length;
    for (let i = 0; i < 300 && s.pending && s.pending.kind !== 'chooseReplacement' && !(s.turn.number === 3 && s.turn.step === 'main1'); i++) {
      const d = s.pending;
      if (d.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d as { options: string[] }).options.slice(0, (d as { min: number }).min) });
      else s = pass(s);
    }
    expect(s.pending?.kind).not.toBe('chooseReplacement');
    expect(s.turn.number).toBe(3);
    expect(before - s.zones.library.p1!.length).toBe(3); // one draw, replaced once: three cards looked at, one to the hand, two to the graveyard
    expect(s.pending?.kind).not.toBe('chooseReplacement');
  });

  it('one Rest in Peace on each side: the same plain effect under two players does the same either way, so no question; the card is exiled', () => {
    let s = scenario(['Rest in Peace', 'Lightning Bolt', 'Mountain'], {
      p1: { battlefield: ['Mountain', 'Rest in Peace'], hand: ['Lightning Bolt'] },
      p2: { battlefield: ['Rest in Peace'] },
    });
    s = castAuto(s, 'Lightning Bolt', { answers: [{ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }] });
    s = passBoth(s);
    expect(s.pending?.kind).not.toBe('chooseReplacement');
    expect(s.zones.exile.map((id) => s.objects[id]!.defId)).toContain('Lightning Bolt');
    expect(s.zones.graveyard.p1!.map((id) => s.objects[id]!.defId)).not.toContain('Lightning Bolt');
  });
});
