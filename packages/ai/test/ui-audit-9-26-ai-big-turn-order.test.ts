/**
 * The order of the computer's plays in a big turn: a spell that opens its graveyard (Past in Flames, Yawgmoth's Will) before a smaller graveyard spell
 * that would spend the mana its opened cards need, and a ritual (Dark Ritual) first when its mana pays for one more play than the lands alone.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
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
function botP1(s: S): S { const v = viewFor(s, 'p1'); return step(s, chooseAction(v, v.pending!, 'seed')); }
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k !== 'priority' && k !== 'declareBlockers' && k !== 'declareAttackers' ? botP1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const casts = (s: GameState): string[] => logs(s).filter((t) => /^Bob casts /.test(t));
function until(s: S, f: (s: S) => boolean): S {
  for (let i = 0; i < 1500 && !s.result && !f(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k !== 'priority' && k !== 'declareBlockers' && k !== 'declareAttackers' ? botP1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}

describe('ui-audit-9-26: the computer\'s order in a big turn', () => {
  it('Past in Flames before Faithless Looting\'s own flashback: both Lightning Bolts kill Alice\'s two Grizzly Bears, then Looting for {R}', () => {
    const s = run(sc({ p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears'] }, p2: { battlefield: L(6, 'Mountain'), hand: ['Past in Flames'], graveyard: ['Lightning Bolt', 'Lightning Bolt', 'Faithless Looting'], library: L(10, 'Mountain') } }), 2);
    const t = casts(s);
    expect(t[0]).toBe('Bob casts Past in Flames.');
    expect(t.filter((x) => /Lightning Bolt from their graveyard with flashback targeting Grizzly Bears/.test(x))).toHaveLength(2);
    expect(s.zones.battlefield.filter((id) => s.objects[id]?.controller === 'p1')).toHaveLength(0);
  });
  it('Past in Flames whose two opened Bolts would kill Alice (6 life) goes ahead of Looting\'s flashback', () => {
    let s = sc({ p2: { battlefield: L(7, 'Mountain'), hand: ['Past in Flames'], graveyard: ['Lightning Bolt', 'Lightning Bolt', 'Faithless Looting'], library: L(10, 'Mountain') } });
    s.players[0]!.life = 6;
    s = until(s, (x) => x.turn.activePlayer === 'p2' && x.pending.player === 'p2' && x.pending.kind === 'priority' && x.turn.step === 'main1');
    // its first spell (the opened Bolts follow once they count as burn it can cast, the graveyard-casts check)
    s = until(s, (x) => casts(x).length > 0);
    expect(casts(s)).toEqual(['Bob casts Past in Flames.']);
  });
  it('Past in Flames with nothing to open is not worth more than before (Alice at 20, no creatures)', () => {
    const s = run(sc({ p2: { battlefield: L(5, 'Mountain'), hand: ['Past in Flames', 'Grizzly Bears'], graveyard: ['Lightning Bolt'], library: L(10, 'Mountain') } }), 2);
    expect(s.players[0]!.life).toBe(20);
  });
  it('Yawgmoth\'s Will, then Dark Ritual pays for the second Doom Blade from the graveyard: both of Alice\'s creatures die', () => {
    const s = run(sc({ p1: { battlefield: ['Grizzly Bears', 'Hill Giant'] }, p2: { battlefield: L(6, 'Swamp'), hand: ["Yawgmoth's Will", 'Dark Ritual'], graveyard: ['Doom Blade', 'Doom Blade'], library: L(10, 'Lightning Bolt') } }), 2);
    expect(casts(s)[0]).toBe("Bob casts Yawgmoth's Will.");
    expect(casts(s).filter((x) => /Doom Blade from their graveyard/.test(x))).toHaveLength(2);
    expect(s.zones.battlefield.filter((id) => s.objects[id]?.controller === 'p1')).toHaveLength(0);
  });
  it('Dark Ritual first on two Swamps: both Sign in Blood are cast', () => {
    const s = run(sc({ p2: { battlefield: L(2, 'Swamp'), hand: ['Dark Ritual', 'Sign in Blood', 'Sign in Blood'], library: L(10, 'Lightning Bolt') } }), 2);
    expect(casts(s)).toEqual(['Bob casts Dark Ritual.', 'Bob casts Sign in Blood targeting Bob.', 'Bob casts Sign in Blood targeting Bob.']);
  });
  it('Dark Ritual first on two Swamps: both Vampire Interlopers are cast', () => {
    const s = run(sc({ p2: { battlefield: L(2, 'Swamp'), hand: ['Dark Ritual', 'Vampire Interloper', 'Vampire Interloper'], library: L(10, 'Lightning Bolt') } }), 2);
    expect(casts(s).filter((x) => /Vampire Interloper/.test(x))).toHaveLength(2);
  });
  it('Dark Ritual is kept when the lands already pay for the one play (three Swamps, one Sign in Blood)', () => {
    const s = run(sc({ p2: { battlefield: L(3, 'Swamp'), hand: ['Dark Ritual', 'Sign in Blood'], library: L(10, 'Lightning Bolt') } }), 2);
    expect(casts(s)).toEqual(['Bob casts Sign in Blood targeting Bob.']);
  });
});
