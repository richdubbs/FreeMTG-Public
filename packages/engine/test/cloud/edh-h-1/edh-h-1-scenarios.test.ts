/**
 * Commander group F, round edh-h-1: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10),
 * with their negative cases. CR cites are from memory (unverified).
 *
 *   CR 602.5, 107.5, 508.1c, 509.1b   "Enchanted creature can't attack or block, and its activated abilities with {T} in their costs can't be activated." (Serra Bestiary)
 *   CR 601.2h, 608.2c                 "A if {U} was spent to cast this spell, and B if {R} was spent to cast this spell." (Unnerving Assault)
 *   CR 109.4, 115.1, 509.1b           "creatures controlled by that player or by that planeswalker's controller can't block this turn" (Concussive Bolt)
 *   CR 702.95b, 702.95e, 508.1c       "~ can't attack or block unless it's paired with a creature with soulbond." (Flowering Lumberknot)
 *   CR 614.1a, 614.10, 504.1          "If you would begin your draw step, you may skip that step instead. If you do, you gain 2 life." (Fasting)
 *   CR 602.5b, 509.1g, 509.1h         "Activate only if ~ blocked or was blocked by a blue creature this turn." (Sea Troll)
 *   CR 402.3, 701.9a, 608.2h, 107.3   "Look at target opponent's hand and choose up to X cards from it, where X is the number of verse counters on ~. That player discards those
 *                                     cards." (Discordant Dirge): X read from the enchantment as it last existed (it is sacrificed as a cost).
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, legalActions, type GameState, type ObjectId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { answer, pass, put, zoneNames } from '../../m3/scenario';
import { act, advanceTo, card, cast, drive, find, full, lifeOf, obj, resolveAll, scenario } from '../r5-cost/support';

const ptOf = (s: GameState, id: ObjectId): [number, number] => { const c = getChars(s, id)!; return [Number(c.power), Number(c.toughness)]; };
const onBf = (s: GameState, name: string, owner: 'p1' | 'p2' = 'p1'): ObjectId => find(s, name, 'battlefield', owner);
const acts = (s: GameState, name: string, owner: 'p1' | 'p2' = 'p1') => legalActions(s, owner).filter((l) => l.kind === 'activate' && l.object === find(s, name, 'battlefield', owner)).map((l) => l.label);
const BEAR = card('Test Plain Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
const OGRE = card('Test Plain Ogre', 'Creature — Ogre', '', '{0}', ['3', '3']);
const BASICS = ['Island', 'Swamp', 'Mountain', 'Forest', 'Plains'];

/** Pass to p1's declare-attackers decision of the current turn. */
const toAttackers = (s0: GameState): GameState => { let s = s0; for (let i = 0; i < 40 && s.pending?.kind !== 'declareAttackers'; i++) s = pass(s); if (s.pending?.kind !== 'declareAttackers') throw new Error('no declare attackers decision'); return s; };
const attackCandidates = (s: GameState): ObjectId[] => (s.pending as { candidates: { id: ObjectId }[] }).candidates.map((c) => c.id);
/** Declare `attackers` (against p2) and pass to p2's declare-blockers decision. */
const toBlockers = (s0: GameState, attackers: ObjectId[], defender: 'p1' | 'p2' = 'p2'): GameState => {
  let s = answer(toAttackers(s0), { kind: 'declareAttackers', attacks: attackers.map((attacker) => ({ attacker, defender })) });
  for (let i = 0; i < 40 && s.pending?.kind !== 'declareBlockers' && s.turn.step !== 'main2'; i++) s = pass(s);
  return s;
};
/** The creatures the defending player may block with; none when the engine asked for no block at all (nothing can block: the declaration is skipped). */
const blockCandidates = (s: GameState): ObjectId[] => (s.pending?.kind === 'declareBlockers' ? (s.pending as { candidates: { id: ObjectId }[] }).candidates.map((c) => c.id) : []);

