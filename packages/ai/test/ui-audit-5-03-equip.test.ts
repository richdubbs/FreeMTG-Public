/**
 * Equip targets (CR 702.6): before combat the Equipment goes on a creature that can attack this turn, not on one that is summoning sick (CR 302.6),
 * tapped, or a defender (CR 702.3b).
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type Action, type GameState } from '@openmtg/engine';
import { act, scenario, type Zones } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

const ai = (s: GameState): Action => { const v = viewFor(s, s.pending!.player); return chooseAction(v, v.pending!, 'scenario'); };

/** The creature the bot equips with its first action. */
function equipped(cards: string[], p1: Zones): string {
  let s = scenario(cards, { p1 });
  const a = ai(s);
  expect(a.type).toBe('activate');
  s = act(s, a);
  expect(s.pending!.kind).toBe('chooseTargets');
  const t = ai(s) as Extract<Action, { type: 'answer' }>;
  const id = (t.answer as { targets: { id: string }[] }).targets[0]!.id;
  return s.defs[s.objects[id]!.defId]!.name;
}

describe('equip before combat', () => {
  it('equips the creature that can attack now, not a bigger summoning-sick one', () => {
    expect(equipped(['Mountain', 'Bonesplitter', 'Grizzly Bears', 'Craw Wurm'], { battlefield: ['Bonesplitter', 'Grizzly Bears', { name: 'Craw Wurm', since: 1 }, 'Mountain'] })).toBe('Grizzly Bears');
  });

  it('equips the creature that can attack now, not a bigger tapped one', () => {
    expect(equipped(['Mountain', 'Bonesplitter', 'Grizzly Bears', 'Craw Wurm'], { battlefield: ['Bonesplitter', 'Grizzly Bears', { name: 'Craw Wurm', tapped: true }, 'Mountain'] })).toBe('Grizzly Bears');
  });

  it('a +2/+0 Equipment goes on an attacker, not on a wall that can never attack', () => {
    expect(equipped(['Mountain', 'Bonesplitter', 'Grizzly Bears', 'Wall of Stone'], { battlefield: ['Bonesplitter', 'Grizzly Bears', 'Wall of Stone', 'Mountain'] })).toBe('Grizzly Bears');
  });

  it('with every creature able to attack it still picks the best one', () => {
    expect(equipped(['Mountain', 'Bonesplitter', 'Grizzly Bears', 'Craw Wurm'], { battlefield: ['Bonesplitter', 'Grizzly Bears', 'Craw Wurm', 'Mountain'] })).toBe('Craw Wurm');
  });
});
