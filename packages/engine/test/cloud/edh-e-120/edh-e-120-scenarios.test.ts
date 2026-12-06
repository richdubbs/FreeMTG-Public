/**
 * Commander group E, round edh-e-120: the round's readings played through the engine with synthetic cards (invented names), compiled by the game's default compiler.
 * Rules text: Comprehensive Rules of 2026-09-25 (media.wizards.com), each cite below checked against it unless listed as unverified in the record.
 *
 *   CR 607.2a, 208.1, 613.4c         "This creature gets +X/+Y, where X is the exiled creature card's power and Y is its toughness." (Phyrexian Ingester)
 *   CR 603.8, 701.13a, 400.7j, 608.2h "When this creature's power is 7 or greater, sacrifice it. Exile the top card of your library: Put X +1/+1 counters on this creature, where X is the exiled card's mana value." (Phyrexian Devourer)
 *   CR 601.2b, 118.3, 608.2h         "As an additional cost to cast this spell, tap an untapped creature you control. Exile target tapped creature. Put a +1/+1 counter on the creature tapped to pay this spell's additional cost." (Swallow Whole)
 *   CR 122.1, 122.6, 611.2b, 614.17  "It can't have counters put on it for as long as this creature remains on the battlefield." (Suncleanser)
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, findAll, legal, pass, scenario } from '../../m3/scenario';

export function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; colors?: string[] } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as OracleCard);
}
const full = (d: CardDef): boolean => d.automation.level === 'full';
const counters = (s: GameState, id: ObjectId, kind = '+1/+1'): number => s.objects[id]?.counters[kind] ?? 0;
const onField = (s: GameState, name: string, p?: PlayerId): ObjectId[] => findAll(s, name, 'battlefield', p);

interface Driver { yes?: boolean; pick?: (options: ObjectId[], s: GameState, who: PlayerId) => ObjectId[]; targets?: (ObjectId | PlayerId)[][]; modes?: number[] }
/** Answer every decision: yes/no by `yes`, objects by `pick` (default: the first allowed), targets in order from `targets`, mana automatically. */
function drive(s0: GameState, o: Driver = {}): GameState {
  let s = s0;
  const tq = [...(o.targets ?? [])];
  for (let guard = 0; guard < 80 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: o.yes ?? true });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: o.pick ? o.pick(p.options, s, p.player) : p.options.slice(0, Math.max(p.min, 1)) });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: (tq.shift() ?? []).map((id) => (/^p\d$/.test(id) ? { kind: 'player' as const, id } : { kind: 'object' as const, id })) });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: (o.modes ?? [0]).map(String) });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
function resolveAll(s0: GameState, o: Driver = {}): GameState {
  let s = drive(s0, o);
  for (let guard = 0; guard < 40 && (s.zones.stack.length > 0 || (s.pending && s.pending.kind !== 'priority')); guard++) s = s.pending?.kind === 'priority' ? pass(s) : drive(s, o);
  return s;
}
const cast = (s: GameState, name: string, player: PlayerId = 'p1', o: Driver = {}): GameState => resolveAll(act(s, { type: 'cast', player, card: find(s, name, 'hand', player) }), o);

const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'], cost: '{2}' });
const GROW = card('Test Grow', 'Instant', 'Put a +1/+1 counter on target creature.');
const KILL = card('Test Kill', 'Instant', 'Destroy target creature.');

