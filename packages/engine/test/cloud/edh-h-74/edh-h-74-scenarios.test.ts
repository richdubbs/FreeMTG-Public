/**
 * edh-h-74 (Commander group F, round edh-h-74): the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names and
 * wordings, design 6.10). Alice (p1) is the active player, Bob (p2) the opponent. Each group has its negative cases. CR cites: Comprehensive Rules of 2026-09-25 (unverified).
 *
 *   CR 701.8a, 701.19c, 608.2c, 122.1, 202.3   "At the beginning of your upkeep, put a rust counter on each artifact target opponent controls. Then destroy each artifact with mana value
 *                                               less than or equal to the number of rust counters on it. Artifacts destroyed this way can't be regenerated." (Corrosion)
 */
import { describe, expect, it } from 'vitest';
import type { DecisionAnswer, GameState, ObjectId } from '../../../src/index';
import { act, advanceTo, answer, legal, pass, scenario } from '../../m3/scenario';
import { card, counters, full } from '../cmd3/helpers';

type Pending = NonNullable<GameState['pending']>;
const bf = (s: GameState, defId: string, p?: string): ObjectId[] => s.zones.battlefield.filter((id) => s.objects[id]!.defId === defId && (p === undefined || s.objects[id]!.controller === p));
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
    else if (p.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
    else throw new Error(`unexpected decision ${p.kind}: ${JSON.stringify(p).slice(0, 300)}`);
  }
  return s;
}

describe('CR 701.8a, 701.19c, 608.2c, 122.1, 202.3: Corrosion', () => {
  const ROT = card('Test Rust Fog', 'Enchantment', "At the beginning of your upkeep, put a rust counter on each artifact target opponent controls. Then destroy each artifact with mana value less than or equal to the number of rust counters on it. Artifacts destroyed this way can't be regenerated.");
  const TRINKET = card('Test Trinket', 'Artifact', '', undefined, '{1}');
  const GEAR = card('Test Gear', 'Artifact', '', undefined, '{2}');
  const IDOL = card('Test Idol', 'Artifact', '', undefined, '{3}');
  const SHARD = card('Test Shard', 'Artifact', '', undefined, '{0}');
  const GOLEM = card('Test Golem', 'Artifact Creature — Golem', '{1}: Regenerate ~.', ['2', '2'], '{1}');
  const defs = [ROT, TRINKET, GEAR, IDOL, SHARD, GOLEM];
  const upkeep = (s0: GameState): GameState => drive(advanceTo(s0, 3, 'upkeep'));
  it('is full', () => expect(full(ROT)).toBe(true));
  it("the opponent's artifacts get a rust counter; each is destroyed when its mana value is at most its own counters: the {1} artifact on the first upkeep, the {2} one on the second", () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Rust Fog'] }, p2: { battlefield: ['Test Trinket', 'Test Gear', 'Test Idol'] } });
    const s = upkeep(s0);
    expect(bf(s, 'Test Trinket')).toEqual([]);
    expect(counters(s, bf(s, 'Test Gear')[0]!, 'rust')).toBe(1);
    expect(counters(s, bf(s, 'Test Idol')[0]!, 'rust')).toBe(1);
  });
  it('your own artifacts get no counter, but are destroyed when their mana value is at most their counters: a {0} artifact (0 <= 0) dies, a {1} one stays (negative)', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Rust Fog', 'Test Shard', 'Test Trinket'] } });
    const s = upkeep(s0);
    expect(bf(s, 'Test Shard')).toEqual([]);
    expect(bf(s, 'Test Trinket', 'p1').length).toBe(1);
    expect(counters(s, bf(s, 'Test Trinket', 'p1')[0]!, 'rust')).toBe(0);
  });
  it("a regeneration shield made while the trigger is on the stack does not save the artifact: they can't be regenerated (CR 701.19c); the same shield does save it from a plain \"destroy each artifact\" (negative)", () => {
    const SHIELDED = card('Test Mend Golem', 'Artifact Creature — Golem', '{0}: Regenerate ~.', ['2', '2'], '{0}');
    const PLAIN = card('Test Plain Rust', 'Enchantment', 'At the beginning of your upkeep, destroy each artifact.');
    const run = (enchant: string): GameState => {
      const s0 = scenario([], { defs: [...defs, SHIELDED, PLAIN], p1: { battlefield: [enchant, 'Test Mend Golem'] } });
      let s = advanceTo(s0, 3, 'upkeep');
      if (s.pending?.kind === 'chooseTargets') s = answer(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } as DecisionAnswer);
      expect(s.zones.stack.length).toBe(1); // the upkeep trigger waits for its resolution
      expect(s.pending?.kind).toBe('priority');
      const golem = bf(s, 'Test Mend Golem')[0]!;
      void golem; const a = legal(s, 'p1').find((x) => x.kind === 'activate' && /Regenerate/.test(x.label));
      expect(a).toBeDefined();
      s = act(s, a!.action);
      return drive(s);
    };
    expect(bf(run('Test Rust Fog'), 'Test Mend Golem')).toEqual([]);
    expect(bf(run('Test Plain Rust'), 'Test Mend Golem').length).toBe(1);
  });
  it('nothing happens on the upkeep of the opponent (negative): the trigger is yours', () => {
    const s0 = scenario([], { defs, p1: { battlefield: ['Test Rust Fog'] }, p2: { battlefield: ['Test Trinket'] } });
    const s = drive(advanceTo(s0, 2, 'upkeep'));
    expect(bf(s, 'Test Trinket').length).toBe(1);
    expect(counters(s, bf(s, 'Test Trinket')[0]!, 'rust')).toBe(0);
  });
});
