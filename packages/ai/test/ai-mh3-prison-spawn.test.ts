/**
 * "At the beginning of your first main phase, sacrifice ~ unless you pay {E}" (Static Prison, CR 118.12, 610.3): the computer pays to keep a Static
 * Prison only while it still holds the exiled permanent. Once that card left exile (a processor put it into the graveyard), the Prison is worth nothing
 * and the energy is kept for a Prison that still holds something.
 * Also: the computer kills the player with "{1}{C}, Sacrifice an Eldrazi: 2 damage to any target" (Spawn-Gang Commander) when it can pay the mana.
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
/** p2 (Bob) is the computer, with the computer's stops. */
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(typeof x === 'string' ? x : x.name);
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes and never attacks or blocks; the computer decides; to the end of turn `turn`. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, blockAll(s)) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
function blockAll(s: S): unknown {
  const attackers = (s.combat?.attackers ?? []).map((a) => (a as { id?: string; attacker?: string }).attacker ?? (a as { id?: string }).id);
  const mine = Object.values(s.objects).filter((o) => o.zone === 'battlefield' && o.controller === 'p1' && s.defs[o.defId]?.name === 'Grizzly Bears').map((o) => o.id);
  return { kind: 'declareBlockers', blocks: attackers.map((attacker, i) => ({ blocker: mine[i], attacker })).filter((b) => b.blocker) };
}
const zone = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;
const energy = (s: GameState): number => s.players.find((x) => x.id === 'p2')!.counters['energy'] ?? 0;

describe('the computer pays for Static Prison only while it holds something (CR 118.12, 610.3)', () => {
  it('a Static Prison that holds nothing is not paid for: it is sacrificed and the energy is kept', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Static Prison', 'Plains'] } });
    s.players[1]!.counters['energy'] = 1;
    s = run(s, 2);
    expect(zone(s, 'Static Prison')).toBe('graveyard');
    expect(energy(s)).toBe(1);
  });

  it('a Static Prison that holds a creature is paid for', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { hand: ['Static Prison'], battlefield: ['Plains'] } });
    s = run(s, 2);
    expect(zone(s, 'Grizzly Bears')).toBe('exile');
    expect(energy(s)).toBe(2);
    s = run(s, 4);
    expect(zone(s, 'Static Prison')).toBe('battlefield');
    expect(zone(s, 'Grizzly Bears')).toBe('exile');
    expect(energy(s)).toBe(1);
  });
});

describe('the computer finishes the player with a sacrifice outlet that has a mana cost (CR 602.2, 704.5a)', () => {
  it('Spawn-Gang Commander ({1}{C}, Sacrifice an Eldrazi: 2 damage) kills Alice at 2 life when the attack would not', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Spawn-Gang Commander', 'Eldrazi Repurposer', 'Mountain', 'Mountain', 'Wastes'] } });
    s.players[0]!.life = 2;
    s = run(s, 2);
    expect(s.result).toBeTruthy();
    expect(s.log.map((e) => e.text).some((t) => /Spawn-Gang Commander deals 2 damage to Alice/.test(t))).toBe(true);
  });

  it('without the {C} to pay for it, the computer does not sacrifice for nothing', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: ['Spawn-Gang Commander', 'Eldrazi Repurposer', 'Mountain', 'Mountain'] } });
    s.players[0]!.life = 2;
    s = run(s, 2);
    expect(s.result).toBeNull();
    expect(zone(s, 'Spawn-Gang Commander')).toBe('battlefield');
  });
});
