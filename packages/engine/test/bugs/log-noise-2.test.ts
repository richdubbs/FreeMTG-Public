/**
 * Log noise, part 2: pairs of lines that say the same thing become one line.
 *  - CR 603.2, 603.3: a trigger put on the stack right after its "X triggers: <text>" line is told in that line, with whose ability it is and what was
 *    chosen ("Alice's Flametongue Kavu triggers targeting Grizzly Bears: ..."); with several triggers at once each keeps its own stack line (their order).
 *  - CR 605.3b, 601.2h: lands tapped one after another for a payment are one line, and the payment that spends exactly that mana joins it
 *    ("Alice pays {1}{G} by tapping Forest and Forest.").
 *  - CR 117.3d: players passing in succession are one line ("Alice and Bob pass.").
 *  - CR 608.2: an ability whose effect line already names its source is not also said to resolve; one whose effect line doesn't still is.
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/index';
import { answer, castAuto, passBoth, scenario } from '../m3/scenario';

const texts = (s: GameState, from = 0): string[] => s.log.slice(from).map((e) => e.text);

describe('log noise 2', () => {
  it('a trigger with nothing to choose: one line naming whose it is, and the payment and the passes are one line each', () => {
    let s = scenario(['Elvish Visionary', 'Forest'], { p1: { hand: ['Elvish Visionary'], battlefield: ['Forest', 'Forest'] } });
    const from = s.log.length;
    s = castAuto(s, 'Elvish Visionary');
    expect(texts(s, from)).toContain('Alice pays {1}{G} by tapping Forest and Forest.');
    expect(texts(s, from).filter((t) => / taps /.test(t) || / pays .* with /.test(t))).toEqual([]);
    s = passBoth(s);
    expect(texts(s, from)).toContain('Alice and Bob pass.');
    expect(texts(s, from).filter((t) => /^(Alice|Bob) passes\.$/.test(t))).toEqual([]);
    const line = s.log.slice(from).find((e) => /Elvish Visionary triggers/.test(e.text))!;
    expect(line.text).toBe("Alice's Elvish Visionary triggers: When Elvish Visionary enters, draw a card.");
    expect(line.level).toBe('action');
    expect(line.rules).toEqual(expect.arrayContaining(['CR 603.2', 'CR 603.3']));
    expect(texts(s, from).filter((t) => /triggered ability on the stack/.test(t))).toEqual([]);
  });

  it('a trigger with a target: the target is in the same line, also when its controller chose it', () => {
    let s = scenario(['Flametongue Kavu', 'Mountain', 'Grizzly Bears'], {
      p1: { hand: ['Flametongue Kavu'], battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain'] },
      p2: { battlefield: ['Grizzly Bears'] },
    });
    const from = s.log.length;
    s = passBoth(castAuto(s, 'Flametongue Kavu'));
    if (s.pending?.kind === 'chooseTargets') {
      const bears = s.zones.battlefield.find((id) => s.objects[id]!.defId === 'Grizzly Bears')!;
      s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }] });
    }
    expect(texts(s, from)).toContain("Alice's Flametongue Kavu triggers targeting Grizzly Bears: When Flametongue Kavu enters, it deals 4 damage to target creature.");
    expect(texts(s, from).filter((t) => /triggered ability on the stack/.test(t))).toEqual([]);
  });

  it('two copies of one trigger at once: one "triggers 2 times" line that also tells them put on the stack', () => {
    let s = scenario(['Soul Warden', 'Grizzly Bears', 'Forest'], { p1: { hand: ['Grizzly Bears'], battlefield: ['Soul Warden', 'Soul Warden', 'Forest', 'Forest'] } });
    const from = s.log.length;
    s = passBoth(castAuto(s, 'Grizzly Bears'));
    for (let i = 0; i < 4 && s.pending?.kind === 'order'; i++) s = answer(s, { kind: 'order', ids: s.pending.items.map((x) => x.id) });
    // two copies of one trigger: one line (log noise 3), its stack lines folded into it
    expect(texts(s, from).filter((t) => /Soul Warden triggers/.test(t))).toEqual(["Alice's Soul Warden triggers 2 times: Whenever another creature enters, you gain 1 life."]);
    expect(texts(s, from).filter((t) => /Soul Warden's triggered ability on the stack/.test(t))).toEqual([]);
  });

  it('"The ability of X resolves." only when no line of its effect names X', () => {
    let s = scenario(['Soul Warden', 'Elvish Visionary', 'Forest', 'Plains'], { p1: { hand: ['Elvish Visionary'], battlefield: ['Soul Warden', 'Forest', 'Forest'] } });
    const from = s.log.length;
    s = passBoth(castAuto(s, 'Elvish Visionary'));
    for (let i = 0; i < 6 && s.pending?.kind === 'order'; i++) s = answer(s, { kind: 'order', ids: s.pending.items.map((x) => x.id) });
    for (let i = 0; i < 4 && s.zones.stack.length > 0; i++) s = passBoth(s);
    expect(texts(s, from).some((t) => /gains 1 life \(Soul Warden\)/.test(t))).toBe(true);
    expect(texts(s, from)).not.toContain('The ability of Soul Warden resolves.');
    expect(texts(s, from)).toContain('The ability of Elvish Visionary resolves: Alice draws a card.'); // one effect line: said in the resolves line (log noise 3)
  });
});
