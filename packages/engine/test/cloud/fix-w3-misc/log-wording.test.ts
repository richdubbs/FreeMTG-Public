/**
 * Log lines a player reads: a face-down spell resolving (CR 708.2a: it has no name), "fights up to one target creature" with no target chosen (CR 601.2c,
 * 701.14a: nothing is illegal), and token creation (CR 111.4: "Goblin Token" is logged "a Goblin token").
 */
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../../src/index';
import { act, answer, find, scenario } from '../../m5/helpers';
import { castFaceDown, resolveAll, synthetic } from '../../m6/face-down/support';

const logOf = (s: GameState): string[] => s.log.map((l) => l.text);

describe('CR 708.2a: a face-down spell resolving is named as every player sees it', () => {
  it('"A face-down spell resolves and enters the battlefield ...", never a blank name', () => {
    const s0 = scenario(['Exalted Angel', 'Plains'], { p1: { hand: ['Exalted Angel'], battlefield: Array(6).fill('Plains') } });
    const s = resolveAll(castFaceDown(s0, 'Exalted Angel'));
    expect(s.zones.battlefield.some((id) => s.objects[id]!.faceDown === true)).toBe(true);
    const log = logOf(s);
    expect(log.some((l) => /^ resolves/.test(l))).toBe(false);
    expect(log).toContain("A face-down spell resolves and enters the battlefield under Alice's control.");
  });
});

describe('CR 601.2c, 701.14a: "fights up to one target creature" with no target chosen', () => {
  const MIGHT = synthetic('Test Might', 'Sorcery', '{G}', "Target creature you control gets +2/+2 until end of turn. Then it fights up to one target creature you don't control.");
  const game = () => scenario(['Grizzly Bears', 'Serra Angel', 'Forest'], {
    p1: { hand: ['Test Might'], battlefield: ['Grizzly Bears', 'Forest'] }, p2: { battlefield: ['Serra Angel'] }, defs: [MIGHT],
  });

  it('is not logged as an illegal target: no fight, and the log says no creature was chosen', () => {
    const s0 = game();
    expect(MIGHT.automation.level).toBe('full');
    const bears = find(s0, 'Grizzly Bears', 'battlefield', 'p1');
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Might', 'hand', 'p1') });
    let groups = 0;
    for (let i = 0; i < 6 && s.pending && s.pending.kind !== 'priority'; i++) {
      // the first target group: the Bears; the second ("up to one"): none
      if (s.pending.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: groups++ === 0 ? [{ kind: 'object', id: bears }] : [] });
      else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else break;
    }
    expect(groups).toBe(2);
    s = resolveAll(s);
    const log = logOf(s);
    expect(s.objects[find(s, 'Serra Angel', 'battlefield', 'p2')]!.damage ?? 0).toBe(0);
    expect(log).not.toContain('No fight happens: a creature that would fight is no longer a creature on the battlefield or is an illegal target.');
    expect(log).toContain('No fight happens: no creature was chosen for it.');
  });
});

describe('CR 111.4: a token is logged by its kind, with the right article', () => {
  it('"Alice creates 2 Goblin tokens." (not "Goblin Token tokens")', () => {
    const s0 = scenario(['Dragon Fodder', 'Mountain'], { p1: { hand: ['Dragon Fodder'], battlefield: Array(2).fill('Mountain') } });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Dragon Fodder', 'hand', 'p1') });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = resolveAll(s);
    const log = logOf(s);
    expect(log.some((l) => /Token tokens?\b/.test(l))).toBe(false);
    expect(log).toContain('Dragon Fodder resolves: Alice creates 2 Goblin tokens.');
  });

  it('an article by sound: "an Elf token"', () => {
    const ELF = synthetic('Test Elf Maker', 'Sorcery', '{G}', 'Create a 1/1 green Elf Warrior creature token.');
    const s0 = scenario(['Forest'], { p1: { hand: ['Test Elf Maker'], battlefield: ['Forest'] }, defs: [ELF] });
    let s = act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Elf Maker', 'hand', 'p1') });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    s = resolveAll(s);
    expect(logOf(s)).toContain('Test Elf Maker resolves: Alice creates an Elf Warrior token.');
  });
});
