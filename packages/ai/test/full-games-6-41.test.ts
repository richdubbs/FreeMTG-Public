/**
 * Blunders seen in whole computer-vs-computer games:
 *  - a creature whose enter trigger is the bot's own optional discard ("you may discard a card. If you do, draw a card", Keldon Raider, CR 603.5) is cast;
 *  - removal is not spent on a creature its own Pacifism already stops, and Pacifism is not put on a mana creature (CR 303.4, 605.1a);
 *  - burn beyond what the opponent's creatures need, plus one kept back, goes to the opponent's face at the end of their turn (CR 120.3, 704.5a).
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
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
const bot = (s: S): S => { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); };
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const zone = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const handOf = (s: GameState, p: string): string[] => s.zones.hand[p as 'p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name);

describe('full computer games (6-41)', () => {
  it('Keldon Raider: the computer casts a creature whose enter trigger is an optional discard to draw', () => {
    let s = sc({ p2: { hand: ['Keldon Raider', 'Shock'], battlefield: lands(4, 'Mountain') } });
    s = run(s, 2);
    expect(zone(s, 'Keldon Raider')).toBe('battlefield');
  });
  it('spare burn: with three burn spells and no creature to aim at, the computer burns the face at the end of the turn and keeps one', () => {
    let s = sc({ p1: { battlefield: lands(4, 'Plains') }, p2: { hand: ['Lightning Bolt', 'Lightning Bolt', 'Searing Spear'], battlefield: lands(4, 'Mountain') } });
    s = run(s, 1);
    expect(lifeOf(s, 'p1')).toBe(14);
    expect(handOf(s, 'p2')).toHaveLength(1);
  });
  it('spare burn: a single burn spell is still kept for a creature', () => {
    let s = sc({ p1: { battlefield: lands(4, 'Plains') }, p2: { hand: ['Lightning Bolt'], battlefield: lands(4, 'Mountain') } });
    s = run(s, 1);
    expect(lifeOf(s, 'p1')).toBe(20);
    expect(handOf(s, 'p2')).toEqual(['Lightning Bolt']);
  });
  it('spare burn: two burn spells against two creatures are kept for the creatures', () => {
    let s = sc({ p1: { battlefield: ['Serra Angel', 'Air Elemental', ...lands(4, 'Plains')] }, p2: { hand: ['Lightning Bolt', 'Shock'], battlefield: lands(4, 'Mountain') } });
    s = run(s, 1);
    expect(lifeOf(s, 'p1')).toBe(20);
  });
  it("Pacifism: removal is not spent on a creature the computer's own Pacifism already stops", () => {
    let s = sc({ p1: { battlefield: ['Craw Wurm', ...lands(6, 'Forest')] }, p2: { hand: ['Pacifism'], library: ['Plains', 'Swords to Plowshares', ...lands(8, 'Plains')], battlefield: lands(6, 'Plains') } });
    s = run(s, 7);
    expect(zone(s, 'Pacifism')).toBe('battlefield');
    expect(zone(s, 'Craw Wurm')).toBe('battlefield');
    expect(handOf(s, 'p2')).toContain('Swords to Plowshares');
  });
  it('Pacifism: still exiles an unpacified creature', () => {
    let s = sc({ p1: { battlefield: ['Craw Wurm', ...lands(6, 'Forest')] }, p2: { hand: ['Swords to Plowshares', 'Island'], battlefield: lands(6, 'Plains') } });
    s = run(s, 2);
    expect(zone(s, 'Craw Wurm')).toBe('exile');
  });
  it('Pacifism: not cast on a mana creature, which still taps for mana', () => {
    let s = sc({ p1: { battlefield: ['Llanowar Elves', ...lands(6, 'Forest')] }, p2: { hand: ['Pacifism'], battlefield: lands(3, 'Plains') } });
    s = run(s, 2);
    expect(handOf(s, 'p2')).toContain('Pacifism');
  });
  it('Pacifism: still cast on a creature that attacks', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', ...lands(6, 'Forest')] }, p2: { hand: ['Pacifism'], battlefield: lands(3, 'Plains') } });
    s = run(s, 2);
    expect(zone(s, 'Pacifism')).toBe('battlefield');
  });
});
