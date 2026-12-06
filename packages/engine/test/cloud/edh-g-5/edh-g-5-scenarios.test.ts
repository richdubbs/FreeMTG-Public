/**
 * Commander group B/D, worker edh-g-5: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (wordings invented,
 * design 6.10), 4-player games, each with its negative cases. CR cites (from memory, listed as unverified in the record): 601.2c, 601.2f, 118.7, 109.4, 404.1, 602.2b, 106.1,
 * 614.15, 608.2c, 707.2, 111.1.
 */
import { describe, expect, it } from 'vitest';
import { legalActions, type GameState, type ObjectId } from '../../../src/index';
import { act, find, mpScenario } from '../../m12/rules/helpers';
import { card, full, pt, resolveAll, settle } from '../cmd3/helpers';
import { declareAttackers, toDeclareAttackers } from '../../m4/helpers';

const defOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const onField = (s: GameState, name: string, controller?: string): ObjectId | undefined => s.zones.battlefield.find((id) => defOf(s, id) === name && (controller === undefined || s.objects[id]!.controller === controller));
const fieldOf = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((id) => defOf(s, id) === name);
const target = (id: ObjectId) => ({ targets: [{ kind: 'object', id }] }) as never;
const activations = (s: GameState, player: string, source: ObjectId) => legalActions(s, player).filter((a) => a.kind === 'activate' && (a as { object?: ObjectId }).object === source);
/** Cast the card at the creature and resolve it: true when the cast went through (a payment the mana cannot make is rejected, CR 601.2h). */
const castWorks = (s0: GameState, name: string, at: ObjectId): { ok: boolean; s: GameState } => {
  try { return { ok: true, s: resolveAll(settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, name, 'hand', 'p1') } as never), target(at))) }; } catch { return { ok: false, s: s0 }; }
};
const fill = (n: number): string[] => Array(n).fill('Plains') as string[];

describe('CR 601.2c, 601.2f, 118.7, 109.4, 404.1: "This spell costs {3} less to cast if it targets a creature whose controller has eight or more cards in their graveyard." (Lullmage\'s Domination)', () => {
  const PERSUADE = card('Test Persuasion', 'Sorcery', 'This spell costs {3} less to cast if it targets a creature whose controller has eight or more cards in their graveyard.\nGain control of target creature.', undefined, '{3}{U}{U}');
  const GRUNT = card('Test Grunt', 'Creature — Goblin', '', ['2', '2']);
  const start = (gyP2: number, gyP1 = 0): GameState => mpScenario({ cards: ['Island'], defs: [PERSUADE, GRUNT], zones: { p1: { battlefield: ['Island', 'Island'], hand: ['Test Persuasion'], graveyard: fill(gyP1) }, p2: { battlefield: ['Test Grunt'], graveyard: fill(gyP2) } } });
  it('is full', () => expect(full(PERSUADE)).toBe(true));
  it('the target\'s controller has eight cards in their graveyard: the spell costs {U}{U} and takes the creature', () => {
    const s0 = start(8);
    const r = castWorks(s0, 'Test Persuasion', onField(s0, 'Test Grunt')!);
    expect(r.ok).toBe(true);
    expect(r.s.objects[onField(r.s, 'Test Grunt')!]!.controller).toBe('p1');
  });
  it('negative: seven cards are not enough, the spell stays at {3}{U}{U} and two Islands cannot pay it', () => {
    const s0 = start(7);
    expect(castWorks(s0, 'Test Persuasion', onField(s0, 'Test Grunt')!).ok).toBe(false);
  });
  it('negative: the CASTER\'s own graveyard does not count, only the target\'s controller\'s', () => {
    const s0 = start(0, 9);
    expect(castWorks(s0, 'Test Persuasion', onField(s0, 'Test Grunt')!).ok).toBe(false);
  });
  it('the reduction is read from the target\'s controller as the spell is cast: a creature p3 controls with a full graveyard counts even when p2 has none', () => {
    const s0 = mpScenario({ cards: ['Island'], defs: [PERSUADE, GRUNT], zones: { p1: { battlefield: ['Island', 'Island'], hand: ['Test Persuasion'] }, p2: { graveyard: fill(0) }, p3: { battlefield: ['Test Grunt'], graveyard: fill(8) } } });
    const r = castWorks(s0, 'Test Persuasion', onField(s0, 'Test Grunt')!);
    expect(r.ok).toBe(true);
    expect(r.s.objects[onField(r.s, 'Test Grunt')!]!.controller).toBe('p1');
  });
});

