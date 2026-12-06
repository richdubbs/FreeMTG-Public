/**
 * edh-e-94 (Commander group E, round edh-e-94): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25.
 *
 *   CR 611.2a, 613.1e-f         "Target creature gains flying and becomes blue until end of turn." (Disciple of Kangee)
 *   CR 615.1a, 611.2a, 120.3    "Prevent all damage that would be dealt to ~ by target creature this turn." / "... dealt this turn by target creature you control." (Stonewise Fortifier, Kry Shield)
 *   CR 615.7, 614.9             "Prevent the next 2 damage that would be dealt this turn to target creature you control." / "The next 2 damage ... dealt this turn to target ... is dealt to ~ instead." (Samite Alchemist, Hazduhr the Abbot)
 *   CR 614.9, 615.7             "The next time damage would be dealt to ~ this turn, that damage is dealt to any target instead." (Mirrorwood Treefolk)
 *   CR 614.9, 609.7a            "All damage that would be dealt to target creature this turn by a source of your choice is dealt to ~ instead." (Oracle's Attendants)
 *   CR 614.9, 611.2a            "All damage that would be dealt to you this turn by target attacking creature is dealt to ~ instead." (Shimian Night Stalker)
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type TargetChoice } from '../../../src/index';
import { act, find, life, scenario, answer, pass, reject } from '../../m3/scenario';
import { declareAttackers, declareBlockers, passUntil } from '../../m4/helpers';
import { card, cast, full, named, resolveAll, settle } from '../cmd3/helpers';
import { getChars } from '../../../src/rules/characteristics';

const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const plr = (id: string): TargetChoice => ({ kind: 'player', id });
const dmg = (s: GameState, id: ObjectId): number => s.objects[id]?.damage ?? 0;
const top = (s: GameState): ObjectId => s.zones.stack[s.zones.stack.length - 1]!;
const onBf = (s: GameState, name: string, p = 'p1'): ObjectId => find(s, name, 'battlefield', p);
const gone = (s: GameState, name: string): boolean => s.zones.battlefield.every((id) => s.objects[id]!.defId !== name);
const colored = (name: string, type: string, text: string, colors: string[], ptv?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors, ...(ptv ? { power: ptv[0], toughness: ptv[1] } : {}) } as OracleCard);

const BOLT = colored('Test Bolt', 'Instant', 'Test Bolt deals 3 damage to any target.', ['R']);
const BOLT2 = colored('Test Bolt Two', 'Instant', 'Test Bolt Two deals 2 damage to any target.', ['G']);
const SLAY = card('Test Slay', 'Instant', 'Destroy target creature.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '5']);
const OTHER = card('Test Other Bear', 'Creature — Bear', '', ['2', '5']);
const PINGER = card('Test Pinger', 'Creature — Wizard', '{0}: Test Pinger deals 2 damage to target creature.', ['1', '4']);
const PINGER2 = card('Test Second Pinger', 'Creature — Wizard', '{0}: Test Second Pinger deals 2 damage to target creature.', ['1', '4']);
const BURNER = card('Test Burner', 'Creature — Wizard', '{0}: Test Burner deals 2 damage to target player.', ['1', '4']);
const BURNER2 = card('Test Second Burner', 'Creature — Wizard', '{0}: Test Second Burner deals 2 damage to target player.', ['1', '4']);

/** Activate the first ability of `name` (controlled by `player`), choosing `targets`, then let the stack resolve. */
const activate = (s: GameState, name: string, targets: TargetChoice[] = [], player = 'p1', pick: object = {}): GameState => {
  const src = find(s, name, 'battlefield', player);
  const a = act(s, { type: 'activate', player, source: src, ability: activatedAbilities(s, s.objects[src]!)[0]!.key });
  return resolveAll(settle(a, { targets }), pick);
};

describe('CR 611.2a, 613.1e, 613.1f: "Target creature gains flying and becomes blue until end of turn."', () => {
  const DISC = card('Test Disciple', 'Creature — Cleric', '{0}: Target creature gains flying and becomes blue until end of turn.', ['1', '1']);
  const game = (): GameState => scenario([], { defs: [DISC, BEAR], p1: { battlefield: ['Test Disciple', 'Test Bear'] } });
  it('is full', () => expect(full(DISC)).toBe(true));
  it('the target has flying and is only blue this turn; another creature is unchanged; both end with the turn', () => {
    const s0 = game();
    const bear = onBf(s0, 'Test Bear');
    let s = activate(s0, 'Test Disciple', [obj(bear)]);
    const c = getChars(s, bear)!;
    expect(c.colors).toEqual(['U']);
    expect(c.keywords.map((k) => (typeof k === 'string' ? k : (k as { keyword: string }).keyword))).toContain('flying');
    expect(getChars(s, onBf(s, 'Test Disciple'))!.colors).toEqual([]);
    for (let i = 0; i < 400 && !(s.turn.activePlayer === 'p2' && s.turn.step === 'upkeep'); i++) {
      s = s.pending?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : s.pending?.kind === 'declareBlockers' ? answer(s, { kind: 'declareBlockers', blocks: [] }) : pass(s);
    }
    expect(getChars(s, bear)!.colors).toEqual([]);
  });
});

