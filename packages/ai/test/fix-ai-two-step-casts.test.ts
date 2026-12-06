/**
 * The computer and cards cast in two steps: a token whose size is "the greatest power among creatures you control" is not made with no creature to copy
 * (an X/X with X = 0 dies at once, CR 704.5f; Tumbleweed Rising, a plot card, waits); foretell with spare mana then the cast from exile on a later turn
 * (CR 702.143a); a prepared creature's spell copy cast from exile (CR 723.3c); disturb from the graveyard (CR 702.146a).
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
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const lib = { library: lands(10, 'Wastes') };
const casts = (s: GameState): string[] => logs(s).filter((t) => /^Bob casts/.test(t));

const darksteel = { library: Array(10).fill('Darksteel Colossus') as string[] };

describe('fix-ai-two-step-casts', () => {
  it('Tumbleweed Rising with no creature: not cast for a 0/0 that dies', () => {
    let s = sc({ p1: lib, p2: { hand: ['Tumbleweed Rising'], battlefield: lands(3, 'Forest'), ...lib } });
    s = run(s, 4);
    expect(casts(s)).toEqual([]);
    expect(zone(s, 'Tumbleweed Rising')).toBe('hand');
  });
  it('Tumbleweed Rising after Grizzly Bears: a 2/2', () => {
    let s = sc({ p1: lib, p2: { hand: ['Tumbleweed Rising', 'Grizzly Bears'], battlefield: lands(4, 'Forest'), ...lib } });
    s = run(s, 2);
    expect(casts(s)).toEqual(['Bob casts Grizzly Bears.', 'Bob casts Tumbleweed Rising.']);
    expect(logs(s)).not.toContain('Elemental Token is put into its owner\'s graveyard (toughness 0 or less).');
  });
  it('Augury Raven with three lands: foretold, then cast from exile for {1}{U} the next turn', () => {
    let s = sc({ p1: lib, p2: { hand: ['Augury Raven'], battlefield: lands(3, 'Island'), ...darksteel } });
    s = run(s, 4);
    expect(logs(s).some((t) => /^Bob foretells a card/.test(t))).toBe(true);
    expect(casts(s)).toEqual(['Bob casts Augury Raven from exile with foretell.']);
  });
  it('Diviner of Victory: the prepared copy of Unwind History is cast from exile at the opposing creature', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'], ...lib }, p2: { hand: ['Diviner of Victory // Unwind History'], battlefield: lands(3, 'Island'), ...lib } });
    s = run(s, 2);
    expect(casts(s)).toEqual(['Bob casts Diviner of Victory.', 'Bob casts Unwind History from exile targeting Grizzly Bears.']);
  });
  it('Lunarch Veteran in the graveyard: cast with disturb', () => {
    let s = sc({ p1: lib, p2: { graveyard: ['Lunarch Veteran // Luminous Phantom'], battlefield: lands(3, 'Plains'), ...lib } });
    s = run(s, 2);
    expect(casts(s)).toEqual(['Bob casts Luminous Phantom from their graveyard with disturb.']);
  });
});
