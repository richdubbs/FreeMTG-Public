/**
 * Commander group F, third wave, round edh-h-29: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10), with their negative cases. CR cites from memory (unverified).
 *
 *   CR 110.2, 608.2c, 613.1b          "target opponent gains control of ~ if the number of permanents is even." (Chaos Lord): counted as the ability resolves.
 *   CR 302.6, 609.4, 611.3a           "~ can attack as though it had haste unless it entered this turn." (Chaos Lord).
 *   CR 122.1, 608.2d, 603.12, 700.2   "put a charge counter on it or remove one from it. When you remove a counter this way, choose one --" (Immard, the Stormcleaver).
 *   CR 701.21a, 118.3, 601.2b, 608.2h "Sacrifice ~ and any number of other non-Eldrazi creatures: Create a ... token for each creature sacrificed this way." (Emrakul's Evangel).
 */
import { describe, expect, it } from 'vitest';
import { activatedAbilities, compileCard, type CardDef, type DecisionAnswer, type GameState, type ObjectId, type OracleCard, type PlayerId } from '../../../src/index';
import { getChars } from '../../../src/rules/characteristics';
import { act, advanceTo, answer, find, life, pass, scenario, zoneNames } from '../../m3/scenario';
import { card, counters, full } from '../cmd3/helpers';
import { declareAttackers, declareBlockers, toDeclareAttackers, toDeclareBlockers } from '../../m4/helpers';

type Pick = (d: NonNullable<GameState['pending']>, s: GameState) => DecisionAnswer | undefined;
/** Answer the decisions in front of us (by `pick`, else the least choice) until a player has priority. */
function settle(s0: GameState, pick: Pick = () => undefined): GameState {
  let s = s0;
  for (let guard = 0; s.pending && s.pending.kind !== 'priority' && !s.result && guard < 40; guard++) {
    const d = s.pending;
    const mine = pick(d, s);
    if (mine !== undefined) s = answer(s, mine);
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d as unknown as { options: ObjectId[]; min: number }).options.slice(0, (d as unknown as { min: number }).min) });
    else if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else if (d.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: [(d as unknown as { options: { id: string }[] }).options[0]!.id] });
    else if (d.kind === 'order') s = answer(s, { kind: 'order', ids: (d as unknown as { items: { id: string }[] }).items.map((x) => x.id) });
    else break;
  }
  return s;
}
/** Everyone passes until the stack is empty, answering decisions by `pick`. */
function resolveAll(s0: GameState, pick: Pick = () => undefined): GameState {
  let s = settle(s0, pick);
  for (let guard = 0; s.zones.stack.length > 0 && !s.result && guard < 40; guard++) s = settle(pass(s), pick);
  return s;
}
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const on = (s: GameState, name: string, player?: PlayerId): ObjectId => s.zones.battlefield.find((id) => nameOf(s, id) === name && (!player || s.objects[id]!.controller === player))!;
const has = (s: GameState, name: string, player?: PlayerId): boolean => s.zones.battlefield.some((id) => nameOf(s, id) === name && (!player || s.objects[id]!.controller === player));
const activate = (s: GameState, name: string, player: PlayerId = 'p1', n = 0): GameState => { const id = on(s, name, player); return act(s, { type: 'activate', player, source: id, ability: activatedAbilities(s, s.objects[id]!)[n]!.key }); };
const castIt = (s: GameState, name: string, player: PlayerId = 'p1'): GameState => act(s, { type: 'cast', player, card: find(s, name, 'hand', player) });
const pt = (s: GameState, id: ObjectId): string => { const c = getChars(s, id)!; return `${c.power}/${c.toughness}`; };
const colored = (name: string, type: string, text: string, colors: string[], ptv?: [string, string]): CardDef =>
  compileCard({ name, layout: 'normal', mana_cost: '{0}', type_line: type, oracle_text: text, colors, ...(ptv ? { power: ptv[0], toughness: ptv[1] } : {}) } as OracleCard);
const exiled = (s: GameState, name: string): number => s.zones.exile.filter((id) => nameOf(s, id) === name).length;

