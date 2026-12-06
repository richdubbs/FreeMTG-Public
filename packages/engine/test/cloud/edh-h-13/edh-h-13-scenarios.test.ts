/**
 * edh-h-13 (Commander group F, round edh-h-13): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) controls the card under test unless a test says otherwise. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (cited
 * from memory: unverified).
 */
import { describe, expect, it } from 'vitest';
import type { CardDef, DecisionAnswer, GameState, ObjectId, OracleCard, TargetChoice } from '../../../src/index';
import { activatedAbilities, compileCard } from '../../../src/index';
import { act, advanceTo, answer, find, pass, reject, scenario } from '../../m3/scenario';
import { card, full, pt } from '../cmd3/helpers';
import { declareAttackers, toDeclareAttackers, tweak } from '../../m4/helpers';
import { mpScenario } from '../../m12/rules/helpers';

type Pending = NonNullable<GameState['pending']>;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const optionNames = (s: GameState, p: Pending): string[] => ((p as unknown as { options: ObjectId[] }).options).map((id) => defOf(s, id)).sort();
/**
 * Runs the game until the stack is empty and a player has priority. `on` answers a decision or returns undefined for the default: pass priority, pay automatically, keep the order
 * offered, say no, take the fewest objects or options (the first ones offered), the lowest number.
 */
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.min });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const castBy = (s: GameState, name: string, player = 'p1'): GameState => act(s, { type: 'cast', player, card: find(s, name, 'hand', player) });
const targetObject = (id: ObjectId) => (p: Pending): DecisionAnswer | undefined => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id }] as TargetChoice[] } : undefined);
const targetPlayer = (id: string) => (p: Pending): DecisionAnswer | undefined => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id }] as TargetChoice[] } : undefined);
/** A synthetic card with colors (the helper's cards are colorless). */
const colored = (name: string, type: string, text: string, colors: string[], ptv?: [string, string]): CardDef => compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors, ...(ptv ? { power: ptv[0], toughness: ptv[1] } : {}) } as OracleCard);
const onField = (s: GameState, name: string): boolean => s.zones.battlefield.some((id) => defOf(s, id) === name);
/** Puts the named card of a player's library on top of it (index 0 is the top). */
const toTop = (s: GameState, p: string, name: string): GameState => tweak(s, (t) => { const lib = t.zones.library[p]!; const k = lib.findIndex((id) => t.objects[id]!.defId === name); const [id] = lib.splice(k, 1); lib.unshift(id!); });
const damageOn = (s: GameState, id: ObjectId): number => s.objects[id]?.damage ?? 0;

const JOLT3 = card('Test Jolt', 'Instant', 'Test Jolt deals 3 damage to target creature.', undefined, '{0}');
const BLAST4 = card('Test Blast', 'Instant', 'Test Blast deals 4 damage to target creature.', undefined, '{0}');

describe('CR 615.1, 615.6, 120.3: "If a source would deal 3 or less damage to ~, prevent that damage."', () => {
  const HIDE = card('Test Thickhide', 'Creature — Giant', 'If a source would deal 3 or less damage to Test Thickhide, prevent that damage.', ['4', '6']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '6']);
  const base = (hand: string[]): GameState => scenario([], { defs: [HIDE, BEAR, JOLT3, BLAST4], p1: { hand, battlefield: ['Test Thickhide', 'Test Bear'] } });
  it('is full', () => expect(full(HIDE)).toBe(true));
  it('3 damage from one source is prevented; 4 damage from one source is dealt in full', () => {
    const s0 = base(['Test Jolt', 'Test Blast']);
    const hide = find(s0, 'Test Thickhide', 'battlefield', 'p1');
    const s1 = drive(castBy(s0, 'Test Jolt'), targetObject(hide));
    expect(damageOn(s1, hide)).toBe(0);
    const s2 = drive(castBy(s1, 'Test Blast'), targetObject(hide));
    expect(damageOn(s2, hide)).toBe(4);
  });
  it('negative: 3 damage to another creature is not prevented', () => {
    const s0 = base(['Test Jolt']);
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    expect(damageOn(drive(castBy(s0, 'Test Jolt'), targetObject(bear)), bear)).toBe(3);
  });
});