// ---- Suncleanser -------------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 122.6, 611.2b, 614.17: "Remove all counters from target creature. It can\'t have counters put on it for as long as this creature remains on the battlefield."', () => {
  const TEXT = 'When this creature enters, choose one --\n• Remove all counters from target creature. It can\'t have counters put on it for as long as this creature remains on the battlefield.\n• Target opponent loses all counters. That player can\'t get counters for as long as this creature remains on the battlefield.';
  const SWEEPER = card('Test Sweeper', 'Creature — Cleric', TEXT, { pt: ['3', '3'] });
  const defs = [SWEEPER, BEAR, GROW, KILL];
  it('is fully automated', () => expect(full(SWEEPER)).toBe(true));
  it('mode one removes every counter, then the creature cannot get a +1/+1 counter while the Sweeper stays', () => {
    const bearId = (s: GameState) => find(s, 'Test Bear', 'battlefield', 'p2');
    const s0 = scenario([], { defs, p1: { hand: ['Test Sweeper', 'Test Grow'] }, p2: { battlefield: [{ name: 'Test Bear', counters: { '+1/+1': 2, charge: 1 } }] } });
    const bear = bearId(s0);
    let s = cast(s0, 'Test Sweeper', 'p1', { modes: [0], targets: [[bear]] });
    expect(counters(s, bear)).toBe(0);
    expect(counters(s, bear, 'charge')).toBe(0);
    s = cast(s, 'Test Grow', 'p1', { targets: [[bear]] });
    expect(counters(s, bear)).toBe(0);
  });
  it('the negative case: another creature still gets counters, and the ban ends when the Sweeper leaves the battlefield', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Sweeper', 'Test Grow', 'Test Grow', 'Test Grow', 'Test Kill'], battlefield: ['Test Bear'] }, p2: { battlefield: ['Test Bear'] } });
    const mine = find(s0, 'Test Bear', 'battlefield', 'p1');
    const theirs = find(s0, 'Test Bear', 'battlefield', 'p2');
    let s = cast(s0, 'Test Sweeper', 'p1', { modes: [0], targets: [[theirs]] });
    s = cast(s, 'Test Grow', 'p1', { targets: [[mine]] });
    expect(counters(s, mine)).toBe(1);
    s = cast(s, 'Test Grow', 'p1', { targets: [[theirs]] });
    expect(counters(s, theirs)).toBe(0);
    s = cast(s, 'Test Kill', 'p1', { targets: [[find(s, 'Test Sweeper', 'battlefield', 'p1')]] });
    expect(onField(s, 'Test Sweeper').length).toBe(0);
    s = cast(s, 'Test Grow', 'p1', { targets: [[theirs]] });
    expect(counters(s, theirs)).toBe(1);
  });
  it('mode two: the opponent loses all counters and cannot get any while the Sweeper stays (another player can)', () => {
    const POISON = card('Test Venom', 'Instant', 'Target player gets a poison counter.');
    const s0 = scenario([], { defs: [...defs, POISON], p1: { hand: ['Test Sweeper', 'Test Venom', 'Test Venom'] } });
    s0.players.find((p) => p.id === 'p2')!.poison = 3;
    let s = cast(s0, 'Test Sweeper', 'p1', { modes: [1], targets: [['p2']] });
    expect(s.players.find((p) => p.id === 'p2')!.poison).toBe(0);
    s = cast(s, 'Test Venom', 'p1', { targets: [['p2']] });
    expect(s.players.find((p) => p.id === 'p2')!.poison).toBe(0);
    s = cast(s, 'Test Venom', 'p1', { targets: [['p1']] });
    expect(s.players.find((p) => p.id === 'p1')!.poison).toBe(1);
  });
});

// ---- Phyrexian Ingester ------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 607.2a, 208.1, 613.4c: "This creature gets +X/+Y, where X is the exiled creature card\'s power and Y is its toughness."', () => {
  const EATER = card('Test Eater', 'Creature — Horror', 'When this creature enters, you may exile target nontoken creature.\nThis creature gets +X/+Y, where X is the exiled creature card\'s power and Y is its toughness.', { pt: ['2', '2'], cost: '{0}' });
  const OGRE = card('Test Ogre', 'Creature — Ogre', '', { pt: ['3', '5'], cost: '{0}' });
  const defs = [EATER, OGRE, KILL];
  const pt = (s: GameState, id: ObjectId): string => `${getChars(s, id).power}/${getChars(s, id).toughness}`;
  it('is fully automated', () => expect(full(EATER)).toBe(true));
  it('exiling a 3/5 makes the Eater 2+3 / 2+5', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Eater'] }, p2: { battlefield: ['Test Ogre'] } });
    const s = cast(s0, 'Test Eater', 'p1', { yes: true, targets: [[find(s0, 'Test Ogre', 'battlefield', 'p2')]] });
    expect(onField(s, 'Test Ogre').length).toBe(0);
    expect(pt(s, find(s, 'Test Eater', 'battlefield', 'p1'))).toBe('5/7');
  });
  it('ruling 2016-06-08: a card in exile that is not a creature card (a Vehicle that was animated) gives no bonus', () => {
    const CAR = card('Test Car', 'Artifact — Vehicle', '', { pt: ['4', '4'], cost: '{0}' });
    const ANIM = card('Test Animate', 'Instant', 'Target artifact becomes an artifact creature until end of turn.');
    const s0 = scenario([], { defs: [EATER, CAR, ANIM], p1: { hand: ['Test Animate', 'Test Eater'] }, p2: { battlefield: ['Test Car'] } });
    const car = find(s0, 'Test Car', 'battlefield', 'p2');
    let s = cast(s0, 'Test Animate', 'p1', { targets: [[car]] });
    s = cast(s, 'Test Eater', 'p1', { yes: true, targets: [[car]] });
    expect(findAll(s, 'Test Car', 'exile').length).toBe(1);
    expect(pt(s, find(s, 'Test Eater', 'battlefield', 'p1'))).toBe('2/2');
  });
  it('the negative case: declining the exile leaves the Eater a 2/2 (nothing is linked)', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Eater'] }, p2: { battlefield: ['Test Ogre'] } });
    const s = cast(s0, 'Test Eater', 'p1', { yes: false, targets: [[find(s0, 'Test Ogre', 'battlefield', 'p2')]] });
    expect(onField(s, 'Test Ogre').length).toBe(1);
    expect(pt(s, find(s, 'Test Eater', 'battlefield', 'p1'))).toBe('2/2');
  });
});