describe('CR 602.2b, 106.1, 614.15: "{3}: ~ gets +1/+1 until end of turn. If exactly three colors of mana were spent to activate this ability, put a +1/+1 counter on it instead." (Paragon of Modernity)', () => {
  const PARAGON = card('Test Paragon', 'Artifact Creature — Angel Warrior', 'Flying\n{3}: Test Paragon gets +1/+1 until end of turn. If exactly three colors of mana were spent to activate this ability, put a +1/+1 counter on it instead.', ['3', '3']);
  const WASTE = card('Test Waste', 'Land', '{T}: Add {C}.');
  const start = (lands: string[]): GameState => mpScenario({ cards: ['Plains', 'Island', 'Mountain', 'Forest'], defs: [PARAGON, WASTE], zones: { p1: { battlefield: ['Test Paragon', ...lands] } } });
  const activate = (s0: GameState): GameState => {
    const a = activations(s0, 'p1', onField(s0, 'Test Paragon')!);
    expect(a.length).toBe(1);
    return resolveAll(act(s0, a[0]!.action as never));
  };
  const power = (s: GameState): number => { const o = s.objects[onField(s, 'Test Paragon')!]!; return o.counters['+1/+1'] ?? 0; };
  it('is full', () => expect(full(PARAGON)).toBe(true));
  it('three different colors spent: a +1/+1 counter instead of the pump', () => {
    const s1 = activate(start(['Plains', 'Island', 'Mountain']));
    expect(power(s1)).toBe(1);
  });
  it('negative: two colors spent (Plains, Plains, Island) only pumps until end of turn', () => {
    const s1 = activate(start(['Plains', 'Plains', 'Island']));
    expect(power(s1)).toBe(0);
  });
  it('negative: colorless mana is no color (Scryfall ruling 2022-04-29): Plains, Island and a colorless land are two colors', () => {
    const s1 = activate(start(['Plains', 'Island', 'Test Waste']));
    expect(power(s1)).toBe(0);
  });
  it('negative: one color spent only pumps until end of turn', () => {
    const s1 = activate(start(['Forest', 'Forest', 'Forest']));
    expect(power(s1)).toBe(0);
  });
});

describe('CR 111.1, 111.2, 608.2h: "Target opponent creates X Treasure tokens, where X is the number of Treasure tokens you created this turn."', () => {
  const MINT = card('Test Mint', 'Artifact', '{0}: Create a Treasure token.\n{0}: Create a Food token.');
  const VAULT = card('Test Vault', 'Artifact', '{0}: Target opponent creates X Treasure tokens, where X is the number of Treasure tokens you created this turn.');
  const start = (): GameState => mpScenario({ defs: [MINT, VAULT], zones: { p1: { battlefield: ['Test Mint', 'Test Vault'] } } });
  const nth = (s: GameState, source: ObjectId, i: number): GameState => resolveAll(act(s, activations(s, 'p1', source)[i]!.action as never));
  const treasures = (s: GameState, p: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p && defOf(s, id) === 'Treasure Token').length;
  it('is full', () => { expect(full(MINT)).toBe(true); expect(full(VAULT)).toBe(true); });
  it('two Treasures created this turn: the opponent creates two', () => {
    let s = start();
    const mint = onField(s, 'Test Mint')!;
    s = nth(s, mint, 0);
    s = nth(s, mint, 0);
    const vault = onField(s, 'Test Vault')!;
    const a = activations(s, 'p1', vault)[0]!;
    s = resolveAll(settle(act(s, a.action as never), { targets: [{ kind: 'player', id: 'p2' }] } as never), { targets: [{ kind: 'player', id: 'p2' }] } as never);
    expect(treasures(s, 'p2')).toBe(2);
  });
  it('negative: Food tokens are not Treasure tokens, so none are counted', () => {
    let s = start();
    const mint = onField(s, 'Test Mint')!;
    s = nth(s, mint, 1);
    const vault = onField(s, 'Test Vault')!;
    const a = activations(s, 'p1', vault)[0]!;
    s = resolveAll(settle(act(s, a.action as never), { targets: [{ kind: 'player', id: 'p2' }] } as never), { targets: [{ kind: 'player', id: 'p2' }] } as never);
    expect(treasures(s, 'p2')).toBe(0);
  });
});

