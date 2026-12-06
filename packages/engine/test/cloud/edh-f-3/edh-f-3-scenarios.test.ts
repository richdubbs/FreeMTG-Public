/**
 * Commander group F, round edh-f-3: each reading of the round played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * design 6.10), each with its negative case.
 *
 *   CR 508.1g-h, 118.3     "~ can't attack unless you sacrifice two Islands." (sta.edhf3.self.cantAttack.unlessSacrificeN; Leviathan)
 *   CR 509.3b-c, 208.1     "Whenever a creature becomes blocked by a creature with lesser power, destroy the blocking creature." / "Whenever a creature blocks a creature with
 *                          lesser power, destroy the attacking creature." (the block events read with the event; No Quarter)
 *   CR 508.1c, 509.1b      "~ can't attack unless a creature with greater power also attacks." / "~ can't block unless a creature with greater power also blocks." (Okk)
 *   CR 104.4c, 122.1       "When you remove the last intervention counter from ~, the game is a draw." (Divine Intervention)
 *   CR 104.2b, 104.4c      "If there are no omen counters on ~, the player with the highest life total wins the game. If two or more players are tied for highest life total, the
 *                          game is a draw." (Celestial Convergence)
 *   CR 701.49, 614.17      "Each opponent can't venture into the dungeon more than once each turn." (Keen-Eared Sentry)
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, type CardDef, type GameState, type ObjectId } from '../../../src/index';
import { dungeonInCommand } from '../../../src/core/dungeon-data';
import { act, advanceTo, answer, pass, scenario } from '../../m3/scenario';
import { card, counters, full, resolveAll, settle } from '../cmd3/helpers';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers, tweak } from '../../m4/helpers';

const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string, who?: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name && (who === undefined || s.objects[id]!.controller === who))!;
const has = (s: GameState, name: string): boolean => s.zones.battlefield.some((id) => nameOf(s, id) === name);
const count = (s: GameState, name: string): number => s.zones.battlefield.filter((id) => nameOf(s, id) === name).length;
const vanilla = (name: string, p: number, t: number, text = ''): CardDef => card(name, 'Creature — Beast', text, [String(p), String(t)]);
const ISLAND = card('Island', 'Basic Land — Island', '{T}: Add {U}.');
const FOREST = card('Forest', 'Basic Land — Forest', '{T}: Add {G}.');
/** Pass priority until the stack is empty and the combat damage step is over (or the game ended). */
const throughCombat = (s0: GameState): GameState => {
  let s = resolveAll(s0);
  for (let guard = 0; guard < 40 && !s.result && s.turn.step !== 'main2' && s.turn.step !== 'end'; guard++) s = resolveAll(pass(s));
  return s;
};

describe('CR 508.1g-h, 118.3: "~ can\'t attack unless you sacrifice two Islands." (Leviathan)', () => {
  const WHALE = card('Test Hungry Whale', 'Creature — Whale', "Trample\nTest Hungry Whale can't attack unless you sacrifice two Islands.", ['10', '10']);
  const D = [WHALE, ISLAND, FOREST];
  const board = (lands: string[]): GameState => scenario([], { defs: D, p1: { battlefield: ['Test Hungry Whale', ...lands] } });
  it('is full', () => expect(full(WHALE), JSON.stringify(WHALE.automation)).toBe(true));
  it('attacking sacrifices two Islands (of three) and the creature attacks', () => {
    let s = toDeclareAttackers(board(['Island', 'Island', 'Island']));
    s = settle(declareAttackers(s, [[on(s, 'Test Hungry Whale')]]));
    expect(count(s, 'Island')).toBe(1);
    expect(s.combat?.attackers.map((a) => a.id)).toContain(on(s, 'Test Hungry Whale'));
  });
  it('negative: with one Island the cost can not be paid, the declaration is refused (CR 118.3)', () => {
    const s = toDeclareAttackers(board(['Island', 'Forest']));
    expect(() => declareAttackers(s, [[on(s, 'Test Hungry Whale')]])).toThrow();
    expect(count(s, 'Island')).toBe(1);
  });
  it('negative: lands that are not Islands are no payment', () => {
    const s = toDeclareAttackers(board(['Forest', 'Forest']));
    expect(() => declareAttackers(s, [[on(s, 'Test Hungry Whale')]])).toThrow();
  });
  it('negative: the player may decline to pay: nothing is sacrificed and it does not attack', () => {
    let s = toDeclareAttackers(board(['Island', 'Island']));
    s = settle(declareAttackers(s, [[on(s, 'Test Hungry Whale')]]), { yes: false });
    expect(count(s, 'Island')).toBe(2);
    expect(s.combat?.attackers.map((a) => a.id) ?? []).not.toContain(on(s, 'Test Hungry Whale'));
  });
});