describe('CR 602.5, 107.5, 508.1c, 509.1b: "Enchanted creature can\'t attack or block, and its activated abilities with {T} in their costs can\'t be activated." (Serra Bestiary)', () => {
  const CAGE = card('Test Tap Cage', 'Enchantment — Aura', "Enchant creature\nEnchanted creature can't attack or block, and its activated abilities with {T} in their costs can't be activated.");
  const TAPPER = card('Test Tap Bear', 'Creature — Bear', '{T}: You gain 1 life.\n{1}: You gain 2 life.', '{0}', ['2', '2']);
  const ELF = card('Test Tap Elf', 'Creature — Elf', '{T}: Add {G}.', '{0}', ['1', '1']);
  const defs = [CAGE, TAPPER, ELF, BEAR];
  const caged = (target: string, p2bf: string[] = []): GameState => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Tap Bear', 'Test Tap Elf', 'Plains'], hand: ['Test Tap Cage'] }, p2: { battlefield: p2bf } });
    return resolveAll(cast(s0, 'Test Tap Cage', { targets: [[obj(find(s0, target, 'battlefield'))]] }));
  };
  it('is fully automated', () => expect(full(CAGE)).toBe(true));
  it('the enchanted creature: its {T} ability is off, its ability with no {T} stays; another creature keeps its {T} ability', () => {
    const before = scenario([], { defs, p1: { battlefield: ['Test Tap Bear', 'Test Tap Elf', 'Plains'] }, p2: {} });
    expect(acts(before, 'Test Tap Bear').length).toBe(2);
    const s = caged('Test Tap Bear');
    expect(acts(s, 'Test Tap Bear').length).toBe(1);
    expect(acts(s, 'Test Tap Bear')[0]).toMatch(/gain 2 life|\{1\}/i);
    expect(acts(s, 'Test Tap Elf').length).toBe(1);
  });
  it('a mana ability with {T} in its cost is an activated ability with {T} in its cost: off too (CR 605.1a)', () => {
    const s = caged('Test Tap Elf');
    expect(acts(s, 'Test Tap Elf')).toEqual([]);
    expect(acts(s, 'Test Tap Bear').length).toBe(2);
  });
  it('the enchanted creature can\'t attack; the other creature can', () => {
    const s = toAttackers(caged('Test Tap Bear'));
    expect(attackCandidates(s)).not.toContain(onBf(s, 'Test Tap Bear'));
    expect(attackCandidates(s)).toContain(onBf(s, 'Test Tap Elf'));
  });
  it('the enchanted creature can\'t block; the other creature can', () => {
    let s = scenario([], { defs, p1: { battlefield: ['Test Tap Bear', 'Test Tap Elf', 'Plains'], hand: ['Test Tap Cage'] }, p2: { battlefield: ['Test Plain Bear'] } });
    s = resolveAll(cast(s, 'Test Tap Cage', { targets: [[obj(onBf(s, 'Test Tap Bear'))]] }));
    s = advanceTo(s, 2, 'main1');
    s = toBlockers(s, [onBf(s, 'Test Plain Bear', 'p2')], 'p1');
    expect(blockCandidates(s)).not.toContain(onBf(s, 'Test Tap Bear'));
    expect(blockCandidates(s)).toContain(onBf(s, 'Test Tap Elf'));
  });
});

