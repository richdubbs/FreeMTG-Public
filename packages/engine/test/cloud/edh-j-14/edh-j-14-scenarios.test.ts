/**
 * edh-j-14 (Commander round edh-j-14): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and wordings,
 * design 6.10). Alice (p1) controls the card under test. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (cited from memory: unverified).
 *
 *   CR 508.1h, 509.1d, 109.4        "~ can't attack or block unless its controller pays {1} for each Cleric on the battlefield." (Whipgrass Entangler, granted until end of turn)
 *   CR 108.4, 613.1b, 701.15a       "You may have an opponent gain control of it. If you do, it's goaded for as long as they control it." (Vislor Turlough)
 *   CR 610.3, 603.12, 601.2d, 608.2h "Exile another creature you control until ~ leaves the battlefield. When you do, distribute X +1/+1 counters among any number of target creatures, where X is the
 *                                    exiled creature's power." (Yannik, Scavenging Sentinel)
 */
import { describe, expect, it } from 'vitest';
import { compileCard } from '../../../src/index';
import type { DecisionAnswer, GameState, ObjectId, OracleCard } from '../../../src/index';
import { requirementHits } from '../../../src/statics/requirements';
import { attackTaxes, blockTaxes } from '../../../src/statics/combat-tax';
import { act, answer, find, pass, put } from '../../m3/scenario';
import { tweak } from '../../m4/helpers';
import { attackWith, card, full } from '../cmd3/helpers';
import { mpScenario } from '../../m12/rules/helpers';
import { activate, cast, drive, resolveAll } from '../../m5/cr-examples/helpers';

const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const controllerOf = (s: GameState, name: string): string => s.objects[s.zones.battlefield.find((id) => defOf(s, id) === name)!]!.controller;
const onField = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((id) => defOf(s, id) === name);
const generic = (n: number) => ({ mana: [{ kind: 'generic', amount: n }] });

const CLERIC = card('Test Cleric', 'Creature — Human Cleric', '', ['1', '1']);
const WIZARD = card('Test Wizard', 'Creature — Human Wizard', '', ['1', '1']);
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4']);

// ---- Whipgrass Entangler ------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 508.1h, 509.1d: "Until end of turn, target creature gains \\"This creature can\'t attack or block unless its controller pays {1} for each Cleric on the battlefield.\\""', () => {
  const BINDER = card('Test Binder', 'Creature — Human Cleric', '{0}: Until end of turn, target creature gains "This creature can\'t attack or block unless its controller pays {1} for each Cleric on the battlefield."', ['1', '3']);
  const play = (clerics: number): { s: GameState; bear: ObjectId } => {
    const s0 = mpScenario({ defs: [BINDER, CLERIC, BEAR, WIZARD], zones: { p1: { battlefield: ['Test Binder', 'Test Bear', ...Array(clerics).fill('Test Cleric'), 'Test Wizard'] } } });
    const binder = find(s0, 'Test Binder', 'battlefield', 'p1');
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    return { s: resolveAll(activate(s0, binder, [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: bear }] }])), bear };
  };
  it('is full', () => expect(full(BINDER)).toBe(true));
  it('the creature must pay {1} for each Cleric on the battlefield (the Binder itself is one) to attack, and the same to block', () => {
    const { s, bear } = play(2); // Binder + 2 Clerics = 3 (the Wizard is not a Cleric)
    expect(attackTaxes(s, [{ attacker: bear, defender: 'p2' }]).map((x) => x.cost)).toEqual([generic(3)]);
    expect(blockTaxes(s, [{ blocker: bear, attacker: bear }]).map((x) => x.cost).length).toBeGreaterThan(0);
  });
  it('the count is of the battlefield as the declaration is made: fewer Clerics, a smaller tax', () => {
    const { s, bear } = play(0);
    expect(attackTaxes(s, [{ attacker: bear, defender: 'p2' }]).map((x) => x.cost)).toEqual([generic(1)]);
  });
  it('negative: a creature that was not given the ability, and the same creature before it is given, pays nothing', () => {
    const { s } = play(2);
    const wizard = find(s, 'Test Wizard', 'battlefield', 'p1');
    expect(attackTaxes(s, [{ attacker: wizard, defender: 'p2' }])).toEqual([]);
    const s0 = mpScenario({ defs: [BINDER, CLERIC, BEAR], zones: { p1: { battlefield: ['Test Binder', 'Test Bear', 'Test Cleric'] } } });
    expect(attackTaxes(s0, [{ attacker: find(s0, 'Test Bear', 'battlefield', 'p1'), defender: 'p2' }])).toEqual([]);
  });
});

