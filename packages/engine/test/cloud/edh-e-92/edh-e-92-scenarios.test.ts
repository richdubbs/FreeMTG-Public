/**
 * Round edh-e-92 (Commander group E, leftovers of edh-e-57 and -59): played scenarios with synthetic cards (invented names, printed wordings), compiled by the
 * default compiler. Each test is named after the rule it checks, with its negative case. CR cites from memory, unverified.
 *   CR 601.2i, 603.2   "an opponent casts an instant spell other than the first instant spell that player casts each turn": the count is of that player's INSTANTS
 *   CR 608.2b, 608.2c  "Destroy any of them that are Walls": of the objects the sentence before targeted, only the Walls are destroyed
 *   CR 205.1a, 205.3   "It's a Spirit Detective." after a return: the creature types are replaced, the other types stay
 *   CR 701.15a-b       "investigate for each goaded creature you control. Then each creature you control is no longer goaded."
 *   CR 701.30          "you may clash with an opponent. If you win, ...": nothing happens if you don't clash
 *   CR 608.2c, 400.7   "return that card to the battlefield under your control if it's a Samurai card"
 */
import { describe, expect, it } from 'vitest';
import { getChars, type CardDef, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { answer, findAll, life, pass, scenario, advanceTo } from '../../m3/scenario';
import { tweak } from '../../m4/helpers';
import { card, cast, full, resolveAll } from '../cmd3/helpers';

/** The permanents with this name on the battlefield, those a player CONTROLS when given (findAll filters by owner). */
const onBf = (s: GameState, name: string, p?: PlayerId): ObjectId[] => findAll(s, name, 'battlefield').filter((id) => p === undefined || s.objects[id]!.controller === p);
const inYard = (s: GameState, name: string, p: PlayerId): boolean => findAll(s, name, 'graveyard', p).length > 0;

describe('CR 601.2i, 603.2: Ichneumon Druid ("an opponent casts an instant spell other than the first instant spell that player casts each turn")', () => {
  const DRUID = card('Test Hail Druid', 'Creature — Human Druid', 'Whenever an opponent casts an instant spell other than the first instant spell that player casts each turn, this creature deals 4 damage to that player.', ['2', '2']);
  const ZAP = card('Test Zap Sprite', 'Instant', 'Draw a card.');
  const FLASH = card('Test Flash Imp', 'Creature — Imp', 'Flash', ['1', '1']);
  const defs: CardDef[] = [DRUID, ZAP, FLASH];
  /** p2 casts a card from hand once it has priority on p1's turn (p1 passes first), then everything resolves. */
  const p2Casts = (s0: GameState, name: string): GameState => {
    let s = s0;
    for (let g = 0; g < 6 && !(s.pending?.kind === 'priority' && s.pending.player === 'p2'); g++) s = pass(s);
    return resolveAll(cast(s, name, {}, 'p2'));
  };
  const start = (): GameState => scenario([], { defs, p1: { battlefield: ['Test Hail Druid'] }, p2: { hand: ['Test Zap Sprite', 'Test Zap Sprite', 'Test Zap Sprite', 'Test Flash Imp'] } });

  it('compiles fully automated', () => {
    expect(full(DRUID)).toBe(true);
  });
  it('the first instant a player casts in a turn deals no damage; the second does 4 damage to that player; the third again', () => {
    let s = start();
    s = p2Casts(s, 'Test Zap Sprite');
    expect(life(s, 'p2')).toBe(20);
    s = p2Casts(s, 'Test Zap Sprite');
    expect(life(s, 'p2')).toBe(16);
    s = p2Casts(s, 'Test Zap Sprite');
    expect(life(s, 'p2')).toBe(12);
  });
  it('the negative case: a creature spell cast first does not count as the first instant, so the first instant after it deals nothing', () => {
    let s = start();
    s = p2Casts(s, 'Test Flash Imp');
    s = p2Casts(s, 'Test Zap Sprite');
    expect(life(s, 'p2')).toBe(20);
  });
  it('the negative case: a second spell that is not an instant deals nothing', () => {
    let s = start();
    s = p2Casts(s, 'Test Zap Sprite');
    s = p2Casts(s, 'Test Flash Imp');
    expect(life(s, 'p2')).toBe(20);
  });
  it('the negative case: the controller\'s own instants are not "an opponent casts"', () => {
    let s = scenario([], { defs, p1: { battlefield: ['Test Hail Druid'], hand: ['Test Zap Sprite', 'Test Zap Sprite'] } });
    s = resolveAll(cast(s, 'Test Zap Sprite'));
    s = resolveAll(cast(s, 'Test Zap Sprite'));
    expect(life(s, 'p1')).toBe(20);
    expect(life(s, 'p2')).toBe(20);
  });
});

describe('CR 608.2b-c: Blow Your House Down ("Up to three target creatures can\'t block this turn. Destroy any of them that are Walls.")', () => {
  const HUFF = card('Test Huff Spell', 'Sorcery', 'Up to three target creatures can\'t block this turn. Destroy any of them that are Walls.');
  const WALL = card('Test Brick Wall', 'Creature — Wall', 'Defender', ['0', '4']);
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', ['2', '2']);
  const defs: CardDef[] = [HUFF, WALL, BEAR];
  const start = (): GameState => scenario([], { defs, p1: { hand: ['Test Huff Spell'] }, p2: { battlefield: ['Test Brick Wall', 'Test Plain Bear', 'Test Brick Wall'] } });
  const obj = (id: ObjectId) => ({ kind: 'object' as const, id });

  it('compiles fully automated', () => {
    expect(full(HUFF)).toBe(true);
  });
  it('destroys the targeted Walls and leaves the targeted non-Wall alone', () => {
    const s0 = start();
    const [wall1, wall2] = onBf(s0, 'Test Brick Wall');
    const bear = onBf(s0, 'Test Plain Bear')[0]!;
    const s = resolveAll(cast(s0, 'Test Huff Spell', { targets: [obj(wall1!), obj(bear)] }));
    expect(onBf(s, 'Test Plain Bear')).toEqual([bear]);
    expect(onBf(s, 'Test Brick Wall')).toEqual([wall2]); // only the targeted Wall died; the untargeted one is still there
    expect(inYard(s, 'Test Brick Wall', 'p2')).toBe(true);
  });
  it('the negative case: only a non-Wall targeted, nothing is destroyed', () => {
    const s0 = start();
    const bear = onBf(s0, 'Test Plain Bear')[0]!;
    const s = resolveAll(cast(s0, 'Test Huff Spell', { targets: [obj(bear)] }));
    expect(onBf(s, 'Test Plain Bear')).toEqual([bear]);
    expect(onBf(s, 'Test Brick Wall').length).toBe(2);
  });
  it('up to three: all three targets may be Walls', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Huff Spell'] }, p2: { battlefield: ['Test Brick Wall', 'Test Brick Wall', 'Test Brick Wall'] } });
    const s = resolveAll(cast(s0, 'Test Huff Spell', { targets: onBf(s0, 'Test Brick Wall').map(obj) }));
    expect(onBf(s, 'Test Brick Wall').length).toBe(0);
  });
});

