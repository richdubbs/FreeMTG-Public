/**
 * The player's untapped Signets ("{1}, {T}: Add two mana.", CR 605.1a) and other mana sources are weighed while the computer chooses what to cast: listing
 * why a source can't pay asked about the Signet's own {1}, which listed the sources again, without end.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, viewFor, type CardDef, type GameState } from '@openmtg/engine';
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
const bobCasts = (s: GameState) => s.log.map((e) => e.text).filter((t) => /Bob casts/.test(t));
/** The computer's choice for p1 in its first main phase, with the view and actions read first. */
function chooseNow(s: S): void {
  expect(() => legalActions(s, 'p1')).not.toThrow();
  const v = viewFor(s, 'p1');
  const a = chooseAction(v, v.pending!, 'seed');
  expect(() => act(s, a)).not.toThrow();
}

describe('Signets weighed while the computer chooses what to cast', () => {
  it('Gruul Signet and Izzet Signet untapped with lands and a mana creature that came in this turn: the choice is made', () => {
    const s = sc({
      p1: {
        battlefield: ['Gruul Signet', 'Izzet Signet', 'Forest', 'Mountain', { name: 'Llanowar Elves', since: 1 }],
        hand: ['Colossal Dreadmaw', 'Lightning Bolt', 'Grizzly Bears', 'Mind Stone'],
      },
    });
    chooseNow(s);
  });
  it('a Signet that is a creature and came in this turn (summoning sickness applies to it), with no other mana to pay its {1}', () => {
    const s = sc({
      p1: {
        battlefield: ['March of the Machines', { name: 'Gruul Signet', since: 1 }, { name: 'Izzet Signet', since: 1 }],
        hand: ['Grizzly Bears', 'Lightning Bolt'],
      },
    });
    chooseNow(s);
  });
  it('the same sick creature Signet next to an untapped land, a second Signet and a sick Llanowar Elves, with a cast the Signets would have to help pay', () => {
    const s = sc({
      p1: {
        battlefield: ['March of the Machines', { name: 'Gruul Signet', since: 1 }, 'Izzet Signet', 'Forest', { name: 'Llanowar Elves', since: 1 }],
        hand: ['Colossal Dreadmaw', 'Grizzly Bears'],
      },
    });
    chooseNow(s);
    for (const c of legalActions(s, 'p1').filter((a) => a.action.type === 'cast')) expect(() => applyQuiet(s, c.action)).not.toThrow();
  });
  it('the computer pays with an untapped Signet over several turns of a game', () => {
    let s = sc({ p2: { battlefield: ['Gruul Signet', 'Forest', 'Mountain'], hand: ['Colossal Dreadmaw', 'Grizzly Bears'], library: ['Forest', 'Forest', 'Forest'] } });
    s = run(s, 3);
    expect(bobCasts(s).length).toBeGreaterThan(0);
  });
});

function applyQuiet(s: GameState, a: Parameters<typeof act>[1]): void {
  try { act(s, a); } catch (e) { if (e instanceof RangeError) throw e; }
}
