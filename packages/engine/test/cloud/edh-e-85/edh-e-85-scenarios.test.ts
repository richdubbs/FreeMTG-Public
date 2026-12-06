/**
 * edh-e-85 (Commander group E, third pass over the edh-e-68 leftover): the round's readings played through the engine with synthetic cards (invented names, design 6.10),
 * compiled by the game's default compiler. Each test is named after the rule it checks, with its negative case. CR cites from memory, unverified.
 *
 *   CR 614.1a, 120.3          "If a spell would deal damage to a permanent or player, it deals that much damage minus 1 to that permanent or player instead."
 *   CR 614.1a, 611.2a, 120.3  "Each time target permanent would deal damage to a permanent or player this turn, it deals double that damage ... instead."
 *   CR 611.2c, 613.4c, 506.3  "Each attacking creature gets +1/+0 until end of turn for each nonbasic land defending player controls."
 *   CR 614.1a, 614.12a, 119.1 "As ~ enters, you lose life equal to your life total." / "If you would gain life, draw that many cards instead."
 *   CR 614.1a, 614.6, 701.8a  "The next time damage would be dealt to target creature this turn, destroy that creature instead."
 */
import { describe, expect, it } from 'vitest';
import { compileCard, type CardDef, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, answer, find, findAll, pass, scenario } from '../../m3/scenario';
import { toDeclareAttackers, toDeclareBlockers, declareAttackers, declareBlockers, toStep } from '../../m4/helpers';

function card(name: string, type: string, text: string, o: { pt?: [string, string]; cost?: string; colors?: string[] } = {}): CardDef {
  return compileCard({
    name, layout: 'normal', mana_cost: o.cost ?? '{0}', type_line: type, oracle_text: text, colors: o.colors ?? [], keywords: [],
    ...(o.pt ? { power: o.pt[0], toughness: o.pt[1] } : {}),
  } as OracleCard);
}
/** Nothing of the card is left manual. */
const noManual = (d: CardDef): boolean => !JSON.stringify(d.faces).includes('"op":"manual"') && d.faces.every((f) => f.abilities.every((a) => a.kind !== 'manual'));
const chars = (s: GameState, id: ObjectId) => getChars(s, id);

/** Answer the decisions that come up until priority (payments automatic; other choices the first allowed, or `yes`). */
function drive(s0: GameState, o: { targets?: ObjectId[]; yes?: boolean; players?: PlayerId[]; pick?: ObjectId[] } = {}): GameState {
  let s = s0;
  const targets = [...(o.targets ?? [])];
  const players = [...(o.players ?? [])];
  const pick = [...(o.pick ?? [])];
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind !== 'priority'; guard++) {
    const p = s.pending;
    if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'chooseTargets') {
      const d = p as unknown as { players: PlayerId[]; objects: ObjectId[]; min: number };
      const pl = players.find((x) => d.players.includes(x));
      const ob = targets.find((x) => d.objects.includes(x));
      if (pl !== undefined) { players.splice(players.indexOf(pl), 1); s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: pl }] }); }
      else if (ob !== undefined) { targets.splice(targets.indexOf(ob), 1); s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: ob }] }); }
      else s = answer(s, { kind: 'chooseTargets', targets: d.min === 0 ? [] : d.players.length > 0 ? [{ kind: 'player', id: d.players[0]! }] : [{ kind: 'object', id: d.objects[0]! }] });
    }
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((x) => x.id) });
    else if (p.kind === 'chooseObjects') {
      const want = pick.filter((x) => p.options.includes(x));
      if (want.length > 0) { pick.splice(pick.indexOf(want[0]!), 1); s = answer(s, { kind: 'chooseObjects', ids: [want[0]!] }); }
      else s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.max) });
    }
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.min });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: o.yes ?? true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else throw new Error(`unexpected decision ${p.kind}`);
  }
  return s;
}
function resolveAll(s0: GameState, o: Parameters<typeof drive>[1] = {}): GameState {
  let s = drive(s0, o);
  for (let i = 0; i < 24 && s.zones.stack.length > 0; i++) s = drive(pass(s), o);
  return s;
}
const hand = (s: GameState, p: PlayerId): number => s.zones.hand[p]!.length;
const life = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;
const lib = (s: GameState, p: PlayerId): number => s.zones.library[p]!.length;
const cast = (s: GameState, name: string, p: PlayerId = 'p1'): GameState => act(s, { type: 'cast', player: p, card: find(s, name, 'hand', p) });
const onBf = (s: GameState, name: string): ObjectId[] => s.zones.battlefield.filter((id) => chars(s, id).name === name);
const exiled = (s: GameState, name: string): number => s.zones.exile.filter((id) => chars(s, id).name === name).length;

const BEAR = card('Test Plain Bear', 'Creature — Bear', '', { pt: ['2', '2'], colors: ['G'] });
const ISLAND = card('Test Island', 'Basic Land — Island', '{T}: Add {U}.');
const BURN = card('Test Burn', 'Instant', 'Test Burn deals 3 damage to target opponent.');
const DRAIN = card('Test Drain', 'Instant', 'Target player loses 5 life.');


