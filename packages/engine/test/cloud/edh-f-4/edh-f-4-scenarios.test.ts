/**
 * Commander group F, part 4, round edh-f-4 (2026-11-10): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names, the cards' wordings, design 6.10), three-player games, each with its negative cases. CR cites from memory (unverified and no network in this session); Scryfall
 * rulings could not be fetched (no network): the rulings named below are quoted from memory and marked so.
 *
 *   CR 603.4, 110.1            "Then if a creature named X is on the battlefield, you gain 1 life for each devotion counter on ~."        (Pious Kitsune)
 *   CR 608.2h, 109.4           "If that permanent was a Liliana planeswalker, her controller loses 3 life."                              (Liliana's Defeat)
 *   CR 611.2c, 613.4c, 109.2   "Attacking creatures you control get +1/+0 until end of turn for each other attacking creature."          (Hit // Run)
 *   CR 509.1a, 205.1b, 613.1d  "Target creature can't block this turn and becomes a Coward in addition to its other types ..."           (Coward // Killer)
 *   CR 205.3m, 608.2c, 120.3   "~ deals 3 damage to target creature and each other creature that shares a creature type with it."        (Coward // Killer)
 *   CR 509.1g, 509.1h, 506.4   "Return all creatures blocking or blocked by target creature to their owner's hand."                      (Trial // Error)
 *   CR 603.7b, 603.7c, 509.3c  "When that creature becomes blocked this turn, it gets +1/+1 until end of turn for each creature blocking it." (Barreling Attack)
 *   CR 118.12a, 701.21a        "it gains "~ can't be blocked" until end of turn unless defending player sacrifices a creature of their choice." (Ogre Marauder)
 *   CR 508.1c, 604.1, 201.2    "Except for creatures named X and artifact creatures, creatures you control can't attack."                (Akron Legionnaire)
 *   CR 602.2b, 118.3, 608.2h   "{B}, Sacrifice ~: Destroy target creature blocking it." and a cost of three sacrifices                   (Urborg Panther)
 */
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, legalActions, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId, type TargetChoice } from '../../../src/index';
import { act, answer, find, findAll, pass } from '../../m3/scenario';
import { mpScenario } from '../../m12/rules/helpers';
import { getChars } from '../../../src/rules/characteristics';

function card(name: string, type: string, text: string, opts: { pt?: [string, string]; colors?: string[]; loyalty?: string; cost?: string } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: opts.colors ?? [], keywords: [],
    ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}), ...(opts.loyalty ? { loyalty: opts.loyalty } : {}) } as unknown as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const on = (s: GameState, name: string, who: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => s.objects[id]!.controller === who);
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const power = (s: GameState, id: ObjectId): number => Number(getChars(s, id)!.power);
const toughness = (s: GameState, id: ObjectId): number => Number(getChars(s, id)!.toughness);
const kws = (s: GameState, id: ObjectId): string[] => getChars(s, id)!.keywords.map((k) => (typeof k === 'string' ? k : (k as { keyword: string }).keyword));
const inZone = (s: GameState, zone: 'hand' | 'graveyard', p: PlayerId, name: string): boolean => (s.zones[zone][p] ?? []).some((id) => s.defs[s.objects[id]!.defId]!.name === name);

