/**
 * Spark Double: "except it enters with an additional +1/+1 counter on it if it's a creature" (CR 707.9e, 614.12; from memory, unverified): judged on the
 * permanent as it would exist on the battlefield, with the continuous effects that already exist and would apply to it.
 */
import { describe, expect, it } from 'vitest';
import { getChars } from '../../src/index';
import { find, scenario } from '../m3/scenario';
import { cast, resolveAll } from '../m5/cr-examples/helpers';

const spark = (others: string[], pick: string) => {
  let s = scenario(['Spark Double', 'Island', ...others], {
    p1: { hand: ['Spark Double'], battlefield: [...others.map((n) => (n === 'Jace Beleren' ? { name: n, counters: { loyalty: 3 } } : n)), 'Island', 'Island', 'Island', 'Island'] } });
  const before = new Set(s.zones.battlefield);
  const chosen = find(s, pick, 'battlefield', 'p1');
  s = cast(s, 'Spark Double', []);
  s = resolveAll(s, [{ kind: 'chooseObjects', ids: [chosen] }]);
  const id = s.zones.battlefield.find((x) => !before.has(x) && getChars(s, x).name === pick)!;
  return { s, id };
};

describe('Spark Double copying a noncreature that an existing effect makes a creature', () => {
  it('March of the Machines: a copy of Sol Ring enters with a +1/+1 counter (2/2)', () => {
    const { s, id } = spark(['March of the Machines', 'Sol Ring'], 'Sol Ring');
    expect(s.objects[id]!.counters['+1/+1']).toBe(1);
    expect(Number(getChars(s, id).power)).toBe(2);
  });

  it('two Opalescence: a copy of one enters with a +1/+1 counter (5/5)', () => {
    const { s, id } = spark(['Opalescence', 'Opalescence'], 'Opalescence');
    expect(s.objects[id]!.counters['+1/+1']).toBe(1);
    expect(Number(getChars(s, id).power)).toBe(5);
  });

  it('the negative case: a copy of a planeswalker (Jace Beleren) gets no +1/+1 counter', () => {
    const { s, id } = spark(['Jace Beleren'], 'Jace Beleren');
    expect(s.objects[id]!.counters['+1/+1'] ?? 0).toBe(0);
  });
});
