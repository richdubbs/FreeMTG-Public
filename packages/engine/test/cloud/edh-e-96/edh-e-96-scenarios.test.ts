/**
 * edh-e-96 (Commander group E, counters/replace leftovers): the round's readings played through the engine with synthetic cards compiled by the game's default compiler
 * (wordings invented, design 6.10). Each test is named after the rule it checks, with its negative case. CR cites checked against the Comprehensive Rules text of 2026-09-25.
 *
 *   CR 115.1, 110.2, 406.1, 608.2d   "Choose two target creatures controlled by the same player. Exile one of those creatures and put two +1/+1 counters on the other." (Cannibalize)
 *   CR 115.1, 701.21a, 608.2d        "Choose two target creatures controlled by the same opponent. That player chooses and sacrifices one of those creatures. Put a -1/-1 counter on the other." (Retribution)
 *   CR 602.2, 608.2c, 608.2h, 120.3  "{0}: Put a +1/+1 counter on this creature. If this is the third time this ability has resolved this turn, remove all +1/+1 counters from this creature, and it deals
 *                                    that much damage to each creature and each player." (Ashling the Pilgrim)
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId, TargetChoice } from '../../../src/index';
import { act, answer, find, life, pass, reject, scenario } from '../../m3/scenario';
import { card, counters, full } from '../cmd3/helpers';

type Pick = (d: NonNullable<GameState['pending']>) => unknown;
/** Answer every decision with `pick` (else its first or least answer) until the stack is empty and a player has priority. */
function run(s0: GameState, pick: Pick = () => undefined): GameState {
  let s = s0;
  for (let guard = 0; s.pending && guard < 80; guard++) {
    const d = s.pending;
    const mine = pick(d);
    if (d.kind === 'priority') { if (s.zones.stack.length === 0) break; s = pass(s); continue; }
    if (mine !== undefined) { s = answer(s, mine as never); continue; }
    if (d.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (d.kind === 'chooseObjects') s = answer(s, { kind: 'chooseObjects', ids: (d as { options: ObjectId[] }).options.slice(0, (d as { min: number }).min) });
    else if (d.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true });
    else break;
  }
  return s;
}
const obj = (id: ObjectId): TargetChoice => ({ kind: 'object', id });
const cast = (s: GameState, name: string, targets: TargetChoice[][] = [], pick: Pick = () => undefined): GameState => {
  const queue = [...targets];
  return run(act(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') }), (d) => (d.kind === 'chooseTargets' && queue.length > 0 ? { kind: 'chooseTargets', targets: queue.shift() } : pick(d)));
};
const onBattlefield = (s: GameState, id: ObjectId): boolean => s.zones.battlefield.includes(id);
const exiled = (s: GameState): string[] => s.zones.exile.map((id) => s.defs[s.objects[id]!.defId]!.name);

describe('CR 115.1, 110.2, 406.1, 608.2d: "Choose two target creatures controlled by the same player. Exile one of those creatures and put two +1/+1 counters on the other."', () => {
  const CANNIBAL = card('Test Cannibal', 'Sorcery', 'Choose two target creatures controlled by the same player. Exile one of those creatures and put two +1/+1 counters on the other.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const OX = card('Test Ox', 'Creature — Ox', '', ['2', '5']);
  const DEFS = [CANNIBAL, BEAR, OX];
  it('is understood', () => expect(full(CANNIBAL)).toBe(true));
  it('the CASTER chooses which target is exiled; the other one gets the counters', () => {
    const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Cannibal'] }, p2: { battlefield: ['Test Bear', 'Test Ox'] } });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    const ox = find(s0, 'Test Ox', 'battlefield', 'p2');
    const asked: string[] = [];
    const s = cast(s0, 'Test Cannibal', [[obj(bear), obj(ox)]], (d) => { if (d.kind === 'chooseObjects') { asked.push(d.player); return { kind: 'chooseObjects', ids: [bear] }; } return undefined; });
    expect(asked).toEqual(['p1']);
    expect(onBattlefield(s, bear)).toBe(false);
    expect(exiled(s)).toEqual(['Test Bear']);
    expect(onBattlefield(s, ox)).toBe(true);
    expect(counters(s, ox, '+1/+1')).toBe(2);
  });
  it('the other choice works the same way round: the Ox is exiled and the Bear gets the counters', () => {
    const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Cannibal'] }, p2: { battlefield: ['Test Bear', 'Test Ox'] } });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    const ox = find(s0, 'Test Ox', 'battlefield', 'p2');
    const s = cast(s0, 'Test Cannibal', [[obj(bear), obj(ox)]], (d) => (d.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: [ox] } : undefined));
    expect(exiled(s)).toEqual(['Test Ox']);
    expect(counters(s, bear, '+1/+1')).toBe(2);
    expect(counters(s, ox, '+1/+1')).toBe(0);
  });
  it('NEGATIVE: with one creature controlled by each player there is no pair of targets with a common controller (110.2), so the spell cannot be cast', () => {
    const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Cannibal'], battlefield: ['Test Ox'] }, p2: { battlefield: ['Test Bear'] } });
    expect(reject(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Cannibal', 'hand', 'p1') }).message).toMatch(/no legal/);
  });
  it('NEGATIVE: two creatures of YOURS are a legal pair (any one player will do): the spell exiles one of them, the other gets the counters', () => {
    const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Cannibal'], battlefield: ['Test Bear', 'Test Ox'] } });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p1');
    const ox = find(s0, 'Test Ox', 'battlefield', 'p1');
    const s = cast(s0, 'Test Cannibal', [[obj(bear), obj(ox)]], (d) => (d.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: [ox] } : undefined));
    expect(exiled(s)).toEqual(['Test Ox']);
    expect(counters(s, bear, '+1/+1')).toBe(2);
  });
});

describe('CR 115.1, 701.21a, 608.2d: "Choose two target creatures controlled by the same opponent. That player chooses and sacrifices one of those creatures. Put a -1/-1 counter on the other."', () => {
  const PUNISH = card('Test Punisher', 'Sorcery', 'Choose two target creatures controlled by the same opponent. That player chooses and sacrifices one of those creatures. Put a -1/-1 counter on the other.');
  const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2']);
  const OX = card('Test Ox', 'Creature — Ox', '', ['2', '5']);
  const DEFS = [PUNISH, BEAR, OX];
  it('is understood', () => expect(full(PUNISH)).toBe(true));
  it('the creatures\' CONTROLLER chooses which one they sacrifice; the other gets a -1/-1 counter', () => {
    const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Punisher'] }, p2: { battlefield: ['Test Bear', 'Test Ox'] } });
    const bear = find(s0, 'Test Bear', 'battlefield', 'p2');
    const ox = find(s0, 'Test Ox', 'battlefield', 'p2');
    const asked: string[] = [];
    const s = cast(s0, 'Test Punisher', [[obj(bear), obj(ox)]], (d) => { if (d.kind === 'chooseObjects') { asked.push(d.player); return { kind: 'chooseObjects', ids: [ox] }; } return undefined; });
    expect(asked).toEqual(['p2']);
    expect(onBattlefield(s, ox)).toBe(false);
    expect(s.zones.graveyard.p2!.map((id) => s.defs[s.objects[id]!.defId]!.name)).toContain('Test Ox');
    expect(onBattlefield(s, bear)).toBe(true);
    expect(counters(s, bear, '-1/-1')).toBe(1);
  });
  it('NEGATIVE: the sacrificed creature gets no counter, and a creature of yours is never a candidate (no legal pair of targets with only one opposing creature)', () => {
    const s0 = scenario([], { defs: DEFS, p1: { hand: ['Test Punisher'], battlefield: ['Test Ox'] }, p2: { battlefield: ['Test Bear'] } });
    expect(reject(s0, { type: 'cast', player: 'p1', card: find(s0, 'Test Punisher', 'hand', 'p1') }).message).toMatch(/no legal/);
    const t0 = scenario([], { defs: DEFS, p1: { hand: ['Test Punisher'] }, p2: { battlefield: ['Test Bear', 'Test Ox'] } });
    const bear = find(t0, 'Test Bear', 'battlefield', 'p2');
    const ox = find(t0, 'Test Ox', 'battlefield', 'p2');
    const s = cast(t0, 'Test Punisher', [[obj(bear), obj(ox)]], (d) => (d.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: [bear] } : undefined));
    expect(counters(s, bear, '-1/-1')).toBe(0);
    expect(counters(s, ox, '-1/-1')).toBe(1);
  });
});

describe('CR 602.2, 608.2c, 608.2h, 120.3: "{0}: Put a +1/+1 counter on this creature. If this is the third time this ability has resolved this turn, remove all +1/+1 counters from this creature, and it deals that much damage to each creature and each player."', () => {
  const PILGRIM = card('Test Pilgrim', 'Legendary Creature — Elemental Shaman', '{0}: Put a +1/+1 counter on this creature. If this is the third time this ability has resolved this turn, remove all +1/+1 counters from this creature, and it deals that much damage to each creature and each player.', ['1', '9']);
  const OX = card('Test Ox', 'Creature — Ox', '', ['2', '9']);
  const DEFS = [PILGRIM, OX];
  const activate = (s: GameState, id: ObjectId): GameState => run(act(s, { type: 'activate', player: 'p1', source: id, ability: 'p:0:0' } as never));
  it('is understood', () => expect(full(PILGRIM)).toBe(true));
  it('the first and second resolutions only put a counter; the third removes ALL counters and deals that many damage (the counters it took, three) to each creature and each player', () => {
    let s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Pilgrim'] }, p2: { battlefield: ['Test Ox'] } });
    const me = find(s, 'Test Pilgrim', 'battlefield', 'p1');
    const ox = find(s, 'Test Ox', 'battlefield', 'p2');
    const l1 = life(s, 'p1');
    const l2 = life(s, 'p2');
    s = activate(s, me);
    expect(counters(s, me, '+1/+1')).toBe(1);
    s = activate(s, me);
    expect(counters(s, me, '+1/+1')).toBe(2);
    expect(life(s, 'p1')).toBe(l1);
    expect(s.objects[ox]!.damage).toBe(0);
    s = activate(s, me);
    expect(counters(s, me, '+1/+1')).toBe(0);
    expect(s.objects[ox]!.damage).toBe(3);
    expect(life(s, 'p1')).toBe(l1 - 3);
    expect(life(s, 'p2')).toBe(l2 - 3);
  });
  it('NEGATIVE: a fourth resolution in the same turn is not the third time: it only puts a counter', () => {
    let s = scenario([], { defs: DEFS, p1: { battlefield: ['Test Pilgrim'] }, p2: { battlefield: ['Test Ox'] } });
    const me = find(s, 'Test Pilgrim', 'battlefield', 'p1');
    const l2 = life(s, 'p2');
    for (let i = 0; i < 4; i++) s = activate(s, me);
    expect(counters(s, me, '+1/+1')).toBe(1);
    expect(life(s, 'p2')).toBe(l2 - 3);
  });
});