describe('CR 509.3b-c, 208.1: block triggers that compare the two creatures\' power (No Quarter)', () => {
  const EDICT = card('Test Merciless Edict', 'Enchantment', 'Whenever a creature becomes blocked by a creature with lesser power, destroy the blocking creature.\nWhenever a creature blocks a creature with lesser power, destroy the attacking creature.');
  const BIG = vanilla('Test Big Beast', 4, 4);
  const MID = vanilla('Test Mid Beast', 3, 3);
  const SMALL = vanilla('Test Small Beast', 2, 5);
  const D = [EDICT, BIG, MID, SMALL];
  it('is full', () => expect(full(EDICT), JSON.stringify(EDICT.automation)).toBe(true));
  const fight = (attacker: string, blockers: string[], p2: string[] = blockers): GameState => {
    let s = toDeclareAttackers(scenario([], { defs: D, p1: { battlefield: ['Test Merciless Edict', attacker] }, p2: { battlefield: p2 } }));
    s = toDeclareBlockers(declareAttackers(s, [[on(s, attacker, 'p1')]]));
    s = declareBlockers(s, blockers.map((b) => [on(s, b, 'p2'), on(s, attacker, 'p1')] as [ObjectId, ObjectId]));
    return resolveAll(s);
  };
  it('a blocker with lesser power than the attacker it blocks is destroyed (before damage); the attacker stays', () => {
    const s = fight('Test Big Beast', ['Test Small Beast']);
    expect(has(s, 'Test Small Beast')).toBe(false);
    expect(has(s, 'Test Big Beast')).toBe(true);
    expect(s.turn.step).toBe('declareBlockers');
  });
  it('an attacker with lesser power than the creature that blocks it is destroyed; the blocker stays', () => {
    const s = fight('Test Mid Beast', ['Test Big Beast']);
    expect(has(s, 'Test Mid Beast')).toBe(false);
    expect(has(s, 'Test Big Beast')).toBe(true);
  });
  it('negative: equal power destroys neither', () => {
    const s = fight('Test Mid Beast', ['Test Mid Beast']);
    expect(count(s, 'Test Mid Beast')).toBe(2);
  });
  it('two blockers: only the one with lesser power is destroyed (once per blocker, CR 509.3c), and the attacker dies to the greater one (CR 509.3b)', () => {
    const s = fight('Test Mid Beast', ['Test Small Beast', 'Test Big Beast']);
    expect(has(s, 'Test Small Beast')).toBe(false);
    expect(has(s, 'Test Big Beast')).toBe(true);
    expect(has(s, 'Test Mid Beast')).toBe(false);
  });
  it('negative: a creature that does not block or is not blocked is untouched', () => {
    const s = fight('Test Big Beast', [], ['Test Small Beast']);
    expect(has(s, 'Test Small Beast')).toBe(true);
    expect(has(s, 'Test Big Beast')).toBe(true);
  });
});

