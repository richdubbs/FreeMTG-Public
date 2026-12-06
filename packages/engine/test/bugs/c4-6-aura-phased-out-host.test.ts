/**
 * Bug C4-6: an Aura that phased out by itself phases in while its host is still phased out: the host is treated as though it doesn't exist (CR 702.26b), so
 * the Aura is attached to nothing and goes to its owner's graveyard (CR 704.5m); the host phases in later unenchanted.
 */
import { expect, it } from 'vitest';
import { legalActions } from '../../src/index';
import { act, advanceTo, find, passBoth, scenario } from '../m3/scenario';
import { cast, drive, target } from '../m5/cr-examples/helpers';

it('Pacifism phases in while its host is phased out', () => {
  let s = scenario(['Pacifism', "Teferi's Protection", 'Serra Angel', 'Haystack', 'Plains'], {
    p1: { hand: ['Pacifism', "Teferi's Protection"], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains'] },
    p2: { battlefield: ['Serra Angel', 'Haystack', 'Plains', 'Plains'] } });
  const angel = find(s, 'Serra Angel', 'battlefield');
  s = passBoth(cast(s, 'Pacifism', [target(angel)]));
  s = passBoth(cast(s, "Teferi's Protection"));
  s = advanceTo(s, 2, 'main1');
  const hay = legalActions(s, 'p2').find((a) => a.kind === 'activate' && /Haystack/.test(a.label) && /phase/i.test(a.label));
  s = passBoth(drive(act(s, hay!.action), [target(angel)]));
  s = advanceTo(s, 3, 'main1');
  find(s, 'Pacifism', 'graveyard');
  s = advanceTo(s, 4, 'main1');
  const a = s.objects[find(s, 'Serra Angel', 'battlefield')]!;
  expect(a.phasedOut).toBeFalsy();
  expect(s.zones.battlefield.some((id) => s.objects[id]!.attachedTo === a.id)).toBe(false);
});