// ---- Phyrexian Devourer ------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 603.8, 701.13a, 400.7j: "Exile the top card of your library: Put X +1/+1 counters on this creature, where X is the exiled card\'s mana value." and the state trigger at power 7', () => {
  const GLUTTON = card('Test Glutton', 'Creature — Horror', 'When this creature\'s power is 7 or greater, sacrifice it.\nExile the top card of your library: Put X +1/+1 counters on this creature, where X is the exiled card\'s mana value.', { pt: ['2', '2'], cost: '{0}' });
  const SMALL = card('Test Small', 'Creature — Bear', '', { pt: ['1', '1'], cost: '{3}' });
  const HUGE = card('Test Huge', 'Creature — Giant', '', { pt: ['9', '9'], cost: '{5}' });
  const defs = [GLUTTON, SMALL, HUGE];
  const feed = (s: GameState): GameState => {
    const g = find(s, 'Test Glutton', 'battlefield', 'p1');
    const a = legal(s, 'p1', 'activate').filter((x) => x.object === g);
    expect(a.length).toBeGreaterThan(0);
    return resolveAll(act(s, a[0]!.action));
  };
  it('is fully automated', () => expect(full(GLUTTON)).toBe(true));
  it('exiling a card with mana value 3 puts three +1/+1 counters on it, and the card is in exile', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Glutton'], library: ['Test Small', 'Test Huge'] } });
    const s = feed(s0);
    expect(counters(s, find(s, 'Test Glutton', 'battlefield', 'p1'))).toBe(3);
    expect(findAll(s, 'Test Small', 'exile', 'p1').length).toBe(1);
    expect(findAll(s, 'Test Huge', 'library', 'p1').length).toBe(1);
  });
  it('the negative case: at power 5 the Glutton stays; at power 7 or more it is sacrificed (state trigger)', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Glutton'], library: ['Test Small', 'Test Small', 'Test Huge'] } });
    let s = feed(s0); // 2+3 = 5
    expect(onField(s, 'Test Glutton', 'p1').length).toBe(1);
    s = feed(s); // 5+3 = 8
    expect(onField(s, 'Test Glutton', 'p1').length).toBe(0);
    expect(findAll(s, 'Test Glutton', 'graveyard', 'p1').length).toBe(1);
  });
});

// ---- Swallow Whole ------------------------------------------------------------------------------------------------------------------------------------------------
describe('CR 601.2b, 118.3, 608.2h: "Put a +1/+1 counter on the creature tapped to pay this spell\'s additional cost."', () => {
  const SWALLOW = card('Test Gulp', 'Instant', 'As an additional cost to cast this spell, tap an untapped creature you control.\nExile target tapped creature. Put a +1/+1 counter on the creature tapped to pay this spell\'s additional cost.');
  const defs = [SWALLOW, BEAR, KILL];
  it('is fully automated', () => expect(full(SWALLOW)).toBe(true));
  it('the creature tapped for the cost gets the counter, not the exiled one and not another of mine', () => {
    const s0 = scenario([], { defs, p1: { hand: ['Test Gulp'], battlefield: ['Test Bear', 'Test Bear'] }, p2: { battlefield: [{ name: 'Test Bear', tapped: true }] } });
    const [a, b] = onField(s0, 'Test Bear', 'p1') as [ObjectId, ObjectId];
    const theirs = find(s0, 'Test Bear', 'battlefield', 'p2');
    const s = cast(s0, 'Test Gulp', 'p1', { targets: [[theirs]], pick: (opts) => [opts.includes(a) ? a : opts[0]!] });
    expect(onField(s, 'Test Bear', 'p2').length).toBe(0);
    expect(counters(s, a) + counters(s, b)).toBe(1);
    expect(counters(s, a)).toBe(1);
    expect(counters(s, b)).toBe(0);
  });
});