describe('CR 205.1a, 205.3, 603.10a: Otherworldly Escort ("... return it to the battlefield ... with four charge counters on it. It\'s a Spirit Detective.")', () => {
  const ESCORT = card('Test Ghost Escort', 'Creature — Human Detective', 'When this creature dies, if it\'s not a Spirit, return it to the battlefield under its owner\'s control with four charge counters on it. It\'s a Spirit Detective.', ['2', '2']);
  const SPOOK = card('Test Ghost Pal', 'Creature — Spirit Detective', 'When this creature dies, if it\'s not a Spirit, return it to the battlefield under its owner\'s control with four charge counters on it. It\'s a Spirit Detective.', ['2', '2']);
  const KILL = card('Test Quick Kill', 'Instant', 'Destroy target creature.');
  const defs: CardDef[] = [ESCORT, SPOOK, KILL];
  const obj = (id: ObjectId) => ({ kind: 'object' as const, id });

  it('compiles fully automated', () => {
    expect(full(ESCORT)).toBe(true);
  });
  it('returns with four charge counters, now a Spirit Detective and no longer a Human; it keeps being a creature', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Quick Kill'] }, p2: { battlefield: ['Test Ghost Escort'] } });
    const e0 = onBf(s0, 'Test Ghost Escort')[0]!;
    expect(getChars(s0, e0)!.subtypes).toContain('Human');
    const s = resolveAll(cast(s0, 'Test Quick Kill', { targets: [obj(e0)] }));
    const e1 = onBf(s, 'Test Ghost Escort', 'p2')[0];
    expect(e1, 'returned').toBeDefined();
    expect(s.objects[e1!]!.counters['charge']).toBe(4);
    const c = getChars(s, e1!)!;
    expect(c.types).toContain('Creature');
    expect([...c.subtypes].sort()).toEqual(['Detective', 'Spirit']);
  });
  it('the negative case: a Spirit that dies stays dead (the "if it\'s not a Spirit" check)', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Quick Kill'] }, p2: { battlefield: ['Test Ghost Pal'] } });
    const e0 = onBf(s0, 'Test Ghost Pal')[0]!;
    const s = resolveAll(cast(s0, 'Test Quick Kill', { targets: [obj(e0)] }));
    expect(onBf(s, 'Test Ghost Pal').length).toBe(0);
    expect(inYard(s, 'Test Ghost Pal', 'p2')).toBe(true);
  });
});

