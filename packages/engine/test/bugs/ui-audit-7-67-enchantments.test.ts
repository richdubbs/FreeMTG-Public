/**
 * Live enchantment games: the log says why a bestowed Aura comes off when the creature it enchanted leaves the battlefield (CR 702.103f).
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { act, castAuto, find, pass, scenario } from '../m3/scenario';

const target = (id: string) => ({ kind: 'chooseTargets' as const, targets: [{ kind: 'object' as const, id }] });
const resolve = (s: GameState): GameState => { for (let i = 0; i < 6 && s.zones.stack.length > 0 && s.pending?.kind === 'priority'; i++) s = pass(s); return s; };
const texts = (s: GameState, from = 0): string[] => s.log.slice(from).map((l) => l.text);

describe('a bestowed Aura whose creature left the battlefield', () => {
  it('says the creature left, not "attached to an illegal object", and that it is a creature again', () => {
    let s = scenario(['Swords to Plowshares', 'Grizzly Bears', 'Boon Satyr', 'Plains'], { p1: { hand: ['Swords to Plowshares'], battlefield: ['Plains', 'Grizzly Bears', 'Boon Satyr'] } });
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    const satyr = s.objects[find(s, 'Boon Satyr', 'battlefield')]!;
    satyr.attachedTo = bears;
    satyr.bestowed = true;
    const n = s.log.length;
    s = resolve(castAuto(s, 'Swords to Plowshares', { answers: [target(bears)] }));
    expect(texts(s, n)).toContain('Boon Satyr becomes unattached (the permanent it was attached to left the battlefield).');
    expect(texts(s, n)).toContain('Boon Satyr is no longer attached to anything: it stops being bestowed and is a creature again.');
    expect(texts(s, n).join('\n')).not.toContain('illegal object');
    expect(s.objects[satyr.id]?.zone).toBe('battlefield');
  });

  it('a bestowed Aura on a permanent still on the battlefield but no longer a creature keeps the old reason', () => {
    let s = scenario(['Boon Satyr', 'Plains'], { p1: { battlefield: ['Plains', 'Boon Satyr'] } });
    const satyr = s.objects[find(s, 'Boon Satyr', 'battlefield')]!;
    satyr.attachedTo = find(s, 'Plains', 'battlefield');
    satyr.bestowed = true;
    s = pass(pass(act(s, { type: 'pass', player: 'p1' })));
    expect(texts(s)).toContain('Boon Satyr becomes unattached (a bestowed Aura attached to an illegal object).');
  });
});