interface Picks { targets?: TargetChoice[]; yes?: boolean; objects?: ObjectId[] }
/** Answer the decisions in front of us (targets, payments, yes/no, choices) until a player has priority or combat asks for a declaration. */
function settle(s0: GameState, p: Picks = {}): GameState {
  let s = s0;
  for (let guard = 0; s.pending && guard < 40; guard++) {
    const d = s.pending;
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: p.targets ?? [] });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: p.yes ?? true });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.objects ?? d.options.slice(0, d.min) });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: d.items.map((i) => i.id) });
    else break;
  }
  return s;
}
/** Resolve everything on the stack, answering decisions with `p`. */
function resolveAll(s0: GameState, p: Picks = {}): GameState {
  let s = settle(s0, p);
  for (let guard = 0; s.zones.stack.length > 0 && s.pending?.kind === 'priority' && guard < 40; guard++) s = settle(pass(s), p);
  return s;
}
const castNow = (s: GameState, name: string, p: Picks = {}, player: PlayerId = 'p1'): GameState => resolveAll(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), p);
/** Pass (declaring nothing) until `done`. */
function until(s0: GameState, done: (s: GameState) => boolean, p: Picks = {}): GameState {
  let s = s0;
  for (let guard = 0; guard < 900; guard++) {
    if (done(s)) return s;
    const d = s.pending;
    if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
    else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
    else if (d && d.kind !== 'priority') { const t = settle(s, p); if (t === s) throw new Error(`unanswered decision ${d.kind}`); s = t; }
    else s = pass(s);
  }
  throw new Error('never reached the state asked for');
}
const toAttackers = (s: GameState, turn = 1): GameState => until(s, (x) => x.pending?.kind === 'declareAttackers' && x.turn.number === turn);
const attack = (s: GameState, attacks: [ObjectId, PlayerId][]): GameState => answer(s, { kind: 'declareAttackers', attacks: attacks.map(([attacker, defender]) => ({ attacker, defender })) });
/** After the declaration of attackers: answer what it triggered, then pass until the defending player is asked for blockers. */
function toBlockers(s0: GameState, p: Picks = {}): GameState {
  let s = settle(s0, p);
  for (let guard = 0; guard < 60 && s.pending?.kind !== 'declareBlockers'; guard++) s = settle(pass(s), p);
  if (s.pending?.kind !== 'declareBlockers') throw new Error(`no blockers decision: ${s.pending?.kind} in ${s.turn.step}`);
  return s;
}
const block = (s: GameState, blocks: [ObjectId, ObjectId][]): GameState => answer(s, { kind: 'declareBlockers', blocks: blocks.map(([blocker, attacker]) => ({ blocker, attacker })) });
const canAttack = (s: GameState, attacker: ObjectId, defender: PlayerId): boolean => {
  const d = s.pending;
  if (!d || d.kind !== 'declareAttackers') throw new Error(`no attackers decision pending: ${d?.kind}`);
  return applyAction(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareAttackers', attacks: [{ attacker, defender }] } }).error === undefined;
};
const canBlock = (s: GameState, blocker: ObjectId, attacker: ObjectId): boolean => {
  const d = s.pending;
  if (!d || d.kind !== 'declareBlockers') throw new Error(`no blockers decision pending: ${d?.kind}`);
  return applyAction(s, { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'declareBlockers', blocks: [{ blocker, attacker }] } }).error === undefined;
};

const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const CUB = card('Test Cub', 'Creature — Bear', '', { pt: ['1', '1'] });
const OGRE = card('Test Ogre', 'Creature — Ogre', '', { pt: ['3', '3'] });
const WALL = card('Test Wall', 'Creature — Wall', 'Defender', { pt: ['0', '6'] });
const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '', { pt: ['2', '2'] });

