/**
 * The computer and cards that make spells cheaper (CR 601.2f, 702.41a):
 *  - a reducer whose filter is a choice of kinds (Jhoira's Familiar: historic spells) or a creature type chosen as it enters (Urza's Incubator) goes
 *    down before the cards it discounts, so both are cast;
 *  - a reducer for every player (Helm of Awakening) stays in hand when the bot has fewer cards it would help than the opponent holds.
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

describe('ui-audit 9-55: the computer and cost reducers', () => {
  it("Jhoira's Familiar goes down before Juggernaut, so both are cast with seven Islands", () => {
    const s = run(sc({ p2: { hand: ["Jhoira's Familiar", 'Juggernaut'], battlefield: lands(7), library: LIB } }), 2);
    expect(casts(s)).toEqual(["Jhoira's Familiar", 'Juggernaut']);
  });
  it("Urza's Incubator goes down first, names Goblin, and both Goblin Pikers follow with five Mountains", () => {
    const s = run(sc({ p2: { hand: ["Urza's Incubator", 'Goblin Piker', 'Goblin Piker'], battlefield: lands(5, 'Mountain'), library: LIB } }), 2);
    expect(casts(s)).toEqual(["Urza's Incubator", 'Goblin Piker', 'Goblin Piker']);
    expect(logs(s).some((l) => /Goblin/.test(l) && /choose|chose/i.test(l))).toBe(true);
  });
  it('Helm of Awakening stays in hand when the bot has nothing for it and the opponent holds five cards', () => {
    const s = run(sc({ p1: { hand: ['Hill Giant', 'Hill Giant', 'Gray Ogre', 'Gray Ogre', 'Shock'] }, p2: { hand: ['Helm of Awakening'], battlefield: lands(2), library: LIB } }), 2);
    expect(casts(s)).toEqual([]);
    expect(zone(s, 'Helm of Awakening')).toBe('hand');
  });
  it('Helm of Awakening still goes first when it pays for two Bears and the opponent holds one card', () => {
    const s = run(sc({ p1: { hand: ['Shock'] }, p2: { hand: ['Helm of Awakening', 'Grizzly Bears', 'Grizzly Bears'], battlefield: lands(4, 'Forest'), library: LIB } }), 2);
    expect(casts(s)).toEqual(['Helm of Awakening', 'Grizzly Bears', 'Grizzly Bears']);
  });
  it('unchanged: Etherium Sculptor before Juggernaut; an artifact before Frogmite with affinity', () => {
    expect(casts(run(sc({ p2: { hand: ['Etherium Sculptor', 'Juggernaut'], battlefield: lands(5), library: LIB } }), 2))).toEqual(['Etherium Sculptor', 'Juggernaut']);
    expect(casts(run(sc({ p2: { hand: ['Frogmite', 'Bone Saw'], battlefield: [...lands(3), 'Ornithopter'], library: LIB } }), 2))).toEqual(['Bone Saw', 'Frogmite']);
  });
});
