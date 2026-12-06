/**
 * CR 702.140c, 702.140e: a mutating creature spell put under a melded permanent: the merged permanent is still the melded permanent, with the mutating card's
 * abilities too. Nothing is left to adjust by hand, so no by-hand notice.
 */
import { describe, expect, it } from 'vitest';
import { getChars, type GameState } from '../../../src/index';
import { passUntil } from '../../m4/helpers';
import { pass } from '../../m5/helpers';
import { answer, GEMRAZER, mutate, resolveTop, scenario, UNDER } from '../../m6/mutate/support';

const RATS = 'Graf Rats';
const SCAVENGERS = 'Midnight Scavengers';
const HOST = 'Chittering Host';

describe('mutating under a melded permanent', () => {
  it('Gemrazer under Chittering Host: still Chittering Host with Gemrazer\'s abilities; no by-hand notice', () => {
    let s: GameState = scenario([RATS, SCAVENGERS, HOST, GEMRAZER, 'Forest'], { p1: { battlefield: [RATS, SCAVENGERS, 'Forest', 'Forest', 'Forest', 'Forest'], hand: [GEMRAZER] } });
    s = passUntil(s, (x) => x.zones.stack.length > 0, 'the Graf Rats trigger');
    s = resolveTop(s);
    const host = s.zones.battlefield.find((id) => s.objects[id]!.defId === HOST)!;
    expect(host).toBeDefined();
    for (let i = 0; i < 40 && !(s.turn.step === 'main2' && s.pending?.kind === 'priority'); i++) {
      s = s.pending?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : pass(s);
    }
    expect(s.turn.step).toBe('main2');
    s = mutate(s, host);
    s = resolveTop(s, [UNDER]);
    if (s.pending?.kind === 'chooseOption') s = answer(s, UNDER);
    expect(s.objects[host]!.components?.length).toBe(3);
    const c = getChars(s, host);
    expect(c.name).toBe(HOST);
    expect(c.keywords.some((k) => k.keyword === 'reach')).toBe(true); // Gemrazer's
    expect(s.log.filter((l) => l.level === 'manual').map((l) => l.text)).toEqual([]);
  });
});
