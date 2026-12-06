/**
 * The computer spending its own graveyard on costs:
 *  - escape (CR 702.138a) keeps a card it can still cast from the graveyard (flashback) and exiles the least useful others;
 *  - delve (CR 702.66a) for Murktide Regent pays with instants and sorceries, which it counts;
 *  - collect evidence (CR 701.59a) exiles only the cards the total needs, never the whole graveyard.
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
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];

const zone = (s: GameState, name: string, owner?: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && (!owner || o.owner === owner))?.zone;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const bf = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => s.defs[s.objects[id]!.defId]!.name);
function go(opts: NonNullable<Opts>, life?: number, turn = 2): S {
  let s = sc(opts);
  if (life !== undefined) s.players[1]!.life = life;
  s = run(s, turn);
  return s;
}
const show = (s: S): string => logs(s).slice(-30).join('\n');
const did = (s: S, re: RegExp): boolean => logs(s).some((t) => re.test(t));
const exiled = (s: GameState, owner = 'p2'): string[] => Object.values(s.objects).filter((o) => o.zone === 'exile' && o.owner === owner).map((o) => s.defs[o.defId]!.name).sort();
describe('ai-graveyard-fuel-8-09', () => {
  it('Uro escapes without exiling Lingering Souls, then flashes the Souls back', () => {
    const s = go({ p2: { graveyard: ['Uro, Titan of Nature\'s Wrath', 'Lingering Souls', 'Grizzly Bears', 'Island', 'Island', 'Opt', 'Forest'], battlefield: [...L(2, 'Island'), ...L(2, 'Forest'), 'Swamp', 'Plains'], library: L(10, 'Swamp') } });
    expect(did(s, /casts Uro, Titan of Nature's Wrath from their graveyard with escape/), show(s)).toBe(true);
    expect(did(s, /exiles Lingering Souls \(cost of Uro/), show(s)).toBe(false);
    expect(did(s, /casts Lingering Souls from their graveyard with flashback/), show(s)).toBe(true);
  });
  it('Murktide Regent delves instants and sorceries before lands', () => {
    const s = go({ p2: { hand: ['Murktide Regent'], graveyard: [...L(4, 'Island'), 'Opt', 'Consider', 'Lightning Bolt'], battlefield: L(2, 'Island'), library: L(10, 'Swamp') } });
    expect(did(s, /Murktide Regent enters with 3 \+1\/\+1 counters/), show(s)).toBe(true);
    expect(exiled(s)).toEqual(['Consider', 'Island', 'Lightning Bolt', 'Opt']);
  });
  it('Treasure Cruise still keeps Think Twice (flashback) and the Dragon it reanimated first', () => {
    const s = go({ p2: { hand: ['Treasure Cruise', 'Reanimate'], graveyard: ['Shivan Dragon', 'Island', 'Opt', 'Think Twice', 'Consider', 'Island', 'Island', 'Island'], battlefield: L(2, 'Island'), library: L(10, 'Swamp') } });
    expect(did(s, /casts Treasure Cruise/), show(s)).toBe(true);
    expect(exiled(s)).not.toContain('Think Twice');
    expect(zone(s, 'Shivan Dragon')).toBe('battlefield');
  });
  it('collect evidence 8 exiles Murder and Shivan Dragon, not the whole graveyard', () => {
    const s = go({ p2: { hand: ['Analyze the Pollen'], graveyard: ['Island', 'Island', 'Island', 'Shivan Dragon', 'Murder', 'Lingering Souls'], battlefield: L(1, 'Forest'), library: [...L(5, 'Forest'), ...L(5, 'Grizzly Bears')] } });
    expect(did(s, /casts Analyze the Pollen/), show(s)).toBe(true);
    expect(exiled(s)).toEqual(['Murder', 'Shivan Dragon']);
  });
  it('Bloodghast comes back when a land enters', () => {
    const s = go({ p2: { hand: ['Swamp'], graveyard: ['Bloodghast'], battlefield: L(2, 'Swamp'), library: L(10, 'Swamp') } });
    expect(bf(s, 'p2')).toContain('Bloodghast');
  });
});
