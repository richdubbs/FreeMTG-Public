/**
 * Commander replacement worker, round edh-j-619: readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). CR cites are from memory: unverified.
 *
 *   CR 601.3, 506.1, 509.1, 724.1, 603.7, 509.1h   "Cast this spell only during combat on your turn before blockers are declared. You choose which creatures block this combat and how those creatures block.
 *                                                   Whenever a creature attacks and isn't blocked this combat, untap it and remove it from combat." (Melee)
 */
import { describe, expect, it } from 'vitest';
import { applyAction, mayActAs, type GameState, type ObjectId } from '../../../src/index';
import { act, answer, legal, scenario } from '../../m3/scenario';
import { declareAttackers, passUntil, toDeclareAttackers } from '../../m4/helpers';
import { drive } from '../../m5/cr-examples/helpers';
import { card, cast, full, resolveAll } from '../cmd3/helpers';

const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const onField = (s: GameState, name: string): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name)!;

const MELEE = card('Test Skirmish', 'Instant', 'Cast this spell only during combat on your turn before blockers are declared.\nYou choose which creatures block this combat and how those creatures block.\nWhenever a creature attacks and isn\'t blocked this combat, untap it and remove it from combat.');
const RAIDER = card('Test Raider', 'Creature — Goblin', '', ['2', '2']);
const KNIGHT = card('Test Knight', 'Creature — Human', '', ['2', '3']);
const WALL = card('Test Wall', 'Creature — Wall', '', ['0', '4']);
const DEFS = [MELEE, RAIDER, KNIGHT, WALL];

/** p1 (Skirmish in hand) attacks with two Raiders; p2 has a Knight and a Wall. Stops with p1 holding priority in the declare attackers step. */
function atDeclareAttackers(): { s: GameState; r1: ObjectId; r2: ObjectId; knight: ObjectId; wall: ObjectId } {
  let s = scenario(['Plains'], { p1: { hand: ['Test Skirmish'], battlefield: ['Test Raider', 'Test Raider'] }, p2: { battlefield: ['Test Knight', 'Test Wall'] }, defs: DEFS });
  const [r1, r2] = s.zones.battlefield.filter((id) => nameOf(s, id) === 'Test Raider') as [ObjectId, ObjectId];
  s = drive(declareAttackers(toDeclareAttackers(s), [[r1], [r2]]));
  return { s, r1, r2, knight: onField(s, 'Test Knight'), wall: onField(s, 'Test Wall') };
}

/** Pass priority until blockers are to be declared. */
function toBlockDecision(s0: GameState): GameState {
  let t = s0;
  for (let i = 0; i < 30 && t.pending?.kind !== 'declareBlockers'; i++) {
    if (t.pending?.kind === 'priority') t = act(t, { type: 'pass', player: t.pending.player });
    else t = drive(t);
  }
  return t;
}
/** Pass priority until the stack is empty and the step is `step` (or later). */
function settleStack(s0: GameState): GameState {
  let t = drive(s0);
  for (let i = 0; i < 30 && (t.zones.stack.length > 0 || t.pending?.kind !== 'priority'); i++) {
    if (t.pending?.kind === 'priority') t = act(t, { type: 'pass', player: t.pending.player });
    else t = drive(t);
  }
  return t;
}