describe('CR 615.1a, 611.2a, 120.3: "Prevent all damage that would be dealt to ~ by target creature this turn."', () => {
  const WALL = card('Test Fortifier', 'Creature — Wall', '{0}: Prevent all damage that would be dealt to ~ by target creature this turn.', ['0', '4']);
  const game = (): GameState => scenario([], { defs: [WALL, PINGER, PINGER2, BOLT], p1: { battlefield: ['Test Fortifier', 'Test Pinger', 'Test Second Pinger'], hand: ['Test Bolt'] } });
  it('is full', () => expect(full(WALL)).toBe(true));
  it('damage to the Wall by the chosen creature is prevented; by another creature or a spell it is dealt', () => {
    const s0 = game();
    const pinger = onBf(s0, 'Test Pinger');
    let s = activate(s0, 'Test Fortifier', [obj(pinger)]);
    const wall = onBf(s, 'Test Fortifier');
    s = activate(s, 'Test Pinger', [obj(wall)]);
    expect(dmg(s, wall)).toBe(0);
    s = activate(s, 'Test Second Pinger', [obj(wall)]);
    expect(dmg(s, wall)).toBe(2);
    s = resolveAll(cast(s, 'Test Bolt', { targets: [obj(wall)] }));
    expect(gone(s, 'Test Fortifier')).toBe(true); // 2 + 3 damage on a 0/4
  });
});

describe('CR 615.1a, 611.2a, 120.3: "Prevent all damage that would be dealt this turn by target creature you control."', () => {
  const SHIELD = card('Test Kry', 'Artifact', '{0}: Prevent all damage that would be dealt this turn by target creature you control.');
  const game = (): GameState => scenario([], { defs: [SHIELD, BURNER, BURNER2], p1: { battlefield: ['Test Kry', 'Test Burner', 'Test Second Burner'] } });
  it('is full', () => expect(full(SHIELD)).toBe(true));
  it('the chosen creature deals no damage this turn; another creature of yours still does', () => {
    const s0 = game();
    let s = activate(s0, 'Test Kry', [obj(onBf(s0, 'Test Burner'))]);
    s = activate(s, 'Test Burner', [plr('p2')]);
    expect(life(s, 'p2')).toBe(20);
    s = activate(s, 'Test Second Burner', [plr('p2')]);
    expect(life(s, 'p2')).toBe(18);
  });
});

describe('CR 615.7, 614.9: "Prevent the next 2 damage that would be dealt this turn to target creature you control." / "The next 2 damage that would be dealt this turn to target creature you control is dealt to ~ instead."', () => {
  const ALCH = card('Test Alchemist', 'Creature — Cleric', '{0}: Prevent the next 2 damage that would be dealt this turn to target creature you control. Tap that creature. It doesn\'t untap during your next untap step.', ['1', '1']);
  const HAZ = card('Test Abbot', 'Creature — Cleric', '{0}: The next 2 damage that would be dealt this turn to target creature you control is dealt to ~ instead.', ['1', '9']);
  const A = (): GameState => scenario([], { defs: [ALCH, BEAR, BOLT], p1: { battlefield: ['Test Alchemist', 'Test Bear'], hand: ['Test Bolt'] } });
  const H = (): GameState => scenario([], { defs: [HAZ, BEAR, BOLT], p1: { battlefield: ['Test Abbot', 'Test Bear'], hand: ['Test Bolt'] } });
  it('are full', () => { expect(full(ALCH)).toBe(true); expect(full(HAZ)).toBe(true); });
  it('Alchemist: 2 of 3 damage to the target is prevented; the creature is tapped', () => {
    const s0 = A();
    const bear = onBf(s0, 'Test Bear');
    let s = activate(s0, 'Test Alchemist', [obj(bear)]);
    expect(s.objects[bear]!.tapped).toBe(true);
    s = resolveAll(cast(s, 'Test Bolt', { targets: [obj(bear)] }));
    expect(dmg(s, bear)).toBe(1);
  });
  it('Alchemist negative: damage to another creature is not prevented', () => {
    const s0 = A();
    const s1 = activate(s0, 'Test Alchemist', [obj(onBf(s0, 'Test Bear'))]);
    const alch = onBf(s1, 'Test Alchemist');
    const s = resolveAll(cast(s1, 'Test Bolt', { targets: [obj(alch)] }));
    expect(gone(s, 'Test Alchemist')).toBe(true);
  });
  it('Abbot: 2 of 3 damage to the target goes to the Abbot, the rest stays on the target', () => {
    const s0 = H();
    const bear = onBf(s0, 'Test Bear');
    let s = activate(s0, 'Test Abbot', [obj(bear)]);
    s = resolveAll(cast(s, 'Test Bolt', { targets: [obj(bear)] }));
    expect(dmg(s, bear)).toBe(1);
    expect(dmg(s, onBf(s, 'Test Abbot'))).toBe(2);
  });
  it('Abbot negative: damage to the Abbot itself or to a player is not redirected', () => {
    const s0 = H();
    let s = activate(s0, 'Test Abbot', [obj(onBf(s0, 'Test Bear'))]);
    s = resolveAll(cast(s, 'Test Bolt', { targets: [plr('p2')] }));
    expect(life(s, 'p2')).toBe(17);
    expect(dmg(s, onBf(s, 'Test Abbot'))).toBe(0);
  });
});