describe('CR 701.15a-b: Serene Sleuth ("investigate for each goaded creature you control. Then each creature you control is no longer goaded.")', () => {
  const HOUND = card('Test Clue Hound', 'Creature — Dog Detective', 'At the beginning of combat on your turn, investigate for each goaded creature you control. Then each creature you control is no longer goaded.', ['1', '1']);
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', ['2', '2']);
  const defs: CardDef[] = [HOUND, BEAR];
  const goad = (s: GameState, id: ObjectId, by: PlayerId): GameState => tweak(s, (x) => { x.objects[id]!.goaded = [{ by }]; });
  const clues = (s: GameState, p: PlayerId): number => Object.values(s.objects).filter((o) => o.kind === 'token' && o.controller === p && o.zone === 'battlefield' && /Clue/.test(s.defs[o.defId]?.name ?? '')).length;

  it('compiles fully automated', () => {
    expect(full(HOUND)).toBe(true);
  });
  it('one Clue per goaded creature you control (any goader); then none of your creatures is goaded; a creature you do not control stays goaded', () => {
    let s = scenario([], { defs, p1: { battlefield: ['Test Clue Hound', 'Test Plain Bear', 'Test Plain Bear'] }, p2: { battlefield: ['Test Plain Bear'] } });
    const [b1, b2] = onBf(s, 'Test Plain Bear', 'p1');
    const theirs = onBf(s, 'Test Plain Bear', 'p2')[0]!;
    s = goad(goad(goad(s, b1!, 'p2'), b2!, 'p3' as PlayerId), theirs, 'p1');
    s = resolveAll(advanceTo(s, 1, 'beginCombat'));
    expect(clues(s, 'p1')).toBe(2);
    expect(s.objects[b1!]!.goaded).toBeUndefined();
    expect(s.objects[b2!]!.goaded).toBeUndefined();
    expect(s.objects[theirs]!.goaded).toEqual([{ by: 'p1' }]);
  });
  it('the negative case: nothing goaded, no Clue', () => {
    let s = scenario([], { defs, p1: { battlefield: ['Test Clue Hound', 'Test Plain Bear'] } });
    s = resolveAll(advanceTo(s, 1, 'beginCombat'));
    expect(clues(s, 'p1')).toBe(0);
  });
});