describe('CR 601.3, 509.1, 724.1, 603.7: "Cast this spell only during combat on your turn before blockers are declared. You choose which creatures block this combat and how ... Whenever a creature attacks and isn\'t blocked this combat, untap it and remove it from combat."', () => {
  it('is fully automated', () => expect(full(MELEE)).toBe(true));
  it('can be cast in the declare attackers step of its caster\'s turn', () => {
    const { s } = atDeclareAttackers();
    expect(s.turn.step).toBe('declareAttackers');
    expect(legal(s, 'p1', 'cast').length).toBeGreaterThan(0);
  });
  it('the negative case: it can\'t be cast in the first main phase, after blockers are declared, or by the defending player on the attacker\'s turn', () => {
    const s0 = scenario(['Plains'], { p1: { hand: ['Test Skirmish'] }, defs: DEFS });
    expect(s0.turn.step).toBe('main1');
    expect(legal(s0, 'p1', 'cast').length).toBe(0);
    const { s } = atDeclareAttackers();
    let t = toBlockDecision(s);
    t = applyAction(t, { type: 'answer', player: 'p2', decisionId: t.pending!.id, answer: { kind: 'declareBlockers', blocks: [] } }).state;
    t = passUntil(t, (x) => x.pending?.kind === 'priority' && x.pending.player === 'p1', 'p1 priority');
    expect(t.turn.step).toBe('declareBlockers');
    expect(legal(t, 'p1', 'cast').length).toBe(0);
    // the same card in the defending player's hand during the attacker's declare attackers step
    let u = scenario(['Plains'], { p1: { battlefield: ['Test Raider'] }, p2: { hand: ['Test Skirmish'], battlefield: ['Test Knight'] }, defs: DEFS });
    u = drive(declareAttackers(toDeclareAttackers(u), [[onField(u, 'Test Raider')]]));
    expect(u.turn.step).toBe('declareAttackers');
    for (let i = 0; i < 4 && u.pending?.kind === 'priority' && u.pending.player !== 'p2'; i++) u = act(u, { type: 'pass', player: u.pending.player });
    expect(u.pending?.kind === 'priority' && u.pending.player === 'p2' ? legal(u, 'p2', 'cast').length : 0).toBe(0);
  });
  it('the caster, not the defending player, decides the blocks; the unblocked attacker is untapped and removed from combat', () => {
    const { s, r1, r2, knight, wall } = atDeclareAttackers();
    let t = resolveAll(cast(s, 'Test Skirmish'));
    t = toBlockDecision(t);
    expect(t.pending!.kind).toBe('declareBlockers');
    expect(t.pending!.player).toBe('p2');
    expect(t.pending!.decidedBy).toBe('p1');
    const ans = { type: 'answer' as const, player: 'p2' as const, decisionId: t.pending!.id, answer: { kind: 'declareBlockers' as const, blocks: [{ blocker: knight, attacker: r1 }, { blocker: wall, attacker: r1 }] } };
    expect(mayActAs(t, 'p1', ans)).toBe(true);
    expect(mayActAs(t, 'p2', ans)).toBe(false);
    const u = settleStack(applyAction(t, ans).state);
    const att = (id: ObjectId) => u.combat?.attackers.find((a) => a.id === id);
    expect(att(r1)?.blockedBy.sort()).toEqual([knight, wall].sort());
    // r2 was not blocked: it was removed from combat and untapped
    expect(att(r2)).toBeUndefined();
    expect(u.objects[r2]!.tapped).toBe(false);
    // r1 was blocked: it stays in combat, tapped
    expect(u.objects[r1]!.tapped).toBe(true);
  });
  it('the delayed trigger ends with the combat: in the next combat of the turn an unblocked attacker is not removed', () => {
    const { s, r1, r2 } = atDeclareAttackers();
    let t = toBlockDecision(resolveAll(cast(s, 'Test Skirmish')));
    t = settleStack(applyAction(t, { type: 'answer', player: 'p2', decisionId: t.pending!.id, answer: { kind: 'declareBlockers', blocks: [{ blocker: onField(t, 'Test Knight'), attacker: r1 }] } }).state);
    expect(t.combat?.attackers.some((a) => a.id === r2)).toBe(false);
    for (let i = 0; i < 60 && !(t.turn.step === 'main2' && t.pending?.kind === 'priority'); i++) t = t.pending?.kind === 'priority' ? act(t, { type: 'pass', player: t.pending.player }) : drive(t);
    expect(t.turn.step).toBe('main2');
    expect(t.combat ?? null).toBeNull();
  });
});

// ---- Sorrow's Path / General Jarkeld: two creatures in combat trade blocks ---------------------------------------------------------------------------------------