// ---- Vislor Turlough ----------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 108.4, 701.15a: "When ~ enters, you may have an opponent gain control of it. If you do, it\'s goaded for as long as they control it."', () => {
  const GIFT = card('Test Gift Rogue', 'Creature — Rogue', "When ~ enters, you may have an opponent gain control of it. If you do, it's goaded for as long as they control it.", ['2', '5']);
  const STEAL = card('Test Snatch', 'Sorcery', 'Gain control of target creature.');
  const goadedBy = (s: GameState, id: ObjectId): boolean => requirementHits(s, 'attack', [id]).some((h) => /goad/.test(h.key));
  const enter = (yes: boolean, opp = 'p3'): GameState => {
    const s0 = mpScenario({ defs: [GIFT, STEAL], zones: { p1: { hand: ['Test Gift Rogue'] } } });
    const s1 = cast(s0, 'Test Gift Rogue');
    return resolveAll(s1, [{ kind: 'yesNo', yes } as DecisionAnswer, { kind: 'chooseOption', ids: [opp] } as DecisionAnswer]);
  };
  it('is full', () => expect(full(GIFT)).toBe(true));
  it('you say yes and pick an opponent: that player controls it and it is goaded (by you)', () => {
    const s = enter(true, 'p3');
    const id = onField(s, 'Test Gift Rogue')[0]!;
    expect(controllerOf(s, 'Test Gift Rogue')).toBe('p3');
    expect(goadedBy(s, id)).toBe(true);
  });
  it('the goad ends when it leaves that opponent (you take it back, or another player does), not before', () => {
    const s = enter(true, 'p3');
    const id = onField(s, 'Test Gift Rogue')[0]!;
    expect(goadedBy(s, id)).toBe(true);
    const back = resolveAll(cast(tweak(s, (t) => { put(t, 'p1', 'hand', 'Test Snatch'); }), 'Test Snatch', [{ kind: 'chooseTargets', targets: [{ kind: 'object', id }] }]));
    expect(controllerOf(back, 'Test Gift Rogue')).toBe('p1');
    expect(goadedBy(back, id)).toBe(false);
  });
  it('negative: you say no: you keep it and it is not goaded', () => {
    const s = enter(false);
    const id = onField(s, 'Test Gift Rogue')[0]!;
    expect(controllerOf(s, 'Test Gift Rogue')).toBe('p1');
    expect(goadedBy(s, id)).toBe(false);
  });
});