describe('CR 701.21a, 118.3, 601.2b, 608.2h: "Sacrifice ~ and any number of other non-Elf creatures: Create a token for each creature sacrificed this way." (Emrakul\'s Evangel)', () => {
  const CALLER = card('Test Brood Caller', 'Creature — Human Cleric', '{T}, Sacrifice Test Brood Caller and any number of other non-Elf creatures: Create a 1/1 colorless Thopter artifact creature token with flying for each creature sacrificed this way.', ['1', '1']);
  const SOLDIER = card('Test Recruit', 'Creature — Soldier', '', ['1', '1']);
  const ELF = card('Test Glade Elf', 'Creature — Elf', '', ['1', '1']);
  const RELIC = card('Test Idle Relic', 'Artifact', '');
  it('is full', () => expect(full(CALLER), JSON.stringify(CALLER.automation)).toBe(true));
  const run = (pickSoldiers: number): { s: GameState; most: number } => {
    const s0 = scenario([], { defs: [CALLER, SOLDIER, ELF, RELIC], p1: { battlefield: ['Test Brood Caller', 'Test Recruit', 'Test Recruit', 'Test Glade Elf', 'Test Idle Relic'] }, p2: { battlefield: ['Test Recruit'] } });
    let most = -1;
    const s = resolveAll(activate(s0, 'Test Brood Caller'), (d, g) => {
      if (d.kind === 'chooseNumber') { most = (d as unknown as { max: number }).max; return { kind: 'chooseNumber', n: pickSoldiers }; }
      if (d.kind !== 'chooseObjects') return undefined;
      const opts = (d as unknown as { options: ObjectId[] }).options;
      return { kind: 'chooseObjects', ids: opts.filter((id) => nameOf(g, id) === 'Test Recruit').slice(0, pickSoldiers) };
    });
    return { s, most };
  };
  const thopters = (s: GameState): number => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === 'p1').length;
  it('it and two other creatures are sacrificed: three tokens; only your other non-Elf creatures can be sacrificed', () => {
    const { s, most } = run(2);
    expect(most).toBe(2); // your two other non-Elf creatures: not the Elf, not the artifact, not the opponent's creature
    expect(has(s, 'Test Brood Caller')).toBe(false);
    expect(has(s, 'Test Recruit', 'p1')).toBe(false);
    expect(has(s, 'Test Glade Elf')).toBe(true);
    expect(has(s, 'Test Recruit', 'p2')).toBe(true);
    expect(thopters(s)).toBe(3);
  });
  it('negative: no other creature is sacrificed ("any number" may be none): one token, for the creature itself', () => {
    const { s } = run(0);
    expect(has(s, 'Test Brood Caller')).toBe(false);
    expect(has(s, 'Test Recruit', 'p1')).toBe(true);
    expect(thopters(s)).toBe(1);
  });
});

