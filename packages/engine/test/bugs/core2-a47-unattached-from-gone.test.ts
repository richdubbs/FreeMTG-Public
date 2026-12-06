/**
 * "Whenever this Equipment becomes unattached from a permanent, destroy / sacrifice that permanent" (Captain's Hook, Grafted Exoskeleton): "that permanent"
 * is the one the Equipment was attached to. When that permanent left the battlefield, the trigger finds nothing to destroy or sacrifice and the Equipment
 * stays (CR 701.3d, 603.10a, 608.2h; cited from memory).
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { find, pass, scenario } from '../m3/scenario';
import { tweak } from '../m4/helpers';
import { cast, resolveAll, target } from '../m5/cr-examples/helpers';

const names = (s: GameState, p: 'p1' | 'p2') => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => s.objects[id]!.defId);

function equipped(equipment: string, spell: string, lands: string[]): { s: GameState; bears: string } {
  let s = scenario([equipment, 'Grizzly Bears', spell, ...new Set(lands)], { p1: { battlefield: [equipment, 'Grizzly Bears'] }, p2: { hand: [spell], battlefield: lands } });
  const bears = find(s, 'Grizzly Bears', 'battlefield');
  s = tweak(s, (t) => { t.objects[find(t, equipment, 'battlefield')]!.attachedTo = bears; });
  return { s: pass(s), bears };
}

describe('an Equipment whose creature left the battlefield', () => {
  it("Captain's Hook stays when its creature dies", () => {
    const { s: s0, bears } = equipped("Captain's Hook", 'Lightning Bolt', ['Mountain']);
    const s = resolveAll(cast(s0, 'Lightning Bolt', [target(bears)], 'p2'));
    expect(names(s, 'p1')).not.toContain('Grizzly Bears');
    expect(names(s, 'p1')).toContain("Captain's Hook");
  });

  it("Captain's Hook stays when its creature is returned to the hand", () => {
    const { s: s0, bears } = equipped("Captain's Hook", 'Unsummon', ['Island']);
    const s = resolveAll(cast(s0, 'Unsummon', [target(bears)], 'p2'));
    expect(names(s, 'p1')).toContain("Captain's Hook");
    expect(s.zones.hand.p1!.map((id) => s.objects[id]!.defId)).toContain('Grizzly Bears');
  });

  it('Grafted Exoskeleton is not sacrificed when its creature is returned to the hand', () => {
    const { s: s0, bears } = equipped('Grafted Exoskeleton', 'Unsummon', ['Island']);
    const s = resolveAll(cast(s0, 'Unsummon', [target(bears)], 'p2'));
    expect(names(s, 'p1')).toContain('Grafted Exoskeleton');
  });

  it('Grafted Exoskeleton destroyed: its creature is still sacrificed (the creature is still there)', () => {
    const { s: s0 } = equipped('Grafted Exoskeleton', 'Naturalize', ['Forest', 'Forest']);
    const s = resolveAll(cast(s0, 'Naturalize', [target(find(s0, 'Grafted Exoskeleton', 'battlefield'))], 'p2'));
    expect(names(s, 'p1')).not.toContain('Grizzly Bears');
    expect(s.zones.graveyard.p1!.map((id) => s.objects[id]!.defId)).toContain('Grizzly Bears');
  });
});
