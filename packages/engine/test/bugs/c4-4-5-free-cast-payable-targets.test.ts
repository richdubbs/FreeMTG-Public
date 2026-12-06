/**
 * A spell cast while an effect resolves (its decisions can't be cancelled) is offered exactly the targets with which its total cost can be paid, judged over
 * the whole set of candidates, not the first ones in list order; with no payable choice at all it is not cast and no target is asked for
 * (CR 601.2c, 601.2f-h, 608.2g).
 */
import { describe, expect, it } from 'vitest';
import { applyAction } from '../../src/index';
import { advanceTo, answer, find, pass, scenario } from '../m3/scenario';

const toCast = <S extends { pending?: unknown; zones: { stack: unknown[] } }>(s0: S, step: (s: S) => S): S => {
  let s = s0;
  for (let i = 0; i < 10 && (s.pending as { kind?: string } | null)?.kind === 'priority' && s.zones.stack.length > 0; i++) s = step(s);
  return s;
};

describe('free cast whose every legal target makes it cost more (Doom Blade at Kopala)', () => {
  it('is not cast: no target question, no payment, the card stays in hand', () => {
    let s = scenario(['Wild Evocation', 'Doom Blade', 'Kopala, Warden of Waves'], { p1: { battlefield: ['Wild Evocation'], hand: ['Doom Blade'] }, p2: { battlefield: ['Kopala, Warden of Waves'] } });
    s = advanceTo(s, 3, 'upkeep');
    s = toCast(s, pass);
    expect(s.pending?.kind).not.toBe('chooseTargets');
    expect(s.pending?.kind).not.toBe('payCost');
    expect(find(s, 'Doom Blade', 'hand', 'p1')).toBeDefined();
    expect(find(s, 'Kopala, Warden of Waves', 'battlefield', 'p2')).toBeDefined();
    expect(s.log.some((e) => /can't cast Doom Blade/.test(e.text))).toBe(true);
    expect(pass(s).pending).not.toBeNull();
  });

  it('with mana for the increase, Kopala is offered and the cast is paid', () => {
    let s = scenario(['Wild Evocation', 'Doom Blade', 'Kopala, Warden of Waves', 'Swamp'], { p1: { battlefield: ['Wild Evocation', 'Swamp', 'Swamp'], hand: ['Doom Blade'] }, p2: { battlefield: ['Kopala, Warden of Waves'] } });
    s = advanceTo(s, 3, 'upkeep');
    s = toCast(s, pass);
    expect(s.pending?.kind).toBe('chooseTargets');
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Kopala, Warden of Waves', 'battlefield', 'p2')! }] });
    if (s.pending?.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    expect(s.zones.stack.some((id) => s.objects[id]?.defId === 'Doom Blade')).toBe(true);
  });
});

describe('free Fireball with a dear candidate first in the list (Kopala)', () => {
  const setup = (order: string[]) => {
    let s = scenario(['Wild Evocation', 'Fireball', 'Kopala, Warden of Waves', 'Grizzly Bears', 'Mountain'], { p1: { battlefield: ['Wild Evocation', 'Mountain', 'Mountain'], hand: ['Fireball'] }, p2: { battlefield: order } });
    s = advanceTo(s, 3, 'upkeep');
    return toCast(s, pass);
  };

  for (const order of [['Kopala, Warden of Waves', 'Grizzly Bears'], ['Grizzly Bears', 'Kopala, Warden of Waves']]) {
    it(`offers up to three targets (${order[0]} first) and accepts Bears + both players`, () => {
      let s = setup(order);
      expect(s.pending?.kind).toBe('chooseTargets');
      const d = s.pending as unknown as { max: number; objects: string[]; players: string[] };
      expect(d.max).toBeGreaterThanOrEqual(3);
      expect(d.objects).toContain(find(s, 'Kopala, Warden of Waves', 'battlefield', 'p2'));
      const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2')!;
      const two = applyAction(s, { type: 'answer', player: 'p1', decisionId: (s.pending as { id: string }).id, answer: { kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }, { kind: 'player', id: 'p2' }] } });
      expect(two.error).toBeUndefined();
      s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: bears }, { kind: 'player', id: 'p2' }, { kind: 'player', id: 'p1' }] });
      expect(s.pending?.kind).not.toBe('chooseTargets');
    });
  }

  it('refuses a set with Kopala and two more (cost {4}) and asks again', () => {
    const s = setup(['Kopala, Warden of Waves', 'Grizzly Bears']);
    const kop = find(s, 'Kopala, Warden of Waves', 'battlefield', 'p2')!;
    const bad = applyAction(s, { type: 'answer', player: 'p1', decisionId: (s.pending as { id: string }).id, answer: { kind: 'chooseTargets', targets: [{ kind: 'object', id: kop }, { kind: 'player', id: 'p2' }, { kind: 'player', id: 'p1' }] } });
    expect(bad.error).toBeDefined();
  });
});

describe('free cast of an "up to one target" spell whose every candidate makes it cost more', () => {
  it('is cast with no target (Impractical Joke at Kopala, no mana)', () => {
    let s = scenario(['Wild Evocation', 'Impractical Joke', 'Kopala, Warden of Waves'], { p1: { battlefield: ['Wild Evocation'], hand: ['Impractical Joke'] }, p2: { battlefield: ['Kopala, Warden of Waves'] } });
    s = advanceTo(s, 3, 'upkeep');
    s = toCast(s, pass);
    if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [] });
    expect(s.pending?.kind).not.toBe('payCost');
    expect(s.log.some((e) => /can't cast Impractical Joke/.test(e.text))).toBe(false);
    expect(s.zones.hand.p1!.some((id) => s.objects[id]!.defId === 'Impractical Joke')).toBe(false); // cast
  });
});