describe('CR 508.1c, 509.1b, 506.5: "~ can\'t attack (block) unless a creature with greater power also attacks (blocks)." (Okk)', () => {
  const OKK = card('Test Timid Giant', 'Creature — Giant', "Test Timid Giant can't attack unless a creature with greater power also attacks.\nTest Timid Giant can't block unless a creature with greater power also blocks.", ['4', '4']);
  const BIG = vanilla('Test Big Beast', 5, 5);
  const SAME = vanilla('Test Same Beast', 4, 4);
  const SMALL = vanilla('Test Small Beast', 1, 1);
  const D = [OKK, BIG, SAME, SMALL];
  it('is full', () => expect(full(OKK), JSON.stringify(OKK.automation)).toBe(true));
  const attackers = (others: string[]): GameState => toDeclareAttackers(scenario([], { defs: D, p1: { battlefield: ['Test Timid Giant', ...others] } }));
  it('attacks together with a creature of greater power', () => {
    let s = attackers(['Test Big Beast']);
    s = settle(declareAttackers(s, [[on(s, 'Test Timid Giant')], [on(s, 'Test Big Beast')]]));
    expect(s.combat?.attackers.length).toBe(2);
  });
  it('the candidates of the declaration name its partners (the creatures with greater power)', () => {
    const s = attackers(['Test Big Beast', 'Test Small Beast']);
    const c = (s.pending as { candidates: { id: ObjectId; onlyWith?: ObjectId[] }[] }).candidates;
    expect(c.find((x) => x.id === on(s, 'Test Timid Giant'))?.onlyWith).toEqual([on(s, 'Test Big Beast')]);
    expect(c.find((x) => x.id === on(s, 'Test Big Beast'))?.onlyWith).toBeUndefined();
  });
  it('negative: alone it can not attack', () => {
    const s = attackers(['Test Big Beast']);
    expect(() => declareAttackers(s, [[on(s, 'Test Timid Giant')]])).toThrow();
  });
  it('negative: a creature of equal or lesser power attacking with it is not enough', () => {
    const s = attackers(['Test Same Beast', 'Test Small Beast']);
    expect(() => declareAttackers(s, [[on(s, 'Test Timid Giant')], [on(s, 'Test Same Beast')], [on(s, 'Test Small Beast')]])).toThrow();
  });
  it('negative: the other creatures attack without it', () => {
    let s = attackers(['Test Small Beast']);
    s = settle(declareAttackers(s, [[on(s, 'Test Small Beast')]]));
    expect(s.combat?.attackers.length).toBe(1);
  });
  it('power is read as the declaration is made: a pumped partner counts (CR 208.1, 508.1c)', () => {
    let s = toDeclareAttackers(scenario([], { defs: D, p1: { battlefield: ['Test Timid Giant', { name: 'Test Same Beast', counters: { '+1/+1': 1 } }] } }));
    s = settle(declareAttackers(s, [[on(s, 'Test Timid Giant')], [on(s, 'Test Same Beast')]]));
    expect(s.combat?.attackers.length).toBe(2);
  });
  const blockers = (mine: string[]): GameState => {
    let s = toDeclareAttackers(scenario([], { defs: D, p1: { battlefield: ['Test Small Beast', { name: 'Test Small Beast' }] }, p2: { battlefield: ['Test Timid Giant', ...mine] } }));
    const [a, b] = s.zones.battlefield.filter((id) => nameOf(s, id) === 'Test Small Beast' && s.objects[id]!.controller === 'p1');
    s = toDeclareBlockers(declareAttackers(s, [[a!], [b!]]));
    return s;
  };
  const small = (s: GameState): ObjectId[] => s.zones.battlefield.filter((id) => nameOf(s, id) === 'Test Small Beast' && s.objects[id]!.controller === 'p1');
  it('blocks together with a blocker of greater power', () => {
    let s = blockers(['Test Big Beast']);
    s = declareBlockers(s, [[on(s, 'Test Timid Giant', 'p2'), small(s)[0]!], [on(s, 'Test Big Beast', 'p2'), small(s)[1]!]]);
    expect(s.combat?.blockers.length).toBe(2);
  });
  it('negative: alone, or with a blocker of equal power, it can not block', () => {
    const s = blockers(['Test Same Beast']);
    expect(() => declareBlockers(s, [[on(s, 'Test Timid Giant', 'p2'), small(s)[0]!]])).toThrow();
    expect(() => declareBlockers(s, [[on(s, 'Test Timid Giant', 'p2'), small(s)[0]!], [on(s, 'Test Same Beast', 'p2'), small(s)[1]!]])).toThrow();
  });
  it('negative: an ATTACKING creature of greater power does not let it block (it must also block)', () => {
    let s = toDeclareAttackers(scenario([], { defs: D, p1: { battlefield: ['Test Big Beast'] }, p2: { battlefield: ['Test Timid Giant'] } }));
    s = toDeclareBlockers(declareAttackers(s, [[on(s, 'Test Big Beast', 'p1')]]));
    expect(() => declareBlockers(s, [[on(s, 'Test Timid Giant', 'p2'), on(s, 'Test Big Beast', 'p1')]])).toThrow();
  });
});