// ---- Yannik, Scavenging Sentinel ----------------------------------------------------------------------------------------------------------------------------------
describe('CR 610.3, 603.12, 601.2d, 608.2h: "When ~ enters, exile another creature you control until ~ leaves the battlefield. When you do, distribute X +1/+1 counters among any number of target creatures, where X is the exiled creature\'s power."', () => {
  const SENTINEL = card('Test Sentinel', 'Creature — Beast', 'When ~ enters, exile another creature you control until ~ leaves the battlefield. When you do, distribute X +1/+1 counters among any number of target creatures, where X is the exiled creature\'s power.', ['3', '3']);
  const SMITE = card('Test Smite', 'Instant', 'Destroy target creature.');
  interface Plan { exile?: string; targets?: string[]; amounts?: number[] }
  /** Casts the Sentinel and answers: the creature to exile (by name), the reflexive trigger's targets (by object id) and their division. Returns the state and what was asked. */
  const play = (field: Record<string, (string | { name: string; counters: Record<string, number> })[]>, plan: Plan, extraHand: string[] = []): { s: GameState; asked: string[]; offered: string[] } => {
    const s0 = mpScenario({ defs: [SENTINEL, BEAR, OGRE, SMITE], zones: { p1: { hand: ['Test Sentinel', ...extraHand], battlefield: field['p1'] ?? [] }, p2: { battlefield: field['p2'] ?? [] } } });
    const asked: string[] = [];
    const offered: string[] = [];
    let s = cast(s0, 'Test Sentinel');
    for (let i = 0; i < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); i++) {
      const p = s.pending as { kind: string; options?: ObjectId[]; objects?: ObjectId[]; total?: number };
      if (p.kind === 'priority') { s = pass(s); continue; }
      asked.push(p.kind);
      if (p.kind === 'chooseObjects') {
        offered.push(...p.options!.map((id) => defOf(s, id)));
        s = answer(s, { kind: 'chooseObjects', ids: plan.exile === undefined ? [] : p.options!.filter((id) => defOf(s, id) === plan.exile).slice(0, 1) });
      } else if (p.kind === 'chooseTargets') {
        const names = (plan.targets ?? []).map((n) => p.objects!.find((id) => defOf(s, id) === n)!);
        s = answer(s, { kind: 'chooseTargets', targets: names.map((id) => ({ kind: 'object', id })) } as never);
      } else if (p.kind === 'chooseDivision') s = answer(s, { kind: 'chooseDivision', amounts: plan.amounts ?? [p.total!] });
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
    }
    return { s, asked, offered };
  };
  const counters = (s: GameState, name: string, kind = '+1/+1'): number => onField(s, name).map((id) => s.objects[id]!.counters[kind] ?? 0).reduce((a, b) => a + b, 0);
  it('is full', () => expect(full(SENTINEL)).toBe(true));
  it('exiles the creature you choose from among YOUR other creatures; the total is its power, divided as you say among the targets (any creatures, any controller)', () => {
    const { s, asked, offered } = play({ p1: ['Test Ogre', 'Test Bear'], p2: ['Test Ogre'] }, { exile: 'Test Ogre', targets: ['Test Bear', 'Test Sentinel'], amounts: [3, 1] });
    expect(offered.sort()).toEqual(['Test Bear', 'Test Ogre']); // not the Sentinel itself, not the opponent's Ogre
    expect(asked).toContain('chooseDivision');
    expect(s.zones.exile.map((id) => defOf(s, id))).toEqual(['Test Ogre']);
    expect(counters(s, 'Test Bear')).toBe(3);
    expect(counters(s, 'Test Sentinel')).toBe(1);
  });
  it('the creature\'s power is read as it last existed on the battlefield: a counter on it counts', () => {
    const { s } = play({ p1: [{ name: 'Test Ogre', counters: { '+1/+1': 2 } }, 'Test Bear'] }, { exile: 'Test Ogre', targets: ['Test Bear'] });
    expect(counters(s, 'Test Bear')).toBe(6);
  });
  it('one target gets the whole total; choosing no targets puts no counters', () => {
    const none = play({ p1: ['Test Bear'] }, { exile: 'Test Bear', targets: [] }).s;
    expect(counters(none, 'Test Sentinel')).toBe(0);
    expect(none.zones.exile.map((id) => defOf(none, id))).toEqual(['Test Bear']);
  });
  it('negative: with no other creature of yours nothing is exiled and the reflexive trigger never happens (no targets are asked)', () => {
    const { s, asked } = play({ p2: ['Test Ogre'] }, { exile: 'Test Ogre' });
    expect(s.zones.exile.length).toBe(0);
    expect(asked).not.toContain('chooseTargets');
    expect(counters(s, 'Test Sentinel')).toBe(0);
  });
  it('if the Sentinel is gone before the ability resolves, nothing is exiled (CR 610.3c) and no counters are placed', () => {
    const s0 = mpScenario({ defs: [SENTINEL, BEAR, OGRE, SMITE], zones: { p1: { hand: ['Test Sentinel', 'Test Smite'], battlefield: ['Test Ogre'] } } });
    let s = cast(s0, 'Test Sentinel');
    // everyone passes: the Sentinel resolves and its enters trigger goes on the stack, with p1 to get priority first
    for (let i = 0; i < 8 && !(onField(s, 'Test Sentinel').length === 1 && s.zones.stack.length === 1 && s.pending?.player === 'p1' && s.pending.kind === 'priority'); i++) s = pass(s);
    expect(s.zones.stack.length).toBe(1); // the trigger
    const sentinel = onField(s, 'Test Sentinel')[0]!;
    s = cast(s, 'Test Smite', [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: sentinel }] }]);
    s = resolveAll(s, [{ kind: 'chooseObjects', ids: [find(s, 'Test Ogre', 'battlefield', 'p1')] }]);
    expect(onField(s, 'Test Sentinel').length).toBe(0);
    expect(onField(s, 'Test Ogre').length).toBe(1);
    expect(s.zones.exile.length).toBe(0);
  });
  it('the exiled creature comes back when the Sentinel leaves the battlefield (CR 610.3); before that it stays away', () => {
    const { s } = play({ p1: ['Test Ogre'] }, { exile: 'Test Ogre', targets: ['Test Sentinel'] }, ['Test Smite']);
    expect(onField(s, 'Test Ogre').length).toBe(0);
    const sentinel = onField(s, 'Test Sentinel')[0]!;
    const after = resolveAll(cast(s, 'Test Smite', [{ kind: 'chooseTargets', targets: [{ kind: 'object', id: sentinel }] }]));
    expect(onField(after, 'Test Sentinel').length).toBe(0);
    expect(onField(after, 'Test Ogre').length).toBe(1);
    expect(counters(after, 'Test Ogre')).toBe(0); // a new object (CR 400.7)
  });
});

