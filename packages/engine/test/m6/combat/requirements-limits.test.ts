/**
 * CR 508.1c-d, 509.1b-c: a limit on the whole declaration ("No more than one creature can block each combat", "No more than two creatures can attack you each
 * combat") and "can't block unless a creature with greater power also blocks" are restrictions; a legal declaration obeys them and, among those that do, obeys
 * the maximum number of requirements. The requirement search obeys them too, so the requirements stay checked with them on the battlefield.
 */
import { describe, expect, it } from 'vitest';
import { applyAction, type CardDef, type DeclareAttackersDecision, type DeclareBlockersDecision, type DecisionAnswer, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { declareAttackers, find, findAll, scenario, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';
import { putAttached } from '../../m5/rulehooks/fixtures';
import { act, drive, mpScenario, passUntil, resolveStack } from '../../m12/rules/helpers';
import { cards } from './cards';

const DEFS = (): CardDef[] => cards('Lure', "Gaea's Protector", 'Silent Arbiter', 'Crawlspace', 'Goblin Rabblemaster', 'Goblin Heelcutter', 'Okk', 'Hunted Wumpus');
const BASE = ['Grizzly Bears', 'Hill Giant', 'Forest', 'Mountain'];
const blockDecision = (s: GameState): DeclareBlockersDecision => s.pending as DeclareBlockersDecision;
const attackDecision = (s: GameState): DeclareAttackersDecision => s.pending as DeclareAttackersDecision;
/** The error the engine gives for this answer, or undefined when it is accepted. */
const refusal = (s: GameState, a: DecisionAnswer): string | undefined => {
  const e = applyAction(s, { type: 'answer', player: s.pending!.player, decisionId: s.pending!.id, answer: a }).error;
  return e === undefined ? undefined : JSON.stringify(e);
};
const blocks = (pairs: [ObjectId, ObjectId][]): DecisionAnswer => ({ kind: 'declareBlockers', blocks: pairs.map(([blocker, attacker]) => ({ blocker, attacker })) });
const attacks = (pairs: [ObjectId, PlayerId | ObjectId][]): DecisionAnswer => ({ kind: 'declareAttackers', attacks: pairs.map(([attacker, defender]) => ({ attacker, defender })) });

/** p1 attacks with the creatures named (each p1 creature of that name), p2 is asked to declare blockers. */
function toBlocks(s: GameState, attackers: string[]): GameState {
  s = toDeclareAttackers(s);
  s = declareAttackers(s, [...new Set(attackers)].flatMap((n) => findAll(s, n, 'battlefield', 'p1')).map((id) => [id] as [ObjectId]));
  return toDeclareBlockers(s);
}

describe('CR 509.1b-c: Silent Arbiter ("No more than one creature can block each combat") and block requirements', () => {
  it('Lure on Gaea\'s Protector, Silent Arbiter on its side, Hunted Wumpus the only blocker: it must block (2 of 2 obeyed), "no blocks" is refused', () => {
    let s = scenario(BASE, { defs: DEFS(), p1: { battlefield: ["Gaea's Protector", 'Silent Arbiter'] }, p2: { battlefield: ['Hunted Wumpus'] } });
    const protector = find(s, "Gaea's Protector", 'battlefield');
    s = toBlocks(putAttached(s, 'Lure', protector, 'p1'), ["Gaea's Protector"]);
    const wumpus = find(s, 'Hunted Wumpus', 'battlefield');
    const d = blockDecision(s);
    expect(d.unchecked).toBeUndefined();
    expect(d.mustObey).toBe(2);
    expect(refusal(s, blocks([]))).toMatch(/obeys 0 of the requirements, but 2 can be obeyed/);
    expect(refusal(s, blocks([[wumpus, protector]]))).toBeUndefined();
  });

  it('Lure on an attacker, Silent Arbiter its only possible blocker on the other side: the Arbiter must block', () => {
    let s = scenario(BASE, { defs: DEFS(), p1: { battlefield: ['Hunted Wumpus'] }, p2: { battlefield: ['Silent Arbiter'] } });
    const wumpus = find(s, 'Hunted Wumpus', 'battlefield');
    s = toBlocks(putAttached(s, 'Lure', wumpus, 'p1'), ['Hunted Wumpus']);
    const arbiter = find(s, 'Silent Arbiter', 'battlefield');
    expect(blockDecision(s).mustObey).toBe(1);
    expect(refusal(s, blocks([]))).toMatch(/CR 509\.1c/);
    expect(refusal(s, blocks([[arbiter, wumpus]]))).toBeUndefined();
  });

  it('Lure on Silent Arbiter, two Grizzly Bears able to block: exactly one must block (one of two requirements is the most a legal declaration obeys)', () => {
    let s = scenario(BASE, { defs: DEFS(), p1: { battlefield: ['Silent Arbiter'] }, p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] } });
    const arbiter = find(s, 'Silent Arbiter', 'battlefield');
    s = toBlocks(putAttached(s, 'Lure', arbiter, 'p1'), ['Silent Arbiter']);
    const [b1, b2] = findAll(s, 'Grizzly Bears', 'battlefield', 'p2');
    const d = blockDecision(s);
    expect(d.requirements).toHaveLength(2);
    expect(d.mustObey).toBe(1);
    expect(d.obeying).toHaveLength(1);
    expect(refusal(s, blocks([]))).toMatch(/CR 509\.1c/);
    expect(refusal(s, blocks([[b1!, arbiter], [b2!, arbiter]]))).toMatch(/No more than 1/);
    expect(refusal(s, blocks([[b2!, arbiter]]))).toBeUndefined();
  });
});

