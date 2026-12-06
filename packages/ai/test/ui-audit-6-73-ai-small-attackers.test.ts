/**
 * Small attackers with a reason to attack:
 *  - an attacker none of the opponent's creatures can block (fear, CR 702.36b) attacks, whatever their size: the engine's block rules answer "could it block";
 *  - a creature with no power but a "whenever ~ attacks and isn't blocked" trigger attacks when no blocker kills it (Swamp Mosquito, CR 508.1m, 509.5);
 *  - one with neither stays home (Ornithopter), and one a blocker kills for free stays home.
 */
import { describe, expect, it } from 'vitest';
import { viewFor, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

type S = GameState & { pending: NonNullable<GameState['pending']> };
type Opts = NonNullable<Parameters<typeof scenario>[1]>;
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: Opts): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  return scenario([...names], opts) as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes and never attacks or blocks; the computer (Bob, p2) plays until turn 2 ends. Returns the names Bob attacked with. */
function bobAttacks(s: S): { attackers: string[]; s: S } {
  const attackers: string[] = [];
  for (let i = 0; i < 800 && !s.result && s.turn.number <= 2; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') {
      const v = viewFor(s, 'p2');
      const a = chooseAction(v, v.pending!, 'seed') as { answer?: { attacks?: { attacker: string }[] } };
      if (k === 'declareAttackers') attackers.push(...(a.answer?.attacks ?? []).map((x) => s.objects[x.attacker]!.defId));
      s = step(s, a);
    } else s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return { attackers, s };
}

describe('small attackers with a reason to attack', () => {
  it("Suq'Ata Assassin (fear) facing only Grizzly Bears: attacks, as the Bears can't block it", () => {
    const { attackers, s } = bobAttacks(sc({ p2: { battlefield: ["Suq'Ata Assassin"] }, p1: { battlefield: ['Grizzly Bears'] } }));
    expect(attackers).toEqual(["Suq'Ata Assassin"]);
    expect(s.players[0]!.poison).toBe(1);
  });
  it("Suq'Ata Assassin (a Human) facing only Hunted Ghoul, which can't block Humans: attacks", () => {
    const { attackers } = bobAttacks(sc({ p2: { battlefield: ["Suq'Ata Assassin"] }, p1: { battlefield: ['Hunted Ghoul'] } }));
    expect(attackers).toEqual(["Suq'Ata Assassin"]);
  });
  it("Suq'Ata Assassin facing a black 3/4 that can block it and kill it for free: stays home", () => {
    const { attackers } = bobAttacks(sc({ p2: { battlefield: ["Suq'Ata Assassin"] }, p1: { battlefield: ['Line Cutter'] } }));
    expect(attackers).toEqual([]);
  });
  it('Swamp Mosquito (0/1 flier) facing an empty board: attacks, and Alice gets a poison counter', () => {
    const { attackers, s } = bobAttacks(sc({ p2: { battlefield: ['Swamp Mosquito'] } }));
    expect(attackers).toEqual(['Swamp Mosquito']);
    expect(s.players[0]!.poison).toBe(1);
  });
  it('Swamp Mosquito facing Grizzly Bears (no flier, no reach): attacks', () => {
    const { attackers } = bobAttacks(sc({ p2: { battlefield: ['Swamp Mosquito'] }, p1: { battlefield: ['Grizzly Bears'] } }));
    expect(attackers).toEqual(['Swamp Mosquito']);
  });
  it('Swamp Mosquito facing Giant Spider (reach, kills it for free): stays home', () => {
    const { attackers } = bobAttacks(sc({ p2: { battlefield: ['Swamp Mosquito'] }, p1: { battlefield: ['Giant Spider'] } }));
    expect(attackers).toEqual([]);
  });
  it('Ornithopter (0/2 flier, nothing on attack): stays home', () => {
    const { attackers } = bobAttacks(sc({ p2: { battlefield: ['Ornithopter'] } }));
    expect(attackers).toEqual([]);
  });
});
