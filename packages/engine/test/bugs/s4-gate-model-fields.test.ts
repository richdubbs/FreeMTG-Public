/**
 * The render gate refuses a model whose fields the words do not show but the rest of the model fixes: the mana ability flag (CR 605.1a), the zones an
 * ability works in (CR 113.6, 601.2), the step an "if you do" reads (CR 608.2c, 603.12), a divided total and "another target" (CR 601.2d, 115.3), the
 * duration of a "skips their next" shield and the uses of a one-event replacement (CR 614.10, 614.1a), and a player target's count printed by a fold
 * (CR 115.1). Each case: the card's own ability passes, the changed one is refused; for the mana flag and the skip, the changed model also plays wrong.
 */
import { describe, expect, it } from 'vitest';
import { legalActions, renderGate } from '../../src/index';
import { compiledDef } from '../fixtures';
import { act, advanceTo, pool, scenario, zoneNames } from '../m3/scenario';
import { cast, resolveAll, target } from '../m5/cr-examples/helpers';

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

function abilityOf(name: string, pick: (a: any) => boolean = () => true): { ab: any; ctx: any; def: any } {
  const def: any = compiledDef(name);
  for (const f of def.faces ?? [def]) {
    const ab = (f.abilities ?? []).find((a: any) => a.kind !== 'keyword' && typeof a.text === 'string' && pick(a));
    if (ab) return { ab, def, ctx: { selfNames: [f.name ?? name, 'this token'], selfTypes: [...(f.types ?? []), ...(f.subtypes ?? [])] } };
  }
  throw new Error(`no ability of ${name}`);
}

const gateOk = (ab: any, ctx: any): boolean => renderGate(ab, String(ab.text).split('\n'), ctx).ok;

function expectRefused(name: string, change: (m: any) => void, pick?: (a: any) => boolean): void {
  const { ab, ctx } = abilityOf(name, pick);
  expect(gateOk(ab, ctx), `${name}: its own ability`).toBe(true);
  const m = clone(ab);
  change(m);
  expect(gateOk(m, ctx), `${name}: the changed ability`).toBe(false);
}

const withAbility = (def: any, from: any, to: any): any => {
  const d = clone(def);
  for (const f of d.faces ?? [d]) f.abilities = (f.abilities ?? []).map((a: any) => (JSON.stringify(a) === JSON.stringify(from) ? to : a));
  return d;
};

describe('the mana ability flag (CR 605.1a)', () => {
  it('Llanowar Elves: "{T}: Add {G}." flagged as not a mana ability is refused, and would use the stack', () => {
    expectRefused('Llanowar Elves', (m) => { m.isMana = false; }, (a) => a.kind === 'activated');
    const { ab, def } = abilityOf('Llanowar Elves', (a) => a.kind === 'activated');
    const m = clone(ab);
    m.isMana = false;
    const play = (d: any): { stack: number; pool: string } => {
      let s: any = scenario([], { defs: [d], p1: { battlefield: ['Llanowar Elves'] }, p2: {} });
      s = act(s, legalActions(s, 'p1').find((a: any) => a.kind === 'activate')!.action as any);
      return { stack: s.zones.stack.length, pool: pool(s, 'p1') };
    };
    expect(play(def)).toEqual({ stack: 0, pool: 'G' });
    expect(play(withAbility(def, ab, m)).stack).toBe(1);
  });
  it('a mana flag on an ability with a target or that is a loyalty ability is refused', () => {
    expectRefused('Llanowar Elves', (m) => { m.isLoyalty = true; }, (a) => a.kind === 'activated');
  });
});

describe('the zones an ability works in (CR 113.6, 601.2)', () => {
  it('Allosaurus Shepherd: "~ can\'t be countered." moved off the stack is refused', () => {
    expectRefused('Allosaurus Shepherd', (m) => { m.zone = ['battlefield']; }, (a) => JSON.stringify(a.zone) === '["stack"]');
  });
  it('"this spell costs less" works only on the stack; a cost change of other spells never only there', () => {
    expectRefused('Astral Confrontation', (m) => { m.zone = ['battlefield']; }, (a) => a.kind === 'static');
    expectRefused('Ancient Cellarspawn', (m) => { m.zone = ['stack']; }, (a) => a.kind === 'static');
  });
  it('"When you cast this spell" works on the stack; another trigger does not', () => {
    expectRefused('Ancestral Communion', (m) => { m.zone = ['battlefield']; }, (a) => a.kind === 'triggered');
    expectRefused('Llanowar Elves', (m) => { m.zone = ['stack']; }, (a) => a.kind === 'activated');
  });
  it('a zone named twice is refused', () => {
    expectRefused('Allosaurus Shepherd', (m) => { m.zone = ['stack', 'stack']; }, (a) => JSON.stringify(a.zone) === '["stack"]');
  });
});

