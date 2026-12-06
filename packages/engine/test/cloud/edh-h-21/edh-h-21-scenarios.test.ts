/**
 * Commander group F, round edh-h-21: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10),
 * with their negative cases, and the real Chandra, Fire of Kaladesh for her transformation. CR cites are from memory (unverified).
 *
 *   CR 120.1, 120.3, 119.3            "You gain X life, where X is twice the damage dealt to you so far this turn by artifacts." (Reverse Polarity): the turn's damage to you whose
 *                                     source was an artifact as it dealt the damage, combat or not, added up and doubled.
 *   CR 120.1, 603.4, 608.2c, 712.8    "If ~ has dealt 3 or more damage this turn, exile her, then return her to the battlefield transformed under her owner's control." (Chandra,
 *                                     Fire of Kaladesh): the damage she herself dealt this turn, the damage of this resolution included.
 *   CR 114.1, 120.3, 608.2c           "~ deals 6 damage to each opponent. Each player dealt damage this way gets an emblem with ..." (Chandra, Roaring Flame): only the players
 *                                     the damage was really dealt to.
 *   CR 115.1, 608.2b, 608.2d, 701.8a  "choose target nonland permanent you control and up to two target nonland permanents you don't control. Destroy one of them at random."
 *                                     (Capricious Efreet): one of the legal targets, picked by the game.
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, type GameState, type ObjectId } from '../../../src/index';
import { answer, pass, put } from '../../m3/scenario';
import { act, card, cast, drive, find, full, lifeOf, obj, resolveAll, scenario } from '../r5-cost/support';

const onBf = (s: GameState, name: string, owner: 'p1' | 'p2' = 'p1'): ObjectId => find(s, name, 'battlefield', owner);
const has = (s: GameState, name: string): boolean => s.zones.battlefield.some((id) => s.objects[id]!.defId === name);
const emblemsOf = (s: GameState, p: string): number => s.zones.command.filter((id) => s.objects[id]!.kind === 'emblem' && s.objects[id]!.controller === p).length;
const activate = (s: GameState, id: ObjectId, n = 0, player: 'p1' | 'p2' = 'p1'): GameState => act(s, { type: 'activate', player, source: id, ability: activatedAbilities(s, s.objects[id]!)[n]!.key });
const BEAR = card('Test Plain Bear', 'Creature — Bear', '', '{0}', ['2', '2']);

describe('CR 120.1, 120.3, 119.3: "You gain X life, where X is twice the damage dealt to you so far this turn by artifacts." (Reverse Polarity)', () => {
  const POLARITY = card('Test Turnabout', 'Instant', 'You gain X life, where X is twice the damage dealt to you so far this turn by artifacts.');
  const GOLEM = card('Test Brass Golem', 'Artifact Creature — Golem', '', '{0}', ['3', '3']);
  const PINGER = card('Test Needle Box', 'Artifact', '{T}: Test Needle Box deals 1 damage to target player.');
  const SHOCK = card('Test Zap', 'Instant', 'Test Zap deals 4 damage to target player.');
  const defs = [POLARITY, GOLEM, PINGER, SHOCK, BEAR];
  /** p2 attacks p1 on turn 2 with the named creatures (unblocked); returns the state in p2's second main phase with p1 holding priority. */
  const afterAttack = (attackers: string[]): GameState => {
    let s = scenario([], { defs, p1: { hand: ['Test Turnabout'] }, p2: { battlefield: ['Test Brass Golem', 'Test Plain Bear'] } });
    for (let i = 0; i < 300 && !(s.turn.number === 2 && s.turn.step === 'main2' && s.pending?.kind === 'priority' && s.pending.player === 'p1'); i++) {
      const d = s.pending as { kind: string } | null;
      if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: s.turn.number === 2 ? attackers.map((n) => ({ attacker: onBf(s, n, 'p2'), defender: 'p1' })) : [] });
      else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = pass(s);
    }
    return s;
  };
  it('is fully automated', () => expect(full(POLARITY)).toBe(true));
  it('combat damage from an artifact creature and from another creature: only the artifact\'s 3 counts, doubled: 6 life', () => {
    const s0 = afterAttack(['Test Brass Golem', 'Test Plain Bear']);
    expect(lifeOf(s0, 'p1')).toBe(15);
    const s = resolveAll(cast(s0, 'Test Turnabout'));
    expect(lifeOf(s, 'p1')).toBe(21);
  });
  it('negative: damage from a creature that is no artifact only: no life', () => {
    const s0 = afterAttack(['Test Plain Bear']);
    expect(lifeOf(s0, 'p1')).toBe(18);
    expect(lifeOf(resolveAll(cast(s0, 'Test Turnabout')), 'p1')).toBe(18);
  });
  it('noncombat damage from an artifact counts; damage from an instant does not; damage dealt to the opponent does not', () => {
    let s = scenario([], { defs, p1: { hand: ['Test Turnabout', 'Test Zap', 'Test Zap'], battlefield: ['Test Needle Box', 'Test Needle Box'] }, p2: {} });
    const [a, b] = s.zones.battlefield.filter((id) => s.objects[id]!.defId === 'Test Needle Box');
    s = resolveAll(drive(activate(s, a!), { targets: [[{ kind: 'player', id: 'p1' }]] }));
    s = resolveAll(drive(activate(s, b!), { targets: [[{ kind: 'player', id: 'p2' }]] }));
    s = resolveAll(cast(s, 'Test Zap', { targets: [[{ kind: 'player', id: 'p1' }]] }));
    expect(lifeOf(s, 'p1')).toBe(15);
    s = resolveAll(cast(s, 'Test Turnabout'));
    expect(lifeOf(s, 'p1')).toBe(17); // twice the 1 damage of the one artifact that dealt damage to you
  });
  it('negative: damage of an earlier turn is not counted', () => {
    let s = afterAttack(['Test Brass Golem']);
    for (let i = 0; i < 300 && !(s.turn.number === 3 && s.turn.step === 'main1' && s.pending?.kind === 'priority' && s.pending.player === 'p1'); i++) {
      const d = s.pending as { kind: string } | null;
      if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = pass(s);
    }
    expect(lifeOf(s, 'p1')).toBe(17);
    expect(lifeOf(resolveAll(cast(s, 'Test Turnabout')), 'p1')).toBe(17);
  });
});

