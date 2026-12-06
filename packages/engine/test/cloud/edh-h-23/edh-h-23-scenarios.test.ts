/**
 * Commander group F, round edh-h-23: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10),
 * with their negative cases. CR cites from memory (unverified).
 *
 *   CR 701.43a, 603.12, 509.1b    "You may exert ~ as it attacks. When you do, it gets +1/+1 until end of turn and can't be blocked by creatures with power 2 or less this turn."
 *                                 (Rhonas's Stalwart)
 *   CR 609.7a, 615.1, 615.8       "The next time a source of your choice would deal damage to you and/or creatures you control this turn, prevent that damage. If damage from a
 *                                 black source is prevented this way, you gain that much life." (Shadowbane): damage the source deals at one moment is one time.
 *   CR 120.3, 601.2d, 608.2h      "~ deals X damage divided as you choose among any number of target creatures, where X is the greatest amount of damage dealt by a source to a
 *                                 permanent or player this turn." (Impact Resonance): one damage event's amount, not a sum; X is fixed as the division is announced.
 *   CR 608.2d, 122.1, 611.2a      "Put a +1/+1 counter on ~ or ~ gains flying, first strike, or trample." (Flowstone Sculpture) / "... on target creature or that creature gains ..."
 *                                 (Nature's Blessing): one of the four, chosen as it resolves; the ability gained has no end.
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, compileCard, type CardDef, type GameState, type ObjectId, type OracleCard } from '../../../src/index';
import { act, advanceTo, answer, find, life, pass, scenario } from '../../m3/scenario';
import { card, cast, counters, full, pt, resolveAll, settle } from '../cmd3/helpers';
import { getChars, hasKeyword } from '../../../src/rules/characteristics';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string, who?: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name && (who === undefined || s.objects[id]!.controller === who))!;
const all = (s: GameState, name: string, who?: string): ObjectId[] => s.zones.battlefield.filter((id) => nameOf(s, id) === name && (who === undefined || s.objects[id]!.controller === who));
const vanilla = (name: string, p: number, t: number): CardDef => card(name, 'Creature — Beast', '', [String(p), String(t)]);
const colored = (name: string, type: string, text: string, colors: string[], ptv?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors, ...(ptv ? { power: ptv[0], toughness: ptv[1] } : {}) } as OracleCard);
const stackId = (s: GameState, name: string): ObjectId => s.zones.stack.find((id) => nameOf(s, id) === name)!;
const dmg = (s: GameState, id: ObjectId): number => s.objects[id]?.damage ?? 0;

describe('CR 701.43a, 603.12, 509.1b: "You may exert ~ as it attacks. When you do, it gets +1/+1 until end of turn and can\'t be blocked by creatures with power 2 or less this turn." (Rhonas\'s Stalwart)', () => {
  const JACKAL = card('Test Eager Jackal', 'Creature — Jackal Warrior', "You may exert Test Eager Jackal as it attacks. When you do, it gets +1/+1 until end of turn and can't be blocked by creatures with power 2 or less this turn.", ['3', '2']);
  const SMALL = vanilla('Test Small Beast', 2, 2);
  const BIG = vanilla('Test Big Beast', 3, 3);
  it('is full', () => expect(full(JACKAL), JSON.stringify(JACKAL.automation)).toBe(true));
  const attack = (exert: boolean): { s: GameState; jackal: ObjectId } => {
    let s = toDeclareAttackers(scenario([], { defs: [JACKAL, SMALL, BIG], p1: { battlefield: ['Test Eager Jackal'] }, p2: { battlefield: ['Test Small Beast', 'Test Big Beast'] } }));
    const jackal = on(s, 'Test Eager Jackal');
    s = declareAttackers(s, [[jackal]]);
    expect(s.pending?.kind).toBe('chooseObjects');
    s = answer(s, { kind: 'chooseObjects', ids: exert ? [jackal] : [] });
    return { s: toDeclareBlockers(resolveAll(s)), jackal };
  };
  it('exerted: it is 4/3 and a creature with power 2 can not block it', () => {
    const { s, jackal } = attack(true);
    expect(pt(s, jackal)).toBe('4/3');
    expect(() => declareBlockers(s, [[on(s, 'Test Small Beast', 'p2'), jackal]])).toThrow();
  });
  it('exerted: a creature with power 3 can still block it', () => {
    const { s, jackal } = attack(true);
    const t = declareBlockers(s, [[on(s, 'Test Big Beast', 'p2'), jackal]]);
    expect(t.combat?.blockers.length).toBe(1);
  });
  it('negative: not exerted: no bonus, and the creature with power 2 may block it', () => {
    const { s, jackal } = attack(false);
    expect(pt(s, jackal)).toBe('3/2');
    const t = declareBlockers(s, [[on(s, 'Test Small Beast', 'p2'), jackal]]);
    expect(t.combat?.blockers.length).toBe(1);
  });
  it('negative: the bonus ends at end of turn', () => {
    const { s, jackal } = attack(true);
    const t = advanceTo(declareBlockers(s, []), 2, 'upkeep');
    expect(pt(t, jackal)).toBe('3/2');
  });
});

describe('CR 609.7a, 615.1, 615.5, 615.8: "The next time a source of your choice would deal damage to you and/or creatures you control this turn, prevent that damage. If damage from a black source is prevented this way, you gain that much life." (Shadowbane)', () => {
  const WARD = card('Test Night Ward', 'Instant', 'The next time a source of your choice would deal damage to you and/or creatures you control this turn, prevent that damage. If damage from a black source is prevented this way, you gain that much life.');
  const BLACK = colored('Test Black Wave', 'Sorcery', 'Test Black Wave deals 2 damage to each creature and each player.', ['B']);
  const RED = colored('Test Red Wave', 'Sorcery', 'Test Red Wave deals 2 damage to each creature and each player.', ['R']);
  const PINGER = colored('Test Black Pinger', 'Artifact', '{0}: Test Black Pinger deals 1 damage to each player.', ['B']);
  const BEAST = vanilla('Test Big Beast', 5, 5);
  const D = [WARD, BLACK, RED, PINGER, BEAST];
  it('is full', () => expect(full(WARD), JSON.stringify(WARD.automation)).toBe(true));
  /** p1 casts the wave, keeps priority, casts the ward naming the wave on the stack, and everything resolves. */
  const wave = (name: string): GameState => {
    let s = scenario([], { defs: D, p1: { hand: [name, 'Test Night Ward'], battlefield: ['Test Big Beast', 'Test Big Beast'] }, p2: { battlefield: ['Test Big Beast'] } });
    s = cast(s, name);
    s = settle(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Night Ward', 'hand', 'p1') }));
    // the ward resolves first: its source is chosen then (CR 609.7a)
    for (let guard = 0; guard < 6 && s.pending?.kind !== 'chooseObjects'; guard++) s = pass(s);
    expect(s.pending).toMatchObject({ kind: 'chooseObjects', player: 'p1' });
    s = answer(s, { kind: 'chooseObjects', ids: [stackId(s, name)] });
    return resolveAll(s);
  };
  it('a black source: the damage to you and to EACH of your creatures at that one moment is prevented, and you gain that much life (2 + 2 + 2); the opponent and their creature are dealt it', () => {
    const s = wave('Test Black Wave');
    expect(life(s, 'p1')).toBe(26);
    for (const id of all(s, 'Test Big Beast', 'p1')) expect(dmg(s, id)).toBe(0);
    expect(life(s, 'p2')).toBe(18);
    expect(dmg(s, on(s, 'Test Big Beast', 'p2'))).toBe(2);
  });
  it('negative: a red source: the damage is prevented but no life is gained', () => {
    const s = wave('Test Red Wave');
    expect(life(s, 'p1')).toBe(20);
    for (const id of all(s, 'Test Big Beast', 'p1')) expect(dmg(s, id)).toBe(0);
    expect(life(s, 'p2')).toBe(18);
  });
  it('negative: only the NEXT time: the same source\'s second damage is dealt', () => {
    let s = scenario([], { defs: D, p1: { hand: ['Test Night Ward'], battlefield: ['Test Black Pinger'] } });
    const pinger = on(s, 'Test Black Pinger');
    s = cast(s, 'Test Night Ward', { objects: [pinger] });
    s = resolveAll(s, { objects: [pinger] });
    const ping = (x: GameState): GameState => resolveAll(settle(act(x, { type: 'activate', player: 'p1', source: pinger, ability: activatedAbilities(x, x.objects[pinger]!)[0]!.key } as never)));
    s = ping(s);
    expect(life(s, 'p1')).toBe(21); // prevented, 1 life gained
    expect(life(s, 'p2')).toBe(19);
    s = ping(s);
    expect(life(s, 'p1')).toBe(20); // the shield is used up
  });
  it('negative: another source\'s damage is not prevented', () => {
    let s = scenario([], { defs: D, p1: { hand: ['Test Night Ward', 'Test Black Wave'], battlefield: ['Test Black Pinger'] } });
    const pinger = on(s, 'Test Black Pinger');
    s = resolveAll(cast(s, 'Test Night Ward', { objects: [pinger] }), { objects: [pinger] });
    s = resolveAll(cast(s, 'Test Black Wave'));
    expect(life(s, 'p1')).toBe(18);
  });
});