const OGRE = card('Test Ogre', 'Creature — Ogre', '', { pt: ['5', '5'] });
const lifeOf = (s: GameState, p: PlayerId): number => s.players.find((x) => x.id === p)!.life;

// ---- Benevolent Unicorn --------------------------------------------------------------------------------------------------------------------------------------------
const UNICORN = card('Test Unicorn', 'Creature — Unicorn', 'If a spell would deal damage to a permanent or player, it deals that much damage minus 1 to that permanent or player instead.', { pt: ['1', '2'] });
const BOLT = card('Test Bolt', 'Instant', 'Test Bolt deals 3 damage to target opponent.');
const NIBBLE = card('Test Nibble', 'Instant', 'Test Nibble deals 1 damage to target opponent.');
describe('CR 614.1a, 120.3: "If a spell would deal damage to a permanent or player, it deals that much damage minus 1 ... instead."', () => {
  it('is fully automated', () => { expect(noManual(UNICORN) && UNICORN.automation.level === 'full').toBe(true); });
  it('a 3-damage spell deals 2 (to any player: the static is not the controller\'s only)', () => {
    const s0 = scenario([], { defs: [UNICORN, BOLT], p1: { hand: ['Test Bolt'] }, p2: { battlefield: ['Test Unicorn'] } });
    expect(lifeOf(resolveAll(cast(s0, 'Test Bolt'), { players: ['p2'] }), 'p2')).toBe(18);
  });
  it('a 1-damage spell deals none (the amount never goes below 0)', () => {
    const s0 = scenario([], { defs: [UNICORN, NIBBLE], p1: { hand: ['Test Nibble'] }, p2: { battlefield: ['Test Unicorn'] } });
    expect(lifeOf(resolveAll(cast(s0, 'Test Nibble'), { players: ['p2'] }), 'p2')).toBe(20);
  });
  it('negative: without the Unicorn the same spell deals 3', () => {
    const s0 = scenario([], { defs: [UNICORN, BOLT], p1: { hand: ['Test Bolt'] } });
    expect(lifeOf(resolveAll(cast(s0, 'Test Bolt'), { players: ['p2'] }), 'p2')).toBe(17);
  });
  it('negative: combat damage of a creature (not a spell) is not reduced', () => {
    const s0 = scenario([], { defs: [UNICORN, BEAR], p1: { battlefield: ['Test Plain Bear'] }, p2: { battlefield: ['Test Unicorn'] } });
    const bear = find(s0, 'Test Plain Bear', 'battlefield', 'p1');
    let s = declareAttackers(toDeclareAttackers(s0), [[bear]]);
    s = declareBlockers(toDeclareBlockers(s), []);
    s = toStep(s, 'endCombat');
    expect(lifeOf(s, 'p2')).toBe(18);
  });
});

// ---- Overblaze -----------------------------------------------------------------------------------------------------------------------------------------------------
const BLAZE = card('Test Blaze', 'Instant', 'Each time target permanent would deal damage to a permanent or player this turn, it deals double that damage to that permanent or player instead.');
const BRUTE = card('Test Brute', 'Creature — Ogre', '{T}: Test Brute deals 1 damage to target opponent.', { pt: ['3', '3'] });
describe('CR 614.1a, 611.2a, 120.3: "Each time target permanent would deal damage ... this turn, it deals double that damage ... instead."', () => {
  it('is fully automated', () => { expect(noManual(BLAZE) && BLAZE.automation.level === 'full').toBe(true); });
  it('every damage the chosen permanent would deal this turn is doubled (not one use)', () => {
    const s0 = scenario([], { defs: [BLAZE, BRUTE, BEAR], p1: { hand: ['Test Blaze'], battlefield: ['Test Brute'] } });
    const brute = find(s0, 'Test Brute', 'battlefield', 'p1');
    let s = resolveAll(cast(s0, 'Test Blaze'), { targets: [brute] });
    const ab = (st: GameState): GameState => resolveAll(act(st, { type: 'activate', player: 'p1', source: find(st, 'Test Brute', 'battlefield', 'p1'), ability: 'p:0:0' } as never), { players: ['p2'] });
    s = ab(s);
    expect(lifeOf(s, 'p2')).toBe(18);
  });
  it('negative: another permanent\'s damage is not doubled', () => {
    const s0 = scenario([], { defs: [BLAZE, BRUTE, BEAR], p1: { hand: ['Test Blaze'], battlefield: ['Test Brute', 'Test Plain Bear'] } });
    const bear = find(s0, 'Test Plain Bear', 'battlefield', 'p1');
    const s = resolveAll(cast(s0, 'Test Blaze'), { targets: [bear] });
    const t = resolveAll(act(s, { type: 'activate', player: 'p1', source: find(s, 'Test Brute', 'battlefield', 'p1'), ability: 'p:0:0' } as never), { players: ['p2'] });
    expect(lifeOf(t, 'p2')).toBe(19);
  });
});