describe('CR 115.1, 508.1, 508.4, 608.2b: "~ deals 4 damage to target player who attacked this turn and 4 damage to you."', () => {
  const BRIM = card('Test Brimstone', 'Instant', 'Test Brimstone deals 4 damage to target player who attacked this turn and 4 damage to you.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const base = (): GameState => scenario([], { defs: [BRIM, BEAR], p1: { hand: ['Test Brimstone'], battlefield: ['Test Bear'] }, p2: { hand: ['Test Brimstone'], battlefield: ['Test Bear'] } });
  it('is full', () => expect(full(BRIM)).toBe(true));
  it('negative: before anyone has attacked there is no legal target, so it cannot be cast (CR 601.2c)', () => {
    const s0 = base();
    expect(reject(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Brimstone', 'hand', 'p1') }).message).toMatch(/target/i);
  });
  it('after p1 declared an attacker only p1 is a legal target: p2 casting it deals 4 to p1 and 4 to p2', () => {
    const s0 = base();
    const s1 = declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Test Bear', 'battlefield', 'p1')]]);
    // p1 passes priority in the declare attackers step, p2 casts
    let s = s1;
    for (let i = 0; i < 5 && s.pending?.kind === 'priority' && s.pending.player !== 'p2'; i++) s = pass(s);
    expect(s.pending?.player).toBe('p2');
    const cast = castBy(s, 'Test Brimstone', 'p2');
    expect(cast.pending?.kind).toBe('chooseTargets');
    expect(() => answer(cast, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] as TargetChoice[] })).toThrow();
    let done = answer(cast, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] as TargetChoice[] });
    for (let i = 0; i < 20 && done.zones.stack.length > 0; i++) done = done.pending?.kind === 'priority' ? pass(done) : answer(done, { kind: 'payCost', auto: true });
    expect(lifeOf(done, 'p1')).toBe(16);
    expect(lifeOf(done, 'p2')).toBe(16);
  });
});

describe('CR 614.15, 615.7, 608.2c: "{T}: Prevent the next 1 damage that would be dealt to any target this turn. If it\'s a white creature, prevent the next 3 damage instead."', () => {
  const MEDIC = card('Test Medic', 'Creature — Cleric', '{T}: Prevent the next 1 damage that would be dealt to any target this turn. If it\'s a white creature, prevent the next 3 damage instead.', ['1', '1']);
  const LAMB = colored('Test Lamb', 'Creature — Sheep', '', ['W'], ['1', '6']);
  const GOAT = colored('Test Goat', 'Creature — Goat', '', ['R'], ['1', '6']);
  const WARD = colored('Test White Ward', 'Enchantment', '', ['W']);
  const ZAP = card('Test Zap', 'Instant', 'Test Zap deals 4 damage to target player.');
  const base = (): GameState => scenario([], { defs: [MEDIC, LAMB, GOAT, WARD, BLAST4, ZAP], p1: { hand: ['Test Blast', 'Test Zap'], battlefield: ['Test Medic', 'Test Lamb', 'Test Goat', 'Test White Ward'] } });
  const shield = (s0: GameState, on: (p: Pending) => DecisionAnswer | undefined): GameState => {
    const medic = find(s0, 'Test Medic', 'battlefield', 'p1');
    return drive(act(s0, { type: 'activate', player: 'p1', source: medic, ability: activatedAbilities(s0, s0.objects[medic]!)[0]!.key }), on);
  };
  it('is full', () => expect(full(MEDIC)).toBe(true));
  it('a white creature: the next 3 damage is prevented (4 dealt, 1 marked)', () => {
    const s0 = base();
    const lamb = find(s0, 'Test Lamb', 'battlefield', 'p1');
    const s1 = shield(s0, targetObject(lamb));
    expect(damageOn(drive(castBy(s1, 'Test Blast'), targetObject(lamb)), lamb)).toBe(1);
  });
  it('negative: a red creature gets only the first sentence\'s shield (4 dealt, 3 marked)', () => {
    const s0 = base();
    const goat = find(s0, 'Test Goat', 'battlefield', 'p1');
    const s1 = shield(s0, targetObject(goat));
    expect(damageOn(drive(castBy(s1, 'Test Blast'), targetObject(goat)), goat)).toBe(3);
  });
  it('negative: a player is not a green creature: 1 of 4 damage is prevented', () => {
    const s0 = base();
    const s1 = shield(s0, targetPlayer('p2'));
    expect(lifeOf(drive(castBy(s1, 'Test Zap'), targetPlayer('p2')), 'p2')).toBe(17);
  });
});