const PATH = card('Test Reroute', 'Land', "{T}: Choose two target blocking creatures controlled by the same opponent. If each of those creatures could block all creatures that the other is blocking, remove both of them from combat. Each one then blocks all creatures the other was blocking.");
const MARSHAL = card('Test Marshal', 'Creature — Human Soldier', "{T}: Choose two target blocked attacking creatures. If each of those creatures could be blocked by all creatures that the other is blocked by, each creature that's blocking exactly one of those attacking creatures stops blocking it and is blocking the other attacking creature. Activate only during the declare blockers step.", ['2', '2']);
const GRUNT = card('Test Grunt', 'Creature — Goblin', '', ['2', '2']);
const BRUTE = card('Test Brute', 'Creature — Ogre', '', ['3', '3']);
const GUARD = card('Test Sentinel', 'Creature — Human', '', ['1', '4']);
const GUARD2 = card('Test Picket', 'Creature — Human', '', ['1', '4']);
const GUARD3 = card('Test Rampart', 'Creature — Human', '~ can block an additional creature each combat.', ['1', '5']);
const DRAKE = card('Test Drake', 'Creature — Drake', 'Flying', ['2', '2']);
const SKY = card('Test Hawk', 'Creature — Bird', 'Flying', ['1', '4']);
const IMP = card('Test Imp', 'Creature — Imp', '', ['1', '1']);
const FIEND = card('Test Fiend', 'Creature — Demon', 'Menace', ['3', '3']);
const WATCHER = card('Test Watcher', 'Creature — Human', 'Whenever this creature blocks, you gain 5 life.', ['1', '4']);
const DEFS2 = [IMP, FIEND, WATCHER, PATH, MARSHAL, GRUNT, BRUTE, GUARD, GUARD2, GUARD3, DRAKE, SKY];

/** p1 attacks with `attackers`; p2 blocks as `blocks` says ([blocker, attacker] by name, attackers named in order `attackers`); returns p1 holding priority in the declare blockers step. */
function blocked(p1Extra: (string | { name: string; since: number })[], attackers: string[], p2: string[], blocks: [string, string][]): { s: GameState; id: (n: string) => ObjectId } {
  let s = scenario(['Plains'], { p1: { battlefield: [...p1Extra, ...attackers] }, p2: { battlefield: p2 }, defs: DEFS2 });
  const id = (n: string): ObjectId => s.zones.battlefield.find((x) => nameOf(s, x) === n)!;
  s = drive(declareAttackers(toDeclareAttackers(s), attackers.map((a) => [id(a)] as [ObjectId])));
  s = toBlockDecision(s);
  s = drive(applyAction(s, { type: 'answer', player: 'p2', decisionId: s.pending!.id, answer: { kind: 'declareBlockers', blocks: blocks.map(([b, a]) => ({ blocker: id(b), attacker: id(a) })) } }).state);
  s = passUntil(s, (x) => x.pending?.kind === 'priority' && x.pending.player === 'p1' && x.turn.step === 'declareBlockers', 'p1 priority in declare blockers');
  return { s, id };
}
/** Activate the ability of `source`, choose `targets`, and let it resolve. */
function activate(s0: GameState, source: ObjectId, targets: ObjectId[]): GameState {
  const a = legal(s0, 'p1', 'activate').find((x) => x.object === source && !x.isMana);
  if (!a) throw new Error(`no ability to activate: step ${s0.turn.step}`);
  let s = act(s0, a.action);
  for (let i = 0; i < 12 && s.pending && !(s.pending.kind === 'priority' && s.zones.stack.length === 0 && i > 3); i++) {
    const d = s.pending as { kind: string };
    if (d.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: targets.map((id) => ({ kind: 'object' as const, id })) });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'priority') s = act(s, { type: 'pass', player: (s.pending as { player: string }).player });
    else break;
  }
  return s;
}
const blockersOf = (s: GameState, a: ObjectId): ObjectId[] => [...(s.combat!.attackers.find((x) => x.id === a)?.blockedBy ?? [])].sort();
const blockingOf = (s: GameState, b: ObjectId): ObjectId[] => [...(s.combat!.blockers.find((x) => x.id === b)?.blocking ?? [])].sort();

