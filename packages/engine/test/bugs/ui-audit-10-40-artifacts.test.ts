/**
 * Artifact interactions played in the browser app (audit 10-40): Urza, Lord High Artificer's "{5}" paid with its own "Tap an untapped artifact you control:
 * Add {U}." (CR 601.2g, 602.2b, 605.3a: mana abilities, those of the source included, may be activated while the cost is paid).
 */
import { describe, expect, it } from 'vitest';
import { act, answer, findAll, legal, scenario } from '../m3/scenario';

const L = (n: number, name: string): string[] => Array(n).fill(name);

describe("Urza, Lord High Artificer's {5} paid with its own mana ability", () => {
  const board = (extra: string[]) => scenario(['Urza, Lord High Artificer', 'Ornithopter', 'Sol Ring', 'Island'], {
    p1: { battlefield: ['Urza, Lord High Artificer', ...extra], library: L(5, 'Island') },
  });
  const fiveAbility = (s: ReturnType<typeof board>) => legal(s, 'p1').find((a) => /\{5\}: Shuffle your library/.test(a.label));

  it('is offered with Sol Ring and three other artifacts, and the automatic payment taps them for it', () => {
    let s = board(['Sol Ring', ...L(3, 'Ornithopter')]);
    const a = fiveAbility(s);
    expect(a).toBeTruthy();
    s = act(s, a!.action);
    for (let i = 0; i < 6 && s.pending?.kind === 'payCost'; i++) s = answer(s, { kind: 'payCost', auto: true });
    expect(s.pending?.kind).toBe('priority');
    expect(s.zones.stack.length).toBe(1);
    expect(findAll(s, 'Ornithopter', 'battlefield').every((id) => s.objects[id]!.tapped)).toBe(true);
  });

  it('is offered with five artifacts and no other mana', () => {
    expect(fiveAbility(board(L(5, 'Ornithopter')))).toBeTruthy();
  });

  it('is not offered with four artifacts and no other mana', () => {
    expect(fiveAbility(board(L(4, 'Ornithopter')))).toBeUndefined();
  });
});
