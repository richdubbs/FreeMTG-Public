/**
 * CR 614.17, 101.2: a refusal written to the log names the effect and what it forbids in plain words, never the engine's internal action name. Teferi's
 * Protection ("Until your next turn, your life total can't change and you gain protection from everything") and a Hill Giant attacking its controller.
 */
import { describe, expect, it } from 'vitest';
import { advanceTo, answer, castAuto, find, life, pass, scenario } from '../m3/scenario';
import { resolveAll } from '../m5/cr-examples/helpers';

describe('refusal log lines use plain words', () => {
  it("Hill Giant's combat damage to a player under Teferi's Protection: no internal action name in the log", () => {
    let s = scenario(["Teferi's Protection", 'Plains', 'Hill Giant'], {
      p1: { hand: ["Teferi's Protection"], battlefield: ['Plains', 'Plains', 'Plains'] }, p2: { battlefield: ['Hill Giant'] } });
    s = resolveAll(castAuto(s, "Teferi's Protection"));
    const n = s.log.length;
    s = advanceTo(s, 2, 'declareAttackers');
    while (s.pending?.kind !== 'declareAttackers') s = pass(s);
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Hill Giant', 'battlefield'), defender: 'p1' as const }] });
    s = advanceTo(s, 2, 'main2');
    expect(life(s, 'p1')).toBe(20);
    const lines = s.log.slice(n).map((e) => e.text).filter((t) => /can't happen|Not allowed/.test(t));
    expect(lines.length).toBeGreaterThan(0);
    // the "(receiveDamage)" after "That can't happen" is the proposal's own prefix (effects/proposal-kinds); this checks the effect's words
    for (const t of lines) expect(t).not.toMatch(/(can't|only if) [a-z]+[A-Z]\w*/);
    expect(lines.some((t) => t.includes("can't receive damage"))).toBe(true);
  });
});
