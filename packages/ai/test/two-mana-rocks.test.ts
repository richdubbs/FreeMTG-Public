/**
 * Two mana rocks in hand (Sol Ring and Mind Stone): weighing one rock against the other cards scored the other rock, which weighed the first again,
 * without end. The bot now chooses in its main phase and casts a rock.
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
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
    else s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const bf = (s: GameState, p: string) => Object.values(s.objects).filter((o) => o.zone === 'battlefield' && o.controller === p).map((o) => s.defs[o.defId]!.name);
const casts = (s: GameState) => s.log.map((e) => e.text).filter((t) => /Bob casts|Bob plays/.test(t));

describe('two mana rocks in hand', () => {
  it('Sol Ring, Mind Stone and Grizzly Bears with two lands: the bot casts a rock and does not freeze', () => {
    let s = sc({ p2: { hand: ['Sol Ring', 'Mind Stone', 'Grizzly Bears'], battlefield: ['Forest', 'Forest'], library: ['Forest', 'Forest', 'Forest'] } });
    s = run(s, 2);
    expect(bf(s, 'p2').some((n) => n === 'Sol Ring' || n === 'Mind Stone')).toBe(true);
    expect(casts(s).some((t) => /Bob casts (Sol Ring|Mind Stone)\./.test(t))).toBe(true);
  });

  it('Thought Vessel and Talisman of Hierarchy with three lands: the bot casts one and does not freeze', () => {
    let s = sc({ p2: { hand: ['Thought Vessel', 'Talisman of Hierarchy', 'Grizzly Bears'], battlefield: ['Plains', 'Swamp', 'Forest'], library: ['Forest', 'Forest', 'Forest'] } });
    s = run(s, 2);
    expect(bf(s, 'p2').some((n) => n === 'Thought Vessel' || n === 'Talisman of Hierarchy')).toBe(true);
  });
});