describe('CR 614.9, 615.7: "The next time damage would be dealt to ~ this turn, that damage is dealt to any target instead."', () => {
  const TREE = card('Test Treefolk', 'Creature — Treefolk', '{0}: The next time damage would be dealt to ~ this turn, that damage is dealt to any target instead.', ['3', '9']);
  const game = (): GameState => scenario([], { defs: [TREE, BOLT, BOLT2], p1: { battlefield: ['Test Treefolk'], hand: ['Test Bolt', 'Test Bolt Two'] } });
  it('is full', () => expect(full(TREE)).toBe(true));
  it('the next damage goes to the chosen player; the damage after it is dealt to the Treefolk', () => {
    const s0 = game();
    let s = activate(s0, 'Test Treefolk', [plr('p2')]);
    const tree = onBf(s, 'Test Treefolk');
    s = resolveAll(cast(s, 'Test Bolt', { targets: [obj(tree)] }));
    expect(life(s, 'p2')).toBe(17);
    expect(dmg(s, tree)).toBe(0);
    s = resolveAll(cast(s, 'Test Bolt Two', { targets: [obj(tree)] }));
    expect(life(s, 'p2')).toBe(17);
    expect(dmg(s, tree)).toBe(2);
  });
  it('negative: without the ability the damage is dealt to the Treefolk', () => {
    const s0 = game();
    const s = resolveAll(cast(s0, 'Test Bolt', { targets: [obj(onBf(s0, 'Test Treefolk'))] }));
    expect(dmg(s, onBf(s, 'Test Treefolk'))).toBe(3);
    expect(life(s, 'p2')).toBe(20);
  });
});

describe('CR 614.9, 615.7, 510.2: the next damage dealt to the Treefolk is all the combat damage dealt to it at once (ruling 2004-10-04)', () => {
  const TREE = card('Test Treefolk', 'Creature — Treefolk', '{0}: The next time damage would be dealt to ~ this turn, that damage is dealt to any target instead.', ['3', '9']);
  const BLK = card('Test Blocker', 'Creature — Orc', '', ['2', '2']);
  const BLK2 = card('Test Second Blocker', 'Creature — Orc', '', ['1', '2']);
  it('two blockers dealing combat damage to the Treefolk together: both amounts are redirected', () => {
    const s0 = scenario([], { defs: [TREE, BLK, BLK2], p1: { battlefield: ['Test Treefolk'] }, p2: { battlefield: ['Test Blocker', 'Test Second Blocker'] } });
    let s = passUntil(s0, (x) => x.pending?.kind === 'declareAttackers', 'attackers');
    const tree = named(s, 'Test Treefolk')[0]!;
    s = declareAttackers(s, [[tree, 'p2']]);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers' || x.turn.step === 'main2', 'blockers', 80);
    s = declareBlockers(s, [[named(s, 'Test Blocker')[0]!, tree], [named(s, 'Test Second Blocker')[0]!, tree]]);
    s = activate(s, 'Test Treefolk', [plr('p1')]);
    s = passUntil(s, (x) => x.pending?.kind === 'assignDamage' || x.turn.step === 'main2', 'damage assignment', 80);
    s = settle(s);
    s = passUntil(s, (x) => x.turn.step === 'main2' || x.turn.step === 'endCombat', 'after damage', 80);
    expect(dmg(s, tree)).toBe(0);
    expect(life(s, 'p1')).toBe(17); // 2 + 1 damage redirected to Alice
  });
});

