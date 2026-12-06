/**
 * Commander group E, round edh-e-69 (combat wordings): the round's readings played through the engine with synthetic cards (invented names, design 6.10), compiled by the game's
 * default compiler. Each group has its negative cases. CR cites are from memory: listed as unverified in the record.
 *
 *   CR 509.1g, 506.4                "Destroy this creature and target creature it's blocking." (the pronoun is the creature itself)
 *   CR 603.7, 511.1, 509.1h, 506.4  "At this turn's next end of combat, destroy all creatures that blocked or were blocked by it this turn."
 *   CR 509.1h, 506.4, 608.2h        "Destroy target blocking creature. Creatures that were blocked by that creature this combat gain trample until end of turn." (the destroyed blocker's pairs)
 *   CR 509.1h, 506.4                "Choose target Wall creature. At this turn's next end of combat, destroy all creatures that were blocked by that creature this turn."
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { act, advanceTo, answer, findAll, legal, pass, scenario } from '../../m3/scenario';
import { hasKeyword, getChars } from '../../../src/rules/characteristics';
import { attackWith, card, cast, full, resolveAll, settle } from '../cmd3/helpers';

const BEAR = card('Test Combat Bear', 'Creature — Bear', '', ['1', '4']); // survives combat damage, so only the ability under test can remove it
const alive = (s: GameState, id: ObjectId): boolean => s.zones.battlefield.includes(id);
const t = (id: ObjectId) => ({ kind: 'object' as const, id });

/** Attack with `attackers`, declare `blocks` when asked, and stop with priority in the declare blockers step (everything before it settled). */
function toBlockers(s0: GameState, attackers: ObjectId[], blocks: { blocker: ObjectId; attacker: ObjectId }[]): GameState {
  let s = attackWith(s0, attackers);
  for (let guard = 0; guard < 40 && s.pending?.kind !== 'declareBlockers'; guard++) s = s.pending && s.pending.kind !== 'priority' ? settle(s) : pass(s);
  if (s.pending?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks });
  return s;
}
/** Play on to the end of combat step (a trigger that targets is given `targets`), then settle what is on the stack. */
function toEndOfCombat(s0: GameState, targets: ReturnType<typeof t>[] = []): GameState {
  let s = s0;
  for (let guard = 0; guard < 80 && !(s.turn.step === 'endCombat' && s.zones.stack.length === 0 && s.pending?.kind === 'priority') && s.turn.step !== 'main2'; guard++) {
    if (s.pending && s.pending.kind !== 'priority') s = settle(s, { targets });
    else s = pass(s);
  }
  return s;
}
const finish = (s0: GameState): GameState => {
  let s = s0;
  for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) s = s.pending && s.pending.kind !== 'priority' ? settle(s) : pass(s);
  return s;
};

describe('CR 509.1g, 506.4: "Whenever this creature blocks, destroy this creature and target creature it\'s blocking."', () => {
  const VIPER = card('Test Viper Wall', 'Creature — Wall', "Whenever this creature blocks, destroy this creature and target creature it's blocking.", ['0', '4']);
  const start = (): GameState => scenario([], { defs: [VIPER, BEAR], p1: { battlefield: ['Test Combat Bear', 'Test Combat Bear'] }, p2: { battlefield: ['Test Viper Wall'] } });
  it('is full', () => expect(full(VIPER)).toBe(true));
  it('destroys itself and the attacker it blocks, not the other attacker', () => {
    const s0 = start();
    const [x, y] = findAll(s0, 'Test Combat Bear', 'battlefield', 'p1');
    const [wall] = findAll(s0, 'Test Viper Wall', 'battlefield', 'p2');
    const s = finish(toEndOfCombat(toBlockers(s0, [x!, y!], [{ blocker: wall!, attacker: x! }]), [t(x!)]));
    expect(alive(s, wall!)).toBe(false);
    expect(alive(s, x!)).toBe(false);
    expect(alive(s, y!)).toBe(true);
  });
  it('negative: the attacker it does not block is not a legal target', () => {
    const s0 = start();
    const [x, y] = findAll(s0, 'Test Combat Bear', 'battlefield', 'p1');
    const [wall] = findAll(s0, 'Test Viper Wall', 'battlefield', 'p2');
    let threw = false;
    let s = s0;
    try { s = finish(toEndOfCombat(toBlockers(s0, [x!, y!], [{ blocker: wall!, attacker: x! }]), [t(y!)])); } catch { threw = true; }
    expect(threw || alive(s, y!)).toBe(true);
  });
});

