/**
 * The order of the computer's plays within its own turn (CR 505, 506, 305.2):
 *  - a cheap draw spell before a creature when it has no land in hand, so a land it draws is still played (Preordain);
 *  - a cost reducer or a "whenever you cast" creature before the spells it pays off (Goblin Electromancer, Archmage Emeritus, Young Pyromancer);
 *  - a lord before the attack (Benalish Marshal); a Raid creature after it (Mardu Heart-Piercer, CR 603.4).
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

describe('ui-audit 6-46: the order of the computer\'s plays', () => {
  it('no land in hand: Preordain first, then the land it finds, then the creature', () => {
    let s = sc({ p2: { hand: ['Preordain', 'Glory Seeker'], battlefield: ['Island', 'Plains'], library: ['Hill Giant', 'Plains'] } });
    s = run(s, 2);
    expect(order(s, /Bob casts Preordain/, /Bob plays Plains/)).toBe(true);
    expect(zone(s, 'Glory Seeker', 'p2')).toBe('battlefield');
  });
  it('Goblin Electromancer goes down before Divination, so both are cast with four lands', () => {
    let s = sc({ p2: { hand: ['Goblin Electromancer', 'Divination'], battlefield: ['Grizzly Bears', ...lands(2, 'Island'), ...lands(2, 'Mountain')], library: ['Hill Giant', 'Hill Giant', 'Hill Giant'] } });
    s = run(s, 2);
    expect(zone(s, 'Goblin Electromancer', 'p2')).toBe('battlefield');
    expect(zone(s, 'Divination', 'p2')).toBe('graveyard');
  });
  it('Archmage Emeritus and Young Pyromancer are cast before the sorcery that triggers them', () => {
    let s = sc({ p2: { hand: ['Archmage Emeritus', 'Divination'], battlefield: ['Grizzly Bears', ...lands(7, 'Island')], library: ['Hill Giant', 'Hill Giant', 'Hill Giant', 'Hill Giant'] } });
    s = run(s, 2);
    expect(order(s, /Bob casts Archmage Emeritus/, /Bob casts Divination/)).toBe(true);
    let t = sc({ p2: { hand: ['Young Pyromancer', 'Divination'], battlefield: ['Grizzly Bears', ...lands(3, 'Island'), ...lands(2, 'Mountain')], library: ['Hill Giant', 'Hill Giant', 'Hill Giant'] } });
    t = run(t, 2);
    expect(logs(t).some((x) => /Bob creates an Elemental token/.test(x))).toBe(true);
  });
  it('Benalish Marshal is cast before the attack it makes bigger', () => {
    let s = sc({ p2: { hand: ['Benalish Marshal'], battlefield: ['Grizzly Bears', 'Grizzly Bears', ...lands(3, 'Plains')], library: ['Hill Giant'] } });
    s = run(s, 2);
    expect(order(s, /Bob casts Benalish Marshal/, /Bob attacks/)).toBe(true);
    expect(lifeOf(s, 'p1')).toBe(14);
  });
  it('Mardu Heart-Piercer waits until after the attack, so its Raid trigger happens', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { hand: ['Mardu Heart-Piercer'], battlefield: ['Hill Giant', ...lands(4, 'Mountain')], library: ['Hill Giant'] } });
    s = run(s, 2);
    expect(order(s, /Bob attacks/, /Bob casts Mardu Heart-Piercer/)).toBe(true);
    expect(logs(s).some((x) => /Heart-Piercer(?:'s triggered ability on the stack| triggers)/.test(x))).toBe(true);
  });
});
