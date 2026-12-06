/**
 * The order of the computer's plays within its own main phase (CR 601.2f, 603.2, 601.2g-h):
 *  - a cost reducer before the spells it discounts, so both are cast (Ruby Medallion, then Goblin Piker);
 *  - a "whenever another creature enters" payoff before the creatures that trigger it (Soul Warden);
 *  - the payment keeps the lands its next cards need, when a card in hand it can't reach this turn asks for every color.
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
const casts = (s: GameState): string[] => logs(s).filter((x) => x.startsWith('Bob casts')).map((x) => x.replace(/^Bob casts |\.$| targeting.*/g, ''));
const LIB = Array(5).fill('Colossal Dreadmaw') as string[];

describe('ui-audit 7-80: the order of the computer\'s spells', () => {
  it('Ruby Medallion goes down before Goblin Piker, so both are cast with three Mountains', () => {
    const s = run(sc({ p2: { hand: ['Ruby Medallion', 'Goblin Piker'], battlefield: lands(3, 'Mountain'), library: LIB } }), 2);
    expect(casts(s)).toEqual(['Ruby Medallion', 'Goblin Piker']);
  });
  it('Ruby Medallion goes down before Hill Giant with five Mountains', () => {
    const s = run(sc({ p2: { hand: ['Ruby Medallion', 'Hill Giant'], battlefield: lands(5, 'Mountain'), library: LIB } }), 2);
    expect(casts(s)).toEqual(['Ruby Medallion', 'Hill Giant']);
  });
  it('a Medallion of another color does not jump ahead and cost the creature', () => {
    const s = run(sc({ p2: { hand: ['Sapphire Medallion', 'Goblin Piker'], battlefield: lands(3, 'Mountain'), library: LIB } }), 2);
    expect(casts(s)[0]).toBe('Goblin Piker');
  });
  it('Soul Warden is cast before the creatures it gains life from', () => {
    const s = run(sc({ p2: { hand: ['Soul Warden', 'Grizzly Bears'], battlefield: ['Plains', 'Forest', 'Forest'], library: LIB } }), 2);
    expect(casts(s)).toEqual(['Soul Warden', 'Grizzly Bears']);
    expect(lifeOf(s, 'p2')).toBe(21);
  });
  it('a green creature is paid with Forests, so Soul Warden and Savannah Lions are both cast (a big green card in hand too)', () => {
    const s = run(sc({ p2: { hand: ['Soul Warden', 'Grizzly Bears', 'Savannah Lions', 'Colossal Dreadmaw'], battlefield: ['Plains', 'Plains', 'Forest', 'Forest'], library: LIB } }), 2);
    expect(zone(s, 'Soul Warden', 'p2')).toBe('battlefield');
    expect(zone(s, 'Grizzly Bears', 'p2')).toBe('battlefield');
    expect(zone(s, 'Savannah Lions', 'p2')).toBe('battlefield');
    expect(lifeOf(s, 'p2')).toBe(22);
  });
});