// ---- Pious Kitsune ----------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 603.4, 110.1: "At the beginning of your upkeep, put a devotion counter on ~. Then if a creature named X is on the battlefield, you gain 1 life for each devotion counter on ~."', () => {
  const FOX = card('Test Pious Fox', 'Creature — Fox Cleric', 'At the beginning of your upkeep, put a devotion counter on this creature. Then if a creature named Test Tails is on the battlefield, you gain 1 life for each devotion counter on this creature.', { pt: ['1', '2'] });
  const TAILS = card('Test Tails', 'Legendary Creature — Fox Cleric', '', { pt: ['1', '2'] });
  const DECOY = card('Test Tails Banner', 'Artifact', '');
  const afterUpkeeps = (zones: Parameters<typeof mpScenario>[0] extends infer O ? O extends { zones?: infer Z } ? Z : never : never, upkeeps: number): GameState => {
    let s = mpScenario({ players: 3, defs: [FOX, TAILS, DECOY, BEAR], zones });
    for (let n = 0; n < upkeeps; n++) s = until(s, (x) => x.turn.activePlayer === 'p1' && x.turn.number === 4 + 3 * n && x.turn.step === 'main1' && x.pending?.kind === 'priority');
    return s;
  };
  it('is automated', () => expect(full(FOX)).toBe(true));
  it('with a creature of that name on the battlefield under ANOTHER player\'s control you gain life equal to the counters: 1 the first upkeep, 2 more the second', () => {
    const s1 = afterUpkeeps({ p1: { battlefield: ['Test Pious Fox'] }, p2: { battlefield: ['Test Tails'] } }, 1);
    expect(s1.objects[on(s1, 'Test Pious Fox', 'p1')[0]!]!.counters['devotion']).toBe(1);
    expect(life(s1, 'p1')).toBe(21);
    const s2 = afterUpkeeps({ p1: { battlefield: ['Test Pious Fox'] }, p2: { battlefield: ['Test Tails'] } }, 2);
    expect(s2.objects[on(s2, 'Test Pious Fox', 'p1')[0]!]!.counters['devotion']).toBe(2);
    expect(life(s2, 'p1')).toBe(23);
  });
  it('negative: with no creature of that name (another creature, and a noncreature permanent whose name only begins so) the counter is put and no life is gained', () => {
    const s1 = afterUpkeeps({ p1: { battlefield: ['Test Pious Fox', 'Test Tails Banner'] }, p2: { battlefield: ['Test Bear'] } }, 1);
    expect(s1.objects[on(s1, 'Test Pious Fox', 'p1')[0]!]!.counters['devotion']).toBe(1);
    expect(life(s1, 'p1')).toBe(20);
  });
});

// ---- Liliana's Defeat -------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 608.2h, 109.4: "Destroy target black creature or black planeswalker. If that permanent was a Liliana planeswalker, her controller loses 3 life."', () => {
  const DEFEAT = card('Test Defeat', 'Sorcery', 'Destroy target black creature or black planeswalker. If that permanent was a Liliana planeswalker, her controller loses 3 life.');
  const LILI = card('Test Lili', 'Legendary Planeswalker — Liliana', '+1: You gain 1 life.', { colors: ['B'], loyalty: '4', cost: '{B}' });
  const SORIN = card('Test Sorin', 'Legendary Planeswalker — Sorin', '+1: You gain 1 life.', { colors: ['B'], loyalty: '4', cost: '{B}' });
  const RAT = card('Test Rat', 'Creature — Rat', '', { pt: ['1', '1'], colors: ['B'], cost: '{B}' });
  const start = (): GameState => mpScenario({ players: 3, defs: [DEFEAT, LILI, SORIN, RAT], zones: { p1: { hand: ['Test Defeat'] }, p2: { battlefield: [{ name: 'Test Lili', counters: { loyalty: 4 } }, 'Test Rat'] }, p3: { battlefield: [{ name: 'Test Sorin', counters: { loyalty: 4 } }] } } });
  it('is automated', () => expect(full(DEFEAT)).toBe(true));
  it('a Liliana planeswalker is destroyed and HER controller (not the caster, not the third player) loses 3 life', () => {
    const s0 = start();
    const s = castNow(s0, 'Test Defeat', { targets: [obj(on(s0, 'Test Lili', 'p2')[0]!)] });
    expect(on(s, 'Test Lili', 'p2')).toEqual([]);
    expect([life(s, 'p1'), life(s, 'p2'), life(s, 'p3')]).toEqual([20, 17, 20]);
  });
  it('negative: a black creature and a black planeswalker of another type are destroyed and nobody loses life', () => {
    const s0 = start();
    const a = castNow(s0, 'Test Defeat', { targets: [obj(on(s0, 'Test Rat', 'p2')[0]!)] });
    expect(on(a, 'Test Rat', 'p2')).toEqual([]);
    expect([life(a, 'p1'), life(a, 'p2'), life(a, 'p3')]).toEqual([20, 20, 20]);
    const b = castNow(s0, 'Test Defeat', { targets: [obj(on(s0, 'Test Sorin', 'p3')[0]!)] });
    expect(on(b, 'Test Sorin', 'p3')).toEqual([]);
    expect([life(b, 'p1'), life(b, 'p2'), life(b, 'p3')]).toEqual([20, 20, 20]);
  });
});

