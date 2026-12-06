/**
 * edh-h-27 (Commander group F, round edh-h-27): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names,
 * design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites are from memory: unverified.
 *
 *   CR 701.17a, 202.3, 608.2c   "Choose a card name, then target player mills a card. If a card with the chosen name was milled this way, you gain life equal to its mana value." (Lammastide Weave)
 *   CR 615.12, 614.9, 701.19c   "Target creature can't be regenerated this turn. Damage that would be dealt to that creature this turn can't be prevented or dealt instead to
 *                                another permanent or player. When the creature dies this turn, exile the creature." (Whippoorwill)
 *   CR 608.2d, 701.20a, 701.24a "Choose a nonland card name and a number greater than 0. Target player reveals their library. If that library contains exactly the chosen number of
 *                                cards with the chosen name, ~ deals 8 damage to that player. Then that player shuffles." (Mindblaze)
 *   CR 502.3, 122.1, 701.21a    "Enchanted creature doesn't untap during your untap step if ~ has a pupa counter on it." / "At the beginning of your upkeep, remove a pupa counter
 *                                from ~. If you can't, sacrifice it, put a +1/+1 counter on enchanted creature, and that creature gains flying." (Cocoon)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId, PlayerId, TargetChoice } from '../../../src/index';
import { act, advanceTo, answer, find, legal, life, pass, scenario } from '../../m3/scenario';
import { card, counters, full, pt } from '../cmd3/helpers';
import { getChars } from '../../../src/index';

type Pending = NonNullable<GameState['pending']>;
const defOf = (s: GameState, id: ObjectId): string => s.objects[id]!.defId;
const field = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => defOf(s, id)).filter((n) => n !== 'Plains').sort();
const yard = (s: GameState, p: string): string[] => s.zones.graveyard[p]!.map((id) => defOf(s, id)).sort();
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => defOf(s, id)).sort();
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id }) as TargetChoice;
const player = (id: PlayerId): TargetChoice => ({ kind: 'player', id }) as TargetChoice;
const LOG = process.env['EDHH27_LOG'] === '1';
/** Runs the game until the stack is empty and a player has priority. `on` answers a decision or returns undefined for the default (pass, pay automatically, say no, the fewest objects). */
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (LOG && p.kind !== 'priority') console.log(JSON.stringify(p).slice(0, 700));
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const castIt = (s: GameState, name: string, pl: PlayerId = 'p1'): GameState => act(s, { type: 'cast', player: pl, card: find(s, name, 'hand', pl) });
const activate = (s: GameState, label: string, pl: PlayerId = 'p1'): GameState => act(s, legal(s, pl, 'activate').find((a) => a.label.includes(label))!.action);

const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}{G}');
const OGRE = card('Test Ogre', 'Creature — Ogre', '', ['4', '4'], '{3}{R}');
const GIANT = card('Test Giant', 'Creature — Giant', '', ['6', '6'], '{4}{R}{R}');
const BOLT = card('Test Bolt', 'Instant', 'Test Bolt deals 3 damage to target creature.');

const aim = (t: TargetChoice) => (p: Pending): DecisionAnswer | undefined => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [t] } : undefined);

