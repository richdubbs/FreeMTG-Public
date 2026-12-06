/**
 * Telling Time: the other player's events do not tell which of the looked-at library cards went to the hand, on top or on the bottom (CR 400.2, 401.5; cited
 * from memory): a move the viewer cannot follow from or to a library carries no old id.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, eventsFor } from '../../src/index';
import { castAuto, pass, scenario } from '../m3/scenario';

describe('look at the top cards: hidden moves name no library id', () => {
  it('neither the card put into the hand nor the ones put on top or bottom keep their old id in the opponent\'s events', () => {
    let s = scenario(['Telling Time', 'Island', 'Forest', 'Grizzly Bears', 'Lightning Bolt', 'Serra Angel', 'Hill Giant'], { p1: { hand: ['Telling Time'],
      battlefield: ['Island', 'Island', 'Island', 'Island'], library: ['Forest', 'Grizzly Bears', 'Lightning Bolt', 'Island', 'Serra Angel', 'Hill Giant'] }, p2: { battlefield: ['Island'] } });
    s = castAuto(s, 'Telling Time');
    s = pass(pass(s));
    const top = new Set(s.zones.library.p1!.slice(0, 3));
    const all: unknown[] = [];
    for (let guard = 0; s.pending && s.pending.kind !== 'priority' && guard < 5; guard++) {
      const d = s.pending;
      if (d.kind !== 'chooseObjects') break;
      const r = applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseObjects', ids: d.options.slice(0, Math.max(1, d.min)) } });
      expect(r.error).toBeUndefined();
      all.push(...eventsFor(s, r.events, 'p2'));
      s = r.state;
    }
    const moves = all.filter((e): e is { type: 'zoneChanged'; oldId: string; from: string } => (e as { type: string }).type === 'zoneChanged');
    expect(moves.length).toBeGreaterThan(0);
    for (const m of moves) if (m.from === 'library') expect(top.has(m.oldId)).toBe(false);
  });
});
