/**
 * Commander group F, round edh-h-24: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10),
 * with their negative cases. CR cites from memory (unverified).
 *
 *   CR 508.1d, 506.4     "If a creature you control attacks, ~ also attacks if able." (Ekundu Cyclops): one attack requirement of the object itself that applies only when another
 *                        creature of its controller attacks in the same declaration; the empty declaration and the object attacking alone obey it.
 *   CR 604.1, 613.1f     "Max speed -- ~ has deathtouch and other creatures you control have first strike." (Tsagan, Raider Warlord): two grants of one static ability, the object's
 *                        own and the other creatures' of its controller; both only while the condition holds.
 *   CR 508.1d, 506.4     "If ~ attacks, all creatures you control attack if able." (Viashino Bey): one attack requirement of each other creature of its controller that applies only
 *                        when the object itself attacks; the others may attack without it.
 */
import { describe, expect, it } from 'vitest';
import { obeyRequirements, type DeclareAttackersDecision, type DecisionAnswer, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { requirementsFor } from '../../../src/rules/requirements';
import { find, findAll, mpScenario, reject } from '../../m12/rules/helpers';
import { declareAttackers, toDeclareAttackers, tweak } from '../../m4/helpers';
import { card, full } from '../cmd3/helpers';
import { getChars, hasKeyword } from '../../../src/rules/characteristics';

const BEAR = card('Test Bear', 'Creature — Bear', '', ['3', '3']);
const GOBLIN = card('Test Goblin', 'Creature — Goblin', '', ['1', '1']);
const attackDecision = (s: GameState, attacks: [ObjectId, PlayerId | ObjectId][]): { type: 'answer'; player: PlayerId; decisionId: string; answer: DecisionAnswer } =>
  ({ type: 'answer', player: s.pending!.player as PlayerId, decisionId: s.pending!.id, answer: { kind: 'declareAttackers', attacks: attacks.map(([attacker, defender]) => ({ attacker, defender })) } });

describe('CR 508.1d, 506.4: "If a creature you control attacks, ~ also attacks if able." (Ekundu Cyclops)', () => {
  const CYCLOPS = card('Test Follower Giant', 'Creature — Giant', 'If a creature you control attacks, Test Follower Giant also attacks if able.', ['3', '4']);
  const start = (mine = ['Test Follower Giant', 'Test Bear', 'Test Goblin'], theirs: string[] = []): GameState => mpScenario({ defs: [CYCLOPS, BEAR, GOBLIN], zones: { p1: { battlefield: mine }, p2: { battlefield: theirs } } });
  const giant = (s: GameState): ObjectId => find(s, 'Test Follower Giant', 'battlefield', 'p1');
  it('is automated', () => expect(full(CYCLOPS), JSON.stringify(CYCLOPS.automation)).toBe(true));
  it('one conditional requirement, of the Giant only; no creature is marked as having to attack', () => {
    const s = start();
    const reqs = requirementsFor(s, 'attack', 'p1');
    expect(reqs).toHaveLength(1);
    expect(reqs[0]!.creature).toBe(giant(s));
    expect(reqs[0]!.allIfAny).toBe(true);
    const d = toDeclareAttackers(s).pending as DeclareAttackersDecision;
    expect(d.candidates.some((c) => c.mustAttack === true)).toBe(false);
  });
  it('declaring no attackers is legal', () => {
    expect(declareAttackers(toDeclareAttackers(start()), []).combat?.attackers ?? []).toHaveLength(0);
  });
  it('another creature attacking without the Giant is refused (CR 508.1d); with the Giant it is legal', () => {
    const s0 = toDeclareAttackers(start());
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    expect(reject(s0, attackDecision(s0, [[bear, 'p2']])).rules).toContain('CR 508.1d');
    expect(declareAttackers(s0, [[bear, 'p2'], [giant(s0), 'p3']]).combat?.attackers.length).toBe(2);
  });
  it('negative: the Giant may attack alone, and the other creatures are never bound by it', () => {
    const s0 = toDeclareAttackers(start());
    expect(declareAttackers(s0, [[giant(s0), 'p2']]).combat?.attackers.length).toBe(1);
  });
  it('negative (CR 508.1d "if able"): a tapped Giant is not bound: the others attack without it', () => {
    const s0 = toDeclareAttackers(tweak(start(), (x) => { x.objects[find(x, 'Test Follower Giant', 'battlefield', 'p1')]!.tapped = true; }));
    expect(requirementsFor(s0, 'attack', 'p1')).toEqual([]);
    expect(declareAttackers(s0, [[find(s0, 'Test Bear', 'battlefield', 'p1'), 'p2']]).combat?.attackers.length).toBe(1);
  });
  it('negative: with no other creature of yours that can attack there is no requirement at all', () => {
    expect(requirementsFor(start(['Test Follower Giant']), 'attack', 'p1')).toEqual([]);
  });
  it("negative: an opponent's Giant does not bind your creatures, and your attack does not bind it", () => {
    const s = mpScenario({ defs: [CYCLOPS, BEAR, GOBLIN], zones: { p1: { battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Follower Giant'] } } });
    expect(requirementsFor(s, 'attack', 'p1')).toEqual([]);
    const s0 = toDeclareAttackers(s);
    expect(declareAttackers(s0, [[find(s0, 'Test Bear', 'battlefield', 'p1'), 'p2']]).combat?.attackers.length).toBe(1);
  });
  it('bots and clients: an answer with another attacker is completed with the Giant; an empty answer stays empty', () => {
    const s0 = toDeclareAttackers(start());
    const d = s0.pending as DeclareAttackersDecision;
    expect(obeyRequirements(d, [])).toEqual([]);
    const fixed = obeyRequirements(d, [{ attacker: find(s0, 'Test Bear', 'battlefield', 'p1'), defender: 'p3' }]);
    expect(fixed.map((a) => a.attacker).sort()).toEqual([find(s0, 'Test Bear', 'battlefield', 'p1'), giant(s0)].sort());
  });
});

describe('CR 508.1d, 506.4: "If ~ attacks, all creatures you control attack if able." (Viashino Bey)', () => {
  const BEY = card('Test Rally Chief', 'Creature — Lizard', 'If Test Rally Chief attacks, all creatures you control attack if able.', ['4', '3']);
  const start = (mine = ['Test Rally Chief', 'Test Bear', 'Test Goblin']): GameState => mpScenario({ defs: [BEY, BEAR, GOBLIN], zones: { p1: { battlefield: mine }, p2: { battlefield: ['Test Goblin'] } } });
  const chief = (s: GameState): ObjectId => find(s, 'Test Rally Chief', 'battlefield', 'p1');
  it('is automated', () => expect(full(BEY), JSON.stringify(BEY.automation)).toBe(true));
  it('one conditional requirement for each OTHER creature of yours that can attack, each with the Chief as its condition', () => {
    const s = start();
    const reqs = requirementsFor(s, 'attack', 'p1');
    expect(reqs).toHaveLength(2);
    expect(reqs.every((r) => r.allIfAny === true && JSON.stringify(r.group) === JSON.stringify([chief(s), r.creature]))).toBe(true);
    expect(reqs.map((r) => r.creature)).not.toContain(chief(s));
  });
  it('the Chief attacking without every other creature that can attack is refused (CR 508.1d); with all of them it is legal (each chooses its own defender)', () => {
    const s0 = toDeclareAttackers(start());
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    const goblin = find(s0, 'Test Goblin', 'battlefield', 'p1');
    expect(reject(s0, attackDecision(s0, [[chief(s0), 'p2']])).rules).toContain('CR 508.1d');
    expect(reject(s0, attackDecision(s0, [[chief(s0), 'p2'], [bear, 'p2']])).rules).toContain('CR 508.1d');
    expect(declareAttackers(s0, [[chief(s0), 'p2'], [bear, 'p3'], [goblin, 'p4']]).combat?.attackers.length).toBe(3);
  });
  it('negative: the other creatures may attack without the Chief (its own attack is the only condition), and no attack at all is legal', () => {
    const s0 = toDeclareAttackers(start());
    expect(declareAttackers(s0, [[find(s0, 'Test Bear', 'battlefield', 'p1'), 'p2']]).combat?.attackers.length).toBe(1);
    expect(declareAttackers(s0, []).combat?.attackers ?? []).toHaveLength(0);
  });
  it('negative (CR 508.1d "if able"): a tapped creature is not bound; the Chief attacks with the rest', () => {
    const s0 = toDeclareAttackers(tweak(start(), (x) => { x.objects[find(x, 'Test Goblin', 'battlefield', 'p1')]!.tapped = true; }));
    expect(requirementsFor(s0, 'attack', 'p1')).toHaveLength(1);
    expect(declareAttackers(s0, [[chief(s0), 'p2'], [find(s0, 'Test Bear', 'battlefield', 'p1'), 'p2']]).combat?.attackers.length).toBe(2);
  });
  it('negative: a tapped Chief (it cannot attack) binds nothing; alone on the battlefield it has no requirement', () => {
    const s0 = toDeclareAttackers(tweak(start(), (x) => { x.objects[find(x, 'Test Rally Chief', 'battlefield', 'p1')]!.tapped = true; }));
    expect(requirementsFor(s0, 'attack', 'p1')).toEqual([]);
    expect(requirementsFor(start(['Test Rally Chief']), 'attack', 'p1')).toEqual([]);
  });
  it("negative: the opponent's creatures are never bound by your Chief", () => {
    const s0 = toDeclareAttackers(start());
    expect(findAll(s0, 'Test Goblin', 'battlefield', 'p2')).toHaveLength(1);
    expect(requirementsFor(s0, 'attack', 'p1').map((r) => r.creature)).not.toContain(find(s0, 'Test Goblin', 'battlefield', 'p2'));
  });
  it('review: a Chief that must attack (it "attacks each combat if able") makes the engine\'s own example declaration attack with everything, and that example is legal', () => {
    const DRIVEN = card('Test Driven Chief', 'Creature — Lizard', 'Test Driven Chief attacks each combat if able.\nIf Test Driven Chief attacks, all creatures you control attack if able.', ['4', '3']);
    const s0 = toDeclareAttackers(mpScenario({ defs: [DRIVEN, BEAR, GOBLIN], zones: { p1: { battlefield: ['Test Driven Chief', 'Test Bear', 'Test Goblin'] } } }));
    const d = s0.pending as DeclareAttackersDecision;
    const driven = find(s0, 'Test Driven Chief', 'battlefield', 'p1');
    expect(d.mustObey).toBe(3);
    expect((d.obeying ?? []).map((a) => a.attacker).sort()).toEqual([driven, find(s0, 'Test Bear', 'battlefield', 'p1'), find(s0, 'Test Goblin', 'battlefield', 'p1')].sort());
    expect(declareAttackers(s0, (d.obeying ?? []).map((a) => [a.attacker, a.defender] as [ObjectId, PlayerId | ObjectId])).combat?.attackers.length).toBe(3);
    const fixed = obeyRequirements(d, []);
    expect(fixed).toHaveLength(3);
    expect(reject(s0, attackDecision(s0, [[driven, 'p2']])).rules).toContain('CR 508.1d');
    expect(reject(s0, attackDecision(s0, [])).rules).toContain('CR 508.1d');
  });
  it('review: a Follower Giant and a Chief together: the Chief needs everything; the Bear needs the Giant; the Giant may go alone', () => {
    const GIANT = card('Test Follower Giant', 'Creature — Giant', 'If a creature you control attacks, Test Follower Giant also attacks if able.', ['3', '4']);
    const s0 = toDeclareAttackers(mpScenario({ defs: [BEY, GIANT, BEAR], zones: { p1: { battlefield: ['Test Rally Chief', 'Test Follower Giant', 'Test Bear'] } } }));
    const [c, g, b] = [chief(s0), find(s0, 'Test Follower Giant', 'battlefield', 'p1'), find(s0, 'Test Bear', 'battlefield', 'p1')];
    expect(reject(s0, attackDecision(s0, [[c, 'p2']])).rules).toContain('CR 508.1d');
    expect(reject(s0, attackDecision(s0, [[c, 'p2'], [g, 'p2']])).rules).toContain('CR 508.1d');
    expect(reject(s0, attackDecision(s0, [[b, 'p2']])).rules).toContain('CR 508.1d');
    expect(declareAttackers(s0, [[b, 'p2'], [g, 'p2']]).combat?.attackers.length).toBe(2);
    expect(declareAttackers(s0, [[g, 'p2']]).combat?.attackers.length).toBe(1);
    expect(declareAttackers(s0, [[c, 'p2'], [g, 'p3'], [b, 'p4']]).combat?.attackers.length).toBe(3);
  });
  it('bots and clients: an answer with the Chief alone is completed with every other creature that can attack', () => {
    const s0 = toDeclareAttackers(start());
    const d = s0.pending as DeclareAttackersDecision;
    const fixed = obeyRequirements(d, [{ attacker: chief(s0), defender: 'p3' }]);
    expect(fixed).toHaveLength(3);
    expect(fixed[0]).toEqual({ attacker: chief(s0), defender: 'p3' });
    expect(declareAttackers(s0, fixed.map((a) => [a.attacker, a.defender] as [ObjectId, PlayerId | ObjectId])).combat?.attackers.length).toBe(3);
  });
});

describe('CR 604.1, 613.1f: "~ has deathtouch and other creatures you control have first strike." (Tsagan, Raider Warlord)', () => {
  const PLAIN = card('Test Banner Chief', 'Creature — Orc', 'Test Banner Chief has deathtouch and other creatures you control have first strike.', ['2', '2']);
  const SPEEDY = card('Test Engine Chief', 'Creature — Orc', 'Start your engines!\nMax speed -- Test Engine Chief has deathtouch and other creatures you control have first strike.', ['2', '2']);
  const kw = (s: GameState, id: ObjectId, k: string): boolean => hasKeyword(getChars(s, id)!, k);
  it('both are automated', () => { expect(full(PLAIN), JSON.stringify(PLAIN.automation)).toBe(true); expect(full(SPEEDY), JSON.stringify(SPEEDY.automation)).toBe(true); });
  it('the object itself has deathtouch only; your other creatures have first strike only; an opponent\'s creatures have neither', () => {
    const s = mpScenario({ defs: [PLAIN, BEAR, GOBLIN], zones: { p1: { battlefield: ['Test Banner Chief', 'Test Bear'] }, p2: { battlefield: ['Test Goblin'] } } });
    const chief = find(s, 'Test Banner Chief', 'battlefield', 'p1');
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    const theirs = find(s, 'Test Goblin', 'battlefield', 'p2');
    expect([kw(s, chief, 'deathtouch'), kw(s, chief, 'first strike')]).toEqual([true, false]);
    expect([kw(s, bear, 'deathtouch'), kw(s, bear, 'first strike')]).toEqual([false, true]);
    expect([kw(s, theirs, 'deathtouch'), kw(s, theirs, 'first strike')]).toEqual([false, false]);
  });
  it('under "Max speed --": nothing at speed 3, both grants at speed 4', () => {
    const at = (speed: number): GameState => tweak(mpScenario({ defs: [SPEEDY, BEAR], zones: { p1: { battlefield: ['Test Engine Chief', 'Test Bear'] } } }), (x) => { x.designations.speed = { p1: speed }; });
    const slow = at(3);
    expect(kw(slow, find(slow, 'Test Engine Chief', 'battlefield', 'p1'), 'deathtouch')).toBe(false);
    expect(kw(slow, find(slow, 'Test Bear', 'battlefield', 'p1'), 'first strike')).toBe(false);
    const fast = at(4);
    expect(kw(fast, find(fast, 'Test Engine Chief', 'battlefield', 'p1'), 'deathtouch')).toBe(true);
    expect(kw(fast, find(fast, 'Test Engine Chief', 'battlefield', 'p1'), 'first strike')).toBe(false);
    expect(kw(fast, find(fast, 'Test Bear', 'battlefield', 'p1'), 'first strike')).toBe(true);
    expect(kw(fast, find(fast, 'Test Bear', 'battlefield', 'p1'), 'deathtouch')).toBe(false);
  });
});