// ---- Hit // Run -------------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 611.2c, 613.4c, 109.2: "Attacking creatures you control get +1/+0 until end of turn for each other attacking creature."', () => {
  const RUN = card('Test Run', 'Instant', 'Attacking creatures you control get +1/+0 until end of turn for each other attacking creature.');
  const start = (): GameState => mpScenario({ players: 3, defs: [RUN, BEAR, OGRE, WALL], zones: { p1: { hand: ['Test Run'], battlefield: ['Test Bear', 'Test Bear', 'Test Ogre', 'Test Wall'] }, p2: { battlefield: ['Test Bear'] } } });
  it('is automated', () => expect(full(RUN)).toBe(true));
  it('three attackers: each gets +2/+0 (the two others, never itself); a creature of yours that is not attacking and an opponent\'s creature get nothing', () => {
    const s0 = toAttackers(start());
    const [b1, b2] = on(s0, 'Test Bear', 'p1') as [ObjectId, ObjectId];
    const ogre = on(s0, 'Test Ogre', 'p1')[0]!;
    const s = castNow(settle(attack(s0, [[b1, 'p2'], [b2, 'p2'], [ogre, 'p3']])), 'Test Run');
    expect([power(s, b1), power(s, b2), power(s, ogre)]).toEqual([4, 4, 5]);
    expect(toughness(s, ogre)).toBe(3);
    expect(power(s, on(s, 'Test Wall', 'p1')[0]!)).toBe(0);
    expect(power(s, on(s, 'Test Bear', 'p2')[0]!)).toBe(2);
  });
  it('negative: a creature attacking alone gets +0/+0', () => {
    const s0 = toAttackers(start());
    const ogre = on(s0, 'Test Ogre', 'p1')[0]!;
    const s = castNow(settle(attack(s0, [[ogre, 'p2']])), 'Test Run');
    expect(power(s, ogre)).toBe(3);
  });
});

// ---- Coward // Killer -------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 509.1a, 205.1b, 613.1d: "Target creature can\'t block this turn and becomes a Coward in addition to its other types until end of turn."', () => {
  const COWARD = card('Test Fright', 'Sorcery', "Target creature can't block this turn and becomes a Coward in addition to its other types until end of turn.");
  const start = (): GameState => mpScenario({ players: 3, defs: [COWARD, BEAR, OGRE], zones: { p1: { hand: ['Test Fright'], battlefield: ['Test Ogre'] }, p2: { battlefield: ['Test Bear', 'Test Ogre'] } } });
  it('is automated', () => expect(full(COWARD)).toBe(true));
  it('the creature is a Bear Coward this turn and cannot block; another creature of that player can (the negative case); next turn it is a Bear again', () => {
    const s0 = start();
    const bear = on(s0, 'Test Bear', 'p2')[0]!;
    const s1 = castNow(s0, 'Test Fright', { targets: [obj(bear)] });
    expect([...getChars(s1, bear)!.subtypes].sort()).toEqual(['Bear', 'Coward']);
    const mine = on(s1, 'Test Ogre', 'p1')[0]!;
    const s2 = toBlockers(attack(toAttackers(s1), [[mine, 'p2']]));
    expect(canBlock(s2, bear, mine)).toBe(false);
    expect(canBlock(s2, on(s2, 'Test Ogre', 'p2')[0]!, mine)).toBe(true);
    const s3 = until(block(s2, []), (x) => x.turn.number === 2 && x.turn.step === 'main1');
    expect([...getChars(s3, bear)!.subtypes]).toEqual(['Bear']);
  });
});

