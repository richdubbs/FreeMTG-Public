/**
 * edh-m-21 (Commander group E, worker M1, round edh-m-21): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented
 * names and wordings, design 6.10). Alice (p1) controls the card under test, Bob (p2) is the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25
 * (cited from memory: unverified).
 *
 *   CR 614.1a, 615.1, 122.1, 701.17a, 608.2c   "Sacrifice ~ if there are no echo counters on it. Otherwise, target opponent may choose that for each 1 damage that would be dealt to you until your next upkeep, you remove an echo counter from ~ instead." (Soul Echo)
 *   CR 603.7, 122.1, 303.4, 608.2h             "Exile target creature and all Auras attached to it. Note the number and kind of counters that were on that creature. When ~ leaves the battlefield or becomes untapped, return that exiled card to the battlefield under its owner's control tapped with the noted number and kind of counters on it. If you do, return the other exiled cards to the battlefield under their owner's control attached to that permanent." (Tawnos's Coffin)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId } from '../../../src/index';
import { act, answer, find, pass, put, scenario } from '../../m3/scenario';
import { activate, target } from '../../m5/cr-examples/helpers';
import { getChars } from '../../../src/rules/characteristics';
import { card, counters, full } from '../cmd3/helpers';

type Pending = NonNullable<GameState['pending']>;
const life = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const bf = (s: GameState, defId: string, p: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && s.objects[id]!.controller === p);
const LOG = process.env['EDHM21_LOG'] === '1';
/** Runs the game until the stack is empty and a player has priority; `on` answers a decision or returns undefined for the default (pass, pay, say no, fewest objects, lowest number). */
function drive(s0: GameState, on: (p: Pending, s: GameState) => DecisionAnswer | undefined = () => undefined): GameState {
  let s = s0;
  for (let i = 0; i < 200 && s.pending && !(s.zones.stack.length === 0 && s.pending.kind === 'priority'); i++) {
    const p = s.pending;
    if (LOG && p.kind !== 'priority') console.log(p.kind, p.player, JSON.stringify(p).slice(0, 300));
    if (p.kind === 'priority') { s = pass(s); continue; }
    const a = on(p, s);
    if (a !== undefined) s = answer(s, a);
    else if (p.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (p.kind === 'order') s = answer(s, { kind: 'order', ids: p.items.map((x) => x.id) });
    else if (p.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: false });
    else if (p.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.slice(0, p.min) });
    else if (p.kind === 'chooseOption') s = answer(s, { kind: 'chooseOption', ids: p.options.slice(0, p.min).map((o) => o.id) });
    else if (p.kind === 'chooseNumber') s = answer(s, { kind: 'chooseNumber', n: p.min });
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [] });
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}
const targets = (...ids: string[]): DecisionAnswer => ({ kind: 'chooseTargets', targets: ids.map((id) => ({ kind: id === 'p1' || id === 'p2' ? 'player' : 'object', id })) } as DecisionAnswer);

