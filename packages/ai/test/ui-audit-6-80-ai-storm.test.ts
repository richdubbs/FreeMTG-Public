/**
 * The computer's storm chains (CR 702.40a): the spells it can cast before a storm spell go first (rituals, then the cheapest), and the storm spell last,
 * when its copies then kill; a ritual with nothing to pay for is not cast; spells given flashback by Past in Flames join the chain (CR 702.34a).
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

const zone = (s: GameState, name: string, owner?: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && (!owner || o.owner === owner))?.zone;
const order = (s: GameState, a: RegExp, b: RegExp): boolean => { const l = logs(s); const i = l.findIndex((x) => a.test(x)); const j = l.findIndex((x) => b.test(x)); return i >= 0 && j >= 0 && i < j; };
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

const casts = (s: GameState): string[] => logs(s).filter((l) => /^Bob casts /.test(l)).map((l) => l.replace(/^Bob casts | targeting.*| from their.*|\.$/g, ''));

describe('ui-audit 6-80: the computer\'s storm chains', () => {
  it('Pyretic Ritual, then Grapeshot: two copies for the last 2 life', () => {
    let s = sc({ p1: { battlefield: ['Plains'] }, p2: { hand: ['Grapeshot', 'Pyretic Ritual'], battlefield: lands(2, 'Mountain'), library: lands(5, 'Mountain') } });
    s.players[0]!.life = 2;
    s = run(s, 2);
    expect(casts(s)).toEqual(['Pyretic Ritual', 'Grapeshot']);
    expect(s.result?.winner).toBe('p2');
  });
  it('Dark Ritual, then Tendrils of Agony for 4', () => {
    let s = sc({ p1: { battlefield: ['Plains'] }, p2: { hand: ['Tendrils of Agony', 'Dark Ritual'], battlefield: lands(3, 'Swamp'), library: lands(5, 'Swamp') } });
    s.players[0]!.life = 4;
    s = run(s, 2);
    expect(casts(s)).toEqual(['Dark Ritual', 'Tendrils of Agony']);
    expect(s.result?.winner).toBe('p2');
  });
  it('two Shocks, then Grapeshot with storm 2: 7 damage for Alice at 6', () => {
    let s = sc({ p1: { battlefield: ['Plains'] }, p2: { hand: ['Grapeshot', 'Shock', 'Shock'], battlefield: lands(5, 'Mountain'), library: lands(5, 'Mountain') } });
    s.players[0]!.life = 6;
    s = run(s, 2);
    expect(casts(s)).toEqual(['Shock', 'Shock', 'Grapeshot']);
    expect(s.result?.winner).toBe('p2');
  });
  it('Past in Flames, the two Lightning Bolts from the graveyard, then Grapeshot', () => {
    let s = sc({ p1: { battlefield: ['Plains'] }, p2: { hand: ['Past in Flames', 'Grapeshot'], graveyard: ['Lightning Bolt', 'Lightning Bolt'], battlefield: lands(7, 'Mountain'), library: lands(5, 'Mountain') } });
    s.players[0]!.life = 8;
    s = run(s, 2);
    expect(casts(s)).toEqual(['Past in Flames', 'Lightning Bolt', 'Lightning Bolt', 'Grapeshot']);
    expect(s.result?.winner).toBe('p2');
  });
  it('no kill: Divination before Grapeshot, and Dark Ritual kept (nothing to pay for)', () => {
    let s = sc({ p1: { battlefield: ['Plains'] }, p2: { hand: ['Grapeshot', 'Divination', 'Dark Ritual'], battlefield: [...lands(3, 'Mountain'), ...lands(2, 'Island'), 'Swamp'], library: lands(5, 'Mountain') } });
    s = run(s, 2);
    expect(casts(s)).toEqual(['Divination', 'Grapeshot']);
    expect(lifeOf(s, 'p1')).toBe(18);
    expect(zone(s, 'Dark Ritual', 'p2')).toBe('hand');
  });
  it('Dark Ritual into Hypnotic Specter with one Swamp: the ritual is used the same turn', () => {
    let s = sc({ p2: { hand: ['Dark Ritual', 'Hypnotic Specter'], battlefield: lands(1, 'Swamp'), library: lands(5, 'Swamp') } });
    s = run(s, 2);
    expect(casts(s)).toEqual(['Dark Ritual', 'Hypnotic Specter']);
    expect(zone(s, 'Hypnotic Specter', 'p2')).toBe('battlefield');
  });
});