describe('CR 701.30, 608.2c: Sentry Oak ("you may clash with an opponent. If you win, this creature gets +2/+0 and loses defender until end of turn.")', () => {
  const OAK = card('Test Oak Sentry', 'Creature — Treefolk Warrior', 'Defender\nAt the beginning of combat on your turn, you may clash with an opponent. If you win, this creature gets +2/+0 and loses defender until end of turn.', ['3', '5']);
  const ONE = card('Test Pebble', 'Artifact', '', undefined, '{1}');
  const FIVE = card('Test Boulder', 'Artifact', '', undefined, '{5}');
  const defs: CardDef[] = [OAK, ONE, FIVE];
  const hasDefender = (s: GameState, id: ObjectId): boolean => getChars(s, id)!.keywords.some((k) => String(k.keyword) === 'defender');
  /** Answers: the "may" question and the top-or-bottom questions, in order; everything else automatic. */
  const play = (s0: GameState, yes: boolean[]): GameState => {
    let s = advanceTo(s0, 1, 'beginCombat');
    const q = [...yes];
    for (let g = 0; g < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); g++) {
      const p = s.pending as unknown as { kind: string; player: string; options: string[]; min: number };
      if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: q.shift() ?? false });
      else if (p.kind === 'priority') s = pass(s);
      else break;
    }
    return s;
  };

  it('compiles fully automated', () => {
    expect(full(OAK)).toBe(true);
  });
  it('a greater mana value wins: +2/+0 and no defender until end of turn', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Oak Sentry'], library: ['Test Boulder', 'Test Pebble'] }, p2: { library: ['Test Pebble'] } });
    const oak = onBf(s0, 'Test Oak Sentry')[0]!;
    expect(hasDefender(s0, oak)).toBe(true);
    const s = play(s0, [true, false, false]);
    expect(getChars(s, oak)!.power).toBe('5');
    expect(hasDefender(s, oak)).toBe(false);
  });
  it('the negative case: a lower mana value does not win', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Oak Sentry'], library: ['Test Pebble', 'Test Boulder'] }, p2: { library: ['Test Boulder'] } });
    const oak = onBf(s0, 'Test Oak Sentry')[0]!;
    const s = play(s0, [true, false, false]);
    expect(getChars(s, oak)!.power).toBe('3');
    expect(hasDefender(s, oak)).toBe(true);
  });
  it('the negative case: declining the "may" means no clash: no reveal, no bonus (the opponent\'s library is untouched)', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Oak Sentry'], library: ['Test Pebble', 'Test Boulder'] }, p2: { library: ['Test Pebble'] } });
    const oak = onBf(s0, 'Test Oak Sentry')[0]!;
    const before = s0.zones.library['p2']!.slice();
    const s = play(s0, [false]);
    expect(getChars(s, oak)!.power).toBe('3');
    expect(hasDefender(s, oak)).toBe(true);
    expect(s.zones.library['p2']).toEqual(before);
  });
});

describe('CR 608.2c: Oathkeeper ("Whenever equipped creature dies, return that card to the battlefield under your control if it\'s a Samurai card.")', () => {
  const GEAR = card('Test Oath Blade', 'Artifact — Equipment', 'Whenever equipped creature dies, return that card to the battlefield under your control if it\'s a Samurai card.\nEquip {0}');
  const SAM = card('Test Ronin', 'Creature — Human Samurai', '', ['2', '2']);
  const BEAR = card('Test Plain Bear', 'Creature — Bear', '', ['2', '2']);
  const KILL = card('Test Quick Kill', 'Instant', 'Destroy target creature.');
  const defs: CardDef[] = [GEAR, SAM, BEAR, KILL];
  const obj = (id: ObjectId) => ({ kind: 'object' as const, id });
  const equipAndKill = (target: string): GameState => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Oath Blade'], hand: ['Test Quick Kill'] }, p2: { battlefield: ['Test Ronin', 'Test Plain Bear'] } });
    const gear = onBf(s0, 'Test Oath Blade')[0]!;
    const t = onBf(s0, target)[0]!;
    const s1 = tweak(s0, (x) => { x.objects[gear]!.attachedTo = t; });
    return resolveAll(cast(s1, 'Test Quick Kill', { targets: [obj(t)] }));
  };

  it('compiles fully automated', () => {
    expect(full(GEAR)).toBe(true);
  });
  it('an equipped Samurai that dies comes back under your control (not its owner\'s)', () => {
    const s = equipAndKill('Test Ronin');
    expect(onBf(s, 'Test Ronin', 'p1').length).toBe(1);
    expect(onBf(s, 'Test Ronin', 'p2').length).toBe(0);
  });
  it('the negative case: an equipped non-Samurai that dies stays in the graveyard', () => {
    const s = equipAndKill('Test Plain Bear');
    expect(onBf(s, 'Test Plain Bear').length).toBe(0);
    expect(inYard(s, 'Test Plain Bear', 'p2')).toBe(true);
  });
});
