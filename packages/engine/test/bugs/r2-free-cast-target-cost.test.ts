/**
 * Bug R-2: a spell cast while an effect resolves ("cast it without paying its mana cost") is never offered a number of targets whose extra cost ("costs {1} more
 * to cast for each target beyond the first") its caster can't pay: its decisions can't be cancelled, so such a cost would leave the game with no legal answer
 * (CR 601.2c, 601.2f, 601.2h, 608.2g).
 */
import { describe, expect, it } from 'vitest';
import { applyAction } from '../../src/index';
import { act, advanceTo, answer, find, pass, scenario } from '../m3/scenario';

const toEvocation = () => {
  let s = scenario(['Wild Evocation', 'Fireball', 'Grizzly Bears'], { p1: { battlefield: ['Wild Evocation'], hand: ['Fireball'] }, p2: { battlefield: ['Grizzly Bears'] } });
  s = advanceTo(s, 3, 'upkeep');
  while (s.pending?.kind === 'priority' && s.zones.stack.length > 0) s = pass(s); // Wild Evocation: Fireball is cast for free
  return s;
};

describe('R-2: free cast during a resolution with a per-target extra cost', () => {
  it('offers only as many targets as the caster can pay for (no mana: one)', () => {
    const s = toEvocation();
    expect(s.pending?.kind).toBe('chooseTargets');
    expect((s.pending as { max: number }).max).toBe(1);
  });

  it('a second target beyond what can be paid is refused, and one target resolves the cast', () => {
    const s = toEvocation();
    const d = s.pending as { id: string };
    const two = applyAction(s, { type: 'answer', player: 'p1', decisionId: d.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }, { kind: 'player', id: 'p2' }] } });
    expect(two.error).toBeDefined();
    const one = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] });
    expect(one.pending?.kind).not.toBe('payCost');
    expect(one.zones.stack.length).toBeGreaterThan(0); // Fireball is on the stack
  });

  it('with mana for one extra target, two targets are offered', () => {
    let s = scenario(['Wild Evocation', 'Fireball', 'Grizzly Bears', 'Mountain'], { p1: { battlefield: ['Wild Evocation', 'Mountain'], hand: ['Fireball'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = advanceTo(s, 3, 'upkeep');
    while (s.pending?.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
    expect(s.pending?.kind).toBe('chooseTargets');
    expect((s.pending as { max: number }).max).toBe(2);
  });

  it('an ordinary cast (cancellable) keeps every target count its text allows', () => {
    let s = scenario(['Fireball', 'Grizzly Bears', 'Mountain'], { p1: { battlefield: ['Mountain'], hand: ['Fireball'] }, p2: { battlefield: ['Grizzly Bears'] } });
    s = advanceTo(s, 1, 'main1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Fireball', 'hand', 'p1') });
    expect(s.pending?.kind).toBe('chooseTargets');
    expect((s.pending as { max: number }).max).toBe(3);
  });

  // Kopala, Warden of Waves: "Spells your opponents cast that target a Merfolk you control cost {2} more to cast."
  const kopala = (spell: string, p2: string[], lands: string[] = []) => {
    let s = scenario(['Wild Evocation', spell, 'Kopala, Warden of Waves', 'Grizzly Bears', 'Mountain'], { p1: { battlefield: ['Wild Evocation', ...lands], hand: [spell] }, p2: { battlefield: p2 } });
    s = advanceTo(s, 3, 'upkeep');
    while (s.pending?.kind === 'priority' && s.zones.stack.length > 0) s = pass(s);
    return s;
  };

  it("a candidate the caster can't pay for is not offered, and the others keep the count they can pay for", () => {
    const s = kopala('Fireball', ['Kopala, Warden of Waves', 'Grizzly Bears'], ['Mountain']);
    const d = s.pending as { kind: string; objects: string[]; max: number };
    expect(d.kind).toBe('chooseTargets');
    expect(d.objects).not.toContain(find(s, 'Kopala, Warden of Waves', 'battlefield', 'p2'));
    expect(d.objects).toContain(find(s, 'Grizzly Bears', 'battlefield', 'p2'));
    expect(d.max).toBe(2);
    const two = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield', 'p2') }, { kind: 'player', id: 'p2' }] });
    expect(two.pending?.kind).toBe('payCost');
    expect((two.pending as { autoPayable: boolean }).autoPayable).toBe(true);
  });

  it('a single fixed target is offered only among the candidates the caster can pay for', () => {
    const s = kopala('Lightning Bolt', ['Kopala, Warden of Waves', 'Grizzly Bears']);
    const d = s.pending as { kind: string; objects: string[] };
    expect(d.kind).toBe('chooseTargets');
    expect(d.objects).toEqual([find(s, 'Grizzly Bears', 'battlefield', 'p2')]);
  });
});