describe('CR 614.9, 609.7a: "All damage that would be dealt to target creature this turn by a source of your choice is dealt to ~ instead."', () => {
  const ATT = card('Test Attendant', 'Creature — Cleric', '{0}: All damage that would be dealt to target creature this turn by a source of your choice is dealt to ~ instead.', ['1', '9']);
  const game = (): GameState => scenario([], { defs: [ATT, BEAR, BOLT, BOLT2], p1: { battlefield: ['Test Attendant', 'Test Bear'], hand: ['Test Bolt', 'Test Bolt Two'] } });
  it('is full', () => expect(full(ATT)).toBe(true));
  it('the chosen source\'s damage to the target goes to the Attendant, all of it, and another source\'s damage still hits the target', () => {
    const s0 = game();
    const bear = onBf(s0, 'Test Bear');
    let s = cast(s0, 'Test Bolt', { targets: [obj(bear)] });
    const bolt = top(s);
    s = cast(s, 'Test Bolt Two', { targets: [obj(bear)] });
    const bolt2 = top(s);
    expect(bolt2).not.toBe(bolt);
    s = activate(s, 'Test Attendant', [obj(bear)], 'p1', { objects: [bolt] });
    s = resolveAll(s);
    expect(dmg(s, onBf(s, 'Test Attendant'))).toBe(3);
    expect(dmg(s, bear)).toBe(2);
  });
});

describe('CR 614.9, 611.2a: "All damage that would be dealt to you this turn by target attacking creature is dealt to ~ instead."', () => {
  const STALK = card('Test Stalker', 'Creature — Wizard', '{0}: All damage that would be dealt to you this turn by target attacking creature is dealt to ~ instead.', ['1', '9']);
  const RAIDER = card('Test Raider', 'Creature — Orc', '', ['3', '3']);
  const RAIDER2 = card('Test Second Raider', 'Creature — Orc', '', ['2', '2']);
  const game = (): GameState => scenario([], { defs: [STALK, RAIDER, RAIDER2], p1: { battlefield: ['Test Stalker'] }, p2: { battlefield: ['Test Raider', 'Test Second Raider'] } });
  const toBobTurn = (s0: GameState): GameState => {
    let s = s0;
    for (let i = 0; i < 400 && !(s.turn.activePlayer === 'p2' && s.pending?.kind === 'declareAttackers'); i++) {
      s = s.pending?.kind === 'declareAttackers' ? answer(s, { kind: 'declareAttackers', attacks: [] }) : s.pending?.kind === 'declareBlockers' ? answer(s, { kind: 'declareBlockers', blocks: [] }) : pass(s);
    }
    return s;
  };
  it('is full', () => expect(full(STALK)).toBe(true));
  it('the chosen attacker\'s combat damage goes to the Stalker; the other attacker hits you', () => {
    let s = toBobTurn(game());
    s = declareAttackers(s, [[named(s, 'Test Raider')[0]!, 'p1'], [named(s, 'Test Second Raider')[0]!, 'p1']]);
    s = pass(s); // Bob passes priority; Alice gets it
    const raider = named(s, 'Test Raider')[0]!;
    s = activate(s, 'Test Stalker', [obj(raider)]);
    s = passUntil(s, (x) => x.pending?.kind === 'declareBlockers' || x.turn.step === 'main2', 'blockers', 80);
    if (s.pending?.kind === 'declareBlockers') s = declareBlockers(s, []);
    s = passUntil(s, (x) => x.turn.step === 'main2' || x.turn.step === 'endCombat', 'after damage', 80);
    expect(life(s, 'p1')).toBe(18);
    expect(dmg(s, named(s, 'Test Stalker')[0]!)).toBe(3);
  });
  it('negative: a creature that is not attacking cannot be chosen', () => {
    const s0 = game();
    const raider = onBf(s0, 'Test Raider', 'p2');
    const stalker = onBf(s0, 'Test Stalker');
    const r = reject(s0, { type: 'activate', player: 'p1', source: stalker, ability: activatedAbilities(s0, s0.objects[stalker]!)[0]!.key });
    expect(r.message).toMatch(/no legal/);
    expect(raider).toBeDefined();
  });
});