describe('CR 104.4c, 122.1, 603.2: "When you remove the last intervention counter from ~, the game is a draw." (Divine Intervention)', () => {
  const FATE = card('Test Sealed Fate', 'Enchantment', 'Test Sealed Fate enters with two doom counters on it.\nAt the beginning of your upkeep, remove a doom counter from Test Sealed Fate.\nWhen you remove the last doom counter from Test Sealed Fate, the game is a draw.');
  it('is full', () => expect(full(FATE), JSON.stringify(FATE.automation)).toBe(true));
  const board = (n: number): GameState => scenario([], { defs: [FATE], p1: { battlefield: [{ name: 'Test Sealed Fate', counters: { doom: n } }] } });
  it('negative: removing a counter that is not the last one does not end the game', () => {
    let s = advanceTo(board(2), 3, 'upkeep');
    s = resolveAll(s);
    expect(counters(s, on(s, 'Test Sealed Fate'), 'doom')).toBe(1);
    expect(s.result).toBeNull();
  });
  it('removing the last counter ends the game as a draw: no winner (CR 104.4c)', () => {
    let s = advanceTo(board(1), 3, 'upkeep');
    s = resolveAll(s);
    expect(s.result).not.toBeNull();
    expect(s.result!.winner).toBeNull();
  });
  it('review: the last counter removed by its controller as a COST ("Remove a counter from a permanent you control") triggers it too (the payer removed it, CR 118.3)', () => {
    const CONDUIT = card('Test Siphon', 'Artifact', '{T}, Remove a counter from a permanent you control: You gain 1 life.');
    let s = scenario([], { defs: [FATE, CONDUIT], p1: { battlefield: [{ name: 'Test Sealed Fate', counters: { doom: 1 } }, 'Test Siphon'] } });
    expect(full(CONDUIT), JSON.stringify(CONDUIT.automation)).toBe(true);
    const src = on(s, 'Test Siphon');
    s = resolveAll(settle(act(s, { type: 'activate', player: 'p1', source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key } as never), { objects: [on(s, 'Test Sealed Fate')] }));
    expect(s.result).not.toBeNull();
    expect(s.result!.winner).toBeNull();
  });
  it('a player who "can\'t lose the game" does not stop the draw (the game is a draw, nobody loses)', () => {
    const ANGEL = card('Test Steel Angel', 'Artifact Creature — Angel', "You can't lose the game and your opponents can't win the game.", ['4', '4']);
    let s = advanceTo(scenario([], { defs: [FATE, ANGEL], p1: { battlefield: [{ name: 'Test Sealed Fate', counters: { doom: 1 } }] }, p2: { battlefield: ['Test Steel Angel'] } }), 3, 'upkeep');
    s = resolveAll(s);
    expect(s.result?.winner).toBeNull();
    expect(s.result).not.toBeNull();
  });
});

describe('CR 104.2b, 104.4c, 119.1: "If there are no omen counters on ~, the player with the highest life total wins the game. If two or more players are tied for highest life total, the game is a draw." (Celestial Convergence)', () => {
  const STARS = card('Test Aligned Stars', 'Enchantment', 'Test Aligned Stars enters with seven hour counters on it.\nAt the beginning of your upkeep, remove an hour counter from Test Aligned Stars. If there are no hour counters on Test Aligned Stars, the player with the highest life total wins the game. If two or more players are tied for highest life total, the game is a draw.');
  it('is full', () => expect(full(STARS), JSON.stringify(STARS.automation)).toBe(true));
  const board = (n: number, life1: number, life2: number): GameState => {
    const s = scenario([], { defs: [STARS], p1: { battlefield: [{ name: 'Test Aligned Stars', counters: { hour: n } }] } });
    return tweak(s, (t) => { t.players[0]!.life = life1; t.players[1]!.life = life2; });
  };
  const upkeep = (s: GameState): GameState => resolveAll(advanceTo(s, 3, 'upkeep'));
  it('the last counter removed: the player with the highest life total wins, even the opponent of its controller', () => {
    expect(upkeep(board(1, 12, 20)).result?.winner).toBe('p2');
    expect(upkeep(board(1, 21, 20)).result?.winner).toBe('p1');
  });
  it('the last counter removed with the players tied for highest life total: the game is a draw', () => {
    const s = upkeep(board(1, 20, 20));
    expect(s.result).not.toBeNull();
    expect(s.result!.winner).toBeNull();
  });
  it('negative: while counters remain nothing ends the game, tied (the second sentence alone is no draw) or not', () => {
    const tied = upkeep(board(2, 20, 20));
    expect(tied.result).toBeNull();
    expect(counters(tied, on(tied, 'Test Aligned Stars'), 'hour')).toBe(1);
    expect(upkeep(board(3, 5, 20)).result).toBeNull();
  });
});