describe('CR 205.3m, 608.2c, 120.3: "~ deals 3 damage to target creature and each other creature that shares a creature type with it."', () => {
  const KILLER = card('Test Killer', 'Instant', '~ deals 3 damage to target creature and each other creature that shares a creature type with it.');
  const BEAST = card('Test Bear Beast', 'Creature — Bear Beast', '', { pt: ['2', '2'] });
  const start = (): GameState => mpScenario({ players: 3, defs: [KILLER, BEAR, OGRE, BEAST], zones: { p1: { hand: ['Test Killer'], battlefield: ['Test Bear', 'Test Ogre'] }, p2: { battlefield: ['Test Bear', 'Test Bear Beast'] }, p3: { battlefield: ['Test Ogre'] } } });
  it('is automated', () => expect(full(KILLER)).toBe(true));
  it('every Bear dies (yours too, and one that is a Bear among other types); the Ogres share no type with the target and are not damaged (the negative case)', () => {
    const s0 = start();
    const s = castNow(s0, 'Test Killer', { targets: [obj(on(s0, 'Test Bear', 'p2')[0]!)] });
    expect(findAll(s, 'Test Bear', 'battlefield')).toEqual([]);
    expect(findAll(s, 'Test Bear Beast', 'battlefield')).toEqual([]);
    expect(findAll(s, 'Test Ogre', 'battlefield').length).toBe(2);
    for (const o of findAll(s, 'Test Ogre', 'battlefield')) expect(s.objects[o]!.damage ?? 0).toBe(0);
  });
});

// ---- Trial // Error ---------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 509.1g, 509.1h, 506.4: "Return all creatures blocking or blocked by target creature to their owner\'s hand."', () => {
  const TRIAL = card('Test Trial', 'Instant', "Return all creatures blocking or blocked by target creature to their owner's hand.");
  /** p1 attacks p2 with the Ogre and a Bear; p2 blocks the Ogre with a Bear and the Cub, and p1's Bear with the Wall. */
  const combat = (): { s: GameState; ogre: ObjectId; myBear: ObjectId; theirBear: ObjectId; cub: ObjectId; wall: ObjectId } => {
    const s0 = toAttackers(mpScenario({ players: 3, defs: [TRIAL, BEAR, CUB, OGRE, WALL], zones: { p1: { hand: ['Test Trial'], battlefield: ['Test Ogre', 'Test Bear'] }, p2: { battlefield: ['Test Bear', 'Test Cub', 'Test Wall', 'Test Ogre'] } } }));
    const ogre = on(s0, 'Test Ogre', 'p1')[0]!, myBear = on(s0, 'Test Bear', 'p1')[0]!;
    const theirBear = on(s0, 'Test Bear', 'p2')[0]!, cub = on(s0, 'Test Cub', 'p2')[0]!, wall = on(s0, 'Test Wall', 'p2')[0]!;
    const s = settle(block(toBlockers(attack(s0, [[ogre, 'p2'], [myBear, 'p2']])), [[theirBear, ogre], [cub, ogre], [wall, myBear]]));
    return { s, ogre, myBear, theirBear, cub, wall };
  };
  it('is automated', () => expect(full(TRIAL)).toBe(true));
  it('targeting the attacker returns both creatures blocking it; the blocker of another attacker, a creature not in combat and the target itself stay (the negative cases)', () => {
    const c = combat();
    const s = castNow(c.s, 'Test Trial', { targets: [obj(c.ogre)] });
    expect(inZone(s, 'hand', 'p2', 'Test Bear') && inZone(s, 'hand', 'p2', 'Test Cub')).toBe(true);
    expect(on(s, 'Test Wall', 'p2').length).toBe(1);
    expect(on(s, 'Test Ogre', 'p2').length).toBe(1);
    expect(on(s, 'Test Ogre', 'p1').length).toBe(1);
    expect(on(s, 'Test Bear', 'p1').length).toBe(1);
  });
  it('targeting a blocker returns the creature it blocks (to its OWNER\'s hand), not the other blocker of that creature', () => {
    const c = combat();
    const s = castNow(c.s, 'Test Trial', { targets: [obj(c.cub)] });
    expect(inZone(s, 'hand', 'p1', 'Test Ogre')).toBe(true);
    expect(on(s, 'Test Cub', 'p2').length).toBe(1);
    expect(on(s, 'Test Bear', 'p2').length).toBe(1);
    expect(on(s, 'Test Bear', 'p1').length).toBe(1);
  });
});