describe('CR 603.7, 511.1, 509.1h, 506.4: "Regenerate target creature. At this turn\'s next end of combat, destroy all creatures that blocked or were blocked by it this turn."', () => {
  const GAZE = card('Test Petrifying Glare', 'Instant', "Regenerate target creature. At this turn's next end of combat, destroy all creatures that blocked or were blocked by it this turn.");
  const start = (): GameState => scenario([], { defs: [GAZE, BEAR], p1: { battlefield: ['Test Combat Bear', 'Test Combat Bear'], hand: ['Test Petrifying Glare'] }, p2: { battlefield: ['Test Combat Bear', 'Test Combat Bear'] } });
  it('is full', () => expect(full(GAZE)).toBe(true));
  it('destroys only the creature that blocked the target, at end of combat, and leaves the target itself and the other pair alone', () => {
    const s0 = start();
    const [x, y] = findAll(s0, 'Test Combat Bear', 'battlefield', 'p1');
    const [a, b] = findAll(s0, 'Test Combat Bear', 'battlefield', 'p2');
    let s = toBlockers(s0, [x!, y!], [{ blocker: a!, attacker: x! }, { blocker: b!, attacker: y! }]);
    s = resolveAll(cast(s, 'Test Petrifying Glare', { targets: [t(x!)] }), { targets: [t(x!)] });
    expect(alive(s, a!)).toBe(true); // nothing happens before the end of combat step
    s = finish(toEndOfCombat(s));
    expect(alive(s, a!)).toBe(false);
    expect(alive(s, x!)).toBe(true);
    expect(alive(s, b!)).toBe(true);
    expect(alive(s, y!)).toBe(true);
  });
  it('negative: a target nobody blocked destroys nothing', () => {
    const s0 = start();
    const [x, y] = findAll(s0, 'Test Combat Bear', 'battlefield', 'p1');
    const [a] = findAll(s0, 'Test Combat Bear', 'battlefield', 'p2');
    let s = toBlockers(s0, [x!, y!], [{ blocker: a!, attacker: y! }]);
    s = resolveAll(cast(s, 'Test Petrifying Glare', { targets: [t(x!)] }), { targets: [t(x!)] });
    s = finish(toEndOfCombat(s));
    for (const id of [a!, x!, y!]) expect(alive(s, id)).toBe(true);
  });
});

describe('CR 509.1h, 506.4: "Choose target Wall creature. At this turn\'s next end of combat, destroy all creatures that were blocked by that creature this turn."', () => {
  const DOOM = card('Test Wall Curse', 'Instant', "Choose target Wall creature. At this turn's next end of combat, destroy all creatures that were blocked by that creature this turn.");
  const WALL = card('Test Plain Wall', 'Creature — Wall', '', ['0', '4']);
  const start = (): GameState => scenario([], { defs: [DOOM, BEAR, WALL], p1: { battlefield: ['Test Combat Bear', 'Test Combat Bear'], hand: ['Test Wall Curse'] }, p2: { battlefield: ['Test Plain Wall', 'Test Combat Bear'] } });
  it('is full', () => expect(full(DOOM)).toBe(true));
  it('destroys the creature the Wall blocked (not the Wall, nor the creature another blocker blocked)', () => {
    const s0 = start();
    const [x, y] = findAll(s0, 'Test Combat Bear', 'battlefield', 'p1');
    const [wall] = findAll(s0, 'Test Plain Wall', 'battlefield', 'p2');
    const [b] = findAll(s0, 'Test Combat Bear', 'battlefield', 'p2');
    let s = toBlockers(s0, [x!, y!], [{ blocker: wall!, attacker: x! }, { blocker: b!, attacker: y! }]);
    s = resolveAll(cast(s, 'Test Wall Curse', { targets: [t(wall!)] }), { targets: [t(wall!)] });
    s = finish(toEndOfCombat(s));
    expect(alive(s, x!)).toBe(false);
    expect(alive(s, wall!)).toBe(true);
    expect(alive(s, y!)).toBe(true);
    expect(alive(s, b!)).toBe(true);
  });
  it('negative: a Wall that blocked nothing destroys nothing', () => {
    const s0 = start();
    const [x, y] = findAll(s0, 'Test Combat Bear', 'battlefield', 'p1');
    const [wall] = findAll(s0, 'Test Plain Wall', 'battlefield', 'p2');
    const [b] = findAll(s0, 'Test Combat Bear', 'battlefield', 'p2');
    let s = toBlockers(s0, [x!, y!], [{ blocker: b!, attacker: y! }]);
    s = resolveAll(cast(s, 'Test Wall Curse', { targets: [t(wall!)] }), { targets: [t(wall!)] });
    s = finish(toEndOfCombat(s));
    for (const id of [x!, y!, wall!, b!]) expect(alive(s, id)).toBe(true);
  });
});