describe('CR 110.2, 608.2c, 613.1b: "target opponent gains control of ~ if the number of permanents is even." and CR 302.6, 609.4: "~ can attack as though it had haste unless it entered this turn." (Chaos Lord)', () => {
  const LORD = card('Test Fickle Lord', 'Creature — Human', 'At the beginning of your upkeep, target opponent gains control of Test Fickle Lord if the number of permanents is even.\nTest Fickle Lord can attack as though it had haste unless it entered this turn.', ['4', '4']);
  const PLAIN = card('Test Bystander', 'Creature — Human', '', ['2', '2']);
  const SEIZE = card('Test Seize', 'Sorcery', 'Gain control of target creature.');
  const D = [LORD, PLAIN, SEIZE];
  it('is full', () => expect(full(LORD), JSON.stringify(LORD.automation)).toBe(true));
  const upkeep = (others: number): GameState => resolveAll(advanceTo(scenario([], { defs: D, p1: { battlefield: ['Test Fickle Lord', ...Array(others).fill('Test Bystander')] } }), 3, 'upkeep'), (d) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } : undefined));
  it('two permanents (even) as the ability resolves: the opponent gains control of it', () => {
    const s = upkeep(1);
    expect(s.objects[on(s, 'Test Fickle Lord')]!.controller).toBe('p2');
  });
  it('negative: three permanents (odd): nothing happens', () => {
    const s = upkeep(2);
    expect(s.objects[on(s, 'Test Fickle Lord')]!.controller).toBe('p1');
  });
  const attackers = (s: GameState): string[] => {
    const t = toDeclareAttackers(s);
    return (t.pending as unknown as { candidates: { id: ObjectId }[] }).candidates.map((c) => nameOf(t, c.id)).sort();
  };
  it('you gain control of it this turn (it did not enter this turn): it can attack; another creature taken the same way cannot (CR 302.6)', () => {
    let s = scenario([], { defs: D, p1: { hand: ['Test Seize', 'Test Seize'] }, p2: { battlefield: ['Test Fickle Lord', 'Test Bystander'] } });
    for (const n of ['Test Fickle Lord', 'Test Bystander']) s = resolveAll(settle(castIt(s, 'Test Seize'), (d, g) => (d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: on(g, n) }] } : undefined)));
    expect(s.objects[on(s, 'Test Fickle Lord')]!.controller).toBe('p1');
    expect(attackers(s)).toEqual(['Test Fickle Lord']);
  });
  it('negative: it entered this turn: it cannot attack', () => {
    let s = scenario([], { defs: D, p1: { hand: ['Test Fickle Lord'], battlefield: ['Test Bystander'] } });
    s = resolveAll(settle(castIt(s, 'Test Fickle Lord')));
    expect(has(s, 'Test Fickle Lord')).toBe(true);
    expect(attackers(s)).toEqual(['Test Bystander']);
  });
});

describe('CR 122.1, 608.2d, 603.12, 700.2: "put a charge counter on it or remove one from it. When you remove a counter this way, choose one --" (Immard, the Stormcleaver)', () => {
  const REAVER = card('Test Storm Reaver', 'Legendary Creature — Giant', 'Whenever Test Storm Reaver enters or attacks, put a charge counter on it or remove one from it. When you remove a counter this way, choose one —\n• Test Storm Reaver deals 3 damage to any target.\n• Test Storm Reaver gains lifelink and indestructible until end of turn.', ['4', '4']);
  it('is full', () => expect(full(REAVER), JSON.stringify(REAVER.automation)).toBe(true));
  const attack = (n: number, option: 'put' | 'remove', mode = 0): GameState => {
    let s = toDeclareAttackers(scenario([], { defs: [REAVER], p1: { battlefield: [n > 0 ? { name: 'Test Storm Reaver', counters: { charge: n } } : 'Test Storm Reaver'] } }));
    s = declareAttackers(s, [[on(s, 'Test Storm Reaver')]]);
    return resolveAll(s, (d) => {
      if (d.kind === 'chooseOption') {
        const opts = (d as unknown as { options: { id: string; label?: string }[] }).options;
        const hit = opts.find((o) => o.id === option || o.label === option);
        return { kind: 'chooseOption', ids: [hit !== undefined ? hit.id : opts[mode]!.id] };
      }
      if (d.kind === 'chooseTargets') return { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] };
      return undefined;
    });
  };
  it('you put a counter: one more charge counter, nothing else triggers', () => {
    const s = attack(1, 'put');
    expect(counters(s, on(s, 'Test Storm Reaver'), 'charge')).toBe(2);
    expect(life(s, 'p2')).toBe(20);
  });
  it('you remove a counter: the reflexive trigger lets you choose a mode; the first deals 3 damage to the chosen target', () => {
    const s = attack(1, 'remove', 0);
    expect(counters(s, on(s, 'Test Storm Reaver'), 'charge')).toBe(0);
    expect(life(s, 'p2')).toBe(17);
  });
  it('negative: you choose to remove with no counter on it: nothing is removed, so nothing triggers (CR 603.12)', () => {
    const s = attack(0, 'remove', 0);
    expect(counters(s, on(s, 'Test Storm Reaver'), 'charge')).toBe(0);
    expect(life(s, 'p2')).toBe(20);
  });
});