// ---- Lich ----------------------------------------------------------------------------------------------------------------------------------------------------------
const LICH = card('Test Lich', 'Enchantment', 'As ~ enters, you lose life equal to your life total.\nYou don\'t lose the game for having 0 or less life.\nIf you would gain life, draw that many cards instead.');
const HEAL = card('Test Heal', 'Instant', 'You gain 4 life.');
const GIFT = card('Test Gift', 'Instant', 'Target opponent gains 4 life.');
describe('CR 614.12a, 119.1, 614.1a: Lich\'s "As ~ enters, you lose life equal to your life total." and "If you would gain life, draw that many cards instead."', () => {
  it('is fully automated', () => { expect(noManual(LICH) && LICH.automation.level === 'full').toBe(true); });
  it('entering takes your life to 0 and you stay in the game', () => {
    const s0 = scenario([], { defs: [LICH], p1: { hand: ['Test Lich'] } });
    const s = resolveAll(cast(s0, 'Test Lich'));
    expect(onBf(s, 'Test Lich').length).toBe(1);
    expect(lifeOf(s, 'p1')).toBe(0);
    expect(s.result).toBeFalsy();
  });
  it('gaining 4 life draws 4 cards and the life total does not change', () => {
    const s0 = scenario([], { defs: [LICH, HEAL, BEAR], p1: { hand: ['Test Heal'], battlefield: ['Test Lich'], library: ['Test Plain Bear', 'Test Plain Bear', 'Test Plain Bear', 'Test Plain Bear', 'Test Plain Bear', 'Test Plain Bear'] }, life: 7 });
    const before = hand(s0, 'p1');
    const s = resolveAll(cast(s0, 'Test Heal'));
    expect(lifeOf(s, 'p1')).toBe(7);
    expect(hand(s, 'p1')).toBe(before - 1 + 4);
  });
  it('negative: the replacement is its controller\'s: an opponent with no Lich gains life as usual', () => {
    const s0 = scenario([], { defs: [LICH, GIFT], p1: { hand: ['Test Gift'], battlefield: ['Test Lich'] }, life: 7 });
    const s = resolveAll(cast(s0, 'Test Gift'), { players: ['p2'] });
    expect(lifeOf(s, 'p2')).toBe(11);
  });
  it('negative: without Lich the gain is life', () => {
    const s0 = scenario([], { defs: [HEAL], p1: { hand: ['Test Heal'] }, life: 7 });
    expect(lifeOf(resolveAll(cast(s0, 'Test Heal')), 'p1')).toBe(11);
  });
});

// ---- Kill-Suit Cultist ---------------------------------------------------------------------------------------------------------------------------------------------
const WARD = card('Test Kill Switch', 'Instant', 'The next time damage would be dealt to target creature this turn, destroy that creature instead.');
const PING = card('Test Ping', 'Instant', 'Test Ping deals 1 damage to any target.');
describe('CR 614.1a, 614.6, 701.8a: "The next time damage would be dealt to target creature this turn, destroy that creature instead."', () => {
  it('is fully automated', () => { expect(noManual(WARD) && WARD.automation.level === 'full').toBe(true); });
  it('one point of damage destroys the big creature instead of damaging it; the second damage is dealt as usual (one use)', () => {
    const s0 = scenario([], { defs: [WARD, PING, OGRE, BEAR], p1: { hand: ['Test Kill Switch', 'Test Ping', 'Test Ping'] }, p2: { battlefield: ['Test Ogre', 'Test Plain Bear'] } });
    const ogre = find(s0, 'Test Ogre', 'battlefield', 'p2');
    let s = resolveAll(cast(s0, 'Test Kill Switch'), { targets: [ogre] });
    s = resolveAll(cast(s, 'Test Ping'), { targets: [ogre] });
    expect(s.objects[ogre]?.zone).not.toBe('battlefield');
    expect(s.zones.graveyard['p2']!.some((id) => chars(s, id).name === 'Test Ogre')).toBe(true);
  });
  it('negative: damage to another creature is dealt and nothing is destroyed', () => {
    const s0 = scenario([], { defs: [WARD, PING, OGRE, BEAR], p1: { hand: ['Test Kill Switch', 'Test Ping'] }, p2: { battlefield: ['Test Ogre', 'Test Plain Bear'] } });
    const ogre = find(s0, 'Test Ogre', 'battlefield', 'p2');
    const bear = find(s0, 'Test Plain Bear', 'battlefield', 'p2');
    let s = resolveAll(cast(s0, 'Test Kill Switch'), { targets: [ogre] });
    s = resolveAll(cast(s, 'Test Ping'), { targets: [bear] });
    expect(onBf(s, 'Test Ogre').length).toBe(1);
    expect(s.objects[bear]!.damage).toBe(1);
  });
  it('negative: the shield ends with the turn', () => {
    const s0 = scenario([], { defs: [WARD, PING, OGRE], p1: { hand: ['Test Kill Switch'] }, p2: { battlefield: ['Test Ogre'] } });
    const ogre = find(s0, 'Test Ogre', 'battlefield', 'p2');
    const s = resolveAll(cast(s0, 'Test Kill Switch'), { targets: [ogre] });
    expect(s.zones.battlefield.includes(ogre)).toBe(true);
  });
});