// ---- Barreling Attack -------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 603.7b, 603.7c, 509.3c: "Target creature gains trample until end of turn. When that creature becomes blocked this turn, it gets +1/+1 until end of turn for each creature blocking it."', () => {
  const BARREL = card('Test Barrel', 'Instant', 'Target creature gains trample until end of turn. When that creature becomes blocked this turn, it gets +1/+1 until end of turn for each creature blocking it.');
  const start = (): GameState => mpScenario({ players: 3, defs: [BARREL, BEAR, CUB, OGRE, WALL], zones: { p1: { hand: ['Test Barrel'], battlefield: ['Test Ogre', 'Test Bear'] }, p2: { battlefield: ['Test Bear', 'Test Cub', 'Test Wall'] } } });
  const cast = (): { s: GameState; ogre: ObjectId; myBear: ObjectId } => {
    const s0 = toAttackers(start());
    const ogre = on(s0, 'Test Ogre', 'p1')[0]!, myBear = on(s0, 'Test Bear', 'p1')[0]!;
    const s = castNow(settle(attack(s0, [[ogre, 'p2'], [myBear, 'p2']])), 'Test Barrel', { targets: [obj(ogre)] });
    return { s, ogre, myBear };
  };
  it('is automated', () => expect(full(BARREL)).toBe(true));
  it('blocked by two creatures it gets +2/+2 and has trample', () => {
    const c = cast();
    expect(kws(c.s, c.ogre)).toContain('trample');
    const s = resolveAll(block(toBlockers(c.s), [[on(c.s, 'Test Cub', 'p2')[0]!, c.ogre], [on(c.s, 'Test Wall', 'p2')[0]!, c.ogre]]));
    expect([power(s, c.ogre), toughness(s, c.ogre)]).toEqual([5, 5]);
    expect(power(s, c.myBear)).toBe(2);
  });
  it('negative: not blocked it gets nothing; another attacker becoming blocked does not trigger it', () => {
    const c = cast();
    const s = resolveAll(block(toBlockers(c.s), [[on(c.s, 'Test Wall', 'p2')[0]!, c.myBear]]));
    expect([power(s, c.ogre), toughness(s, c.ogre)]).toEqual([3, 3]);
    expect([power(s, c.myBear), toughness(s, c.myBear)]).toEqual([2, 2]);
  });
});