const PATH_P = { name: 'Test Reroute', since: -3 };
const MARSHAL_P = { name: 'Test Marshal', since: -3 };

describe('CR 509.1h, 506.4: "Choose two target blocking creatures controlled by the same opponent. If each could block all creatures that the other is blocking, ... Each one then blocks all creatures the other was blocking."', () => {
  it('is fully automated', () => expect(full(PATH)).toBe(true));
  it('two blockers that could each block the other\'s attacker trade attackers; both attackers stay blocked', () => {
    const { s, id } = blocked([PATH_P], ['Test Grunt', 'Test Brute'], ['Test Sentinel', 'Test Picket'], [['Test Sentinel', 'Test Grunt'], ['Test Picket', 'Test Brute']]);
    const t = settleStack(activate(s, id('Test Reroute'), [id('Test Sentinel'), id('Test Picket')]));
    expect(blockingOf(t, id('Test Sentinel'))).toEqual([id('Test Brute')]);
    expect(blockingOf(t, id('Test Picket'))).toEqual([id('Test Grunt')]);
    expect(blockersOf(t, id('Test Grunt'))).toEqual([id('Test Picket')]);
    expect(blockersOf(t, id('Test Brute'))).toEqual([id('Test Sentinel')]);
    expect(t.combat!.attackers.every((a) => a.blocked)).toBe(true);
  });
  it('a blocker that blocks both of two attackers with the other keeps blocking its share (a creature blocking the same attacker is untouched)', () => {
    const { s, id } = blocked([PATH_P], ['Test Grunt', 'Test Brute'], ['Test Sentinel', 'Test Picket'], [['Test Sentinel', 'Test Grunt'], ['Test Picket', 'Test Grunt']]);
    const t = settleStack(activate(s, id('Test Reroute'), [id('Test Sentinel'), id('Test Picket')]));
    expect(blockersOf(t, id('Test Grunt'))).toEqual([id('Test Sentinel'), id('Test Picket')].sort());
    expect(blockingOf(t, id('Test Sentinel'))).toEqual([id('Test Grunt')]);
  });
  it('"can block an additional creature": a blocker that can block only one creature does not take over two attackers', () => {
    const { s, id } = blocked([PATH_P], ['Test Grunt', 'Test Brute', 'Test Imp'], ['Test Sentinel', 'Test Rampart'], [['Test Rampart', 'Test Grunt'], ['Test Rampart', 'Test Brute'], ['Test Sentinel', 'Test Imp']]);
    const t = settleStack(activate(s, id('Test Reroute'), [id('Test Sentinel'), id('Test Rampart')]));
    expect(blockingOf(t, id('Test Sentinel'))).toEqual([id('Test Imp')]);
    expect(blockingOf(t, id('Test Rampart'))).toEqual([id('Test Grunt'), id('Test Brute')].sort());
  });
  it('the ruling: "blocks" abilities of the traded blockers trigger again (once the swap resolves), nothing else changes', () => {
    const { s, id } = blocked([PATH_P], ['Test Grunt', 'Test Brute'], ['Test Watcher', 'Test Picket'], [['Test Watcher', 'Test Grunt'], ['Test Picket', 'Test Brute']]);
    const life = (x: GameState): number => x.players.find((p) => p.id === 'p2')!.life;
    const before = life(settleStack(s));
    const t = settleStack(activate(s, id('Test Reroute'), [id('Test Watcher'), id('Test Picket')]));
    expect(life(t) - before).toBe(5);
    expect(blockingOf(t, id('Test Watcher'))).toEqual([id('Test Brute')]);
  });
  it('the negative case: if one blocker could not block the other\'s attacker (a flier), nothing changes', () => {
    const { s, id } = blocked([PATH_P], ['Test Grunt', 'Test Drake'], ['Test Sentinel', 'Test Hawk'], [['Test Sentinel', 'Test Grunt'], ['Test Hawk', 'Test Drake']]);
    const t = settleStack(activate(s, id('Test Reroute'), [id('Test Sentinel'), id('Test Hawk')]));
    expect(blockingOf(t, id('Test Sentinel'))).toEqual([id('Test Grunt')]);
    expect(blockingOf(t, id('Test Hawk'))).toEqual([id('Test Drake')]);
    expect(blockersOf(t, id('Test Drake'))).toEqual([id('Test Hawk')]);
  });
  it('with only one blocking creature there are not two legal targets: the ability can\'t be activated', () => {
    const { s, id } = blocked([PATH_P], ['Test Grunt', 'Test Brute'], ['Test Sentinel', 'Test Picket'], [['Test Sentinel', 'Test Grunt']]);
    expect(legal(s, 'p1', 'activate').some((a) => a.object === id('Test Reroute') && !a.isMana)).toBe(false);
  });
});

