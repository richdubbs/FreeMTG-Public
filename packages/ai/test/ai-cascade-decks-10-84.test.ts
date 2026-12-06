/**
 * The computer playing a cascade deck (CR 702.85a):
 *  - a cascade spell whose own effect is worth nothing now (Violent Outburst with no creature to pump) is still cast for the free spell it finds;
 *  - the free Living End is cast when it gains more than the opponents (its graveyard's creature cards less the creatures it sacrifices, its own
 *    creatures on the battlefield included), declined when the opponent gains more;
 *  - a Living End deck (a cascade spell in hand) cycles its creature cards at the end of the opponent's turn even when it could cast them soon;
 *    a deck without that plan keeps them.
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
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Mountain'): string[] => Array(n).fill(name) as string[];
const has = (s: GameState, re: RegExp): boolean => logs(s).some((t) => re.test(t));
const zone = (s: GameState, name: string, owner: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.owner === owner)?.zone;

const BLOODBRAID = (library: string, mine: string[], p1: string[] = []): NonNullable<Opts> => ({
  p1: { battlefield: p1 },
  p2: { hand: ['Bloodbraid Elf'], library: ['Island', library, 'Island', 'Island'], battlefield: [...lands(2), ...lands(2, 'Forest'), ...mine] },
});
const at = (s: GameState, re: RegExp): number => logs(s).findIndex((t) => re.test(t));

describe('ai-cascade-decks-10-84', () => {
  it('Violent Outburst with no creature of its own is cast for its cascade, and the free Living End is cast', () => {
    const s = run(sc({ p1: { battlefield: ['Grizzly Bears', 'Hill Giant'] }, p2: { hand: ['Violent Outburst'], graveyard: ['Desert Cerodon', 'Monstrous Carabid'], library: ['Island', 'Living End', 'Island', 'Island'], battlefield: [...lands(2), 'Forest', 'Swamp'] } }), 3);
    expect(has(s, /Bob casts Violent Outburst/)).toBe(true);
    expect(has(s, /Bob casts Living End from exile without paying its mana cost/)).toBe(true);
    expect(zone(s, 'Desert Cerodon', 'p2')).toBe('battlefield');
    expect(zone(s, 'Hill Giant', 'p1')).toBe('graveyard');
  });
  it('the free Living End is declined when the opponent has the bigger graveyard', () => {
    const s = run(sc({ p1: { battlefield: ['Grizzly Bears'], graveyard: ['Craw Wurm', 'Craw Wurm', 'Serra Angel'] }, p2: { hand: ['Violent Outburst'], library: ['Island', 'Living End', 'Island', 'Island'], battlefield: [...lands(2), 'Forest', 'Swamp', 'Grizzly Bears'] } }), 3);
    expect(has(s, /Bob casts Violent Outburst/)).toBe(true);
    expect(has(s, /Bob chooses not to cast Living End\./)).toBe(true);
    expect(zone(s, 'Craw Wurm', 'p1')).toBe('graveyard');
  });
  it('the free Living End is cast when its own creatures on the battlefield are worth less than the ones it gets back', () => {
    const s = run(sc({ p1: { battlefield: ['Leatherback Baloth', 'Leatherback Baloth'] }, p2: { hand: ['Demonic Dread'], graveyard: ['Deadshot Minotaur', 'Deadshot Minotaur', 'Desert Cerodon', 'Architects of Will'], library: ['Island', 'Living End', 'Island', 'Island'], battlefield: [...lands(3), 'Swamp', 'Swamp', 'Monstrous Carabid', 'Deadshot Minotaur'] } }), 2);
    expect(has(s, /Bob casts Living End from exile without paying its mana cost/)).toBe(true);
    expect(zone(s, 'Leatherback Baloth', 'p1')).toBe('graveyard');
    expect(zone(s, 'Desert Cerodon', 'p2')).toBe('battlefield');
  });
  it('Demonic Dread with only its own creature to target is not started and taken back', () => {
    const s = run(sc({ p2: { hand: ['Demonic Dread'], library: ['Island', 'Grizzly Bears', 'Island', 'Island'], battlefield: [...lands(2), 'Swamp', 'Desert Cerodon'] } }), 2);
    expect(has(s, /Bob cancels/)).toBe(false);
    expect(has(s, /Bob attacks with Desert Cerodon/)).toBe(true);
  });
  it('a Living End deck cycles its creature cards at the end of the opponent\'s turn', () => {
    const s = run(sc({ p2: { hand: ['Monstrous Carabid', 'Street Wraith', 'Violent Outburst', 'Swamp'], library: lands(8, 'Island'), battlefield: ['Mountain', 'Swamp', 'Forest'] } }), 1);
    expect(has(s, /Bob activates Monstrous Carabid: Cycling/)).toBe(true);
    expect(has(s, /Bob activates Street Wraith: Cycling/)).toBe(true);
    expect(zone(s, 'Monstrous Carabid', 'p2')).toBe('graveyard');
  });
  it('without a cascade spell or Living End the same creature cards are kept', () => {
    const s = run(sc({ p2: { hand: ['Monstrous Carabid', 'Street Wraith', 'Swamp'], library: lands(8, 'Island'), battlefield: ['Mountain', 'Swamp', 'Forest'] } }), 1);
    expect(has(s, /Bob activates (Monstrous Carabid|Street Wraith): Cycling/)).toBe(false);
  });
});