describe('CR 614.1a, 615.1, 122.1: "Sacrifice ~ if there are no echo counters on it. Otherwise, target opponent may choose that for each 1 damage that would be dealt to you until your next upkeep, you remove an echo counter from ~ instead." (Soul Echo)', () => {
  const TEXT = 'At the beginning of your upkeep, sacrifice ~ if there are no echo counters on it. Otherwise, target opponent may choose that for each 1 damage that would be dealt to you until your next upkeep, you remove an echo counter from ~ instead.';
  const ECHO = card('Test Echo Shrine', 'Enchantment', TEXT);
  const ZAP = card('Test Zap Two', 'Instant', '~ deals 2 damage to target player.');
  const ZAP5 = card('Test Zap Five', 'Instant', '~ deals 5 damage to target player.');
  const defs = [ECHO, ZAP, ZAP5];
  /** Turn 3 is Alice's: at her upkeep the trigger resolves (Bob says `yes`/`no` to the choice), then Bob casts the spells named, each at Alice. */
  const play = (n: number, bobSays: boolean, spells: string[]): { s: GameState; asked: boolean } => {
    const s0 = scenario([], { defs, p1: { battlefield: [n > 0 ? { name: 'Test Echo Shrine', counters: { echo: n } } : 'Test Echo Shrine'] }, p2: { hand: spells } });
    let asked = false;
    let s = s0;
    const upkeep3 = (x: GameState): boolean => x.turn.number === 3 && x.turn.step === 'upkeep' && x.zones.stack.length === 0 && x.pending?.kind === 'priority';
    for (let i = 0; i < 400 && !upkeep3(s); i++) {
      const p = s.pending;
      if (p?.kind === 'chooseTargets') s = answer(s, targets('p2'));
      else if (p?.kind === 'yesNo') { if (s.turn.number === 3) { asked = true; expect(p.player).toBe('p2'); } s = answer(s, { kind: 'yesNo', yes: bobSays }); }
      else if (p?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (p?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (p?.kind === 'priority') s = pass(s);
      else if (p) s = drive(s);
    }
    for (const sp of spells) {
      if (s.pending?.player !== 'p2') s = pass(s);
      const id = find(s, sp, 'hand', 'p2');
      s = drive(act(s, { type: 'cast', player: 'p2', card: id }), (p) => (p.kind === 'chooseTargets' ? targets('p1') : undefined));
    }
    return { s, asked };
  };
  it('is full', () => expect(full(ECHO)).toBe(true));
  it('with counters and Bob saying yes: 2 damage is replaced by removing two echo counters, Alice keeps her life', () => {
    const { s, asked } = play(3, true, ['Test Zap Two']);
    expect(asked).toBe(true);
    expect(life(s, 'p1')).toBe(20);
    expect(counters(s, bf(s, 'Test Echo Shrine', 'p1')[0]!, 'echo')).toBe(1);
  });
  it('Bob saying no: the damage is dealt, no counter is removed', () => {
    const { s } = play(3, false, ['Test Zap Two']);
    expect(life(s, 'p1')).toBe(18);
    expect(counters(s, bf(s, 'Test Echo Shrine', 'p1')[0]!, 'echo')).toBe(3);
  });
  it('5 damage with two counters: every 1 damage is replaced even when no counter is left to remove, so Alice takes none (Scryfall ruling 2004-10-04, unverified)', () => {
    const { s } = play(2, true, ['Test Zap Five']);
    expect(life(s, 'p1')).toBe(20);
    expect(counters(s, bf(s, 'Test Echo Shrine', 'p1')[0]!, 'echo')).toBe(0);
  });
  it('no echo counters: it is sacrificed and Bob is never asked', () => {
    const { s, asked } = play(0, true, ['Test Zap Two']);
    expect(bf(s, 'Test Echo Shrine', 'p1')).toEqual([]);
    expect(asked).toBe(false);
    expect(life(s, 'p1')).toBe(18);
  });
  it('two spells in one upkeep: the choice covers both until the counters run out, and Alice still takes no damage', () => {
    const { s: s1 } = play(3, true, ['Test Zap Two', 'Test Zap Two']);
    expect(life(s1, 'p1')).toBe(20);
    expect(counters(s1, bf(s1, 'Test Echo Shrine', 'p1')[0]!, 'echo')).toBe(0);
  });
});

describe("CR 603.7, 122.1, 303.4, 608.2h (unverified): Tawnos's Coffin", () => {
  const TEXT = 'Exile target creature and all Auras attached to it. Note the number and kind of counters that were on that creature. When ~ leaves the battlefield or becomes untapped, return that exiled card to the battlefield under its owner\'s control tapped with the noted number and kind of counters on it. If you do, return the other exiled cards to the battlefield under their owner\'s control attached to that permanent.';
  const COFFIN = card('Test Stasis Chest', 'Artifact', `{0}, {T}: ${TEXT}`);
  const HOLD = card('Test Frozen Chest', 'Artifact', `You may choose not to untap ~ during your untap step.\n{0}, {T}: ${TEXT}`);
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const BOON = card('Test Boon', 'Enchantment — Aura', 'Enchant creature');
  const SMASH = card('Test Smash', 'Instant', 'Destroy target artifact.');
  const defs = [COFFIN, HOLD, BEAR, BOON, SMASH];
  const nameOf = (st: GameState, id: ObjectId): string => getChars(st, id).name;
  const count = (st: GameState, name: string, zone: 'battlefield' | 'exile'): number => st.zones[zone].filter((id) => nameOf(st, id) === name).length;
  const onBf = (st: GameState, name: string): ObjectId[] => st.zones.battlefield.filter((id) => nameOf(st, id) === name);
  /** Alice's chest, Bob's Bear (two +1/+1 and one charge counter) with Alice's Boon on it; Alice activates the chest at the Bear. */
  const setup = (chest: string): { s: GameState; chest: ObjectId } => {
    const s0 = scenario([], { defs, p1: { battlefield: [chest], hand: ['Test Smash'] }, p2: { battlefield: [{ name: 'Test Bear', counters: { '+1/+1': 2, charge: 1 } }] } });
    const bear = find(s0, 'Test Bear', 'battlefield');
    const boon = put(s0, 'p1', 'battlefield', 'Test Boon');
    s0.objects[boon]!.attachedTo = bear;
    const c = find(s0, chest, 'battlefield', 'p1');
    let s = activate(s0, c, [target(bear)]);
    s = pass(s); s = pass(s); // the ability resolves
    return { s, chest: c };
  };
  it('is full', () => {
    expect(COFFIN.automation.level).toBe('full');
    expect(HOLD.automation.level).toBe('full');
  });
  /** Passes until turn `n` has reached `step` with an empty stack and priority; at the untap step Alice's choice of permanents not to untap is `keep`. */
  const until = (s0: GameState, n: number, step: GameState['turn']['step'], keep: ObjectId[] = []): GameState => {
    let s = s0;
    for (let i = 0; i < 600 && !(s.turn.number === n && s.turn.step === step && s.zones.stack.length === 0 && s.pending?.kind === 'priority'); i++) {
      const p = s.pending;
      if (p?.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: p.options.filter((id) => keep.includes(id)) });
      else if (p?.kind === 'declareAttackers') s = answer(s, { kind: 'declareAttackers', attacks: [] });
      else if (p?.kind === 'declareBlockers') s = answer(s, { kind: 'declareBlockers', blocks: [] });
      else if (p?.kind === 'priority') s = pass(s);
      else s = drive(s);
    }
    return s;
  };
  it('exiles the creature and its Aura; while the chest stays tapped (she chooses not to untap it) nothing returns, and when it finally untaps they return', () => {
    const { s, chest } = setup('Test Frozen Chest');
    expect([count(s, 'Test Bear', 'exile'), count(s, 'Test Boon', 'exile')]).toEqual([1, 1]);
    expect(s.objects[chest]!.tapped).toBe(true);
    const s3 = until(s, 3, 'main1', [chest]);
    expect(s3.objects[chest]!.tapped).toBe(true);
    expect([count(s3, 'Test Bear', 'exile'), onBf(s3, 'Test Bear').length]).toEqual([1, 0]);
    const s5 = until(s3, 5, 'main1');
    expect(onBf(s5, 'Test Bear')).toHaveLength(1);
    expect(count(s5, 'Test Bear', 'exile')).toBe(0);
  });
  it('the chest untaps: the creature returns tapped under its owner with its two +1/+1 counters and its charge counter, the Aura attached to it', () => {
    const { s: s1 } = setup('Test Stasis Chest');
    expect(onBf(s1, 'Test Bear')).toHaveLength(0);
    const s = until(s1, 3, 'upkeep');
    const bear = onBf(s, 'Test Bear')[0]!;
    expect(s.objects[bear]!.controller).toBe('p2');
    expect(s.objects[bear]!.tapped).toBe(true);
    expect(s.objects[bear]!.counters).toMatchObject({ '+1/+1': 2, charge: 1 });
    const boon = onBf(s, 'Test Boon')[0]!;
    expect(s.objects[boon]!.attachedTo).toBe(bear);
    expect(count(s, 'Test Bear', 'exile')).toBe(0);
  });
  it('the chest leaves the battlefield: the same return, with the counters', () => {
    const { s: s1, chest } = setup('Test Stasis Chest');
    let s = until(s1, 1, 'main2');
    s = drive(act(s, { type: 'cast', player: 'p1', card: find(s, 'Test Smash', 'hand', 'p1') }), (p) => (p.kind === 'chooseTargets' ? target(chest) : undefined));
    expect(onBf(s, 'Test Stasis Chest')).toHaveLength(0);
    const bear = onBf(s, 'Test Bear')[0]!;
    expect(bear).toBeDefined();
    expect(s.objects[bear]!.counters).toMatchObject({ '+1/+1': 2, charge: 1 });
    expect(s.objects[onBf(s, 'Test Boon')[0]!]!.attachedTo).toBe(bear);
  });
  it('an Aura that can no longer enchant is not a problem for the creature: a creature with no counters returns with none', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Stasis Chest'] }, p2: { battlefield: ['Test Bear'] } });
    const bear = find(s0, 'Test Bear', 'battlefield');
    let s = activate(s0, find(s0, 'Test Stasis Chest', 'battlefield', 'p1'), [target(bear)]);
    s = pass(s); s = pass(s);
    s = until(s, 3, 'upkeep');
    expect(Object.values(s.objects[onBf(s, 'Test Bear')[0]!]!.counters).filter((n) => n > 0)).toEqual([]);
  });
});
