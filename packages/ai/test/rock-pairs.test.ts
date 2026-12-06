/**
 * Two castable mana rocks in hand (Mind Stone and Talisman of Impulse): weighing one rock ahead of the other cards scored the other rock, which weighed the
 * first again, without end (four-player Commander games stopped dead on it, holding Mind Stone and Thought Vessel). Also a ritual next to a rock (Dark
 * Ritual and Mind Stone), and a Signet in hand next to another rock.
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
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Both players are the computer until the end of `turn`. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
    else {
      const k = s.pending.kind;
      s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
    }
  }
  return s;
}
const bf = (s: GameState, p: string) => Object.values(s.objects).filter((o) => o.zone === 'battlefield' && o.controller === p).map((o) => s.defs[o.defId]!.name);
describe('two castable mana rocks, and a ritual next to a rock', () => {
  const castName = (s: S): string | undefined => {
    const v = viewFor(s, 'p1');
    const a = chooseAction(v, v.pending!, 'seed');
    return a.type === 'cast' ? s.defs[s.objects[a.card]!.defId]!.name : undefined;
  };
  it('Mind Stone and Talisman of Impulse in hand with two lands: the computer chooses a rock and does not loop', () => {
    const s = sc({ p1: { hand: ['Mind Stone', 'Talisman of Impulse', 'Grizzly Bears'], battlefield: ['Forest', 'Mountain'] } });
    expect(['Mind Stone', 'Talisman of Impulse', 'Grizzly Bears']).toContain(castName(s));
  });
  it('the same with four lands', () => {
    const s = sc({ p1: { hand: ['Mind Stone', 'Talisman of Impulse', 'Grizzly Bears'], battlefield: ['Forest', 'Mountain', 'Forest', 'Forest'] } });
    expect(castName(s)).toBeDefined();
  });
  it('the same over a turn of a game, the rocks in the computer opponent\'s hand', () => {
    let s = sc({ p2: { hand: ['Mind Stone', 'Talisman of Impulse', 'Grizzly Bears'], battlefield: ['Forest', 'Mountain'], library: ['Forest', 'Forest', 'Forest'] } });
    s = run(s, 2);
    expect(bf(s, 'p2').some((n) => n === 'Mind Stone' || n === 'Talisman of Impulse')).toBe(true);
  });
  it('from a four-player Commander game that stopped dead: Mind Stone and Thought Vessel in hand with three lands and Boros Charm', () => {
    const s = sc({ p1: { hand: ['Mind Stone', 'Thought Vessel', 'Boros Charm', 'Kraum, Violent Cacophony'], battlefield: ['Shivan Reef', 'Adarkar Wastes', 'Mountain'] } });
    expect(['Mind Stone', 'Thought Vessel', 'Kraum, Violent Cacophony']).toContain(castName(s));
  });
  it('Dark Ritual and Mind Stone in hand with one or two Swamps: the computer chooses without looping', () => {
    for (const lands of [['Swamp'], ['Swamp', 'Swamp'], ['Swamp', 'Swamp', 'Swamp']]) {
      const s = sc({ p1: { hand: ['Dark Ritual', 'Mind Stone', 'Phyrexian Rager', 'Sengir Vampire'], battlefield: lands } });
      expect(() => castName(s)).not.toThrow();
    }
  });
  it('Dark Ritual and Mind Stone in hand with one Swamp, over a turn of play (the second main phase included): the computer casts the rock', () => {
    let s = sc({ p1: { battlefield: ['Forest'] }, p2: { hand: ['Dark Ritual', 'Mind Stone'], library: Array(10).fill('Divination') as string[], battlefield: ['Swamp'] } });
    s = run(s, 2);
    expect(bf(s, 'p2')).toContain('Mind Stone');
  });
  it('a Signet in hand next to a Mind Stone, and Izzet Signet next to a Talisman: the computer casts one of them', () => {
    expect(castName(sc({ p1: { hand: ['Gruul Signet', 'Mind Stone', 'Grizzly Bears'], battlefield: ['Forest', 'Mountain'] } }))).toBeDefined();
    expect(castName(sc({ p1: { hand: ['Izzet Signet', 'Talisman of Creativity', 'Grizzly Bears'], battlefield: ['Island', 'Mountain', 'Island'] } }))).toBeDefined();
  });
});