describe('CR 701.17a, 202.3, 608.2c: "Choose a card name, then target player mills a card. If a card with the chosen name was milled this way, you gain life equal to its mana value. / Draw a card." (Lammastide Weave)', () => {
  const WEAVE = card('Test Weave', 'Instant', 'Choose a card name, then target player mills a card. If a card with the chosen name was milled this way, you gain life equal to its mana value.\nDraw a card.');
  const run = (name: string, target: PlayerId, top = 'Test Giant'): GameState => {
    const s0 = scenario([], { defs: [WEAVE, GIANT, BEAR], p1: { hand: ['Test Weave'], library: [top] }, p2: { library: [top] } });
    return drive(castIt(s0, 'Test Weave'), (p) => (p.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [player(target)] } : p.kind === 'chooseName' ? { kind: 'chooseName', name } : undefined));
  };
  it('is full', () => expect(full(WEAVE)).toBe(true));
  it('the named card is milled: you gain its mana value (6), and draw a card', () => {
    const s = run('Test Giant', 'p2');
    expect(yard(s, 'p2')).toEqual(['Test Giant']);
    expect(life(s, 'p1')).toBe(26);
    expect(life(s, 'p2')).toBe(20);
    expect(s.zones.hand['p1']!.length).toBe(1);
  });
  it('another name: no life, the card is still milled and you still draw; targeting yourself mills your own card', () => {
    const miss = run('Test Bear', 'p2');
    expect(yard(miss, 'p2')).toEqual(['Test Giant']);
    expect(life(miss, 'p1')).toBe(20);
    expect(miss.zones.hand['p1']!.length).toBe(1);
    const self = run('Test Giant', 'p1');
    expect(yard(self, 'p1')).toEqual(['Test Giant', 'Test Weave']);
    expect(life(self, 'p1')).toBe(26);
  });
  it('a land named and milled gains 0 life (mana value 0)', () => {
    const s = run('Plains', 'p2', 'Plains');
    expect(yard(s, 'p2')).toEqual(['Plains']);
    expect(life(s, 'p1')).toBe(20);
  });
});

