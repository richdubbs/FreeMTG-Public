/** A-5 (CR 502.1, 702.26g): an Aura that phased out by itself phases in on its controller's untap step even when its host phased out after it. */
import { describe, expect, it } from 'vitest';
import { legalActions } from '../../../src/index';
import { act, advanceTo, find, pass, passBoth, scenario } from '../../m3/scenario';
import { cast, drive, target } from '../cr-examples/helpers';

describe('A-5: an Aura phased out directly does not wait for its host', () => {
  it("Pacifism phased out by Teferi's Protection phases in on Alice's next untap step, though the Angel phased out later", () => {
    let s = scenario(['Pacifism', "Teferi's Protection", 'Serra Angel', 'Haystack', 'Plains'], {
      p1: { hand: ['Pacifism', "Teferi's Protection"], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains'] },
      p2: { battlefield: ['Serra Angel', 'Haystack', 'Plains', 'Plains'] },
    });
    const angel = find(s, 'Serra Angel', 'battlefield');
    s = passBoth(cast(s, 'Pacifism', [target(angel)]));
    const pac = find(s, 'Pacifism', 'battlefield');
    expect(s.objects[pac]!.attachedTo).toBe(angel);
    s = passBoth(cast(s, "Teferi's Protection"));
    expect(s.objects[pac]!.phasedOut).toBe(true);
    expect(s.objects[angel]!.phasedOut).toBe(false);
    s = advanceTo(s, 2, 'main1');
    const hay = legalActions(s, 'p2').find((a) => a.kind === 'activate' && /Haystack/.test(a.label) && /phase/i.test(a.label));
    expect(hay).toBeDefined();
    s = passBoth(drive(act(s, hay!.action), [target(angel)]));
    expect(s.objects[angel]!.phasedOut).toBe(true);
    s = advanceTo(s, 3, 'upkeep');
    expect(s.objects[pac]?.zone === 'battlefield' && s.objects[pac]?.phasedOut === true).toBe(false);
  });

  it('an Aura that phased out with its host still waits for it', () => {
    let s = scenario(['Pacifism', 'Serra Angel', 'Haystack', 'Plains'], {
      p1: { hand: ['Pacifism'], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains'] },
      p2: { battlefield: ['Serra Angel', 'Haystack', 'Plains', 'Plains'] },
    });
    const angel = find(s, 'Serra Angel', 'battlefield');
    s = passBoth(cast(s, 'Pacifism', [target(angel)]));
    const pac = find(s, 'Pacifism', 'battlefield');
    s = advanceTo(s, 2, 'main1');
    const hay = legalActions(s, 'p2').find((a) => a.kind === 'activate' && /Haystack/.test(a.label) && /phase/i.test(a.label));
    s = passBoth(drive(act(s, hay!.action), [target(angel)]));
    expect([s.objects[angel]!.phasedOut, s.objects[pac]!.phasedOut]).toEqual([true, true]);
    s = advanceTo(s, 3, 'upkeep');
    expect([s.objects[angel]!.phasedOut, s.objects[pac]!.phasedOut]).toEqual([true, true]);
    s = advanceTo(s, 4, 'upkeep');
    expect([s.objects[angel]!.phasedOut, s.objects[pac]!.phasedOut]).toEqual([false, false]);
    expect(s.objects[pac]!.attachedTo).toBe(angel);
  });

  it("an Aura that phased out by itself does not phase in with its host on the host's controller's untap step", () => {
    let s = scenario(['Pacifism', "Teferi's Protection", 'Serra Angel', 'Haystack', 'Plains'], {
      p1: { hand: ['Pacifism', "Teferi's Protection"], battlefield: ['Plains', 'Plains', 'Plains', 'Plains', 'Plains'] },
      p2: { battlefield: ['Serra Angel', 'Haystack', 'Plains', 'Plains'] },
    });
    const angel = find(s, 'Serra Angel', 'battlefield');
    s = passBoth(cast(s, 'Pacifism', [target(angel)]));
    const pac = find(s, 'Pacifism', 'battlefield');
    s = passBoth(cast(s, "Teferi's Protection"));
    s = pass(s); // Alice passes with an empty stack in her main phase: Bob gets priority
    const hay = legalActions(s, 'p2').find((a) => a.kind === 'activate' && /Haystack/.test(a.label) && /phase/i.test(a.label));
    expect(hay).toBeDefined();
    s = passBoth(drive(act(s, hay!.action), [target(angel)]));
    expect([s.objects[angel]!.phasedOut, s.objects[pac]!.phasedOut]).toEqual([true, true]);
    s = advanceTo(s, 2, 'upkeep');
    expect([s.objects[angel]!.phasedOut, s.objects[pac]!.phasedOut]).toEqual([false, true]);
    s = advanceTo(s, 3, 'upkeep');
    expect(s.objects[pac]?.zone === 'battlefield' && s.objects[pac]?.phasedOut === true).toBe(false);
  });
});