describe('CR 120.3, 601.2d, 608.2h: "~ deals X damage divided as you choose among any number of target creatures, where X is the greatest amount of damage dealt by a source to a permanent or player this turn." (Impact Resonance)', () => {
  const ECHO = card('Test Echoing Blow', 'Instant', 'Test Echoing Blow deals X damage divided as you choose among any number of target creatures, where X is the greatest amount of damage dealt by a source to a permanent or player this turn.');
  const FOUR = card('Test Four Bolt', 'Instant', 'Test Four Bolt deals 4 damage to target creature.');
  const THREE = card('Test Three Bolt', 'Instant', 'Test Three Bolt deals 3 damage to target player.');
  const BEAST = vanilla('Test Big Beast', 6, 6);
  const D = [ECHO, FOUR, THREE, BEAST];
  it('is full', () => expect(full(ECHO), JSON.stringify(ECHO.automation)).toBe(true));
  const start = (hand: string[]): GameState => scenario([], { defs: D, p1: { hand }, p2: { battlefield: ['Test Big Beast', 'Test Big Beast', 'Test Big Beast'] } });
  it('after 3 damage to a player and 4 to a creature, X is 4 (the greatest one amount, not the sum 7), divided as announced', () => {
    let s = start(['Test Echoing Blow', 'Test Four Bolt', 'Test Three Bolt']);
    const [a, b, c] = all(s, 'Test Big Beast', 'p2');
    s = resolveAll(cast(s, 'Test Three Bolt', { targets: [{ kind: 'player', id: 'p2' }] as never }));
    s = resolveAll(cast(s, 'Test Four Bolt', { targets: [{ kind: 'object', id: a! }] as never }));
    expect(dmg(s, a!)).toBe(4);
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Echoing Blow', 'hand', 'p1') });
    for (let guard = 0; guard < 6 && s.pending?.kind !== 'chooseTargets'; guard++) s = settle(s);
    expect(s.pending?.kind).toBe('chooseTargets');
    s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: b! }, { kind: 'object', id: c! }] as never });
    for (let guard = 0; guard < 6 && s.pending?.kind !== 'chooseDivision'; guard++) s = settle(s);
    expect(s.pending).toMatchObject({ kind: 'chooseDivision', what: 'damage', total: 4 });
    s = resolveAll(answer(s, { kind: 'chooseDivision', amounts: [3, 1] } as never));
    expect(dmg(s, b!)).toBe(3);
    expect(dmg(s, c!)).toBe(1);
  });
  it('negative: damage dealt on an earlier turn does not count: with none this turn X is 0 and nothing is dealt', () => {
    let s = start(['Test Echoing Blow', 'Test Four Bolt']);
    const [a, b] = all(s, 'Test Big Beast', 'p2');
    s = resolveAll(cast(s, 'Test Four Bolt', { targets: [{ kind: 'object', id: a! }] as never }));
    s = advanceTo(s, 3, 'main1');
    s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Echoing Blow', 'hand', 'p1') });
    for (let guard = 0; guard < 6 && s.pending && s.pending.kind !== 'priority' && s.pending.kind !== 'chooseDivision'; guard++) {
      s = s.pending.kind === 'chooseTargets' ? answer(s, { kind: 'chooseTargets', targets: [] }) : settle(s);
    }
    expect(s.pending?.kind).not.toBe('chooseDivision');
    s = resolveAll(s);
    expect(dmg(s, b!)).toBe(0);
  });
});