describe('CR 615.12, 614.9, 701.19c, 603.7: "{T}: Target creature can\'t be regenerated this turn. Damage that would be dealt to that creature this turn can\'t be prevented or dealt instead to another permanent or player. When the creature dies this turn, exile the creature." (Whippoorwill)', () => {
  const BIRD = card('Test Whip', 'Creature — Bird', "{T}: Target creature can't be regenerated this turn. Damage that would be dealt to that creature this turn can't be prevented or dealt instead to another permanent or player. When the creature dies this turn, exile the creature.", ['1', '1']);
  const SHIELD = card('Test Shield', 'Instant', 'Prevent all damage that would be dealt to target creature this turn.');
  const DIVERT = card('Test Divert', 'Instant', 'All damage that would be dealt to target creature this turn is dealt to you instead.');
  const MEND = card('Test Mend', 'Instant', 'Regenerate target creature.');
  const DOOM = card('Test Doom', 'Instant', 'Destroy target creature.');
  /** Bob protects his Ogre with `guard`; Alice (with or without the Bird's ability on the Ogre) then answers with `kill`. */
  const run = (guard: string, kill: 'Test Bolt' | 'Test Doom', bird: boolean, bolts = 2): { s: GameState; ogre: ObjectId } => {
    const s0 = scenario([], { defs: [BIRD, SHIELD, DIVERT, MEND, DOOM, BOLT, OGRE], p1: { hand: ['Test Bolt', 'Test Bolt', 'Test Doom'], battlefield: [{ name: 'Test Whip', since: 0 }] }, p2: { hand: [guard], battlefield: ['Test Ogre'] } });
    const ogre = find(s0, 'Test Ogre', 'battlefield', 'p2');
    let s = bird ? drive(activate(s0, 'Test Whip'), aim(obj(ogre))) : s0;
    s = pass(s);
    s = drive(castIt(s, guard, 'p2'), aim(obj(ogre)));
    expect(s.pending?.player).toBe('p1');
    for (let i = 0; i < (kill === 'Test Bolt' ? bolts : 1); i++) s = drive(castIt(s, kill), aim(obj(ogre)));
    return { s, ogre };
  };
  it('is full', () => expect(full(BIRD)).toBe(true));
  it('prevention: without the ability a shield prevents the damage; with it the damage is dealt, and the creature that dies is exiled', () => {
    const plain = run('Test Shield', 'Test Bolt', false);
    expect(plain.s.objects[plain.ogre]!.damage).toBe(0);
    expect(field(plain.s, 'p2')).toEqual(['Test Ogre']);
    const hit = run('Test Shield', 'Test Bolt', true);
    expect(field(hit.s, 'p2')).toEqual([]);
    expect(exiled(hit.s)).toEqual(['Test Ogre']);
    expect(yard(hit.s, 'p2')).toEqual(['Test Shield']);
  });
  it('redirection: without the ability the damage is dealt to Bob instead; with it the creature takes it', () => {
    const plain = run('Test Divert', 'Test Bolt', false, 1);
    expect(plain.s.objects[plain.ogre]!.damage).toBe(0);
    expect(life(plain.s, 'p2')).toBe(17);
    const hit = run('Test Divert', 'Test Bolt', true, 1);
    expect(hit.s.objects[hit.ogre]!.damage).toBe(3);
    expect(life(hit.s, 'p2')).toBe(20);
  });
  it('regeneration: without the ability a regeneration shield saves it from destruction; with it the creature is destroyed and exiled', () => {
    const plain = run('Test Mend', 'Test Doom', false);
    expect(field(plain.s, 'p2')).toEqual(['Test Ogre']);
    const hit = run('Test Mend', 'Test Doom', true);
    expect(field(hit.s, 'p2')).toEqual([]);
    expect(exiled(hit.s)).toEqual(['Test Ogre']);
  });
  it('only this turn and only that creature: on the next turn a shield works again and a creature that dies goes to the graveyard; another creature is shielded as usual', () => {
    const s0 = scenario([], { defs: [BIRD, SHIELD, BOLT, OGRE, BEAR], p1: { hand: ['Test Bolt', 'Test Bolt'], battlefield: [{ name: 'Test Whip', since: 0 }] }, p2: { hand: ['Test Shield', 'Test Bolt'], battlefield: ['Test Ogre', 'Test Bear'] } });
    const ogre = find(s0, 'Test Ogre', 'battlefield', 'p2');
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    let s = drive(activate(s0, 'Test Whip'), aim(obj(ogre)));
    s = pass(s);
    s = drive(castIt(s, 'Test Shield', 'p2'), aim(obj(bear)));
    s = drive(castIt(s, 'Test Bolt'), aim(obj(bear)));
    expect(field(s, 'p2')).toEqual(['Test Bear', 'Test Ogre']); // the Bear's damage was prevented
    s = advanceTo(s, 2, 'main1');
    s = drive(castIt(s, 'Test Bolt', 'p2'), aim(obj(bear)));
    expect(yard(s, 'p2')).toContain('Test Bear'); // the Bear was never under the ability
    s = pass(s);
    s = drive(castIt(s, 'Test Bolt'), aim(obj(ogre)));
    expect(s.objects[ogre]!.damage).toBe(3);
    expect(exiled(s)).toEqual([]);
  });
});

