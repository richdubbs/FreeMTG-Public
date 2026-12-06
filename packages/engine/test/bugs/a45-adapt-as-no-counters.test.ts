import { describe, expect, it } from 'vitest';
import { legalActions, type GameState } from '../../src/index';
import { act, answer, find, pass, scenario } from '../m3/scenario';

/** Biomancer's Familiar: "The next time target creature adapts this turn, it adapts as though it had no +1/+1 counters on it." (CR 701.46a) */
const activate = (s: GameState, label: RegExp, target?: string): GameState => {
  const a = legalActions(s, 'p1').find((x) => label.test(x.label));
  if (a === undefined) throw new Error(`no action ${label}`);
  let t = act(s, a.action);
  if (t.pending?.kind === 'chooseTargets') t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target! }] });
  while (t.pending?.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true });
  return pass(pass(t));
};
const setup = (familiars: number, counters: number) =>
  scenario(['Incubation Druid', "Biomancer's Familiar", 'Forest'], {
    p1: { battlefield: [counters > 0 ? { name: 'Incubation Druid', counters: { '+1/+1': counters } } : 'Incubation Druid', ...Array(familiars).fill("Biomancer's Familiar"), ...Array(12).fill('Forest')] },
  });

describe("Biomancer's Familiar marks", () => {
  it('an adapt made before the mark does not use it up', () => {
    let s = setup(1, 0);
    const druid = find(s, 'Incubation Druid', 'battlefield');
    s = activate(s, /Incubation Druid.*Adapt/);
    expect(s.objects[druid]!.counters['+1/+1']).toBe(3);
    s = activate(s, /Biomancer's Familiar/, druid);
    s = activate(s, /Incubation Druid.*Adapt/);
    expect(s.objects[druid]!.counters['+1/+1']).toBe(6);
  }, 30000);

  it('two marks are both used up by the next adapt', () => {
    let s = setup(2, 1);
    const druid = find(s, 'Incubation Druid', 'battlefield');
    s = activate(s, /Biomancer's Familiar/, druid);
    s = activate(s, /Biomancer's Familiar/, druid);
    s = activate(s, /Incubation Druid.*Adapt/);
    s = activate(s, /Incubation Druid.*Adapt/);
    expect(s.objects[druid]!.counters['+1/+1']).toBe(4);
  }, 30000);

  it('mark, then two adapts: only the first ignores the counters', () => {
    let s = setup(1, 1);
    const druid = find(s, 'Incubation Druid', 'battlefield');
    s = activate(s, /Biomancer's Familiar/, druid);
    s = activate(s, /Incubation Druid.*Adapt/);
    s = activate(s, /Incubation Druid.*Adapt/);
    expect(s.objects[druid]!.counters['+1/+1']).toBe(4);
  }, 30000);
});
