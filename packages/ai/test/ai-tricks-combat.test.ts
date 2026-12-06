/**
 * The computer's pump spells (Giant Growth): cast in combat when they win a fight, save a creature or make the attack lethal; kept when they would not
 * change the outcome (an unblocked attacker with no lethal, a blocker that already wins, deathtouch, destroy or exile removal); never cast in a main
 * phase with nothing to answer; always aimed at its own creature.
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

type S = GameState & { pending: NonNullable<GameState['pending']> };
type Opts = NonNullable<Parameters<typeof scenario>[1]>;
const LANDS = ['Forest', 'Mountain', 'Forest', 'Mountain'];
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
/** p2 is the computer, with the computer's stops. */
function sc(opts: Opts): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const s = scenario([...names], opts);
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
const ready = (n: string) => ({ name: n, since: -1 });

interface Plan {
  /** p2 attacks with everything on its turn (true), or p1 attacks with everything on its turn and p2 makes these blocks (blocker, attacker). */
  p2Attacks?: boolean;
  p2Blocks?: [string, string][];
  /** p1's blocks when p2 attacks (blocker, attacker). */
  p1Blocks?: [string, string][];
  /** p1 casts this in the declare blockers step: first, or in answer to the computer's spell. */
  p1Cast?: { name: string; target: [string, string]; when: 'first' | 'onStack' };
}
const casts: string[] = [];
function p1cast(s: S, name: string, target: [string, string]): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') {
    const k = s.pending.kind;
    s = ans(s, k === 'chooseTargets' ? { kind: k, targets: [{ kind: 'object', id: find(s, target[0], 'battlefield', target[1]) }] } : { kind: 'payCost', auto: true });
  }
  return s;
}
/** Plays out turn 1 (p1's) or turn 2 (p2's) combat by the plan; the computer decides everything else. Records the computer's spells and their targets. */
function play(s: S, plan: Plan): S {
  casts.length = 0;
  let p1Cast = plan.p1Cast;
  const turn = plan.p2Attacks ? 2 : 1;
  for (let i = 0; i < 800 && !s.result && s.turn.number <= turn; i++) {
    const d = s.pending, k = d.kind;
    if (d.player === 'p2') {
      if (k === 'declareAttackers' && plan.p2Attacks) {
        s = ans(s, { kind: k, attacks: (d as unknown as { candidates: { id: string }[] }).candidates.map((c) => ({ attacker: c.id, defender: 'p1' })) });
      } else if (k === 'declareBlockers' && plan.p2Blocks) {
        s = ans(s, { kind: k, blocks: plan.p2Blocks.map(([b, a]) => ({ blocker: find(s, b, 'battlefield', 'p2'), attacker: find(s, a, 'battlefield', 'p1') })) });
      } else {
        const v = viewFor(s, 'p2');
        const a = chooseAction(v, v.pending!, 'seed') as { type: string; card?: string; answer?: { kind: string; targets?: { id?: string }[] } };
        if (a.type === 'cast') casts.push(`${s.turn.step}:${s.defs[s.objects[a.card!]!.defId]!.name}`);
        if (a.answer?.kind === 'chooseTargets') for (const t of a.answer.targets ?? []) if (t.id && s.objects[t.id]) casts.push(`target:${s.objects[t.id]!.controller}`);
        s = step(s, a);
      }
      continue;
    }
    if (p1Cast && k === 'priority' && s.turn.step === 'declareBlockers' && (p1Cast.when === 'first' || s.zones.stack.length > 0)) {
      s = p1cast(s, p1Cast.name, p1Cast.target);
      p1Cast = undefined;
    } else if (k === 'declareBlockers') s = ans(s, { kind: k, blocks: (plan.p1Blocks ?? []).map(([b, a]) => ({ blocker: find(s, b, 'battlefield', 'p1'), attacker: find(s, a, 'battlefield', 'p2') })) });
    else if (k === 'declareAttackers') s = ans(s, { kind: k, attacks: plan.p2Attacks ? [] : (d as unknown as { candidates: { id: string }[] }).candidates.map((c) => ({ attacker: c.id, defender: 'p2' })) });
    else s = step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const zoneOf = (s: GameState, name: string, owner: string): string[] =>
  Object.values(s.objects).filter((o) => s.defs[o.defId]!.name === name && o.owner === owner).map((o) => o.zone);
const pumps = (): number => casts.filter((c) => c.endsWith('Giant Growth')).length;

describe('pump spells in combat', () => {
  it('its Grizzly Bears blocked by Hill Giant: Giant Growth on the Bears wins the fight', () => {
    let s = sc({ p1: { battlefield: [ready('Hill Giant')] }, p2: { battlefield: [...LANDS, ready('Grizzly Bears')], hand: ['Giant Growth'] } });
    s = play(s, { p2Attacks: true, p1Blocks: [['Hill Giant', 'Grizzly Bears']] });
    expect(casts).toEqual(['declareBlockers:Giant Growth', 'target:p2']);
    expect(zoneOf(s, 'Hill Giant', 'p1')).toEqual(['graveyard']);
    expect(zoneOf(s, 'Grizzly Bears', 'p2')).toEqual(['battlefield']);
  });
  it('its Grizzly Bears blocks Hill Giant: Giant Growth on the blocker', () => {
    let s = sc({ p1: { battlefield: [ready('Hill Giant')] }, p2: { battlefield: [...LANDS, ready('Grizzly Bears')], hand: ['Giant Growth'] } });
    s = play(s, { p2Blocks: [['Grizzly Bears', 'Hill Giant']] });
    expect(casts).toEqual(['declareBlockers:Giant Growth', 'target:p2']);
    expect(zoneOf(s, 'Grizzly Bears', 'p2')).toEqual(['battlefield']);
  });
  it('its Hill Giant blocked by Grizzly Bears already wins: Giant Growth stays in hand', () => {
    let s = sc({ p1: { battlefield: [ready('Grizzly Bears')] }, p2: { battlefield: [...LANDS, ready('Hill Giant')], hand: ['Giant Growth'] } });
    s = play(s, { p2Attacks: true, p1Blocks: [['Grizzly Bears', 'Hill Giant']] });
    expect(pumps()).toBe(0);
  });
  it('its Grizzly Bears unblocked, the human at 20: Giant Growth stays in hand', () => {
    let s = sc({ p1: { battlefield: [ready('Hill Giant')] }, p2: { battlefield: [...LANDS, ready('Grizzly Bears')], hand: ['Giant Growth'] } });
    s = play(s, { p2Attacks: true });
    expect(pumps()).toBe(0);
    expect(s.players[0]!.life).toBe(18);
  });
  it('its Grizzly Bears unblocked, the human at 5: Giant Growth for the win', () => {
    let s = sc({ p1: { battlefield: [ready('Hill Giant')] }, p2: { battlefield: [...LANDS, ready('Grizzly Bears')], hand: ['Giant Growth'] } });
    s.players[0]!.life = 5;
    s = play(s, { p2Attacks: true });
    expect(s.result?.winner).toBe('p2');
  });
  it('its Grizzly Bears blocked by deathtouch Typhoid Rats: no Giant Growth (it changes nothing)', () => {
    let s = sc({ p1: { battlefield: [ready('Typhoid Rats')] }, p2: { battlefield: [...LANDS, ready('Grizzly Bears')], hand: ['Giant Growth'] } });
    s = play(s, { p2Attacks: true, p1Blocks: [['Typhoid Rats', 'Grizzly Bears']] });
    expect(pumps()).toBe(0);
  });
  it('the human pumps the attacking Hill Giant past its blocking Bears: one Giant Growth is not enough, so it is kept', () => {
    let s = sc({ p1: { battlefield: [...LANDS, ready('Hill Giant')], hand: ['Giant Growth'] }, p2: { battlefield: [...LANDS, ready('Grizzly Bears')], hand: ['Giant Growth'] } });
    s = play(s, { p2Blocks: [['Grizzly Bears', 'Hill Giant']], p1Cast: { name: 'Giant Growth', target: ['Hill Giant', 'p1'], when: 'first' } });
    expect(pumps()).toBe(0);
  });
  it('the human answers its Giant Growth with one on the blocker: its second Giant Growth still wins the fight', () => {
    let s = sc({ p1: { battlefield: [...LANDS, ready('Hill Giant')], hand: ['Giant Growth'] }, p2: { battlefield: [...LANDS, ready('Grizzly Bears')], hand: ['Giant Growth', 'Giant Growth'] } });
    s = play(s, { p2Attacks: true, p1Blocks: [['Hill Giant', 'Grizzly Bears']], p1Cast: { name: 'Giant Growth', target: ['Hill Giant', 'p1'], when: 'onStack' } });
    expect(pumps()).toBe(2);
    expect(zoneOf(s, 'Hill Giant', 'p1')).toEqual(['graveyard']);
    expect(zoneOf(s, 'Grizzly Bears', 'p2')).toEqual(['battlefield']);
  });
  it('Doom Blade in answer to its Giant Growth: the second Giant Growth is kept', () => {
    let s = sc({ p1: { battlefield: ['Swamp', 'Swamp', ready('Hill Giant')], hand: ['Doom Blade'] }, p2: { battlefield: [...LANDS, ready('Grizzly Bears')], hand: ['Giant Growth', 'Giant Growth'] } });
    s = play(s, { p2Attacks: true, p1Blocks: [['Hill Giant', 'Grizzly Bears']], p1Cast: { name: 'Doom Blade', target: ['Grizzly Bears', 'p2'], when: 'onStack' } });
    expect(pumps()).toBe(1);
    expect(zoneOf(s, 'Giant Growth', 'p2').sort()).toEqual(['graveyard', 'hand']);
  });
  it('no attack possible (its creature is new), the human has a creature: Giant Growth is never cast in a main phase', () => {
    let s = sc({ p1: { battlefield: [ready('Hill Giant')] }, p2: { battlefield: [...LANDS, 'Grizzly Bears'], hand: ['Giant Growth'] } });
    s = play(s, { p2Attacks: true });
    expect(pumps()).toBe(0);
  });
  it('every Giant Growth above went on its own creature', () => {
    let s = sc({ p1: { battlefield: [ready('Grizzly Bears'), ready('Grizzly Bears')] }, p2: { battlefield: [...LANDS, ready('Grizzly Bears')], hand: ['Giant Growth'] } });
    s = play(s, { p2Attacks: true, p1Blocks: [['Grizzly Bears', 'Grizzly Bears']] });
    expect(casts.filter((c) => c.startsWith('target:'))).toEqual(['target:p2']);
  });
});
