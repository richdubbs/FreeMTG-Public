// X of a spell with {X} in its mana cost: announced when its mana cost is paid (CR 601.2b, 107.3a); 0 when it is cast for an alternative cost with no X, such as
// Bolas's Citadel's "pay life equal to its mana value rather than pay its mana cost" (CR 107.3b, 118.9, from memory, unverified; Bolas's Citadel ruling 2019-05-03: X must be 0).
import { describe, expect, it } from 'vitest';
import { act, answer, legal, scenario } from '../../m3/scenario';

const L = (n: number, name: string): string[] => Array(n).fill(name);

describe('Fireball cast from the hand asks for X', () => {
  for (const [spell, land] of [['Fireball', 'Mountain']] as const) {
    it(`${spell} with three ${land}s: X from 0 to 2`, () => {
      const s0 = scenario([spell, land], { p1: { hand: [spell], battlefield: L(3, land), library: L(8, land) }, p2: { library: L(8, land) } });
      const s = act(s0, legal(s0, 'p1', 'cast').find((x) => x.label.includes(spell))!.action);
      expect(s.pending?.kind).toBe('chooseNumber');
      expect(s.pending).toMatchObject({ min: 0, max: 2 });
    });
  }
});

describe("Bolas's Citadel and a spell with {X} on top of the library", () => {
  it('X is 0: no X question, life equal to the mana value with X = 0', () => {
    const s0 = scenario(["Bolas's Citadel", 'Fireball', 'Swamp'], { p1: { battlefield: ["Bolas's Citadel"], library: ['Fireball', 'Swamp'] } });
    let s = act(s0, legal(s0, 'p1', 'cast').find((x) => /Fireball/.test(x.label))!.action);
    expect(s.pending?.kind).not.toBe('chooseNumber');
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    while (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true } as never);
    expect(s.players[0]!.life).toBe(19);
    expect(Object.values(s.objects).find((o) => o.zone === 'stack')?.stack?.x ?? 0).toBe(0);
  });
});