// ---- Ogre Marauder ----------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 118.12a, 701.21a: "Whenever ~ attacks, it gains "~ can\'t be blocked" until end of turn unless defending player sacrifices a creature of their choice."', () => {
  const MARAUDER = card('Test Marauder', 'Creature — Ogre Warrior', 'Whenever this creature attacks, it gains "This creature can\'t be blocked" until end of turn unless defending player sacrifices a creature of their choice.', { pt: ['3', '1'] });
  const start = (p2: string[]): GameState => toAttackers(mpScenario({ players: 3, defs: [MARAUDER, BEAR, CUB, OGRE], zones: { p1: { battlefield: ['Test Marauder'] }, p2: { battlefield: p2 }, p3: { battlefield: ['Test Ogre'] } } }));
  it('is automated', () => expect(full(MARAUDER)).toBe(true));
  it('the DEFENDING player (not the controller, not the third player) is asked; if they sacrifice a creature of their choice, the attacker can be blocked', () => {
    const s0 = start(['Test Bear', 'Test Cub']);
    const m = on(s0, 'Test Marauder', 'p1')[0]!;
    let s = attack(s0, [[m, 'p2']]);
    for (let guard = 0; guard < 20 && s.pending?.kind === 'priority'; guard++) s = pass(s);
    expect(s.pending?.player).toBe('p2');
    const cub = on(s, 'Test Cub', 'p2')[0]!;
    s = toBlockers(s, { yes: true, objects: [cub] });
    expect(on(s, 'Test Cub', 'p2')).toEqual([]);
    expect(inZone(s, 'graveyard', 'p2', 'Test Cub')).toBe(true);
    expect(on(s, 'Test Ogre', 'p3').length).toBe(1);
    expect(canBlock(s, on(s, 'Test Bear', 'p2')[0]!, m)).toBe(true);
  });
  it('negative: if they do not, it cannot be blocked this turn and nothing is sacrificed', () => {
    const s0 = start(['Test Bear', 'Test Cub']);
    const m = on(s0, 'Test Marauder', 'p1')[0]!;
    // with the ability no creature can block it, so the defending player may be asked for no blocks at all: go on to the blockers decision or to the combat damage, whichever comes
    let s = settle(attack(s0, [[m, 'p2']]), { yes: false });
    for (let guard = 0; guard < 60 && s.pending?.kind !== 'declareBlockers' && s.turn.step !== 'endCombat'; guard++) s = settle(pass(s), { yes: false });
    expect(on(s, 'Test Bear', 'p2').length + on(s, 'Test Cub', 'p2').length).toBe(2);
    if (s.pending?.kind === 'declareBlockers') {
      expect(canBlock(s, on(s, 'Test Bear', 'p2')[0]!, m)).toBe(false);
      s = until(block(s, []), (x) => x.turn.step === 'endCombat');
    }
    expect(s.turn.number).toBe(1);
    expect(life(s, 'p2')).toBe(17);
  });
});

// ---- Akron Legionnaire ------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 508.1c, 604.1, 201.2: "Except for creatures named X and artifact creatures, creatures you control can\'t attack."', () => {
  const LEGION = card('Test Legionnaire', 'Creature — Giant Soldier', "Except for creatures named Test Legionnaire and artifact creatures, creatures you control can't attack.", { pt: ['8', '4'] });
  const start = (): GameState => mpScenario({ players: 3, defs: [LEGION, BEAR, GOLEM, OGRE], zones: { p1: { battlefield: ['Test Legionnaire', 'Test Legionnaire', 'Test Bear', 'Test Golem'] }, p2: { battlefield: ['Test Ogre'] } } });
  it('is automated', () => expect(full(LEGION)).toBe(true));
  it('your other creatures cannot attack; the creatures of that name (both) and an artifact creature can', () => {
    const s = toAttackers(start());
    expect(canAttack(s, on(s, 'Test Bear', 'p1')[0]!, 'p2')).toBe(false);
    for (const l of on(s, 'Test Legionnaire', 'p1')) expect(canAttack(s, l, 'p2')).toBe(true);
    expect(canAttack(s, on(s, 'Test Golem', 'p1')[0]!, 'p2')).toBe(true);
  });
  it('negative: another player\'s creatures attack as usual', () => {
    const s = toAttackers(start(), 2);
    expect(s.turn.activePlayer).toBe('p2');
    expect(canAttack(s, on(s, 'Test Ogre', 'p2')[0]!, 'p1')).toBe(true);
  });
});

// ---- Urborg Panther ---------------------------------------------------------------------------------------------------------------------------------------------

