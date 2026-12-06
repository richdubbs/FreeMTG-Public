/**
 * ui-audit 6-68: the computer against the human's graveyard.
 *  - a card in an opponent's graveyard is worth exiling by what its owner can still do with it (flashback and other abilities that work there, a creature
 *    to reanimate): Scavenging Ooze is used, on the best card first;
 *  - "exile target player's graveyard" is weighed by what is in it: Bojuka Bog is played rather than a basic land when the human's graveyard is worth it,
 *    and kept when it is empty;
 *  - Tormod's Crypt and Relic of Progenitus are given up in answer to a spell that brings a card back from a graveyard (CR 608.2b: the spell loses its target).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';
import { legalActions } from '@openmtg/engine';
import { makeCtx } from '../src/context';
import { scoreAction } from '../src/plays';
import { windowOf } from '../src/windows';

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
function bot(s: S): S {
  for (let i = 0; i < 60 && !s.result && s.pending?.player === 'p2'; i++) { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
  return s;
}
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k !== 'priority' && k !== 'declareBlockers' && k !== 'declareAttackers' ? (() => { const v = viewFor(s, 'p1'); return step(s, chooseAction(v, v.pending!, 'seed')); })() : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];

const zone = (s: GameState, name: string, owner?: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && (!owner || o.owner === owner))?.zone;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
/** Alice casts, paying automatically, and answers her other decisions with `answers` (by kind). */
function cast(s: S, name: string, answers: Record<string, (s: S) => unknown> = {}): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') {
    const k = s.pending.kind;
    s = ans(s, answers[k] ? answers[k]!(s) : { kind: 'payCost', auto: true });
  }
  return s;
}


const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const bf = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => s.defs[s.objects[id]!.defId]!.name);
/** The computer's turn 2 in full; Alice does nothing. */
const turn2 = (opts: NonNullable<Opts>): S => run(sc(opts), 2);
/** The scores of the computer's actions at the start of its postcombat main phase, after it passed its first main phase and declared no attack. */
function scoresAtMain2(opts: NonNullable<Opts>, as?: ReturnType<typeof windowOf>): Map<string, number> {
  let s = run(sc(opts), 2, (x) => x.turn.number === 2 && x.turn.step === 'main1' && x.pending.player === 'p2');
  for (let i = 0; i < 30 && !(s.turn.step === 'main2' && s.pending.player === 'p2' && s.pending.kind === 'priority'); i++) {
    const k = s.pending.kind;
    s = k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : step(s, { type: 'pass', player: s.pending.player });
  }
  expect(s.turn.step).toBe('main2');
  const v = viewFor(s, 'p2');
  const ctx = makeCtx(v, v.pending!, 'seed');
  const w = as ?? windowOf(ctx);
  return new Map(legalActions(s, 'p2').filter((la) => la.kind !== 'pass' && !la.isMana).map((la) => [la.label, scoreAction(ctx, la, w)]));
}


const exiled = (s: GameState, re: RegExp): boolean => logs(s).some((t) => re.test(t));
/** Alice casts Reanimate on Griselbrand in her first main phase; the computer, holding `art`, answers; until the stack is empty. */
function reanimate(art: string): S {
  let s = run(sc({ p1: { hand: ['Reanimate'], battlefield: L(1, 'Swamp'), graveyard: ['Griselbrand'] }, p2: { battlefield: [...L(2, 'Swamp'), art], graveyard: ['Grizzly Bears'], library: L(10, 'Swamp') } }), 1,
    (x) => x.pending.player === 'p1' && x.pending.kind === 'priority' && x.turn.step === 'main1');
  s = cast(s, 'Reanimate', { chooseTargets: (x) => ({ kind: 'chooseTargets', targets: [{ kind: 'object', id: find(x, 'Griselbrand', 'graveyard', 'p1') }] }) });
  return run(s, 1, (x) => x.zones.stack.length === 0);
}

describe('ui-audit 6-68: the computer and graveyard hate', () => {
  it('Scavenging Ooze exiles the human\'s Griselbrand first (it used to never be activated)', () => {
    const s = run(sc({ p1: { graveyard: ['Griselbrand', 'Forest'] }, p2: { battlefield: [...L(4, 'Forest'), 'Scavenging Ooze'], library: L(10, 'Forest') } }), 3);
    const t = logs(s);
    const first = t.find((x) => /activates Scavenging Ooze targeting/.test(x));
    expect(first).toMatch(/targeting Griselbrand/);
    expect(zone(s, 'Griselbrand')).toBe('exile');
  });
  it('Scavenging Ooze leaves the computer\'s own graveyard alone', () => {
    const s = run(sc({ p2: { graveyard: ['Hill Giant', 'Think Twice'], battlefield: [...L(4, 'Forest'), 'Scavenging Ooze'], library: L(10, 'Forest') } }), 3);
    expect(exiled(s, /activates Scavenging Ooze targeting/)).toBe(false);
  });
  it('Bojuka Bog is played over a Swamp when the human\'s graveyard holds Griselbrand and flashback cards, and aimed at the human', () => {
    const s = run(sc({ p1: { graveyard: ['Griselbrand', 'Think Twice', 'Deep Analysis'] }, p2: { hand: ['Bojuka Bog', 'Swamp'], battlefield: L(2, 'Swamp'), graveyard: ['Think Twice'], library: L(10, 'Swamp') } }), 2);
    expect(exiled(s, /Bob plays Bojuka Bog/)).toBe(true);
    expect(exiled(s, /Bojuka Bog(?:'s triggered ability on the stack| triggers) targeting Alice/)).toBe(true);
    expect(zone(s, 'Griselbrand')).toBe('exile');
    expect(zone(s, 'Think Twice', 'p2')).toBe('graveyard');
  });
  it('Bojuka Bog is kept for later when the human\'s graveyard is empty', () => {
    const s = run(sc({ p2: { hand: ['Bojuka Bog', 'Swamp'], battlefield: L(2, 'Swamp'), graveyard: ['Think Twice'], library: L(10, 'Swamp') } }), 2);
    expect(exiled(s, /Bob plays Swamp/)).toBe(true);
    expect(exiled(s, /Bob plays Bojuka Bog/)).toBe(false);
  });
  it('Tormod\'s Crypt is sacrificed in answer to Reanimate on Griselbrand', () => {
    const s = reanimate("Tormod's Crypt");
    expect(exiled(s, /Reanimate fizzles/)).toBe(true);
    expect(zone(s, 'Griselbrand')).toBe('exile');
  });
  it('Relic of Progenitus is exiled in answer to Reanimate on Griselbrand', () => {
    const s = reanimate('Relic of Progenitus');
    expect(exiled(s, /Reanimate fizzles/)).toBe(true);
    expect(zone(s, 'Griselbrand')).toBe('exile');
  });
});