describe('CR 608.2d, 201.3, 701.20a, 120.3, 701.24a: "Choose a nonland card name and a number greater than 0. Target player reveals their library. If that library contains exactly the chosen number of cards with the chosen name, ~ deals 8 damage to that player. Then that player shuffles." (Mindblaze)', () => {
  const BLAZE = card('Test Blaze', 'Sorcery', 'Choose a nonland card name and a number greater than 0. Target player reveals their library. If that library contains exactly the chosen number of cards with the chosen name, Test Blaze deals 8 damage to that player. Then that player shuffles.');
  const run = (name: string, n: number): { s: GameState; kinds: string[]; min?: number } => {
    const s0 = scenario([], { defs: [BLAZE, BEAR, OGRE], p1: { hand: ['Test Blaze'] }, p2: { library: ['Test Bear', 'Test Ogre', 'Test Bear'], hand: ['Test Bear'], graveyard: ['Test Bear'] } });
    const kinds: string[] = [];
    let min: number | undefined;
    const s = drive(castIt(s0, 'Test Blaze'), (p) => {
      kinds.push(p.kind);
      if (p.kind === 'chooseTargets') return { kind: 'chooseTargets', targets: [player('p2')] };
      if (p.kind === 'chooseName') return { kind: 'chooseName', name };
      if (p.kind === 'chooseNumber') { min = p.min; return { kind: 'chooseNumber', n }; }
      return undefined;
    });
    return { s, kinds, ...(min !== undefined ? { min } : {}) };
  };
  it('is full', () => expect(full(BLAZE)).toBe(true));
  it('exactly two Bears in the library (the ones in hand and graveyard are not counted): 8 damage; the number is at least 1; the library is shuffled', () => {
    const { s, kinds, min } = run('Test Bear', 2);
    expect(life(s, 'p2')).toBe(12);
    expect(min).toBe(1);
    expect(kinds).toEqual(['chooseTargets', 'chooseName', 'chooseNumber']);
    expect(s.log.some((l) => /shuffle/i.test(l.text))).toBe(true);
    expect(s.zones.library['p2']!.filter((id) => defOf(s, id) === 'Test Bear').length).toBe(2);
  });
  it('a wrong number (1 or 3) or a name with another count deals nothing, and the library is still shuffled', () => {
    for (const [name, n] of [['Test Bear', 1], ['Test Bear', 3], ['Test Ogre', 2]] as const) {
      const { s } = run(name, n);
      expect(life(s, 'p2'), `${name} ${n}`).toBe(20);
      expect(s.log.some((l) => /shuffle/i.test(l.text))).toBe(true);
    }
    expect(life(run('Test Ogre', 1).s, 'p2')).toBe(12);
  });
});

describe('CR 502.3, 122.1, 701.21a, 611.2a: Cocoon', () => {
  const COCOON = card('Test Cocoon', 'Enchantment — Aura', "Enchant creature you control\nWhen Test Cocoon enters, tap enchanted creature and put three pupa counters on Test Cocoon.\nEnchanted creature doesn't untap during your untap step if Test Cocoon has a pupa counter on it.\nAt the beginning of your upkeep, remove a pupa counter from Test Cocoon. If you can't, sacrifice it, put a +1/+1 counter on enchanted creature, and that creature gains flying.");
  const start = (): { s: GameState; bear: ObjectId } => {
    const s0 = scenario([], { defs: [COCOON, BEAR], p1: { hand: ['Test Cocoon'], battlefield: ['Test Bear'] } });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    return { s: drive(castIt(s0, 'Test Cocoon'), aim(obj(bear))), bear };
  };
  const at = (s: GameState, turn: number): GameState => drive(advanceTo(s, turn, 'main1'));
  it('is full', () => expect(full(COCOON)).toBe(true));
  it('entering taps the creature and puts three pupa counters on the Aura; each of your upkeeps removes one, and the creature stays tapped while a counter is left', () => {
    const { s, bear } = start();
    const aura = find(s, 'Test Cocoon', 'battlefield', 'p1');
    expect(s.objects[bear]!.tapped).toBe(true);
    expect(counters(s, aura, 'pupa')).toBe(3);
    const t2 = at(s, 2);
    expect(counters(t2, aura, 'pupa')).toBe(3); // Bob's upkeep removes nothing
    const t3 = at(t2, 3);
    expect([counters(t3, aura, 'pupa'), t3.objects[bear]!.tapped]).toEqual([2, true]);
    const t5 = at(t3, 5);
    expect([counters(t5, aura, 'pupa'), t5.objects[bear]!.tapped]).toEqual([1, true]);
    const t7 = at(t5, 7);
    expect([counters(t7, aura, 'pupa'), t7.objects[bear]!.tapped]).toEqual([0, true]); // it had a counter during that untap step
    expect(field(t7, 'p1')).toEqual(['Test Bear', 'Test Cocoon']);
  });
  it('with no counter left the creature untaps, and at that upkeep the Aura is sacrificed, the creature gets a +1/+1 counter and gains flying for good', () => {
    const { s, bear } = start();
    const t9 = at(s, 9);
    expect(field(t9, 'p1')).toEqual(['Test Bear']);
    expect(yard(t9, 'p1')).toEqual(['Test Cocoon']);
    expect(t9.objects[bear]!.tapped).toBe(false);
    expect(counters(t9, bear, '+1/+1')).toBe(1);
    expect(pt(t9, bear)).toBe('3/3');
    expect(getChars(t9, bear)!.keywords.some((k) => k.keyword === 'flying')).toBe(true);
    const t11 = at(t9, 11);
    expect(getChars(t11, bear)!.keywords.some((k) => k.keyword === 'flying')).toBe(true);
    expect(counters(t11, bear, '+1/+1')).toBe(1);
  });
});