describe('CR 602.2b, 118.3, 608.2h: "{B}, Sacrifice ~: Destroy target creature blocking it." and "Sacrifice a creature named A, a creature named B, and ~: Search ..."', () => {
  const PANTHER = card('Test Panther', 'Creature — Nightstalker Cat', '{B}, Sacrifice this creature: Destroy target creature blocking it.\nSacrifice a creature named Test Shade, a creature named Test Stealer, and this creature: Search your library for a card named Test Night Spirit, put that card onto the battlefield, then shuffle.', { pt: ['2', '2'] });
  const SHADE = card('Test Shade', 'Creature — Nightstalker', '', { pt: ['2', '1'] });
  const STEALER = card('Test Stealer', 'Creature — Nightstalker', '', { pt: ['2', '2'] });
  const SPIRIT = card('Test Night Spirit', 'Legendary Creature — Demon Spirit', 'Flying', { pt: ['6', '5'] });
  const defs = [PANTHER, SHADE, STEALER, SPIRIT, BEAR, OGRE];
  const abilities = (s: GameState, id: ObjectId) => legalActions(s, 'p1').filter((a) => a.kind === 'activate' && a.object === id);
  it('is automated', () => expect(full(PANTHER)).toBe(true));
  it('blocked, it is sacrificed and the creature blocking it is destroyed; a creature that is not blocking it is no legal target (the negative case)', () => {
    const s0 = toAttackers(mpScenario({ players: 3, defs, cards: ['Swamp'], zones: { p1: { battlefield: ['Test Panther', 'Swamp'] }, p2: { battlefield: ['Test Ogre', 'Test Bear'] } } }));
    const panther = on(s0, 'Test Panther', 'p1')[0]!;
    const ogre = on(s0, 'Test Ogre', 'p2')[0]!, bear = on(s0, 'Test Bear', 'p2')[0]!;
    let s = settle(block(toBlockers(attack(s0, [[panther, 'p2']])), [[ogre, panther]]));
    while (s.pending?.kind === 'priority' && s.pending.player !== 'p1') s = pass(s);
    const acts = abilities(s, panther);
    expect(acts.length).toBe(1);
    const asked = act(s, acts[0]!.action as never);
    expect(asked.pending?.kind).toBe('chooseTargets');
    const bad = applyAction(asked, { type: 'answer', player: 'p1', decisionId: asked.pending!.id, answer: { kind: 'chooseTargets', targets: [obj(bear)] } });
    expect(bad.error).toBeDefined();
    const done = resolveAll(asked, { targets: [obj(ogre)] });
    expect(inZone(done, 'graveyard', 'p1', 'Test Panther')).toBe(true);
    expect(inZone(done, 'graveyard', 'p2', 'Test Ogre')).toBe(true);
    expect(on(done, 'Test Bear', 'p2').length).toBe(1);
  });
  it('the second ability sacrifices the two named creatures and itself and puts the named card from the library onto the battlefield', () => {
    const s0 = mpScenario({ players: 3, defs, zones: { p1: { battlefield: ['Test Panther', 'Test Shade', 'Test Stealer', 'Test Bear'], library: ['Test Night Spirit', 'Test Night Spirit'] } } }); // two copies: the first draw step may take one
    const panther = on(s0, 'Test Panther', 'p1')[0]!;
    const acts = abilities(s0, panther);
    expect(acts.length).toBe(1);
    const s = resolveAll(act(s0, acts[0]!.action as never), { objects: [findAll(s0, 'Test Night Spirit', 'library', 'p1')[0]!] });
    for (const n of ['Test Panther', 'Test Shade', 'Test Stealer']) expect(inZone(s, 'graveyard', 'p1', n), n).toBe(true);
    expect(on(s, 'Test Night Spirit', 'p1').length).toBe(1);
    expect(on(s, 'Test Bear', 'p1').length).toBe(1);
  });
  it('negative: without one of the named creatures the cost cannot be paid (another creature does not pay for it)', () => {
    const s0 = mpScenario({ players: 3, defs, zones: { p1: { battlefield: ['Test Panther', 'Test Shade', 'Test Bear'], library: ['Test Night Spirit'] } } });
    expect(abilities(s0, on(s0, 'Test Panther', 'p1')[0]!)).toEqual([]);
  });
});
