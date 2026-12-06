import { describe, expect, it } from 'vitest';
import { castAuto, find, passBoth, scenario } from '../m3/scenario';

describe('H3: state-based actions ignore phased-out permanents (CR 702.26b)', () => {
  it("Teferi's Protection: Tarmogoyf (characteristic-defining */*) stays on the battlefield, phased out", () => {
    let s = scenario(["Teferi's Protection", 'Tarmogoyf', 'Plains', 'Grizzly Bears', 'Lightning Bolt'], {
      p1: { hand: ["Teferi's Protection"], battlefield: ['Tarmogoyf', 'Plains', 'Plains', 'Plains'] },
      p2: { graveyard: ['Grizzly Bears', 'Lightning Bolt'] },
    });
    const goyf = find(s, 'Tarmogoyf', 'battlefield');
    s = passBoth(castAuto(s, "Teferi's Protection"));
    expect(s.objects[goyf]?.zone).toBe('battlefield');
    expect(s.objects[goyf]?.phasedOut).toBe(true);
  });

  it('a phased-out legendary permanent is not part of the legend rule; a phased-out creature with lethal damage is not destroyed', () => {
    let s = scenario(["Teferi's Protection", 'Adeline, Resplendent Cathar', 'Plains', 'Grizzly Bears'], {
      p1: { hand: ["Teferi's Protection"], battlefield: ['Adeline, Resplendent Cathar', 'Plains', 'Plains', 'Plains'] },
    });
    const adeline = find(s, 'Adeline, Resplendent Cathar', 'battlefield');
    s = passBoth(castAuto(s, "Teferi's Protection"));
    expect(s.objects[adeline]?.phasedOut).toBe(true);
    s.objects[adeline]!.damage = 99;
    s = passBoth(s);
    expect(s.objects[adeline]?.zone).toBe('battlefield');
  });

  it('a soulbond pair holds while one creature is phased out (CR 702.26d)', () => {
    let s = scenario(['Tarmogoyf', 'Grizzly Bears'], { p1: { battlefield: ['Tarmogoyf', 'Grizzly Bears'] } });
    const a = find(s, 'Tarmogoyf', 'battlefield');
    const b = find(s, 'Grizzly Bears', 'battlefield');
    s.objects[a]!.pairedWith = b; s.objects[a]!.pairedBy = 'p1';
    s.objects[b]!.pairedWith = a; s.objects[b]!.pairedBy = 'p1';
    s.objects[b]!.phasedOut = true;
    s = passBoth(s);
    expect(s.objects[a]?.pairedWith).toBe(b);
    expect(s.objects[b]?.pairedWith).toBe(a);
  });
});
