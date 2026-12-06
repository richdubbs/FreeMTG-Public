/**
 * The computer and spells that stop responses: "your opponents can't cast spells this turn" (Silence, CR 101.2, 514.2) is cast on its own main phase just
 * before the spell it protects, never at the opponent's end step; split second (CR 702.61a) leaves it nothing to respond with; a spell that can't be
 * countered (CR 101.2) is not answered with a counterspell; Krosan Grip is cast on an artifact whose owner could sacrifice it in response.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, viewFor, type Action, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());
type Opts = NonNullable<Parameters<typeof scenario>[1]>;
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: Opts): GameState {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s;
}
const L = (n: number, x: string): string[] => Array(n).fill(x) as string[];
const zoneOf = (s: GameState, name: string, owner = 'p2'): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.owner === owner)?.zone;
const idOf = (s: GameState, name: string): string => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)!.id;

/** The computer's casts, as "turn/step name". */
function drive(s: GameState, turns: number, casts: string[]): GameState {
  for (let i = 0; i < 1500 && s.pending && !s.result && s.turn.number <= turns; i++) {
    if (s.pending.player === 'p2') {
      const v = viewFor(s, 'p2');
      const a = chooseAction(v, v.pending!, `t:${v.pending!.id}`) as Action;
      if (a.type === 'cast') casts.push(`${s.turn.number}/${s.turn.step} ${s.defs[s.objects[a.card]!.defId]!.name}`);
      s = act(s, a);
      continue;
    }
    const k = s.pending.kind;
    const ans = (answer: unknown): GameState => act(s, { type: 'answer', player: 'p1', decisionId: s.pending!.id, answer } as never);
    s = k === 'declareBlockers' ? ans({ kind: k, blocks: [] }) : k === 'declareAttackers' ? ans({ kind: k, attacks: [] }) : act(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
/** The human casts `label`, answers its targets with `target`, and passes. */
function humanCasts(s: GameState, label: string, target: string): GameState {
  s = act(s, legalActions(s, 'p1').find((x) => x.label.startsWith(label))!.action);
  for (let g = 0; g < 6 && s.pending?.player === 'p1' && s.pending.kind !== 'priority'; g++) {
    const p = s.pending as unknown as { kind: string; id: string };
    const answer = p.kind === 'chooseTargets' ? { kind: p.kind, targets: [{ kind: 'object', id: target }] } : { kind: p.kind, auto: true };
    s = act(s, { type: 'answer', player: 'p1', decisionId: p.id, answer } as never);
  }
  return act(s, { type: 'pass', player: 'p1' });
}
function aiResponds(s: GameState): Action[] {
  const out: Action[] = [];
  for (let g = 0; g < 10 && s.pending?.player === 'p2' && !s.result; g++) {
    const v = viewFor(s, 'p2');
    const a = chooseAction(v, v.pending!, `r:${v.pending!.id}`) as Action;
    out.push(a);
    s = act(s, a);
  }
  return out;
}

describe('the computer and spells that stop responses', () => {
  it('CR 101.2, 514.2: Silence alone is kept, not cast at the end of the opponent\'s turn where it stops nothing', () => {
    const casts: string[] = [];
    const s = drive(sc({ p1: { hand: ['Counterspell'], battlefield: L(3, 'Island'), library: L(10, 'Island') }, p2: { hand: ['Silence'], battlefield: L(3, 'Plains'), library: L(10, 'Plains') } }), 4, casts);
    expect(casts).toEqual([]);
    expect(zoneOf(s, 'Silence')).toBe('hand');
  });

  it('CR 101.2: Silence goes first on its own main phase, then the spell it protects', () => {
    const casts: string[] = [];
    const s = drive(sc({ p1: { hand: ['Counterspell'], battlefield: L(3, 'Island'), library: L(10, 'Island') }, p2: { hand: ['Silence', 'Serra Angel'], battlefield: L(6, 'Plains'), library: L(10, 'Plains') } }), 2, casts);
    expect(casts).toEqual(['2/main1 Silence', '2/main1 Serra Angel']);
    expect(zoneOf(s, 'Silence')).toBe('graveyard');
    expect(zoneOf(s, 'Serra Angel')).toBe('battlefield');
  });

  it('CR 101.2: Silence is kept when the opponent has no cards to cast', () => {
    const casts: string[] = [];
    const s = drive(sc({ p1: { battlefield: L(3, 'Island') }, p2: { hand: ['Silence', 'Serra Angel'], battlefield: L(6, 'Plains'), library: L(10, 'Plains') } }), 2, casts);
    expect(casts).toEqual(['2/main1 Serra Angel']);
    expect(zoneOf(s, 'Silence')).toBe('hand');
  });

  it('CR 702.61a: with Sudden Shock on the stack the computer is not asked to respond and tries nothing', () => {
    let s = sc({ p1: { hand: ['Sudden Shock'], battlefield: L(2, 'Mountain') }, p2: { hand: ['Giant Growth', 'Counterspell'], battlefield: ['Grizzly Bears', 'Forest', 'Island', 'Island'] } });
    s = humanCasts(s, 'Cast Sudden Shock', idOf(s, 'Grizzly Bears'));
    expect(aiResponds(s).filter((a) => a.type === 'cast' || a.type === 'activate')).toEqual([]);
  });

  it('CR 101.2: Abrupt Decay is not answered with Counterspell', () => {
    let s = sc({ p1: { hand: ['Abrupt Decay'], battlefield: ['Swamp', 'Forest'] }, p2: { hand: ['Counterspell'], battlefield: ['Grizzly Bears', 'Island', 'Island'] } });
    s = humanCasts(s, 'Cast Abrupt Decay', idOf(s, 'Grizzly Bears'));
    expect(aiResponds(s).filter((a) => a.type === 'cast')).toEqual([]);
  });

  it('CR 702.61a: Krosan Grip is cast on Executioner\'s Capsule, which can\'t be sacrificed in response', () => {
    const casts: string[] = [];
    const s = drive(sc({ p1: { battlefield: ["Executioner's Capsule", 'Swamp', 'Swamp'], library: L(10, 'Swamp') }, p2: { hand: ['Krosan Grip'], battlefield: [...L(3, 'Forest'), 'Grizzly Bears'], library: L(10, 'Forest') } }), 2, casts);
    expect(casts).toContain('1/end Krosan Grip');
    expect(zoneOf(s, "Executioner's Capsule", 'p1')).toBe('graveyard');
  });
});