describe('CR 601.2h, 608.2c: "A if {U} was spent to cast this spell, and B if {R} was spent to cast this spell." (Unnerving Assault)', () => {
  const SPELL = card('Test Colored Surge', 'Instant', 'Creatures your opponents control get -2/-0 until end of turn if {U} was spent to cast this spell, and creatures you control get +2/+0 until end of turn if {R} was spent to cast this spell.', '{2}');
  const MINE = card('Test Mine Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const THEIRS = card('Test Their Bear', 'Creature — Bear', '', '{0}', ['2', '2']);
  const play = (...basics: string[]): GameState => {
    const s0 = scenario(BASICS, { defs: [SPELL, MINE, THEIRS], p1: { hand: ['Test Colored Surge'], battlefield: [...basics, 'Test Mine Bear'] }, p2: { battlefield: ['Test Their Bear'] } });
    return resolveAll(cast(s0, 'Test Colored Surge'));
  };
  it('is fully automated', () => expect(full(SPELL)).toBe(true));
  it('blue mana only: the opponent\'s creatures get -2/-0, ours do not change', () => {
    const s = play('Island', 'Island');
    expect(ptOf(s, onBf(s, 'Test Their Bear', 'p2'))).toEqual([0, 2]);
    expect(ptOf(s, onBf(s, 'Test Mine Bear', 'p1'))).toEqual([2, 2]);
  });
  it('red mana only: ours get +2/+0, the opponent\'s do not change', () => {
    const s = play('Mountain', 'Mountain');
    expect(ptOf(s, onBf(s, 'Test Their Bear', 'p2'))).toEqual([2, 2]);
    expect(ptOf(s, onBf(s, 'Test Mine Bear', 'p1'))).toEqual([4, 2]);
  });
  it('blue and red: both happen', () => {
    const s = play('Island', 'Mountain');
    expect(ptOf(s, onBf(s, 'Test Their Bear', 'p2'))).toEqual([0, 2]);
    expect(ptOf(s, onBf(s, 'Test Mine Bear', 'p1'))).toEqual([4, 2]);
  });
  it('negative: neither color spent (black mana) changes nothing', () => {
    const s = play('Swamp', 'Swamp');
    expect(ptOf(s, onBf(s, 'Test Their Bear', 'p2'))).toEqual([2, 2]);
    expect(ptOf(s, onBf(s, 'Test Mine Bear', 'p1'))).toEqual([2, 2]);
  });
});

describe('CR 109.4, 115.1, 509.1b: "creatures controlled by that player or by that planeswalker\'s controller can\'t block this turn" (Concussive Bolt)', () => {
  const BOLT = card('Test Stun Bolt', 'Sorcery', "Test Stun Bolt deals 3 damage to target player or planeswalker.\nIf you control three or more artifacts, creatures controlled by that player or by that planeswalker's controller can't block this turn.");
  const TRINKET = card('Test Trinket', 'Artifact', '');
  const defs = [BOLT, TRINKET, BEAR, OGRE];
  const start = (artifacts: number, p2extra: (string | { name: string; counters: Record<string, number> })[] = []): GameState =>
    scenario(['Jace Beleren'], { defs, p1: { hand: ['Test Stun Bolt'], battlefield: [...Array(artifacts).fill('Test Trinket'), 'Test Plain Ogre'] }, p2: { battlefield: ['Test Plain Bear', ...p2extra] } });
  it('is fully automated', () => expect(full(BOLT)).toBe(true));
  it('three artifacts, the player targeted: 3 damage, and that player\'s creatures can\'t block this turn', () => {
    let s = start(3);
    s = resolveAll(cast(s, 'Test Stun Bolt', { targets: [[{ kind: 'player', id: 'p2' }]] }));
    expect(lifeOf(s, 'p2')).toBe(17);
    s = toBlockers(s, [onBf(s, 'Test Plain Ogre')]);
    expect(blockCandidates(s)).toEqual([]);
  });
  it('negative: two artifacts: the damage only, the creatures can block', () => {
    let s = start(2);
    s = resolveAll(cast(s, 'Test Stun Bolt', { targets: [[{ kind: 'player', id: 'p2' }]] }));
    expect(lifeOf(s, 'p2')).toBe(17);
    s = toBlockers(s, [onBf(s, 'Test Plain Ogre')]);
    expect(blockCandidates(s)).toEqual([onBf(s, 'Test Plain Bear', 'p2')]);
  });
  it('a planeswalker targeted: the creatures of its controller can\'t block; the player is dealt no damage', () => {
    let s = start(3, [{ name: 'Jace Beleren', counters: { loyalty: 5 } }]);
    const jace = onBf(s, 'Jace Beleren', 'p2');
    s = resolveAll(cast(s, 'Test Stun Bolt', { targets: [[obj(jace)]] }));
    expect(lifeOf(s, 'p2')).toBe(20);
    expect(s.objects[jace]!.counters['loyalty']).toBe(2);
    s = toBlockers(s, [onBf(s, 'Test Plain Ogre')]);
    expect(blockCandidates(s)).toEqual([]);
  });
  it('negative: yourself targeted: the opponent\'s creatures can still block (only the targeted player\'s creatures are named)', () => {
    let s = start(3);
    s = resolveAll(cast(s, 'Test Stun Bolt', { targets: [[{ kind: 'player', id: 'p1' }]] }));
    expect(lifeOf(s, 'p1')).toBe(17);
    s = toBlockers(s, [onBf(s, 'Test Plain Ogre')]);
    expect(blockCandidates(s)).toEqual([onBf(s, 'Test Plain Bear', 'p2')]);
  });
  it('a creature that comes under that player\'s control after the spell resolved can\'t block either (a rule-changing effect is not fixed to the creatures of that moment, CR 611.2c)', () => {
    let s = start(3, []);
    s = resolveAll(cast(s, 'Test Stun Bolt', { targets: [[{ kind: 'player', id: 'p2' }]] }));
    s = structuredClone(s);
    put(s, 'p2', 'battlefield', 'Test Plain Ogre');
    s = toBlockers(s, [onBf(s, 'Test Plain Ogre', 'p1')]);
    expect(blockCandidates(s)).toEqual([]);
  });
  it('the effect ends with the turn: the same creatures can block on a later turn', () => {
    let s = start(3);
    s = resolveAll(cast(s, 'Test Stun Bolt', { targets: [[{ kind: 'player', id: 'p2' }]] }));
    s = advanceTo(s, 3, 'main1');
    s = toBlockers(s, [onBf(s, 'Test Plain Ogre')]);
    expect(blockCandidates(s)).toEqual([onBf(s, 'Test Plain Bear', 'p2')]);
  });
});

describe('CR 702.95b, 702.95e, 508.1c, 509.1b: "~ can\'t attack or block unless it\'s paired with a creature with soulbond." (Flowering Lumberknot)', () => {
  const KNOT = card('Test Lonely Oak', 'Creature — Treefolk', "Test Lonely Oak can't attack or block unless it's paired with a creature with soulbond.", '{0}', ['5', '5']);
  const BONDER = card('Test Bonder', 'Creature — Human', 'Soulbond', '{0}', ['1', '1']);
  const MUTE = card('Test Hush', 'Enchantment — Aura', 'Enchant creature\nEnchanted creature loses all abilities and has base power and toughness 1/1.');
  const defs = [KNOT, BONDER, MUTE, BEAR];
  /** Test setup: two creatures of p1 already paired (as the pair op leaves them, CR 702.95b). */
  const pairUp = (s: GameState, a: string, b: string): GameState => {
    const t = structuredClone(s);
    const x = t.objects[find(t, a, 'battlefield', 'p1')]!;
    const y = t.objects[find(t, b, 'battlefield', 'p1')]!;
    x.pairedWith = y.id; y.pairedWith = x.id; x.pairedBy = y.pairedBy = 'p1';
    return t;
  };
  const base = (extra: string[] = [], p2bf: string[] = []): GameState => scenario([], { defs, p1: { battlefield: ['Test Lonely Oak', 'Test Bonder', 'Test Plain Bear', ...extra] }, p2: { battlefield: p2bf } });
  it('is fully automated', () => expect(full(KNOT)).toBe(true));
  it('unpaired: it can\'t attack', () => {
    const s = toAttackers(base());
    expect(attackCandidates(s)).not.toContain(onBf(s, 'Test Lonely Oak'));
    expect(attackCandidates(s)).toContain(onBf(s, 'Test Plain Bear'));
  });
  it('paired with a creature with soulbond: it can attack', () => {
    const s = toAttackers(pairUp(base(), 'Test Lonely Oak', 'Test Bonder'));
    expect(attackCandidates(s)).toContain(onBf(s, 'Test Lonely Oak'));
  });
  it('negative: paired with a creature that has lost soulbond: it can\'t attack (the partner is judged as it is now)', () => {
    let s = scenario([], { defs, p1: { battlefield: ['Test Lonely Oak', 'Test Bonder', 'Test Plain Bear'], hand: ['Test Hush'] }, p2: {} });
    s = pairUp(s, 'Test Lonely Oak', 'Test Bonder');
    expect(attackCandidates(toAttackers(s))).toContain(onBf(s, 'Test Lonely Oak'));
    s = resolveAll(cast(s, 'Test Hush', { targets: [[obj(onBf(s, 'Test Bonder'))]] }));
    expect(s.objects[onBf(s, 'Test Lonely Oak')]!.pairedWith).toBe(onBf(s, 'Test Bonder')); // still paired (CR 702.95e names no loss of soulbond)
    s = toAttackers(s);
    expect(attackCandidates(s)).not.toContain(onBf(s, 'Test Lonely Oak'));
    expect(attackCandidates(s)).toContain(onBf(s, 'Test Bonder'));
  });
  it('negative: the soulbond creature is paired with another creature, not with it: it can\'t attack', () => {
    const s = toAttackers(pairUp(base(), 'Test Plain Bear', 'Test Bonder'));
    expect(attackCandidates(s)).not.toContain(onBf(s, 'Test Lonely Oak'));
  });
  it('blocking: unpaired it can\'t block, paired with a soulbond creature it can', () => {
    const go = (paired: boolean): GameState => {
      let s = base([], ['Test Plain Bear']);
      if (paired) s = pairUp(s, 'Test Lonely Oak', 'Test Bonder');
      s = advanceTo(s, 2, 'main1');
      return toBlockers(s, [onBf(s, 'Test Plain Bear', 'p2')], 'p1');
    };
    const no = go(false);
    expect(blockCandidates(no)).not.toContain(onBf(no, 'Test Lonely Oak'));
    const yes = go(true);
    expect(blockCandidates(yes)).toContain(onBf(yes, 'Test Lonely Oak'));
  });
});

describe('CR 614.1a, 614.10, 504.1: "If you would begin your draw step, you may skip that step instead. If you do, you gain 2 life." (Fasting)', () => {
  const FAST = card('Test Lean Days', 'Enchantment', 'If you would begin your draw step, you may skip that step instead. If you do, you gain 3 life.');
  /** Play from p1's turn 1 to p1's main phase of turn 3 (p1's second draw step: the first turn's draw is skipped by the rules); `yes` answers the optional skip. */
  const through = (yes: boolean, owner: 'p1' | 'p2' = 'p1'): { s: GameState; asked: number } => {
    let s = scenario([], { defs: [FAST], [owner]: { battlefield: ['Test Lean Days'] } });
    let asked = 0;
    for (let i = 0; i < 300 && !(s.turn.number === 3 && s.turn.step === 'main1'); i++) {
      const d = s.pending as { kind: string } | null;
      if (d?.kind === 'yesNo') { asked++; s = answer(s, { kind: 'yesNo', yes }); }
      else if (d?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (d?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else s = pass(s);
    }
    return { s, asked };
  };
  it('is fully automated', () => expect(full(FAST)).toBe(true));
  it('saying yes: the draw step is skipped (no card drawn) and you gain 3 life', () => {
    const base = through(false);
    const { s, asked } = through(true);
    expect(asked).toBe(1); // one question for the one draw step (turn 3; the first turn's draw step is skipped by the rules, CR 103.8a)
    expect(lifeOf(s, 'p1')).toBe(20 + 3 * asked);
    expect(zoneNames(s, 'hand', 'p1').length).toBe(zoneNames(base.s, 'hand', 'p1').length - asked);
  });
  it('saying no: the draw step happens (a card is drawn) and no life is gained', () => {
    const { s, asked } = through(false);
    expect(asked).toBe(1); // one question for the one draw step (turn 3; the first turn's draw step is skipped by the rules, CR 103.8a)
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it('negative: only your own draw step: an opponent\'s enchantment never asks about your draw step, and theirs is asked on their turn only', () => {
    const { s, asked } = through(true, 'p2');
    expect(asked).toBe(1); // p2's draw step of turn 2
    expect(lifeOf(s, 'p2')).toBe(23);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
});

describe('CR 602.5b, 509.1g, 509.1h: "Activate only if ~ blocked or was blocked by a blue creature this turn." (Sea Troll)', () => {
  const TROLL = card('Test Tide Troll', 'Creature — Troll', '{1}: You gain 4 life. Activate only if Test Tide Troll blocked or was blocked by a blue creature this turn.', '{0}', ['2', '4']);
  const BLUE = card('Test Blue Crab', 'Creature — Crab', '', '{0}', ['1', '3'], ['U']);
  const defs = [TROLL, BLUE, BEAR];
  it('is fully automated', () => expect(full(TROLL)).toBe(true));
  it('negative: no combat yet this turn: the ability can\'t be activated', () => {
    const s = scenario([], { defs, p1: { battlefield: ['Test Tide Troll', 'Plains'] }, p2: { battlefield: ['Test Blue Crab'] } });
    expect(acts(s, 'Test Tide Troll')).toEqual([]);
  });
  it('it was blocked by a blue creature: the ability can be activated for the rest of the turn', () => {
    let s = scenario([], { defs, p1: { battlefield: ['Test Tide Troll', 'Plains'] }, p2: { battlefield: ['Test Blue Crab'] } });
    s = toBlockers(s, [onBf(s, 'Test Tide Troll')]);
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: onBf(s, 'Test Blue Crab', 'p2'), attacker: onBf(s, 'Test Tide Troll') }] });
    for (let i = 0; i < 10 && !(s.pending?.kind === 'priority' && s.pending.player === 'p1'); i++) s = pass(s);
    expect(acts(s, 'Test Tide Troll').length).toBe(1);
    s = advanceTo(s, 1, 'main2');
    expect(acts(s, 'Test Tide Troll').length).toBe(1);
  });
  it('negative: it was blocked by a creature that is not blue: the ability can\'t be activated', () => {
    let s = scenario([], { defs, p1: { battlefield: ['Test Tide Troll', 'Plains'] }, p2: { battlefield: ['Test Plain Bear'] } });
    s = toBlockers(s, [onBf(s, 'Test Tide Troll')]);
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: onBf(s, 'Test Plain Bear', 'p2'), attacker: onBf(s, 'Test Tide Troll') }] });
    for (let i = 0; i < 10 && !(s.pending?.kind === 'priority' && s.pending.player === 'p1'); i++) s = pass(s);
    expect(acts(s, 'Test Tide Troll')).toEqual([]);
  });
  it('it blocked a blue creature: its controller can activate it; negative: a blue creature attacked but was not blocked by it', () => {
    const go = (block: boolean): GameState => {
      let s = scenario([], { defs, p1: { battlefield: ['Test Blue Crab'] }, p2: { battlefield: ['Test Tide Troll', 'Plains'] } });
      s = toBlockers(s, [onBf(s, 'Test Blue Crab')]);
      s = answer(s, { kind: 'declareBlockers', blocks: block ? [{ blocker: onBf(s, 'Test Tide Troll', 'p2'), attacker: onBf(s, 'Test Blue Crab') }] : [] });
      for (let i = 0; i < 10 && !(s.pending?.kind === 'priority' && s.pending.player === 'p2'); i++) s = pass(s);
      return s;
    };
    expect(acts(go(true), 'Test Tide Troll', 'p2').length).toBe(1);
    expect(acts(go(false), 'Test Tide Troll', 'p2')).toEqual([]);
  });
  it('negative: the next turn it is no longer true', () => {
    let s = scenario([], { defs, p1: { battlefield: ['Test Tide Troll', 'Plains'] }, p2: { battlefield: ['Test Blue Crab'] } });
    s = toBlockers(s, [onBf(s, 'Test Tide Troll')]);
    s = answer(s, { kind: 'declareBlockers', blocks: [{ blocker: onBf(s, 'Test Blue Crab', 'p2'), attacker: onBf(s, 'Test Tide Troll') }] });
    s = advanceTo(s, 3, 'main1');
    expect(acts(s, 'Test Tide Troll')).toEqual([]);
  });
});

