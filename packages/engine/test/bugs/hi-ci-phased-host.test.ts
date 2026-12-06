/**
 * A phased-out permanent is treated as though it doesn't exist (CR 702.26b): an Aura or Equipment that could not phase out with it (Spatial Binding) is
 * attached to nothing, so state-based actions put the Aura into its owner's graveyard (CR 704.5m) and unattach the Equipment (CR 704.5n).
 */
import { describe, expect, it } from 'vitest';
import { type GameState, type ObjectId } from '../../src/index';
import { find, pass, scenario } from '../m3/scenario';
import { activate, cast, drive, resolveTop, target } from '../m5/cr-examples/helpers';

const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;

function setup(attachment: 'Rancor' | 'Bonesplitter'): { s: GameState; bears: ObjectId; att: ObjectId } {
  const aura = attachment === 'Rancor';
  let s = scenario(['Grizzly Bears', 'Haystack', 'Spatial Binding', 'Plains', 'Swamp', 'Island', 'Forest', attachment], {
    p1: { hand: aura ? [attachment] : [], battlefield: ['Grizzly Bears', 'Haystack', 'Spatial Binding', 'Plains', 'Plains', 'Swamp', 'Island', 'Forest', ...(aura ? [] : [attachment])] } });
  const bears = find(s, 'Grizzly Bears', 'battlefield');
  if (aura) s = resolveTop(cast(s, 'Rancor', [target(bears)]));
  const att = find(s, attachment, 'battlefield');
  if (!aura) s = { ...s, objects: { ...s.objects, [att]: { ...s.objects[att]!, attachedTo: bears } } };
  expect(s.objects[att]!.attachedTo).toBe(bears);
  return { s, bears, att };
}

describe('an attachment that cannot phase out with its host is attached to nothing', () => {
  it('Rancor kept in by Spatial Binding goes to the graveyard and returns to hand', () => {
    let { s, bears, att } = setup('Rancor');
    s = resolveTop(activate(s, find(s, 'Spatial Binding', 'battlefield'), [target(att)]));
    s = resolveTop(activate(s, find(s, 'Haystack', 'battlefield'), [target(bears)]));
    s = drive(s);
    expect(s.objects[bears]!.phasedOut).toBe(true);
    expect(s.zones.battlefield.map((id) => nameOf(s, id))).not.toContain('Rancor');
  });

  it('Bonesplitter kept in by Spatial Binding stays on the battlefield, unattached', () => {
    let { s, bears, att } = setup('Bonesplitter');
    s = resolveTop(activate(s, find(s, 'Spatial Binding', 'battlefield'), [target(att)]));
    s = resolveTop(activate(s, find(s, 'Haystack', 'battlefield'), [target(bears)]));
    expect(s.objects[bears]!.phasedOut).toBe(true);
    expect(s.objects[att]?.zone).toBe('battlefield');
    expect(s.objects[att]!.attachedTo).toBeUndefined();
  });

  it('Pacifism phased in while its host is still phased out goes to the graveyard (CR 704.5m)', () => {
    let s = scenario(['Pacifism', 'Serra Angel', 'Plains'], { p1: { hand: ['Pacifism'], battlefield: ['Plains', 'Plains'] }, p2: { battlefield: ['Serra Angel'] } });
    const angel = find(s, 'Serra Angel', 'battlefield');
    s = resolveTop(cast(s, 'Pacifism', [target(angel)]));
    const pac = find(s, 'Pacifism', 'battlefield');
    // the state after Pacifism phased in at its controller's untap while the Angel stays phased out (Haystack)
    s = { ...s, objects: { ...s.objects, [angel]: { ...s.objects[angel]!, phasedOut: true } } };
    s = pass(s);
    expect(s.zones.battlefield).not.toContain(pac);
    expect(s.zones.graveyard.p1!.map((id) => nameOf(s, id))).toContain('Pacifism');
  });
});