describe("CR 509.1h: General Jarkeld's \"each creature that's blocking exactly one of those attacking creatures stops blocking it and is blocking the other attacking creature\"", () => {
  it('is fully automated', () => expect(full(MARSHAL)).toBe(true));
  it('blockers of exactly one of the two attackers switch sides; one blocking both stays', () => {
    const { s, id } = blocked([MARSHAL_P], ['Test Grunt', 'Test Brute'], ['Test Sentinel', 'Test Picket', 'Test Rampart'], [['Test Sentinel', 'Test Grunt'], ['Test Picket', 'Test Brute'], ['Test Rampart', 'Test Grunt'], ['Test Rampart', 'Test Brute']]);
    const t = settleStack(activate(s, id('Test Marshal'), [id('Test Grunt'), id('Test Brute')]));
    expect(blockersOf(t, id('Test Grunt'))).toEqual([id('Test Picket'), id('Test Rampart')].sort());
    expect(blockersOf(t, id('Test Brute'))).toEqual([id('Test Sentinel'), id('Test Rampart')].sort());
    expect(blockingOf(t, id('Test Sentinel'))).toEqual([id('Test Brute')]);
    expect(blockingOf(t, id('Test Picket'))).toEqual([id('Test Grunt')]);
    expect(blockingOf(t, id('Test Rampart'))).toEqual([id('Test Grunt'), id('Test Brute')].sort());
  });
  it('menace: the new blockers of each attacker must be a legal block, so a menace attacker can\'t end up with one blocker', () => {
    const { s, id } = blocked([MARSHAL_P], ['Test Grunt', 'Test Fiend'], ['Test Sentinel', 'Test Picket', 'Test Rampart'], [['Test Sentinel', 'Test Fiend'], ['Test Picket', 'Test Fiend'], ['Test Rampart', 'Test Grunt']]);
    const t = settleStack(activate(s, id('Test Marshal'), [id('Test Grunt'), id('Test Fiend')]));
    expect(blockersOf(t, id('Test Fiend'))).toEqual([id('Test Sentinel'), id('Test Picket')].sort());
    expect(blockersOf(t, id('Test Grunt'))).toEqual([id('Test Rampart')]);
  });
  it('the negative case: if a blocker could not block the other attacker (a flier), the blocks stay', () => {
    const { s, id } = blocked([MARSHAL_P], ['Test Grunt', 'Test Drake'], ['Test Sentinel', 'Test Hawk'], [['Test Sentinel', 'Test Grunt'], ['Test Hawk', 'Test Drake']]);
    const t = settleStack(activate(s, id('Test Marshal'), [id('Test Grunt'), id('Test Drake')]));
    expect(blockersOf(t, id('Test Grunt'))).toEqual([id('Test Sentinel')]);
    expect(blockersOf(t, id('Test Drake'))).toEqual([id('Test Hawk')]);
  });
  it('it can be activated only in the declare blockers step', () => {
    const s = scenario(['Plains'], { p1: { battlefield: [MARSHAL_P, 'Test Grunt'] }, p2: { battlefield: ['Test Sentinel'] }, defs: DEFS2 });
    expect(legal(s, 'p1', 'activate').some((a) => !a.isMana)).toBe(false);
  });
});