describe('CR 509.1b-c, 506.5: Okk ("can\'t block unless a creature with greater power also blocks") and Lure', () => {
  it('Lure on an attacking Hunted Wumpus; Okk, two Hunted Wumpus and Goblin Heelcutter can block: all four must block it', () => {
    let s = scenario(BASE, { defs: DEFS(), p1: { battlefield: ['Hunted Wumpus'] }, p2: { battlefield: ['Okk', 'Hunted Wumpus', 'Hunted Wumpus', 'Goblin Heelcutter'] } });
    const lured = find(s, 'Hunted Wumpus', 'battlefield', 'p1');
    s = toBlocks(putAttached(s, 'Lure', lured, 'p1'), ['Hunted Wumpus']);
    const okk = find(s, 'Okk', 'battlefield');
    const [w1, w2] = findAll(s, 'Hunted Wumpus', 'battlefield', 'p2');
    const heel = find(s, 'Goblin Heelcutter', 'battlefield');
    const d = blockDecision(s);
    expect(d.unchecked).toBeUndefined();
    expect(d.mustObey).toBe(4);
    expect(refusal(s, blocks([[heel, lured]]))).toMatch(/obeys 1 of the requirements, but 4 can be obeyed/);
    expect(refusal(s, blocks([[heel, lured], [w1!, lured], [w2!, lured]]))).toMatch(/CR 509\.1c/);
    expect(refusal(s, blocks([[okk, lured], [heel, lured], [w1!, lured], [w2!, lured]]))).toBeUndefined();
  });

  it('negative: Okk and Grizzly Bears only: Okk can\'t block (no creature with greater power blocks), so the Bears alone obey the most', () => {
    let s = scenario(BASE, { defs: DEFS(), p1: { battlefield: ['Hunted Wumpus'] }, p2: { battlefield: ['Okk', 'Grizzly Bears'] } });
    const lured = find(s, 'Hunted Wumpus', 'battlefield', 'p1');
    s = toBlocks(putAttached(s, 'Lure', lured, 'p1'), ['Hunted Wumpus']);
    const bears = find(s, 'Grizzly Bears', 'battlefield', 'p2');
    expect(blockDecision(s).unchecked).toBeUndefined();
    expect(blockDecision(s).mustObey).toBe(1);
    expect(refusal(s, blocks([]))).toMatch(/CR 509\.1c/);
    expect(refusal(s, blocks([[bears, lured]]))).toBeUndefined();
  });
});

