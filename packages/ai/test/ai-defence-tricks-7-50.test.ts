/**
 * The computer's pump spells against the opponent's removal in combat: a creature that a destroy spell on the stack kills anyway (Doom Blade on its
 * blocker) gets no Giant Growth, though the pump would have won the fight (CR 608.2, 701.8); against damage the pump survives
 * (Shock) the pump is still cast. Also guards the defensive cases that were already right: Fog only against a lethal attack or one it blocks first,
 * a flash deathtouch blocker, no pump on a blocker that deathtouch kills.
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';

type S = GameState & { pending: NonNullable<GameState['pending']> };
type Z = { battlefield?: string[]; hand?: string[] };
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, player: string, answer: unknown): S => step(s, { type: 'answer', player, decisionId: s.pending.id, answer });
const bot = (s: S, p: string): S => { const v = viewFor(s, p as never); return step(s, chooseAction(v, v.pending!, 'seed')); };
const F4 = ['Forest', 'Forest', 'Forest', 'Forest'];

interface Plan {
  /** Who attacks with everything: p1 (Alice) on turn 1, or p2 (Bob, the computer) on turn 2. */
  attacker: 'p1' | 'p2';
  /** Alice's fixed blocks when Bob attacks, or Bob's when Alice attacks (blocker, attacker); the computer chooses its own otherwise. */
  blocks?: [string, string][];
  /** Alice casts this at her first priority in the declare blockers step, aimed at Bob's creature. */
  aliceCast?: [string, string];
  bobLife?: number;
}
function play(p1: Z, p2: Z, plan: Plan): S {
  const names = new Set<string>();
  for (const z of [p1, p2]) for (const l of Object.values(z)) for (const n of l ?? []) names.add(n);
  let s = scenario([...names], { stops: AI_STOPS, p1: p1 as never, p2: p2 as never }) as S;
  if (plan.bobLife !== undefined) s.players[1]!.life = plan.bobLife;
  const turn = plan.attacker === 'p1' ? 1 : 2;
  let cast = plan.aliceCast;
  for (let i = 0; i < 400 && !s.result && s.turn.number <= turn; i++) {
    const d = s.pending as S['pending'] & { candidates?: { id: string }[] };
    const mine = s.turn.number === turn;
    if (d.kind === 'declareAttackers') {
      s = ans(s, d.player, { kind: d.kind, attacks: mine && d.player === plan.attacker ? d.candidates!.map((c) => ({ attacker: c.id, defender: plan.attacker === 'p1' ? 'p2' : 'p1' })) : [] });
    } else if (d.kind === 'declareBlockers' && mine && (plan.blocks || d.player === 'p1')) {
      const other = d.player === 'p1' ? 'p2' : 'p1';
      s = ans(s, d.player, { kind: d.kind, blocks: (plan.blocks ?? []).map(([b, a]) => ({ blocker: find(s, b, 'battlefield', d.player), attacker: find(s, a, 'battlefield', other) })) });
    } else if (d.player === 'p2') s = bot(s, 'p2');
    else if (cast && mine && d.kind === 'priority' && s.turn.step === 'declareBlockers') {
      s = step(s, { type: 'cast', player: 'p1', card: find(s, cast[0], 'hand', 'p1') });
      while (s.pending.player === 'p1' && s.pending.kind !== 'priority') {
        const k = s.pending.kind;
        s = ans(s, 'p1', k === 'chooseTargets' ? { kind: k, targets: [{ kind: 'object', id: find(s, cast[1], 'battlefield', 'p2') }] } : { kind: 'payCost', auto: true });
      }
      cast = undefined;
    } else s = d.kind === 'priority' ? step(s, { type: 'pass', player: 'p1' }) : bot(s, 'p1');
  }
  return s;
}
const bobCasts = (s: GameState, name: string): number => s.log.filter((e) => e.text.startsWith(`Bob casts ${name}`)).length;
const zones = (s: GameState, name: string, owner: string): string[] =>
  Object.values(s.objects).filter((o) => s.defs[o.defId]!.name === name && o.owner === owner).map((o) => o.zone).sort();

