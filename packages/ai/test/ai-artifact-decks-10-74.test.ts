/**
 * The computer playing an affinity deck (Cranial Plating, Frogmite, Myr Enforcer, Springleaf Drum, Steel Overseer, Arcbound Ravager).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as string[]) ?? []) names.add(x);
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends (or the stop condition holds). */
function run(s: S, turn: number, stop?: (s: S) => boolean): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !(stop?.(s) ?? false); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const tail = (s: GameState, n = 24): string => logs(s).slice(-n).join(' | ');
const idx = (s: GameState, re: RegExp): number => logs(s).findIndex((l) => re.test(l));

describe('10-74: the computer with an affinity deck', () => {
  it('equips Cranial Plating before it attacks when the creatures it casts after combat cost less by affinity (Myr Enforcer for 0)', () => {
    let s = sc({
      p1: { battlefield: ['Grizzly Bears', 'Forest', 'Forest'] },
      p2: { battlefield: ['Island', 'Seat of the Synod', 'Seat of the Synod', 'Cranial Plating', 'Steel Overseer', 'Ornithopter', 'Frogmite', 'Frogmite'], hand: ['Myr Enforcer', 'Arcbound Ravager'], library: ['Island', 'Island', 'Island'] },
    });
    s = run(s, 2, (x) => x.turn.number === 2 && x.combat?.attackers !== undefined && x.combat.attackers.length > 0);
    const attack = idx(s, /^Bob attacks with/);
    const equip = idx(s, /Bob activates Cranial Plating/);
    expect(attack, tail(s)).toBeGreaterThan(-1);
    expect(equip, tail(s)).toBeGreaterThan(-1);
    expect(equip, tail(s)).toBeLessThan(attack);
  });

  it('does not tap the creature it just cast for Springleaf Drum to equip it when no creature of its can attack this turn (it stays back to block)', () => {
    let s = sc({
      p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Forest', 'Forest'] },
      p2: { battlefield: ['Seat of the Synod', 'Seat of the Synod', 'Seat of the Synod', 'Springleaf Drum', 'Cranial Plating'], hand: ['Etched Champion'], library: ['Craw Wurm', 'Craw Wurm', 'Craw Wurm'] },
    });
    s = run(s, 2);
    expect(idx(s, /Bob casts Etched Champion/), tail(s)).toBeGreaterThan(-1);
    expect(idx(s, /Bob taps Etched Champion/), tail(s)).toBe(-1);
    expect(idx(s, /Bob activates Cranial Plating/), tail(s)).toBe(-1);
  });
  it('still taps a creature for Springleaf Drum to equip before combat while a creature of its can attack', () => {
    let s = sc({
      p1: { battlefield: ['Grizzly Bears', 'Forest', 'Forest'] },
      p2: { battlefield: ['Springleaf Drum', 'Cranial Plating', 'Ornithopter', 'Wall of Stone'], library: ['Craw Wurm', 'Craw Wurm', 'Craw Wurm'] },
    });
    s = run(s, 2);
    expect(idx(s, /Bob activates Cranial Plating targeting Ornithopter/), tail(s)).toBeGreaterThan(-1);
  });
  it('equips the creature it attacks with from a land, not by tapping that creature for Springleaf Drum', () => {
    let s = sc({
      p1: { battlefield: ['Forest', 'Forest'] },
      p2: { battlefield: ['Mountain', 'Vault of Whispers', 'Springleaf Drum', 'Cranial Plating', 'Frogmite'], hand: ['Galvanic Blast'], library: ['Craw Wurm', 'Craw Wurm', 'Craw Wurm'] },
    });
    s = run(s, 2);
    expect(idx(s, /Bob taps Frogmite/), tail(s)).toBe(-1);
    expect(idx(s, /Bob attacks with Frogmite/), tail(s)).toBeGreaterThan(-1);
    expect(idx(s, /Cranial Plating becomes attached to Frogmite/), tail(s)).toBeGreaterThan(-1);
  });
  it('does not tap its only creature for Springleaf Drum to equip that creature (it could then neither attack nor block)', () => {
    let s = sc({
      p1: { battlefield: ['Llanowar Elves', 'Kalonian Tusker', 'Forest', 'Forest'] },
      p2: { battlefield: ['Island', 'Darksteel Citadel', 'Springleaf Drum', 'Ornithopter'], hand: ['Cranial Plating'], library: ['Craw Wurm', 'Craw Wurm', 'Craw Wurm'] },
    });
    s = run(s, 2);
    expect(idx(s, /Bob casts Cranial Plating/), tail(s)).toBeGreaterThan(-1);
    expect(idx(s, /Bob taps Ornithopter/), tail(s)).toBe(-1);
  });
});