describe('CR 509.1h, 506.4, 608.2h: "Destroy target blocking creature. Creatures that were blocked by that creature this combat gain trample until end of turn."', () => {
  const RUSH = card('Test Charge Order', 'Instant', 'Destroy target blocking creature. Creatures that were blocked by that creature this combat gain trample until end of turn.');
  const start = (): GameState => scenario([], { defs: [RUSH, BEAR], p1: { battlefield: ['Test Combat Bear', 'Test Combat Bear'], hand: ['Test Charge Order'] }, p2: { battlefield: ['Test Combat Bear', 'Test Combat Bear'] } });
  const trample = (s: GameState, id: ObjectId): boolean => hasKeyword(getChars(s, id)!, 'trample');
  it('is full', () => expect(full(RUSH)).toBe(true));
  it('the creature the destroyed blocker had blocked gains trample (the blocker is gone when the second sentence is carried out); the other attacker does not', () => {
    const s0 = start();
    const [x, y] = findAll(s0, 'Test Combat Bear', 'battlefield', 'p1');
    const [a, b] = findAll(s0, 'Test Combat Bear', 'battlefield', 'p2');
    let s = toBlockers(s0, [x!, y!], [{ blocker: a!, attacker: x! }, { blocker: b!, attacker: y! }]);
    s = resolveAll(cast(s, 'Test Charge Order', { targets: [t(a!)] }), { targets: [t(a!)] });
    expect(alive(s, a!)).toBe(false);
    expect(trample(s, x!)).toBe(true);
    expect(trample(s, y!)).toBe(false);
  });
});

describe('CR 509.1g, 506.4, 602.2: the activated wordings "{0}: Destroy this creature and target creature it\'s blocking." and "{T}: This creature deals 1 damage to target creature it\'s blocking."', () => {
  const VIPER = card('Test Act Wall', 'Creature — Wall', "{0}: Destroy this creature and target creature it's blocking. Any player may activate this ability.", ['0', '4']);
  const SNOW = card('Test Frost Sentry', 'Creature — Goblin', "{0}: This creature deals 1 damage to target creature it's blocking.", ['0', '4']);
  const BIT = card('Test Tiny Bear', 'Creature — Bear', '', ['1', '1']);
  const run = (def: typeof VIPER, name: string, who: 'p1' | 'p2', pickY: boolean) => {
    const s0 = scenario([], { defs: [def, BEAR, BIT], p1: { battlefield: ['Test Combat Bear', 'Test Tiny Bear'] }, p2: { battlefield: [name] } });
    const [x] = findAll(s0, 'Test Combat Bear', 'battlefield', 'p1');
    const [y] = findAll(s0, 'Test Tiny Bear', 'battlefield', 'p1');
    const [w] = findAll(s0, name, 'battlefield', 'p2');
    let s = pass(toBlockers(s0, [x!, y!], [{ blocker: w!, attacker: x! }])); // the active player passes, the blocker's controller gets priority
    const a = legal(s, who, 'activate').find((l) => l.object === w);
    return { s, a, x: x!, y: y!, w: w!, go: () => resolveAll(settle(act(s, a!.action), { targets: [t(pickY ? y! : x!)] }), { targets: [t(pickY ? y! : x!)] }) };
  };
  it('both are full', () => { expect(full(VIPER)).toBe(true); expect(full(SNOW)).toBe(true); });
  it('the Wall: its controller destroys it and the creature it blocks; the other attacker is not a legal target', () => {
    const r = run(VIPER, 'Test Act Wall', 'p2', false);
    expect(r.a).toBeDefined();
    const e = r.go();
    expect(alive(e, r.w)).toBe(false);
    expect(alive(e, r.x)).toBe(false);
    expect(alive(e, r.y)).toBe(true);
    const bad = run(VIPER, 'Test Act Wall', 'p2', true);
    let ok = true;
    try { const e2 = bad.go(); ok = alive(e2, bad.y) && alive(e2, bad.w); } catch { ok = true; }
    expect(ok).toBe(true);
  });
  it('the sentry deals 1 damage only to the creature it blocks', () => {
    const r = run(SNOW, 'Test Frost Sentry', 'p2', false);
    expect(r.a).toBeDefined();
    const e = r.go();
    expect(e.objects[r.x]!.damage).toBe(1);
    expect(alive(e, r.y)).toBe(true);
    expect(e.objects[r.y]!.damage).toBe(0);
  });
});

describe('CR 603.7, 511.1: "At this turn\'s next end of combat" lasts only this turn', () => {
  const GAZE = card('Test Petrifying Glare', 'Instant', "Regenerate target creature. At this turn's next end of combat, destroy all creatures that blocked or were blocked by it this turn.");
  it('cast after combat, the delayed trigger is gone once the turn ends and never fires on a later turn', () => {
    const s0 = scenario([], { defs: [GAZE, BEAR], p1: { battlefield: ['Test Combat Bear'], hand: ['Test Petrifying Glare'] }, p2: { battlefield: ['Test Combat Bear'] } });
    const [x] = findAll(s0, 'Test Combat Bear', 'battlefield', 'p1');
    let s = advanceTo(s0, 1, 'main2');
    s = resolveAll(cast(s, 'Test Petrifying Glare', { targets: [t(x!)] }), { targets: [t(x!)] });
    s = advanceTo(s, 2, 'upkeep');
    expect(s.delayedTriggers.length).toBe(0);
  });
});