describe('CR 701.20a, 608.2c, 701.8a: "At the beginning of the upkeep of enchanted creature\'s controller, that player reveals the top card of their library. If that card is a land card, destroy that creature. Otherwise, it gets +2/+2 until end of turn."', () => {
  const FIT = card('Test Fit', 'Enchantment — Aura', 'Enchant creature\nAt the beginning of the upkeep of enchanted creature\'s controller, that player reveals the top card of their library. If that card is a land card, destroy that creature. Otherwise, it gets +2/+2 until end of turn.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const TRINKET = card('Test Trinket', 'Artifact', '');
  /** Four players: p1 controls the Aura on p2's Bear; `top` is the top card of p2's library (null: an empty library). */
  const start = (top: string | null): { s: GameState; bear: ObjectId } => {
    const s = mpScenario({ defs: [FIT, BEAR, TRINKET], zones: { p1: { battlefield: ['Test Fit'] }, p2: { battlefield: ['Test Bear'], library: ['Test Trinket'] } }, setup: (t) => {
      t.objects[find(t, 'Test Fit', 'battlefield', 'p1')]!.attachedTo = find(t, 'Test Bear', 'battlefield', 'p2');
      const lib = t.zones.library['p2']!;
      if (top === null) { for (const id of lib.splice(0)) delete t.objects[id]; return; }
      const k = lib.findIndex((id) => t.objects[id]!.defId === top);
      const [id] = lib.splice(k, 1);
      lib.unshift(id!);
    } });
    return { s, bear: find(s, 'Test Bear', 'battlefield', 'p2') };
  };
  /** The game is moved to p2's upkeep (turn 2) and the trigger resolves. */
  const run = (top: string | null): { s: GameState; bear: ObjectId } => { const { s, bear } = start(top); return { s: drive(advanceTo(s, 2, 'upkeep')), bear }; };
  it('is full', () => expect(full(FIT)).toBe(true));
  it('a land card on top of the controller\'s library: the enchanted creature is destroyed', () => {
    const { s } = run('Plains');
    expect(onField(s, 'Test Bear')).toBe(false);
    expect(s.zones.graveyard['p2']!.map((id) => defOf(s, id))).toContain('Test Bear');
  });
  it('an empty library: no land card was revealed, so the creature gets +2/+2', () => {
    const { s, bear } = run(null);
    expect(pt(s, bear)).toBe('4/4');
  });
  it('a nonland card on top: the creature gets +2/+2 until end of turn and is not destroyed; the card stays on top of the library', () => {
    const { s, bear } = run('Test Trinket');
    expect(onField(s, 'Test Bear')).toBe(true);
    expect(pt(s, bear)).toBe('4/4');
    expect(defOf(s, s.zones.library['p2']![0]!)).toBe('Test Trinket');
  });
  it('it is the creature\'s controller\'s upkeep, not the Aura\'s controller\'s: nothing triggers in another player\'s upkeep or in p1\'s own', () => {
    const { s: s0, bear } = start('Test Trinket');
    const s2 = drive(advanceTo(s0, 2, 'upkeep'));
    expect(pt(s2, bear)).toBe('4/4');
    const s3 = advanceTo(s2, 3, 'upkeep'); // p3's upkeep
    expect(s3.zones.stack.length).toBe(0);
    const s5 = advanceTo(s3, 5, 'upkeep'); // p1's own upkeep
    expect(s5.zones.stack.length).toBe(0);
    expect(pt(s5, bear)).toBe('2/2');
  });
});

describe('CR 121.1, 122.1, 608.2h: "At the beginning of each opponent\'s draw step, that player draws an additional card for each spore counter on ~, then ~ deals damage to the player equal to the number of cards they drew this way."', () => {
  const ROT = card('Test Rot', 'Enchantment', 'At the beginning of each opponent\'s draw step, that player draws an additional card for each spore counter on Test Rot, then Test Rot deals damage to the player equal to the number of cards they drew this way.');
  const base = (n: number): GameState => scenario([], { defs: [ROT], p1: { battlefield: [{ name: 'Test Rot', counters: { spore: n } }] } });
  const hand = (s: GameState, p: string): number => s.zones.hand[p]!.length;
  it('is full', () => expect(full(ROT)).toBe(true));
  it('three counters: the opponent draws three more cards in their draw step and is dealt 3 damage', () => {
    const s0 = base(3);
    const before = hand(s0, 'p2');
    const s = drive(advanceTo(s0, 2, 'draw'));
    expect(hand(s, 'p2') - before).toBe(4); // the step's own draw and three more
    expect(lifeOf(s, 'p2')).toBe(17);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('negative: no counters, no extra card and no damage; and it never triggers in your own draw step', () => {
    const none = drive(advanceTo(base(0), 2, 'draw'));
    expect(lifeOf(none, 'p2')).toBe(20);
    const s0 = base(2);
    const mine = drive(advanceTo(drive(advanceTo(s0, 2, 'draw')), 3, 'draw'));
    expect(lifeOf(mine, 'p1')).toBe(20);
    expect(lifeOf(mine, 'p2')).toBe(18);
  });
  it('the damage is the number of cards actually drawn: with one card left in the library after the step\'s draw, three counters deal 1 damage', () => {
    const s0 = tweak(base(3), (t) => { const lib = t.zones.library['p2']!; for (const id of lib.splice(2)) delete t.objects[id]; });
    const s = drive(advanceTo(s0, 2, 'draw'));
    expect(lifeOf(s, 'p2')).toBe(19);
  });
});

describe('CR 508.1a, 603.2, 119.1, 611.2c: "Whenever ~ attacks a player who has more life than you, other creatures you control attacking that player get +2/+0 until end of turn."', () => {
  const KING = card('Test Tide King', 'Creature — Merfolk', 'Whenever Test Tide King attacks a player who has more life than you, other creatures you control attacking that player get +2/+0 until end of turn.', ['3', '3']);
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4']);
  const setLife = (s: GameState, p: string, n: number): GameState => tweak(s, (t) => { t.players.find((x) => x.id === p)!.life = n; });
  it('is full', () => expect(full(KING)).toBe(true));
  it('four players: only your other creatures attacking the same player get +2/+0; the source, a creature attacking another player and a creature that stayed home do not', () => {
    let s0 = mpScenario({ defs: [KING, BEAR, OGRE], zones: { p1: { battlefield: ['Test Tide King', 'Test Bear', 'Test Bear', 'Test Ogre'] } } });
    s0 = setLife(s0, 'p1', 10);
    const king = find(s0, 'Test Tide King', 'battlefield', 'p1');
    const [bearA, bearB] = s0.zones.battlefield.filter((id) => defOf(s0, id) === 'Test Bear');
    const ogre = find(s0, 'Test Ogre', 'battlefield', 'p1');
    let s = declareAttackers(toDeclareAttackers(s0), [[king, 'p2'], [bearA!, 'p2'], [bearB!, 'p3']]);
    expect(s.zones.stack.length).toBe(1);
    while (s.zones.stack.length > 0) s = pass(s);
    expect([pt(s, king), pt(s, bearA!), pt(s, bearB!), pt(s, ogre)]).toEqual(['3/3', '4/2', '2/2', '4/4']);
  });
  it('negative: attacking a player with the same life total, or with less life, does not trigger', () => {
    const s0 = scenario([], { defs: [KING, BEAR], p1: { battlefield: ['Test Tide King', 'Test Bear'] } });
    const king = find(s0, 'Test Tide King', 'battlefield', 'p1');
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    const same = declareAttackers(toDeclareAttackers(s0), [[king], [bear]]);
    expect(same.zones.stack.length).toBe(0);
    const less = declareAttackers(toDeclareAttackers(setLife(s0, 'p2', 5)), [[king], [bear]]);
    expect(less.zones.stack.length).toBe(0);
    const more = declareAttackers(toDeclareAttackers(setLife(s0, 'p1', 5)), [[king], [bear]]);
    expect(more.zones.stack.length).toBe(1);
  });
});

describe('CR 107.4, 202.1, 608.2c: "Reveal any number of cards in your hand. You gain 3 life for each red mana symbol in those cards\' mana costs."', () => {
  const FEAST = card('Test Feast', 'Sorcery', 'Reveal any number of cards in your hand. You gain 3 life for each red mana symbol in those cards\' mana costs.');
  const TWO = card('Test Ember Ogre', 'Creature — Ogre', '', ['3', '3'], '{1}{R}{R}');
  const ONE = card('Test Ember Imp', 'Creature — Imp', '', ['1', '1'], '{R}');
  const HYBRID = card('Test Ember Hound', 'Creature — Dog', '', ['2', '2'], '{R/G}{2}');
  const OTHER = card('Test Moss Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
  const run = (reveal: string[]): GameState => {
    const s0 = scenario([], { defs: [FEAST, TWO, ONE, HYBRID, OTHER], p1: { hand: ['Test Feast', 'Test Ember Ogre', 'Test Ember Imp', 'Test Ember Hound', 'Test Moss Bear'] } });
    return drive(castBy(s0, 'Test Feast'), (p, g) => {
      if (p.kind !== 'chooseObjects') return undefined;
      expect(optionNames(g, p)).toEqual(['Test Ember Hound', 'Test Ember Imp', 'Test Ember Ogre', 'Test Moss Bear']); // the spell itself is on the stack, not in the hand
      return { kind: 'chooseObjects', ids: (p as unknown as { options: ObjectId[] }).options.filter((id) => reveal.includes(defOf(g, id))) };
    });
  };
  it('is full', () => expect(full(FEAST)).toBe(true));
  it('only the revealed cards count: {1}{R}{R} and {R} revealed are three red symbols, 9 life; the cards stay in the hand', () => {
    const s = run(['Test Ember Ogre', 'Test Ember Imp']);
    expect(lifeOf(s, 'p1')).toBe(29);
    expect(s.zones.hand['p1']!.length).toBe(4);
  });
  it('a hybrid symbol with red in it counts once; a green cost counts nothing; revealing nothing gains nothing', () => {
    expect(lifeOf(run(['Test Ember Hound', 'Test Moss Bear']), 'p1')).toBe(23);
    expect(lifeOf(run([]), 'p1')).toBe(20);
  });
});

describe('CR 701.20a, 701.23a, 201.2, 608.2c: "Target opponent reveals their hand. You choose a nonland card from it and exile that card. If there are four or more card types among cards in your graveyard, search that player\'s graveyard, hand, and library for any number of cards with the same name as the exiled card, exile those cards, then that player shuffles."', () => {
  const PICK = card('Test Pick', 'Sorcery', 'Target opponent reveals their hand. You choose a nonland card from it and exile that card.\nIf there are four or more card types among cards in your graveyard, search that player\'s graveyard, hand, and library for any number of cards with the same name as the exiled card, exile those cards, then that player shuffles.');
  const TRINKET = card('Test Trinket', 'Artifact', '');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const RITE = card('Test Rite', 'Sorcery', 'Draw a card.');
  const SPARK = card('Test Spark', 'Instant', 'Draw a card.');
  const SHRINE = card('Test Shrine', 'Enchantment', '');
  const count = (s: GameState, zone: 'hand' | 'graveyard' | 'library', p: string, name: string): number => s.zones[zone][p]!.filter((id) => defOf(s, id) === name).length;
  const exiledNames = (s: GameState): string[] => s.zones.exile.map((id) => defOf(s, id)).sort();
  const run = (yard: string[]): { s: GameState; offered: string[][] } => {
    const s0 = scenario([], { defs: [PICK, TRINKET, BEAR, RITE, SPARK, SHRINE], p1: { hand: ['Test Pick'], graveyard: yard },
      p2: { hand: ['Test Trinket', 'Test Trinket', 'Test Bear', 'Plains'], graveyard: ['Test Trinket', 'Test Bear'], library: ['Test Trinket'] } });
    const offered: string[][] = [];
    const s = drive(castBy(s0, 'Test Pick'), (p, g) => {
      if (p.kind === 'chooseTargets') return { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] as TargetChoice[] };
      if (p.kind !== 'chooseObjects') return undefined;
      const names = optionNames(g, p);
      offered.push(names);
      const ids = (p as unknown as { options: ObjectId[] }).options.filter((id) => defOf(g, id) === 'Test Trinket');
      return { kind: 'chooseObjects', ids: offered.length === 1 ? ids.slice(0, 1) : ids };
    });
    return { s, offered };
  };
  it('is full', () => expect(full(PICK)).toBe(true));
  it('negative: fewer than four card types in your graveyard: only the chosen card is exiled; the land in the hand is never offered', () => {
    const { s, offered } = run(['Test Bear', 'Test Rite', 'Test Spark']);
    expect(offered).toEqual([['Test Bear', 'Test Trinket', 'Test Trinket']]);
    expect(exiledNames(s)).toEqual(['Test Trinket']);
    expect(count(s, 'hand', 'p2', 'Test Trinket')).toBe(1);
    expect(count(s, 'graveyard', 'p2', 'Test Trinket')).toBe(1);
    expect(count(s, 'library', 'p2', 'Test Trinket')).toBe(1);
  });
  it('four card types in your graveyard: every card of that player with the exiled card\'s name may be exiled from their graveyard, hand and library; other cards stay', () => {
    const { s, offered } = run(['Test Bear', 'Test Rite', 'Test Spark', 'Test Shrine']);
    expect(offered.length).toBe(2);
    expect(offered[1]).toEqual(['Test Trinket', 'Test Trinket', 'Test Trinket']);
    expect(exiledNames(s)).toEqual(['Test Trinket', 'Test Trinket', 'Test Trinket', 'Test Trinket']);
    expect(count(s, 'hand', 'p2', 'Test Trinket') + count(s, 'graveyard', 'p2', 'Test Trinket') + count(s, 'library', 'p2', 'Test Trinket')).toBe(0);
    expect(count(s, 'hand', 'p2', 'Test Bear')).toBe(1);
    expect(count(s, 'graveyard', 'p2', 'Test Bear')).toBe(1);
  });
});
