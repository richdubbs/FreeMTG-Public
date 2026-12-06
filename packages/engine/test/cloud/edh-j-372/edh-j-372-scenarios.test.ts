/**
 * Commander replacement worker, round edh-j-372: readings played through applyAction with synthetic cards compiled by the game's default compiler (invented names and wordings,
 * design 6.10). CR cites are from memory: unverified.
 *
 *   CR 614.9, 120.3, 608.2d          "~ deals 3 damage to target player or planeswalker. That player or that planeswalker's controller may choose a creature they control and have ~ deal that damage to it instead."
 *   CR 506.4, 509.1h, 506.3e, 509.3   "Remove target blocking creature from combat. Creatures it was blocking that hadn't become blocked by another creature this combat become unblocked, then it blocks an attacking creature of your choice."
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { act, answer, find, legal, scenario } from '../../m3/scenario';
import { declareAttackers, declareBlockers, passUntil, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';
import { card, cast, full, resolveAll, settle } from '../cmd3/helpers';

const LORD = card('Test Reblocker', 'Creature — Human', '{T}: Remove target blocking creature from combat. Creatures it was blocking that hadn\'t become blocked by another creature this combat become unblocked, then it blocks an attacking creature of your choice. Activate only during the declare blockers step.', ['1', '1']);
const RAIDER = card('Test Raider', 'Creature — Goblin', '', ['2', '2']);
const KNIGHT = card('Test Knight', 'Creature — Human', '', ['2', '3']);
const WALL = card('Test Wall', 'Creature — Wall', '', ['0', '4']);
const GUARD = card('Test Guard', 'Creature — Human', '', ['1', '3']);
const BIRD = card('Test Skyraider', 'Creature — Bird', 'Flying', ['1', '1']);

/** p1 attacks with `attackers`; p2 (with the Reblocker and the listed blockers) blocks as `blocks` says; returns the state with p2 holding priority in the declare blockers step. */
function setup(attackers: string[], blockers: string[], blocks: [string, string][]): { s: GameState; id: (n: string) => ObjectId } {
  let s = scenario(['Plains'], { p1: { battlefield: attackers }, p2: { battlefield: [{ name: 'Test Reblocker', since: -3 }, ...blockers] }, defs: [LORD, RAIDER, KNIGHT, WALL, BIRD, GUARD] });
  const id = (n: string): ObjectId => find(s, n, 'battlefield', n === 'Test Reblocker' || blockers.includes(n) ? 'p2' : 'p1');
  s = declareAttackers(toDeclareAttackers(s), attackers.map((a) => [id(a)] as [ObjectId]));
  s = toDeclareBlockers(s);
  s = declareBlockers(s, blocks.map(([b, a]) => [id(b), id(a)] as [ObjectId, ObjectId]));
  s = passUntil(s, (x) => x.pending?.kind === 'priority' && x.pending.player === 'p2', 'p2 priority');
  return { s, id };
}
const run = (s0: GameState, target: ObjectId, pick?: ObjectId): GameState => {
  const a = legal(s0, 'p2', 'activate').find((x) => x.object === find(s0, 'Test Reblocker', 'battlefield', 'p2') && !x.isMana);
  if (!a) throw new Error(`no ability to activate: step ${s0.turn.step}, ${JSON.stringify(legal(s0, 'p2').map((x) => [x.kind, x.object]))}, reb ${JSON.stringify(LORD.faces[0]!.abilities[0])}`);
  let s = act(s0, a.action);
  for (let i = 0; i < 12 && s.pending && !(s.pending.kind === 'priority' && s.zones.stack.length === 0 && i > 3); i++) {
    const d = s.pending as { kind: string };
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: target }] });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseObjects' && pick !== undefined) s = answer(s, { kind: 'chooseObjects', ids: [pick] } as never);
    else if (d.kind === 'priority') s = act(s, { type: 'pass', player: (s.pending as { player: string }).player });
    else break;
  }
  return s;
};
const blockedBy = (s: GameState, a: ObjectId): ObjectId[] => s.combat!.attackers.find((x) => x.id === a)!.blockedBy;
const isBlocked = (s: GameState, a: ObjectId): boolean => s.combat!.attackers.find((x) => x.id === a)!.blocked;

