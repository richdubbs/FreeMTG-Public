/**
 * The computer does not bring back a second copy of a legendary creature it already controls (Reanimate, Exhume; CR 704.5j): the legend rule puts one
 * of the two into the graveyard at once, so the spell (and Reanimate's life) is wasted.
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

type Opts = NonNullable<Parameters<typeof scenario>[1]>;
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: Opts): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes, never attacks or blocks and chooses nothing; the computer decides; until turn `turn` ends. */
function run(s: S, turn = 2): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] })
      : k === 'chooseObjects' ? ans(s, { kind: k, objects: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const show = (s: S): string => logs(s).slice(-30).join('\n');
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const bf = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => s.defs[s.objects[id]!.defId]!.name);
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

describe('the computer and a second copy of its own legendary creature', () => {
  it('Reanimate is not cast on a Griselbrand while it controls one (no other creature card): no life lost', () => {
    const s = run(sc({ p2: { hand: ['Reanimate'], graveyard: ['Griselbrand'], battlefield: ['Griselbrand', ...L(2, 'Swamp')], library: L(10, 'Swamp') } }));
    expect(logs(s).some((t) => /casts Reanimate/.test(t)), show(s)).toBe(false);
    expect(lifeOf(s, 'p2')).toBe(20);
  });
  it('Reanimate takes Hill Giant rather than the second Griselbrand', () => {
    const s = run(sc({ p2: { hand: ['Reanimate'], graveyard: ['Griselbrand', 'Hill Giant'], battlefield: ['Griselbrand', ...L(2, 'Swamp')], library: L(10, 'Swamp') } }));
    expect(logs(s).some((t) => /casts Reanimate targeting Hill Giant/.test(t)), show(s)).toBe(true);
    expect(bf(s, 'p2')).toContain('Hill Giant');
  });
  it('Exhume is not cast when its only creature card is a second Griselbrand', () => {
    const s = run(sc({ p2: { hand: ['Exhume'], graveyard: ['Griselbrand'], battlefield: ['Griselbrand', ...L(2, 'Swamp')], library: L(10, 'Swamp') } }));
    expect(logs(s).some((t) => /casts Exhume/.test(t)), show(s)).toBe(false);
  });
  it('Exhume brings back Hill Giant, not the second Griselbrand', () => {
    const s = run(sc({ p2: { hand: ['Exhume'], graveyard: ['Griselbrand', 'Hill Giant'], battlefield: ['Griselbrand', ...L(2, 'Swamp')], library: L(10, 'Swamp') } }));
    expect(bf(s, 'p2'), show(s)).toContain('Hill Giant');
    expect(bf(s, 'p2').filter((n) => n === 'Griselbrand')).toHaveLength(1);
  });
  it('Exhume brings back its Griselbrand when it has none out', () => {
    const s = run(sc({ p2: { hand: ['Exhume'], graveyard: ['Griselbrand'], battlefield: L(2, 'Swamp'), library: L(10, 'Swamp') } }));
    expect(bf(s, 'p2'), show(s)).toContain('Griselbrand');
  });
  it('Exhume is not cast when the opponent would get back a better creature (Shivan Dragon against its Grizzly Bears)', () => {
    const s = run(sc({ p1: { graveyard: ['Shivan Dragon'] }, p2: { hand: ['Exhume'], graveyard: ['Grizzly Bears'], battlefield: L(2, 'Swamp'), library: L(10, 'Swamp') } }));
    expect(logs(s).some((t) => /casts Exhume/.test(t)), show(s)).toBe(false);
  });
  it('Raise Dead takes Gravedigger back rather than a second Griselbrand while one is out', () => {
    const s = run(sc({ p2: { hand: ['Raise Dead'], graveyard: ['Griselbrand', 'Gravedigger'], battlefield: ['Griselbrand', ...L(2, 'Swamp')], library: L(10, 'Swamp') } }));
    expect(logs(s).some((t) => /casts Raise Dead targeting Gravedigger/.test(t)), show(s)).toBe(true);
  });
  it('without a Griselbrand on the battlefield, Reanimate still takes the Griselbrand', () => {
    const s = run(sc({ p2: { hand: ['Reanimate'], graveyard: ['Griselbrand', 'Hill Giant'], battlefield: L(2, 'Swamp'), library: L(10, 'Swamp') } }));
    expect(bf(s, 'p2'), show(s)).toContain('Griselbrand');
  });
});