describe('CR 614.15, 608.2c, 707.2, 111.2: "Create a token that\'s a copy of target permanent. If {R}{G} was spent to cast this spell, instead create a token that\'s a copy of that permanent, except the token has ..." (Mythos of Illuna)', () => {
  const MYTHOS = card('Test Mythos', 'Sorcery', 'Create a token that\'s a copy of target permanent. If {R}{G} was spent to cast this spell, instead create a token that\'s a copy of that permanent, except the token has "When this token enters, if it\'s a creature, it fights up to one target creature you don\'t control."', undefined, '{2}');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const start = (lands: string[]): GameState => mpScenario({ cards: ['Mountain', 'Forest'], defs: [MYTHOS, BEAR], zones: { p1: { battlefield: lands, hand: ['Test Mythos'] }, p2: { battlefield: ['Test Bear'] } } });
  const play = (s0: GameState): GameState => {
    const bear = onField(s0, 'Test Bear', 'p2')!;
    return resolveAll(settle(act(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Mythos', 'hand', 'p1') } as never), target(bear)), { targets: [{ kind: 'object', id: bear }] });
  };
  it('is full', () => expect(full(MYTHOS)).toBe(true));
  it('red and green mana spent: the copy has the fight ability and fights the creature it copied (both 2/2 die)', () => {
    const s1 = play(start(['Mountain', 'Forest']));
    expect(fieldOf(s1, 'Test Bear')).toHaveLength(0);
  });
  it('negative: red alone spent: a plain copy, no fight', () => {
    const s1 = play(start(['Mountain', 'Mountain']));
    expect(fieldOf(s1, 'Test Bear')).toHaveLength(2);
    expect(onField(s1, 'Test Bear', 'p1')).toBeDefined();
    expect(onField(s1, 'Test Bear', 'p2')).toBeDefined();
  });
});


describe('CR 604.3, 613.4b, 506.4: "As long as ~ isn\'t attacking, its power and toughness are each equal to the number of Forests you control. As long as ~ is attacking, ... Forests defending player controls." (Gaea\'s Liege)', () => {
  const LIEGE = card('Test Liege', 'Creature — Avatar', "As long as Test Liege isn't attacking, its power and toughness are each equal to the number of Forests you control.\nAs long as Test Liege is attacking, its power and toughness are each equal to the number of Forests defending player controls.", ['0', '0']);
  const start = (): GameState => mpScenario({ cards: ['Forest', 'Island'], defs: [LIEGE], zones: { p1: { battlefield: ['Test Liege', 'Forest', 'Forest', 'Forest'] }, p2: { battlefield: ['Forest', 'Island'] }, p3: { battlefield: ['Forest', 'Forest', 'Island'] }, p4: { battlefield: ['Island'] } } });
  it('is full', () => expect(full(LIEGE)).toBe(true));
  it('not attacking: the Forests you control (3/3)', () => {
    const s = start();
    expect(pt(s, onField(s, 'Test Liege')!)).toBe('3/3');
  });
  it('still 3/3 while attackers are being declared (Scryfall ruling 2004-10-04), then the defending player\'s Forests', () => {
    const s = start();
    const id = onField(s, 'Test Liege')!;
    const t = toDeclareAttackers(s);
    expect(pt(t, id)).toBe('3/3');
    expect(pt(declareAttackers(t, [[id, 'p2']]), id)).toBe('1/1');
    expect(pt(declareAttackers(t, [[id, 'p3']]), id)).toBe('2/2');
  });
  it('negative: your own Forests do not count while attacking, and a defender with none makes it a 0/0 that dies', () => {
    const s = start();
    const id = onField(s, 'Test Liege')!;
    const a = declareAttackers(toDeclareAttackers(s), [[id, 'p4']]);
    expect(onField(a, 'Test Liege')).toBeUndefined();
  });
});