describe('CR 111.4, 603.7, 603.10a: "When ~ enters, create Stangg Twin, a legendary 3/4 red and green Human Warrior creature token. Exile that token when ~ leaves the battlefield. Sacrifice ~ when that token leaves the battlefield." (Stangg)', () => {
  const TWIN = card('Test Stangg', 'Legendary Creature — Human Warrior', 'When Test Stangg enters, create Test Stangg Twin, a legendary 3/4 red and green Human Warrior creature token. Exile that token when Test Stangg leaves the battlefield. Sacrifice Test Stangg when that token leaves the battlefield.', ['3', '4']);
  const DOOM = card('Test Doom', 'Instant', 'Destroy target creature.');
  const start = (): { s: GameState; stangg: ObjectId; token: ObjectId } => {
    const s0 = scenario([], { defs: [TWIN, DOOM, BEAR], p1: { hand: ['Test Stangg', 'Test Doom', 'Test Doom'], battlefield: ['Test Bear'] } });
    const s = drive(castIt(s0, 'Test Stangg'));
    const stangg = find(s, 'Test Stangg', 'battlefield', 'p1');
    const token = s.zones.battlefield.find((id) => s.objects[id]!.kind === 'token')!;
    return { s, stangg, token };
  };
  it('is full', () => expect(full(TWIN)).toBe(true));
  it('the token is a legendary 3/4 red and green Human Warrior named after the card; both stay while neither leaves, also over the turns', () => {
    const { s, token } = start();
    const c = getChars(s, token)!;
    expect(c.name).toBe('Test Stangg Twin');
    expect([Number(c.power), Number(c.toughness), [...c.colors].sort().join(''), c.supertypes.includes('Legendary'), c.subtypes.join(' ')]).toEqual([3, 4, 'GR', true, 'Human Warrior']);
    const later = drive(advanceTo(s, 3, 'main1'));
    expect(field(later, 'p1').length).toBe(3);
  });
  it('the card leaves the battlefield: the token is exiled (it ceases to exist)', () => {
    const { s, stangg, token } = start();
    const after = drive(castIt(s, 'Test Doom'), aim(obj(stangg)));
    expect(field(after, 'p1')).toEqual(['Test Bear']);
    expect(after.zones.battlefield.includes(token)).toBe(false);
    expect(yard(after, 'p1')).toEqual(['Test Doom', 'Test Stangg']);
  });
  it('the token leaves the battlefield: the card is sacrificed; destroying another creature does nothing to either', () => {
    const { s, token } = start();
    const bear = find(s, 'Test Bear', 'battlefield', 'p1');
    const other = drive(castIt(s, 'Test Doom'), aim(obj(bear)));
    expect(field(other, 'p1').length).toBe(2);
    const after = drive(castIt(other, 'Test Doom'), aim(obj(token)));
    expect(field(after, 'p1')).toEqual([]);
    expect(yard(after, 'p1')).toEqual(['Test Bear', 'Test Doom', 'Test Doom', 'Test Stangg']);
  });
});