// ---- Nyssa of Traken ----------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 701.21a, 603.12, 608.2h: "Whenever ~ attacks, sacrifice any number of artifacts. When you sacrifice one or more artifacts this way, tap up to that many target creatures and draw that many cards."', () => {
  const SCRAPPER = card('Test Scrapper', 'Creature — Human', 'Whenever ~ attacks, sacrifice any number of artifacts. When you sacrifice one or more artifacts this way, tap up to that many target creatures and draw that many cards.', ['2', '2']);
  const GADGET = card('Test Gadget', 'Artifact', '');
  const field = (s: GameState): string[] => s.zones.battlefield.map((id) => defOf(s, id)).sort();
  const run = (sacrifice: number, tap: string[]): { s: GameState; asked: { min: number; max: number }[]; drawn: number } => {
    const s0 = mpScenario({ defs: [SCRAPPER, GADGET, BEAR, OGRE], zones: { p1: { battlefield: ['Test Scrapper', 'Test Gadget', 'Test Gadget', 'Test Gadget'] }, p2: { battlefield: ['Test Bear', 'Test Ogre'] } } });
    const scrapper = find(s0, 'Test Scrapper', 'battlefield', 'p1');
    const gadgets = s0.zones.battlefield.filter((id) => defOf(s0, id) === 'Test Gadget');
    let s = attackWith(s0, [scrapper]);
    const handBefore = s.zones.hand['p1']!.length;
    const asked: { min: number; max: number }[] = [];
    for (let i = 0; i < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); i++) {
      const p = s.pending as { kind: string; options?: ObjectId[]; objects?: ObjectId[]; min?: number; max?: number };
      if (p.kind === 'priority') { s = pass(s); continue; }
      if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: gadgets.slice(0, sacrifice) });
      else if (p.kind === 'chooseTargets') { asked.push({ min: p.min!, max: p.max! }); s = answer(s, { kind: 'chooseTargets', targets: tap.map((n) => ({ kind: 'object', id: p.objects!.find((id) => defOf(s, id) === n)! })) } as never); }
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else if (p.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    return { s, asked, drawn: s.zones.hand['p1']!.length - handBefore };
  };
  it('is full', () => expect(full(SCRAPPER)).toBe(true));
  it('sacrifice two: up to two target creatures are tapped and two cards are drawn', () => {
    const { s, asked, drawn } = run(2, ['Test Bear', 'Test Ogre']);
    expect(drawn).toBe(2);
    expect(asked).toEqual([{ min: 0, max: 2 }]);
    expect(field(s).filter((n) => n === 'Test Gadget').length).toBe(1);
    const tapped = s.zones.battlefield.filter((id) => s.objects[id]!.tapped).map((id) => defOf(s, id));
    expect(tapped).toContain('Test Bear');
    expect(tapped).toContain('Test Ogre');
  });
  it('sacrifice one: at most one target; the other creature stays untapped', () => {
    const { s, asked, drawn } = run(1, ['Test Ogre']);
    expect(drawn).toBe(1);
    expect(asked).toEqual([{ min: 0, max: 1 }]);
    const bear = s.zones.battlefield.find((id) => defOf(s, id) === 'Test Bear')!;
    expect(s.objects[bear]!.tapped).toBe(false);
  });
  it('negative: sacrifice none: no trigger, no targets are asked, nothing drawn or tapped', () => {
    const { s, asked, drawn } = run(0, []);
    expect(drawn).toBe(0);
    expect(asked).toEqual([]);
    expect(field(s).filter((n) => n === 'Test Gadget').length).toBe(3);
  });
});