describe('CR 701.49, 614.17: "Each opponent can\'t venture into the dungeon more than once each turn." (Keen-Eared Sentry)', () => {
  const SENTRY = card('Test Wary Sentry', 'Creature — Human Soldier', "Each opponent can't venture into the dungeon more than once each turn.", ['2', '1']);
  const DELVER = card('Test Delver', 'Creature — Human Rogue', '{0}: Venture into the dungeon.', ['1', '1']);
  it('is full', () => expect(full(SENTRY), JSON.stringify(SENTRY.automation)).toBe(true));
  const drive = (s0: GameState): GameState => {
    let s = s0;
    for (let guard = 0; guard < 40 && s.pending && s.pending.kind !== 'priority'; guard++) {
      const d = s.pending;
      if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [d.options[0]!.id] });
      else s = settle(s);
    }
    return s;
  };
  const venture = (s0: GameState, who: string): GameState => {
    const src = on(s0, 'Test Delver', who);
    let s = drive(act(s0, { type: 'activate', player: who, source: src, ability: activatedAbilities(s0, s0.objects[src]!)[0]!.key } as never));
    for (let guard = 0; guard < 40 && s.zones.stack.length > 0; guard++) s = drive(pass(s));
    return s;
  };
  const room = (s: GameState, who: string): string => { const o = dungeonInCommand(s, who); return o === undefined ? 'none' : `${o.defId}:${o.ventureRoom ?? 0}`; };
  const ventures = (s: GameState, who: string): number => s.players.find((p) => p.id === who)!.turnStats.ventures ?? 0;
  it('an opponent of the controller ventures once; the second venture of the turn does nothing (no room, no count)', () => {
    // p2 controls the sentry: p1 is its opponent
    let s = scenario([], { defs: [SENTRY, DELVER], p1: { battlefield: ['Test Delver'] }, p2: { battlefield: ['Test Wary Sentry'] } });
    s = venture(s, 'p1');
    const first = room(s, 'p1');
    expect(first).not.toBe('none');
    expect(ventures(s, 'p1')).toBe(1);
    s = venture(s, 'p1');
    expect(room(s, 'p1')).toBe(first);
    expect(ventures(s, 'p1')).toBe(1);
  });
  it('the limit is for each turn: the next turn the opponent ventures again', () => {
    let s = scenario([], { defs: [SENTRY, DELVER], p1: { battlefield: ['Test Delver'] }, p2: { battlefield: ['Test Wary Sentry'] } });
    s = venture(venture(s, 'p1'), 'p1');
    const first = room(s, 'p1');
    s = advanceTo(s, 2, 'main1');
    expect(ventures(s, 'p1')).toBe(0);
    s = venture(pass(s), 'p1'); // an instant-speed ability, in the opponent's turn (the active player passes priority first)
    expect(room(s, 'p1')).not.toBe(first);
    expect(ventures(s, 'p1')).toBe(1);
  });
  it('negative: its controller is not limited (two ventures move the marker twice)', () => {
    let s = scenario([], { defs: [SENTRY, DELVER], p1: { battlefield: ['Test Delver', 'Test Wary Sentry'] } });
    s = venture(s, 'p1');
    const first = room(s, 'p1');
    s = venture(s, 'p1');
    expect(room(s, 'p1')).not.toBe(first);
    expect(ventures(s, 'p1')).toBe(2);
  });
  it('negative: without the sentry a player ventures twice in a turn', () => {
    let s = scenario([], { defs: [SENTRY, DELVER], p1: { battlefield: ['Test Delver'] } });
    s = venture(venture(s, 'p1'), 'p1');
    expect(ventures(s, 'p1')).toBe(2);
  });
});