describe('the step "if you do" reads (CR 608.2c, 603.12)', () => {
  it('Sourbread Auntie and Gutsplitter Gang: a condition on a step the ability does not have is refused', () => {
    expectRefused('Sourbread Auntie', (m) => { m.effect.steps[1].cond.step = 'move'; }, (a) => a.kind === 'triggered');
    expectRefused('Gutsplitter Gang', (m) => { m.effect.steps[1].cond.step = 'move'; }, (a) => a.kind === 'triggered');
  });
  it('Aspiring Champion: "If you do" on a step that comes after it is refused', () => {
    expectRefused('Aspiring Champion', (m) => { m.effect.steps[1].cond.step = 'hit'; }, (a) => a.kind === 'triggered');
  });
  it('Airlift Chaplain: "If you do not" on an earlier step that is not the instruction right before it is refused', () => {
    expectRefused('Airlift Chaplain', (m) => { Object.assign(m, JSON.parse(JSON.stringify(m).replace('{"cond":"did","step":"did","not":true}', '{"cond":"did","step":"chosen","not":true}'))); }, (a) => JSON.stringify(a).includes('{"cond":"did","step":"did","not":true}'));
  });
});

describe('targets: a divided total and "another target" (CR 601.2d, 115.3)', () => {
  it('Fire // Ice and Bounty of the Hunt: a divided total that is not the amount divided is refused', () => {
    expectRefused('Fire // Ice', (m) => { m.effect.targets[0].divide.total = 3; }, (a) => /divided/.test(a.text));
    expectRefused('Bounty of the Hunt', (m) => { m.effect.targets[0].divide.total = 4; }, (a) => a.kind === 'spell');
    expectRefused('Remedy', (m) => { m.effect.targets[0].divide.total = 6; });
  });
  it('Fate Transfer: "another target creature" that is distinct from itself is refused', () => {
    expectRefused('Fate Transfer', (m) => { m.effect.targets[1].distinctFrom = ['t1']; });
  });
  it('Soul Echo, Guild Feud, Struggle for Sanity, Dichotomancy: "target opponent" with a count of two is refused', () => {
    expectRefused('Soul Echo', (m) => { m.effect.targets[0].max = 2; }, (a) => a.kind === 'triggered');
    expectRefused('Guild Feud', (m) => { m.effect.targets[0].max = 2; });
    expectRefused('Struggle for Sanity', (m) => { m.effect.targets[0].max = 2; });
    expectRefused('Dichotomancy', (m) => { m.effect.targets[0].max = 2; });
  });
});

describe('"skips their next" and one-event replacements (CR 614.10, 614.1a)', () => {
  it('Fatigue: a skip that ends with the turn is refused, and lets the player draw', () => {
    expectRefused('Fatigue', (m) => { m.effect.steps[0].duration.d = 'endOfTurn'; });
    const { ab, def } = abilityOf('Fatigue');
    const m = clone(ab);
    m.effect.steps[0].duration.d = 'endOfTurn';
    const bobHand = (d: any): number => {
      let s: any = scenario(['Island'], { defs: [d], p1: { battlefield: ['Island', 'Island', 'Island'], hand: ['Fatigue'] }, p2: { hand: [] } });
      s = advanceTo(resolveAll(cast(s, 'Fatigue', [target('p2')])), 2, 'main1');
      return zoneNames(s, 'hand', 'p2').length;
    };
    expect(bobHand(def)).toBe(0);
    expect(bobHand(withAbility(def, ab, m))).toBe(1);
  });
  it('Brine Elemental, Eater of Days, Magosi: a skip shield that ends with the turn is refused', () => {
    for (const name of ['Brine Elemental', 'Eater of Days', 'Magosi, the Waterveil']) {
      const { ab } = abilityOf(name, (a) => JSON.stringify(a).includes('"b":"skip"') && JSON.stringify(a).includes('"d":"permanent"'));
      expectRefused(name, (m) => { Object.assign(m, JSON.parse(JSON.stringify(m).replace('"d":"permanent"', '"d":"endOfTurn"'))); }, (a) => JSON.stringify(a) === JSON.stringify(ab));
    }
  });
  it('Magma Spray and Wilt in the Heat: "If that creature would die this turn" with two uses is refused', () => {
    for (const name of ['Magma Spray', 'Wilt in the Heat']) {
      expectRefused(name, (m) => { Object.assign(m, JSON.parse(JSON.stringify(m).replace('"shield":{"uses":1}', '"shield":{"uses":2}'))); }, (a) => JSON.stringify(a).includes('"shield":{"uses":1}'));
    }
  });
});