describe('pumps against removal in combat', () => {
  it('Alice Doom Blades the Bears blocking her Hill Giant: Giant Growth is kept (it can\'t save the Bears)', () => {
    const s = play({ battlefield: ['Swamp', 'Swamp', 'Hill Giant'], hand: ['Doom Blade'] }, { battlefield: [...F4, 'Grizzly Bears'], hand: ['Giant Growth'] },
      { attacker: 'p1', blocks: [['Grizzly Bears', 'Hill Giant']], aliceCast: ['Doom Blade', 'Grizzly Bears'] });
    expect(bobCasts(s, 'Giant Growth')).toBe(0);
    expect(zones(s, 'Giant Growth', 'p2')).toEqual(['hand']);
  });
  it('without the Doom Blade the same block gets Giant Growth and wins the fight', () => {
    const s = play({ battlefield: ['Hill Giant'] }, { battlefield: [...F4, 'Grizzly Bears'], hand: ['Giant Growth'] }, { attacker: 'p1', blocks: [['Grizzly Bears', 'Hill Giant']] });
    expect(bobCasts(s, 'Giant Growth')).toBe(1);
    expect(zones(s, 'Hill Giant', 'p1')).toEqual(['graveyard']);
    expect(zones(s, 'Grizzly Bears', 'p2')).toEqual(['battlefield']);
  });
  it('Alice Shocks the blocking Bears: Giant Growth is still cast (the Bears outlive the Shock and take the Hill Giant down)', () => {
    const s = play({ battlefield: ['Mountain', 'Hill Giant'], hand: ['Shock'] }, { battlefield: [...F4, 'Grizzly Bears'], hand: ['Giant Growth'] },
      { attacker: 'p1', blocks: [['Grizzly Bears', 'Hill Giant']], aliceCast: ['Shock', 'Grizzly Bears'] });
    expect(bobCasts(s, 'Giant Growth')).toBe(1);
    expect(zones(s, 'Hill Giant', 'p1')).toEqual(['graveyard']);
  });
});

describe('defending with tricks (already right, guarded)', () => {
  it('its Bears blocks deathtouch Typhoid Rats: no Giant Growth', () => {
    const s = play({ battlefield: ['Typhoid Rats'] }, { battlefield: [...F4, 'Grizzly Bears'], hand: ['Giant Growth'] }, { attacker: 'p1', blocks: [['Grizzly Bears', 'Typhoid Rats']] });
    expect(bobCasts(s, 'Giant Growth')).toBe(0);
  });
  it('its Bears chump-blocks Colossal Dreadmaw: no Giant Growth (the pump neither kills the 6/6 nor saves the Bears)', () => {
    const s = play({ battlefield: ['Colossal Dreadmaw'] }, { battlefield: [...F4, 'Grizzly Bears'], hand: ['Giant Growth'] }, { attacker: 'p1', blocks: [['Grizzly Bears', 'Colossal Dreadmaw']] });
    expect(bobCasts(s, 'Giant Growth')).toBe(0);
  });
  it('Grizzly Bears attacks, the computer at 20 with no creature: Fog is kept', () => {
    const s = play({ battlefield: ['Grizzly Bears'] }, { battlefield: F4, hand: ['Fog'] }, { attacker: 'p1' });
    expect(bobCasts(s, 'Fog')).toBe(0);
    expect(s.players[1]!.life).toBe(18);
  });
  it('two Grizzly Bears attack the computer at 3: Fog', () => {
    const s = play({ battlefield: ['Grizzly Bears', 'Grizzly Bears'] }, { battlefield: F4, hand: ['Fog'] }, { attacker: 'p1', bobLife: 3 });
    expect(bobCasts(s, 'Fog')).toBe(1);
    expect(s.players[1]!.life).toBe(3);
  });
  it('two Hill Giants attack the computer at 5 with one Bears: it blocks one, then Fogs (the Bears lives too)', () => {
    const s = play({ battlefield: ['Hill Giant', 'Hill Giant'] }, { battlefield: [...F4, 'Grizzly Bears'], hand: ['Fog'] }, { attacker: 'p1', bobLife: 5 });
    expect(bobCasts(s, 'Fog')).toBe(1);
    expect(s.players[1]!.life).toBe(5);
    expect(zones(s, 'Grizzly Bears', 'p2')).toEqual(['battlefield']);
  });
  it('Hill Giant attacks: Ambush Viper is flashed in and blocks it', () => {
    const s = play({ battlefield: ['Hill Giant'] }, { battlefield: [...F4, 'Grizzly Bears'], hand: ['Ambush Viper'] }, { attacker: 'p1' });
    expect(bobCasts(s, 'Ambush Viper')).toBe(1);
    expect(zones(s, 'Hill Giant', 'p1')).toEqual(['graveyard']);
    expect(s.players[1]!.life).toBe(20);
  });
});
