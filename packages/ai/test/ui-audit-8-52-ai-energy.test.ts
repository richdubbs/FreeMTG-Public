/**
 * The computer and energy (CR 107.14, 118.3): an ability paid with energy only ("Pay {E}{E}: Put a +1/+1 counter on this creature.", Longtusk Cub;
 * "Pay {E}{E}{E}: Create a 1/1 ... Thopter", Whirler Virtuoso) is used; one whose effect ends with the turn ("Pay {E}: This Vehicle gains lifelink until
 * end of turn.", Aethersphere Harvester) only in a combat its source is in, and lifelink only at low life. Aether Hub's energy is spent only for a color
 * the other mana can't give. A player's counters are told once in the log (CR 122.1), and rad counters (CR 729) are told as they mill and cost life.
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
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Forest'): string[] => Array(n).fill(name) as string[];
const energy = (s: GameState, p = 'p2'): number => s.players.find((x) => x.id === p)!.counters['energy'] ?? 0;
const named = (s: GameState, name: string) => Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === name);

describe('the computer uses abilities paid with energy (CR 107.14, 118.3)', () => {
  it('Longtusk Cub with 4 energy grows twice, attacks and gets 2 more', () => {
    let s = sc({ p2: { battlefield: ['Longtusk Cub', ...lands(2)] } });
    s.players[1]!.counters['energy'] = 4;
    s = run(s, 2);
    expect(named(s, 'Longtusk Cub')[0]!.counters['+1/+1']).toBe(2);
    expect(s.players[0]!.life).toBe(16);
    expect(energy(s)).toBe(2);
  });
  it('Whirler Virtuoso with 3 energy makes a flying Thopter', () => {
    let s = sc({ p2: { battlefield: ['Whirler Virtuoso', ...lands(2, 'Island')] } });
    s.players[1]!.counters['energy'] = 3;
    s = run(s, 2);
    expect(logs(s)).toContain('The ability of Whirler Virtuoso resolves: Bob creates a Thopter token.');
    expect(energy(s)).toBe(0);
  });
});

describe('energy for an effect that ends with the turn is paid only when it does something', () => {
  it('Aethersphere Harvester at 4 life: no lifelink on the opponent\'s end step; lifelink while it attacks', () => {
    let s = sc({ p2: { battlefield: ['Aethersphere Harvester', 'Grizzly Bears', ...lands(2)] } });
    s.players[1]!.counters['energy'] = 2; s.players[1]!.life = 4;
    s = run(s, 1);
    expect(energy(s)).toBe(2);
    s = run(s, 2);
    expect(logs(s)).toContain('Bob activates Aethersphere Harvester: Pay {E}: Aethersphere Harvester gains lifelink until end of turn.');
    expect(s.players[1]!.life).toBe(7);
    expect(energy(s)).toBe(1);
  });
  it('Aethersphere Harvester at 20 life keeps its energy', () => {
    let s = sc({ p2: { battlefield: ['Aethersphere Harvester', 'Grizzly Bears', ...lands(2)] } });
    s.players[1]!.counters['energy'] = 2;
    s = run(s, 2);
    expect(s.players[0]!.life).toBe(17);
    expect(energy(s)).toBe(2);
  });
});

describe('Aether Hub\'s energy is spent only for a color', () => {
  it('Grizzly Bears with Aether Hub and a Forest: the Hub gives {C}, the energy is kept', () => {
    let s = sc({ p2: { hand: ['Grizzly Bears'], battlefield: ['Aether Hub', 'Forest'] } });
    s.players[1]!.counters['energy'] = 1;
    s = run(s, 2);
    expect(named(s, 'Grizzly Bears')[0]!.zone).toBe('battlefield');
    expect(energy(s)).toBe(1);
  });
  it('Llanowar Elves with Aether Hub and an Island: the energy pays for {G}', () => {
    let s = sc({ p2: { hand: ['Llanowar Elves'], battlefield: ['Aether Hub', 'Island'] } });
    s.players[1]!.counters['energy'] = 1;
    s = run(s, 2);
    expect(named(s, 'Llanowar Elves')[0]!.zone).toBe('battlefield');
    expect(logs(s)).toContain('Bob pays 1 energy (cost of Aether Hub\'s mana ability).');
    expect(energy(s)).toBe(0);
  });
});

describe('the log tells a player\'s counters once (CR 122.1)', () => {
  it('Longtusk Cub\'s 2 energy: "Bob gets 2 energy counters." and no second line', () => {
    let s = sc({ p2: { battlefield: ['Longtusk Cub', ...lands(2)] } });
    s = run(s, 2);
    expect(logs(s).filter((l) => l === 'The ability of Longtusk Cub resolves: Bob gets 2 energy counters.')).toHaveLength(1);
    expect(logs(s).some((l) => /energy counters? put on Bob/.test(l))).toBe(false);
  });
  it('Ezuri\'s experience counter is told once', () => {
    let s = sc({ p2: { hand: ['Grizzly Bears'], battlefield: ['Ezuri, Claw of Progress', ...lands(2)] } });
    s = run(s, 2);
    expect(s.players[1]!.counters['experience']).toBe(1);
    expect(logs(s).filter((l) => /experience counter/.test(l) && !/triggers/.test(l))).toEqual(['The ability of Ezuri, Claw of Progress resolves: Bob gets 1 experience counter.']);
  });
});

describe('rad counters (CR 729)', () => {
  it('the computer with 3 rad counters: its precombat main phase mills 3, loses 3 life, and the counters coming off are told once', () => {
    let s = sc({ p2: { battlefield: lands(2), library: ['Grizzly Bears', 'Llanowar Elves', 'Hill Giant', 'Grizzly Bears'] } });
    s.players[1]!.counters['rad'] = 3;
    s = run(s, 2, (x) => x.turn.number === 2 && x.turn.step !== 'upkeep' && x.turn.step !== 'draw' && x.turn.step !== 'main1' && x.turn.step !== 'untap');
    expect(logs(s)).toContain('Bob mills Llanowar Elves, Hill Giant, Grizzly Bears.');
    expect(logs(s)).toContain('Bob loses 3 life (Rad counters). Life: 17.');
    expect(logs(s).filter((l) => /rad counter/.test(l) && !/triggers|ability/.test(l))).toEqual(['Bob loses 3 rad counters.']);
    expect(s.players[1]!.counters['rad']).toBeUndefined();
  });
});