describe('CR 120.1, 603.4, 608.2c: "If ~ has dealt 3 or more damage this turn, ..." (Chandra, Fire of Kaladesh)', () => {
  const MAGE = card('Test Ember Mage', 'Creature — Human Wizard', '{0}: Test Ember Mage deals 1 damage to target player or planeswalker. If Test Ember Mage has dealt 3 or more damage this turn, you gain 5 life.', '{0}', ['2', '2']);
  const OTHER = card('Test Other Mage', 'Creature — Human Wizard', '{0}: Test Other Mage deals 1 damage to target player or planeswalker.', '{0}', ['2', '2']);
  const defs = [MAGE, OTHER];
  const ping = (s: GameState, name: string): GameState => resolveAll(drive(activate(s, onBf(s, name)), { targets: [[{ kind: 'player', id: 'p2' }]] }));
  it('is fully automated', () => expect(full(MAGE)).toBe(true));
  it('the third point of damage this turn (the one just dealt included) makes it true; the first two do not', () => {
    let s = scenario([], { defs, p1: { battlefield: ['Test Ember Mage'] }, p2: {} });
    s = ping(s, 'Test Ember Mage');
    s = ping(s, 'Test Ember Mage');
    expect(lifeOf(s, 'p1')).toBe(20);
    s = ping(s, 'Test Ember Mage');
    expect(lifeOf(s, 'p2')).toBe(17);
    expect(lifeOf(s, 'p1')).toBe(25);
  });
  it('negative: damage dealt by another source is not its damage', () => {
    let s = scenario([], { defs, p1: { battlefield: ['Test Ember Mage', 'Test Other Mage'] }, p2: {} });
    s = ping(s, 'Test Other Mage');
    s = ping(s, 'Test Other Mage');
    s = ping(s, 'Test Ember Mage');
    expect(lifeOf(s, 'p2')).toBe(17);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('the real card: two activations with a red spell between them deal 2, no transformation; the third makes her Chandra, Roaring Flame', () => {
    const NAME = 'Chandra, Fire of Kaladesh // Chandra, Roaring Flame';
    const SPARK = card('Test Red Spark', 'Instant', 'Draw a card.', '{0}', undefined, ['R']);
    let s = scenario([NAME, 'Mountain'], { defs: [SPARK], p1: { battlefield: [NAME], hand: ['Test Red Spark', 'Test Red Spark'], library: ['Mountain', 'Mountain', 'Mountain'] }, p2: {} });
    const chandra = onBf(s, NAME);
    const tapPing = (t: GameState): GameState => resolveAll(drive(activate(t, find(t, NAME, 'battlefield', 'p1')), { targets: [[{ kind: 'player', id: 'p2' }]] }));
    s = tapPing(s);
    expect(s.objects[chandra]!.tapped).toBe(true);
    s = resolveAll(cast(s, 'Test Red Spark')); // "Whenever you cast a red spell, untap Chandra."
    expect(s.objects[chandra]!.tapped).toBe(false);
    s = tapPing(s);
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(s.zones.battlefield).toContain(chandra); // 2 damage: still the creature
    s = resolveAll(cast(s, 'Test Red Spark'));
    s = tapPing(s);
    expect(lifeOf(s, 'p2')).toBe(17);
    expect(s.zones.battlefield).not.toContain(chandra); // exiled and returned: a new object (CR 400.7)
    const back = find(s, NAME, 'battlefield', 'p1');
    expect(s.objects[back]!.face).toBe(1);
    expect(s.objects[back]!.counters['loyalty']).toBe(4);
  });
});

describe('CR 114.1, 120.3, 608.2c: "Each player dealt damage this way gets an emblem with ..." (Chandra, Roaring Flame)', () => {
  const BLAZE = card('Test Blaze', 'Sorcery', 'Test Blaze deals 2 damage to each opponent. Each player dealt damage this way gets an emblem with "At the beginning of your upkeep, this emblem deals 1 damage to you."');
  const WARD = card('Test Ward Stone', 'Artifact', 'Prevent all damage that would be dealt to you.');
  const defs = [BLAZE, WARD];
  it('is fully automated', () => expect(full(BLAZE)).toBe(true));
  it('the opponent is dealt damage: they get the emblem (you do not), and it deals 1 damage to them at the beginning of their upkeep', () => {
    let s = scenario([], { defs, p1: { hand: ['Test Blaze'] }, p2: {} });
    s = resolveAll(cast(s, 'Test Blaze'));
    expect(lifeOf(s, 'p2')).toBe(18);
    expect(emblemsOf(s, 'p2')).toBe(1);
    expect(emblemsOf(s, 'p1')).toBe(0);
    for (let i = 0; i < 300 && !(s.turn.number === 2 && s.turn.step === 'main1'); i++) {
      const d = s.pending as { kind: string } | null;
      if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = pass(s);
    }
    expect(lifeOf(s, 'p2')).toBe(17);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('negative: an opponent whose damage was prevented was not dealt damage this way: no emblem', () => {
    let s = scenario([], { defs, p1: { hand: ['Test Blaze'] }, p2: { battlefield: ['Test Ward Stone'] } });
    expect(full(WARD)).toBe(true);
    s = resolveAll(cast(s, 'Test Blaze'));
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(emblemsOf(s, 'p2')).toBe(0);
  });
});

describe('CR 115.1, 608.2b, 608.2d, 701.8a: "choose target ... you control and up to two target ... you don\'t control. Destroy one of them at random." (Capricious Efreet)', () => {
  const EFREET = card('Test Fickle Djinn', 'Creature — Djinn', "At the beginning of your upkeep, choose target nonland permanent you control and up to two target nonland permanents you don't control. Destroy one of them at random.", '{0}', ['6', '4']);
  const ROCK = card('Test Rock', 'Artifact', '');
  const GEM = card('Test Gem', 'Artifact', '');
  const defs = [EFREET, ROCK, GEM, BEAR];
  /** p1's upkeep of turn 3 with the trigger's targets chosen and the trigger resolved. */
  const upkeep = (seed: string, mine: string, theirs: string[]): GameState => {
    let s = scenario([], { defs, seed, p1: { battlefield: ['Test Fickle Djinn', 'Test Rock'] }, p2: { battlefield: ['Test Gem', 'Test Plain Bear'] } });
    for (let i = 0; i < 400 && !(s.turn.number === 3 && s.pending?.kind === 'chooseTargets'); i++) {
      const d = s.pending as { kind: string } | null;
      if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = pass(s);
    }
    // the two groups of targets are announced one after the other (CR 601.2c): yours, then up to two you don't control
    s = answer(s, { kind: 'chooseTargets', targets: [obj(onBf(s, mine))] });
    s = answer(s, { kind: 'chooseTargets', targets: theirs.map((n) => obj(onBf(s, n, 'p2'))) });
    return resolveAll(s);
  };
  it('is fully automated', () => expect(full(EFREET)).toBe(true));
  it('three targets: exactly one of them is destroyed, whichever the game picks; over several games each of the three is picked at least once and nothing else is ever destroyed', () => {
    const gone = new Set<string>();
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k', 'l']) {
      const s = upkeep(seed, 'Test Rock', ['Test Gem', 'Test Plain Bear']);
      const left = ['Test Rock', 'Test Gem', 'Test Plain Bear'].filter((n) => !has(s, n));
      expect(left.length, seed).toBe(1);
      expect(has(s, 'Test Fickle Djinn')).toBe(true);
      gone.add(left[0]!);
    }
    expect([...gone].sort()).toEqual(['Test Gem', 'Test Plain Bear', 'Test Rock']);
  });
  it('"up to two": with no permanent you don\'t control targeted, your own target is the one destroyed', () => {
    const s = upkeep('a', 'Test Rock', []);
    expect(has(s, 'Test Rock')).toBe(false);
    expect(has(s, 'Test Gem') && has(s, 'Test Plain Bear')).toBe(true);
  });
  it('negative: a permanent that was not targeted is never the one destroyed (the creature itself as your target, one opposing target)', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const s = upkeep(seed, 'Test Fickle Djinn', ['Test Gem']);
      expect(has(s, 'Test Rock') && has(s, 'Test Plain Bear'), seed).toBe(true);
      expect([has(s, 'Test Fickle Djinn'), has(s, 'Test Gem')].filter((x) => !x).length, seed).toBe(1);
    }
  });
});