describe('CR 402.3, 701.9a, 608.2h, 107.3: "Look at target opponent\'s hand and choose up to X cards from it, where X is the number of verse counters on ~. That player discards those cards." (Discordant Dirge)', () => {
  const DIRGE = card('Test Sad Song', 'Enchantment', "{1}, Sacrifice Test Sad Song: Look at target opponent's hand and choose up to X cards from it, where X is the number of charge counters on Test Sad Song. That player discards those cards.");
  const defs = [DIRGE];
  const start = (counters: number): GameState => scenario(BASICS, { defs, p1: { battlefield: [{ name: 'Test Sad Song', counters: { charge: counters } }, 'Plains'] }, p2: { hand: ['Island', 'Swamp', 'Mountain'] } });
  const activate = (s: GameState): GameState => { const id = onBf(s, 'Test Sad Song'); return act(s, { type: 'activate', player: 'p1', source: id, ability: activatedAbilities(s, s.objects[id]!)[0]!.key }); };
  const hand = (s: GameState, name: string): ObjectId => find(s, name, 'hand', 'p2');
  it('is fully automated', () => expect(full(DIRGE)).toBe(true));
  it('two counters: X is 2 although the enchantment was sacrificed as a cost (as it last existed): up to two cards are chosen, the opponent discards them', () => {
    const s0 = start(2);
    let s = drive(activate(s0), { targets: [[{ kind: 'player', id: 'p2' }]] });
    s = resolveAll(s, { objects: [[hand(s0, 'Island'), hand(s0, 'Mountain')]] });
    expect(zoneNames(s, 'hand', 'p2')).toEqual(['Swamp']);
    expect(zoneNames(s, 'graveyard', 'p2').sort()).toEqual(['Island', 'Mountain']);
  });
  it('"up to": fewer cards than X may be chosen (one of two)', () => {
    const s0 = start(2);
    let s = drive(activate(s0), { targets: [[{ kind: 'player', id: 'p2' }]] });
    s = resolveAll(s, { objects: [[hand(s0, 'Swamp')]] });
    expect(zoneNames(s, 'hand', 'p2').sort()).toEqual(['Island', 'Mountain']);
  });
  it('negative: more cards than X can\'t be chosen (three with two counters)', () => {
    const s0 = start(2);
    const s = drive(activate(s0), { targets: [[{ kind: 'player', id: 'p2' }]] });
    expect(() => resolveAll(s, { objects: [[hand(s0, 'Island'), hand(s0, 'Mountain'), hand(s0, 'Swamp')]] })).toThrow();
  });
  it('negative: no counters: X is 0, nothing is chosen or discarded', () => {
    const s0 = start(0);
    let s = drive(activate(s0), { targets: [[{ kind: 'player', id: 'p2' }]] });
    s = resolveAll(s);
    expect(zoneNames(s, 'hand', 'p2').length).toBe(3);
  });
});