describe('CR 508.1c-d: Crawlspace ("No more than two creatures can attack you each combat") and attack requirements', () => {
  it('Goblin Rabblemaster and three Goblin Heelcutters against Crawlspace: two Goblins must attack; none or one is refused, three break the limit', () => {
    const s = toDeclareAttackers(scenario(BASE, { defs: DEFS(), p1: { battlefield: ['Goblin Rabblemaster', 'Goblin Heelcutter', 'Goblin Heelcutter', 'Goblin Heelcutter'] }, p2: { battlefield: ['Crawlspace'] } }));
    const heel = findAll(s, 'Goblin Heelcutter', 'battlefield', 'p1');
    const d = attackDecision(s);
    expect(d.unchecked).toBeUndefined();
    expect(d.mustObey).toBe(2);
    expect(d.obeying).toHaveLength(2); // the example (and the pre-filled declaration) keeps within the limit
    expect(refusal(s, attacks([]))).toMatch(/obeys 0 of the requirements, but 2 can be obeyed/);
    expect(refusal(s, attacks([[heel[0]!, 'p2']]))).toMatch(/CR 508\.1d/);
    expect(refusal(s, attacks([[find(s, 'Goblin Rabblemaster', 'battlefield'), 'p2']]))).toMatch(/CR 508\.1d/); // the Rabblemaster alone obeys none
    expect(refusal(s, attacks(heel.map((id) => [id, 'p2'] as [ObjectId, PlayerId])))).toMatch(/No more than 2/);
    expect(refusal(s, attacks([[heel[0]!, 'p2'], [heel[1]!, 'p2']]))).toBeUndefined();
  });

  it('goad (Disrupt Decorum) with Crawlspace on both other players\' sides: each goaded creature that can still attack must attack', () => {
    let s = mpScenario({ players: 3, cards: ['Disrupt Decorum', 'Mountain', 'Grizzly Bears'], defs: DEFS(), zones: {
      p1: { battlefield: ['Mountain', 'Mountain', 'Mountain', 'Mountain', 'Crawlspace'], hand: ['Disrupt Decorum'] },
      p2: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] },
      p3: { battlefield: ['Crawlspace'] } } });
    s = resolveStack(drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Disrupt Decorum', 'hand', 'p1') })));
    s = passUntil(s, (x) => x.pending?.kind === 'declareAttackers' && x.turn.activePlayer === 'p2', 'Bob attack', 400);
    const bears = findAll(s, 'Grizzly Bears', 'battlefield', 'p2');
    const d = attackDecision(s);
    expect(d.unchecked).toBeUndefined();
    // CR 701.15b: each goaded creature attacks if able, and attacks a player other than the goader if able (two requirements): two Bears attacking Carol obey 2 each,
    // two attacking Alice obey 1 each (Crawlspace allows two at each player), and the fifth can't attack at all: 6
    expect(d.requirements).toHaveLength(10);
    expect(d.mustObey).toBe(6);
    expect(refusal(s, attacks([]))).toMatch(/CR 508\.1d/);
    expect(refusal(s, attacks([[bears[0]!, 'p3'], [bears[1]!, 'p3']]))).toMatch(/CR 508\.1d/);
    expect(refusal(s, attacks([[bears[0]!, 'p3'], [bears[1]!, 'p3'], [bears[2]!, 'p1'], [bears[3]!, 'p1']]))).toBeUndefined();
  });
});

describe('CR 508.1c-d, 506.5: Okk ("can\'t attack unless a creature with greater power also attacks") and attack requirements', () => {
  it('Goblin Rabblemaster makes Okk attack if able; Hunted Wumpus can attack with it among many other creatures: the requirement stays checked (no search blow-up)', () => {
    const many = Array<string>(18).fill('Grizzly Bears');
    const s = toDeclareAttackers(scenario(BASE, { defs: DEFS(), p1: { battlefield: ['Goblin Rabblemaster', 'Okk', 'Hunted Wumpus', ...many] } }));
    const okk = find(s, 'Okk', 'battlefield');
    const wumpus = find(s, 'Hunted Wumpus', 'battlefield');
    const d = attackDecision(s);
    expect(d.unchecked).toBeUndefined();
    expect(d.mustObey).toBe(d.requirements!.length);
    expect(d.obeying!.some((a) => a.attacker === okk) && d.obeying!.some((a) => a.attacker === wumpus)).toBe(true);
    const others = d.obeying!.filter((a) => a.attacker !== okk && a.attacker !== wumpus).map((a) => [a.attacker, a.defender] as [ObjectId, PlayerId]);
    expect(refusal(s, attacks(others))).toMatch(/CR 508\.1d/);
    expect(refusal(s, attacks(d.obeying!.map((a) => [a.attacker, a.defender] as [ObjectId, PlayerId])))).toBeUndefined();
  });

  it('negative: Okk with no creature of greater power: it can\'t attack, so nothing requires it', () => {
    const s = toDeclareAttackers(scenario(BASE, { defs: DEFS(), p1: { battlefield: ['Goblin Rabblemaster', 'Okk', 'Grizzly Bears'] } }));
    const d = attackDecision(s);
    expect(d.unchecked).toBeUndefined();
    expect(d.obeying!.some((a) => a.attacker === find(s, 'Okk', 'battlefield'))).toBe(false);
  });
});