describe('CR 608.2d, 122.1, 611.2a, 613.1f: "Put a +1/+1 counter on ~ or ~ gains A, B, or C." (Flowstone Sculpture) and "... on target creature or that creature gains A, B, or C." (Nature\'s Blessing)', () => {
  const STATUE = card('Test Shifting Statue', 'Artifact Creature — Shapeshifter', '{0}: Put a +1/+1 counter on Test Shifting Statue or Test Shifting Statue gains reach, vigilance, or menace.', ['4', '4']);
  const BOON = card('Test Wild Boon', 'Enchantment', '{0}: Put a +1/+1 counter on target creature or that creature gains reach, vigilance, or menace.');
  const BEAST = vanilla('Test Big Beast', 5, 5);
  const D = [STATUE, BOON, BEAST];
  it('both are full', () => { expect(full(STATUE), JSON.stringify(STATUE.automation)).toBe(true); expect(full(BOON), JSON.stringify(BOON.automation)).toBe(true); });
  const kw = (s: GameState, id: ObjectId): string[] => ['reach', 'vigilance', 'menace'].filter((k) => hasKeyword(getChars(s, id)!, k));
  /** Activate the first ability of `src`, answer its target (if any) and the choice with `option`. */
  const use = (s0: GameState, src: ObjectId, option: string, target?: ObjectId): GameState => {
    let s = act(s0, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key } as never);
    for (let guard = 0; guard < 12 && (s.zones.stack.length > 0 || s.pending?.kind !== 'priority'); guard++) {
      const d = s.pending!;
      if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target! }] as never });
      else if (d.kind === 'chooseOption') {
        const opts = (d as unknown as { options: { id: string; label?: string }[] }).options;
        const pick = opts.find((o) => o.id === option || o.label === option);
        expect(pick, `${option} among ${JSON.stringify(opts)}`).toBeDefined();
        expect(d.player).toBe('p1');
        s = answer(s, { kind: 'chooseOption', ids: [pick!.id] });
      } else if (d.kind === 'priority') s = pass(s);
      else s = settle(s);
    }
    return s;
  };
  it('the counter: one +1/+1 counter and no ability', () => {
    const s0 = scenario([], { defs: D, p1: { battlefield: ['Test Shifting Statue'] } });
    const id = on(s0, 'Test Shifting Statue');
    const s = use(s0, id, '+1/+1 counter');
    expect(counters(s, id, '+1/+1')).toBe(1);
    expect(kw(s, id)).toEqual([]);
  });
  it('an ability: only that one, no counter, and it is kept after the turn ends (no duration)', () => {
    const s0 = scenario([], { defs: D, p1: { battlefield: ['Test Shifting Statue'] } });
    const id = on(s0, 'Test Shifting Statue');
    let s = use(s0, id, 'menace');
    expect(kw(s, id)).toEqual(['menace']);
    expect(counters(s, id, '+1/+1')).toBe(0);
    s = advanceTo(s, 3, 'main1');
    expect(kw(s, id)).toEqual(['menace']);
    // a later activation adds another one: both are kept
    s = use(s, id, 'reach');
    expect(kw(s, id)).toEqual(['reach', 'menace']);
  });
  it('the target form: the counter or the ability goes on the target creature (an opponent\'s too), never on the source', () => {
    const s0 = scenario([], { defs: D, p1: { battlefield: ['Test Wild Boon', 'Test Big Beast'] }, p2: { battlefield: ['Test Big Beast'] } });
    const theirs = on(s0, 'Test Big Beast', 'p2');
    const mine = on(s0, 'Test Big Beast', 'p1');
    let s = use(s0, on(s0, 'Test Wild Boon'), 'vigilance', theirs);
    expect(kw(s, theirs)).toEqual(['vigilance']);
    expect(kw(s, mine)).toEqual([]);
    s = use(s, on(s, 'Test Wild Boon'), '+1/+1 counter', mine);
    expect(counters(s, mine, '+1/+1')).toBe(1);
    expect(counters(s, theirs, '+1/+1')).toBe(0);
    expect(kw(s, mine)).toEqual([]);
  });
});