describe('CR 506.4, 509.1h, 506.3e: Reblocker removes a blocking creature, frees what only it blocked, and the creature blocks again', () => {
  it('is fully automated', () => expect(full(LORD)).toBe(true));
  it('the attacker it alone blocked becomes unblocked and the creature blocks the attacker of the controller\'s choice', () => {
    const { s: s0, id } = setup(['Test Raider', 'Test Knight'], ['Test Wall'], [['Test Wall', 'Test Raider']]);
    expect(isBlocked(s0, id('Test Raider'))).toBe(true);
    const s = run(s0, id('Test Wall'), id('Test Knight'));
    expect(isBlocked(s, id('Test Raider'))).toBe(false);
    expect(blockedBy(s, id('Test Raider'))).toEqual([]);
    expect(blockedBy(s, id('Test Knight'))).toEqual([id('Test Wall')]);
    expect(isBlocked(s, id('Test Knight'))).toBe(true);
  });
  it('an attacker another creature also blocks stays blocked', () => {
    const { s: s0, id } = setup(['Test Raider', 'Test Knight'], ['Test Wall', 'Test Guard'], [['Test Wall', 'Test Raider'], ['Test Guard', 'Test Raider']]);
    const s = run(s0, id('Test Wall'), id('Test Knight'));
    expect(isBlocked(s, id('Test Raider'))).toBe(true);
    expect(blockedBy(s, id('Test Raider'))).toEqual([id('Test Guard')]);
    expect(blockedBy(s, id('Test Knight'))).toEqual([id('Test Wall')]);
  });
  it('with a single attacker it could block, it blocks without a choice', () => {
    const { s: s0, id } = setup(['Test Raider'], ['Test Wall'], [['Test Wall', 'Test Raider']]);
    const s = run(s0, id('Test Wall'));
    expect(blockedBy(s, id('Test Raider'))).toEqual([id('Test Wall')]);
    expect(isBlocked(s, id('Test Raider'))).toBe(true);
  });
  it('it can block only an attacking creature it could legally block (a flier is not offered to a creature without reach)', () => {
    const { s: s0, id } = setup(['Test Raider', 'Test Skyraider'], ['Test Wall'], [['Test Wall', 'Test Raider']]);
    const s = run(s0, id('Test Wall'));
    // the only attacker the Wall can block is the one it just left: no choice, it blocks Test Raider again
    expect(blockedBy(s, id('Test Skyraider'))).toEqual([]);
    expect(blockedBy(s, id('Test Raider'))).toEqual([id('Test Wall')]);
    expect(isBlocked(s, id('Test Raider'))).toBe(true);
  });
});

const GAMBIT = card('Test Gambit', 'Instant', "Test Gambit deals 3 damage to target player or planeswalker. That player or that planeswalker's controller may choose a creature they control and have Test Gambit deal that damage to it instead.");
const OX = card('Test Ox', 'Creature — Ox', '', ['2', '5']);
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const damageOf = (s: GameState, id: ObjectId): number => s.objects[id]!.damage;

describe('CR 614.9, 120.3, 608.2d: the controller of the damaged player may choose a creature to be dealt the damage instead', () => {
  const play = (): GameState => scenario(['Plains'], { p1: { hand: ['Test Gambit'] }, p2: { battlefield: ['Test Ox', 'Test Raider'] }, defs: [GAMBIT, OX, RAIDER] });
  it('is fully automated', () => expect(full(GAMBIT)).toBe(true));
  it('the targeted player (not the caster) is asked, and the creature they choose is dealt the damage while their life stays', () => {
    const s0 = play();
    const ox = find(s0, 'Test Ox', 'battlefield', 'p2');
    let s = cast(s0, 'Test Gambit', { targets: [{ kind: 'player', id: 'p2' }] });
    s = act(act(s, { type: 'pass', player: 'p1' }), { type: 'pass', player: 'p2' });
    expect(s.pending?.kind).toBe('chooseObjects');
    expect((s.pending as { player: string }).player).toBe('p2');
    s = resolveAll(answer(s, { kind: 'chooseObjects', ids: [ox] }));
    expect(damageOf(s, ox)).toBe(3);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('choosing no creature deals the damage to the player', () => {
    let s = cast(play(), 'Test Gambit', { targets: [{ kind: 'player', id: 'p2' }] });
    s = act(act(s, { type: 'pass', player: 'p1' }), { type: 'pass', player: 'p2' });
    s = resolveAll(answer(s, { kind: 'chooseObjects', ids: [] }));
    expect(lifeOf(s, 'p2')).toBe(17);
  });
  it('a lethal share kills the chosen creature (Test Raider is 2/2) and the player takes nothing', () => {
    const s0 = play();
    const rd = find(s0, 'Test Raider', 'battlefield', 'p2');
    let s = cast(s0, 'Test Gambit', { targets: [{ kind: 'player', id: 'p2' }] });
    s = act(act(s, { type: 'pass', player: 'p1' }), { type: 'pass', player: 'p2' });
    s = resolveAll(answer(s, { kind: 'chooseObjects', ids: [rd] }));
    expect(s.zones.battlefield.includes(rd)).toBe(false);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('a player with no creature is asked nothing and is dealt the damage', () => {
    let s = scenario(['Plains'], { p1: { hand: ['Test Gambit'] }, defs: [GAMBIT] });
    s = resolveAll(cast(s, 'Test Gambit', { targets: [{ kind: 'player', id: 'p2' }] }));
    expect(s.pending?.kind).toBe('priority');
    expect(lifeOf(s, 'p2')).toBe(17);
  });
});
