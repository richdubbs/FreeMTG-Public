/**
 * The computer and the cards it looks at on top of its own library:
 *  - scry (CR 701.22a): a land goes to the bottom once it has plenty of lands, and stays on top while it is short of them (Opt);
 *  - the cards it keeps on top go in the order it wants to draw them (Preordain: the land it needs first, CR 401.4);
 *  - surveil (CR 701.25a): a flashback card goes into the graveyard, where it can still be cast (Consider, Think Twice: CR 702.34a); a land it needs stays;
 *  - Brainstorm (CR 401.4): the two cards put back are its worst ones (extra lands), not its best spells.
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
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];
const has = (s: GameState, re: RegExp): boolean => logs(s).some((t) => re.test(t));
const names = (s: GameState, zone: 'library' | 'hand' | 'graveyard'): string[] => (s.zones[zone]['p2'] ?? []).map((id) => s.defs[s.objects[id]!.defId]!.name);

describe('fix-ai-scry-surveil', () => {
  it('Opt with seven lands out: the land on top goes to the bottom', () => {
    let s = sc({ p2: { hand: ['Opt'], library: ['Island', 'Serra Angel', 'Island'], battlefield: lands(7) } });
    s = run(s, 2, (x) => has(x, /Bob scries 1/));
    expect(has(s, /Bob scries 1, putting 0 cards on top and a card on the bottom/)).toBe(true);
    expect(names(s, 'hand')).toContain('Serra Angel');
  });
  it('Opt with two lands out and big spells in hand: the land stays on top', () => {
    let s = sc({ p2: { hand: ['Opt', 'Serra Angel', 'Air Elemental'], library: ['Island', 'Serra Angel', 'Island'], battlefield: lands(2) } });
    s = run(s, 2, (x) => has(x, /Bob scries 1/));
    expect(has(s, /Bob scries 1, putting a card on top and 0 cards on the bottom/)).toBe(true);
  });
  it('Preordain short of lands: the land it needs is put on top of the creature, and drawn', () => {
    let s = sc({ p2: { hand: ['Preordain', 'Air Elemental'], library: ['Serra Angel', 'Grizzly Bears', 'Island', 'Serra Angel'], battlefield: lands(2) } });
    s = run(s, 2, (x) => has(x, /Bob scries 2/));
    expect(has(s, /Bob scries 2, putting 2 cards on top/)).toBe(true);
    expect(names(s, 'library')[0]).toBe('Grizzly Bears');
  });
  it('Consider: a flashback card looked at goes into the graveyard', () => {
    let s = sc({ p2: { hand: ['Consider'], library: ['Think Twice', 'Island', 'Island'], battlefield: lands(3) } });
    s = run(s, 2, (x) => has(x, /Bob surveils 1/));
    expect(has(s, /Bob surveils 1, putting Think Twice into their graveyard/)).toBe(true);
  });
  it('Consider short of lands: the land stays on top', () => {
    let s = sc({ p2: { hand: ['Consider', 'Air Elemental'], library: ['Island', 'Serra Angel', 'Island'], battlefield: lands(2) } });
    s = run(s, 2, (x) => has(x, /Bob surveils 1/));
    expect(has(s, /Bob surveils 1\.$/)).toBe(true);
    expect(names(s, 'graveyard')).not.toContain('Island');
  });
  it('Brainstorm with seven lands out: two lands go back, the creatures stay in hand', () => {
    let s = sc({ p2: { hand: ['Brainstorm', 'Serra Angel', 'Island', 'Island'], library: ['Island', 'Air Elemental', 'Island', 'Island'], battlefield: lands(7) } });
    s = run(s, 2, (x) => has(x, /Bob draws three cards/) && (x.zones.hand['p2'] ?? []).length === 4);
    expect(names(s, 'hand')).toEqual(expect.arrayContaining(['Serra Angel', 'Air Elemental']));
    expect(names(s, 'library').slice(0, 2)).toEqual(['Island', 'Island']);
  });
});