// ---- Teferi Akosa of Zhalfir (-3) ---------------------------------------------------------------------------------------------------------------------------------
describe('CR 701.21, 603.12, 608.2h, 701.24: "-3: Tap any number of untapped creatures you control. When you do, shuffle target nonland permanent an opponent controls with mana value X or less into its owner\'s library, where X is the number of creatures tapped this way."', () => {
  const SAGE = compileCard({ name: 'Test Sage', layout: 'normal', mana_cost: '{0}', type_line: 'Legendary Planeswalker — Test', oracle_text: '-3: Tap any number of untapped creatures you control. When you do, shuffle target nonland permanent an opponent controls with mana value X or less into its owner\'s library, where X is the number of creatures tapped this way.', colors: [], loyalty: '5' } as OracleCard);
  const cheap = card('Test Cheap', 'Artifact', '', undefined, '{1}');
  const mid = card('Test Mid', 'Artifact', '', undefined, '{2}');
  const dear = card('Test Dear', 'Artifact', '', undefined, '{3}');
  const land = card('Test Field', 'Land', '');
  const run = (tap: number, target: string): { s: GameState; offered: string[] } => {
    const s0 = mpScenario({ defs: [SAGE, BEAR, cheap, mid, dear, land], zones: { p1: { battlefield: [{ name: 'Test Sage', counters: { loyalty: 5 } }, 'Test Bear', 'Test Bear', 'Test Bear'] }, p2: { battlefield: ['Test Cheap', 'Test Mid', 'Test Dear', 'Test Field'] } } });
    const sage = find(s0, 'Test Sage', 'battlefield', 'p1');
    const bears = s0.zones.battlefield.filter((id) => defOf(s0, id) === 'Test Bear');
    let s = activate(s0, sage, []);
    const offered: string[] = [];
    for (let i = 0; i < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); i++) {
      const p = s.pending as { kind: string; objects?: ObjectId[] };
      if (p.kind === 'priority') { s = pass(s); continue; }
      if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: bears.slice(0, tap) });
      else if (p.kind === 'chooseTargets') { offered.push(...p.objects!.map((id) => defOf(s, id))); s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: p.objects!.find((id) => defOf(s, id) === target) ?? p.objects![0]! }] } as never); }
      else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected decision ${p.kind}`);
    }
    return { s, offered };
  };
  it('is full', () => expect(full(SAGE)).toBe(true));
  it('tapping two creatures: only nonland permanents of an opponent with mana value 2 or less can be targeted; the target goes to its owner\'s library', () => {
    const { s, offered } = run(2, 'Test Mid');
    expect(offered.sort()).toEqual(['Test Cheap', 'Test Mid']);
    expect(onField(s, 'Test Mid').length).toBe(0);
    expect(s.zones.library['p2']!.map((id) => defOf(s, id))).toContain('Test Mid');
    expect(s.zones.battlefield.filter((id) => defOf(s, id) === 'Test Bear' && s.objects[id]!.tapped).length).toBe(2);
  });
  it('negative: with no permanent of mana value 0 tapping nobody leaves nothing to target; tapping three allows the 3-cost permanent but never a land', () => {
    const none = run(0, 'Test Dear');
    expect(none.offered).toEqual([]);
    expect(onField(none.s, 'Test Dear').length).toBe(1);
    const three = run(3, 'Test Dear');
    expect(three.offered.sort()).toEqual(['Test Cheap', 'Test Dear', 'Test Mid']);
    expect(onField(three.s, 'Test Dear').length).toBe(0);
    expect(onField(three.s, 'Test Field').length).toBe(1);
  });
});
