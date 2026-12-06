/**
 * The computer starts only the casts it can finish (CR 601.2c-h, 734.1): seen in whole computer games (ui-audit-8-21-cancel-count.ts), each case
 * began a cast and then took it back, or gave an answer the engine refused:
 *  - a target tax it can't pay (Kopala, Warden of Waves: "Spells your opponents cast that target a Merfolk you control cost {2} more"), for removal and Auras;
 *  - "discard a card or pay {5}" (Lightning Axe) paid in mana it doesn't have once a tax is added, and "pay {5}" chosen with too little mana;
 *  - escalate modes it can't pay for (Collective Brutality with no other card to discard);
 *  - convoke with too few creatures tapped for the generic part, or none for a second {G} its one Forest can't make (Siege Wurm);
 *  - two Mind Stones in hand weighed each other without end.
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
const cancels = (s: GameState): number => s.log.filter((e) => e.text === 'Bob cancels.').length;
const wurms = Array(10).fill('Craw Wurm') as string[]; // a library with no land to draw, so the mana stays as set

describe('the computer starts only what it can finish (8-21)', () => {
  it('Murder is kept, not started and taken back, when Kopala is the only target and the mana is two short', () => {
    let s = sc({ p1: { battlefield: ['Kopala, Warden of Waves', ...lands(3, 'Island')] }, p2: { hand: ['Murder'], library: wurms, battlefield: lands(4, 'Swamp') } });
    s = run(s, 2);
    expect(handOf(s, 'p2')).toContain('Murder');
    expect(cancels(s)).toBe(0);
  });
  it('Murder goes on the Grizzly Bears beside a Kopala it cannot pay the tax for', () => {
    let s = sc({ p1: { battlefield: ['Kopala, Warden of Waves', 'Grizzly Bears', ...lands(3, 'Island')] }, p2: { hand: ['Murder'], library: wurms, battlefield: lands(3, 'Swamp') } });
    s = run(s, 2);
    expect(zone(s, 'Grizzly Bears')).toBe('graveyard');
    expect(cancels(s)).toBe(0);
  });
  it('Murder still kills Kopala when the tax can be paid', () => {
    let s = sc({ p1: { battlefield: ['Kopala, Warden of Waves', ...lands(3, 'Island')] }, p2: { hand: ['Murder'], library: wurms, battlefield: lands(5, 'Swamp') } });
    s = run(s, 2);
    expect(zone(s, 'Kopala, Warden of Waves')).toBe('graveyard');
  });
  it('Pacifism is kept when Kopala is the only creature and the tax is out of reach', () => {
    let s = sc({ p1: { battlefield: ['Kopala, Warden of Waves', ...lands(3, 'Island')] }, p2: { hand: ['Pacifism'], library: wurms, battlefield: lands(3, 'Plains') } });
    s = run(s, 2);
    expect(handOf(s, 'p2')).toContain('Pacifism');
    expect(cancels(s)).toBe(0);
  });
  it('Lightning Axe against Kopala with six Mountains and a spare card: it discards the card and pays the tax (not {5} and then too little)', () => {
    let s = sc({ p1: { battlefield: ['Kopala, Warden of Waves', ...lands(3, 'Island')] }, p2: { hand: ['Lightning Axe'], library: wurms, battlefield: lands(6, 'Mountain') } });
    s = run(s, 2);
    expect(zone(s, 'Kopala, Warden of Waves')).toBe('graveyard');
    expect(cancels(s)).toBe(0);
  });
  it('Lightning Axe against Kopala with three Mountains and nothing to discard but the drawn card: still the discard, {R} and the tax', () => {
    let s = sc({ p1: { battlefield: ['Kopala, Warden of Waves', ...lands(3, 'Island')] }, p2: { hand: ['Lightning Axe'], library: wurms, battlefield: lands(3, 'Mountain') } });
    s = run(s, 2);
    expect(zone(s, 'Kopala, Warden of Waves')).toBe('graveyard');
    expect(cancels(s)).toBe(0);
  });
  it('Lightning Axe against Kopala with two Mountains: kept (the tax is out of reach)', () => {
    let s = sc({ p1: { battlefield: ['Kopala, Warden of Waves', ...lands(3, 'Island')] }, p2: { hand: ['Lightning Axe'], library: wurms, battlefield: lands(2, 'Mountain') } });
    s = run(s, 2);
    expect(handOf(s, 'p2')).toContain('Lightning Axe');
    expect(cancels(s)).toBe(0);
  });
  it('Lightning Axe with a spare card and two Mountains discards the card instead of choosing {5}', () => {
    let s = sc({ p1: { battlefield: ['Hill Giant', ...lands(3, 'Forest')] }, p2: { hand: ['Lightning Axe', 'Craw Wurm'], library: wurms, battlefield: lands(2, 'Mountain') } });
    s = run(s, 2);
    expect(zone(s, 'Hill Giant')).toBe('graveyard');
    expect(cancels(s)).toBe(0);
  });
  it('Collective Brutality as the only card chooses one mode (escalate asks for a discard it cannot make)', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', ...lands(3, 'Forest')], hand: ['Lightning Bolt'] }, p2: { hand: ['Collective Brutality'], library: wurms, battlefield: lands(2, 'Swamp') } });
    s = run(s, 2);
    expect(zone(s, 'Collective Brutality')).toBe('graveyard');
  });
  it('Siege Wurm is convoked with all three creatures its lands need (no refused answer)', () => {
    let s = sc({ p1: { battlefield: ['Colossal Dreadmaw', ...lands(3, 'Island')] }, p2: { hand: ['Siege Wurm'], library: wurms, battlefield: ['Kitchen Finks', 'Savannah Lions', 'Savannah Lions', 'Forest', ...lands(3, 'Plains')] } });
    s = run(s, 2);
    expect(cancels(s)).toBe(0);
    expect(zone(s, 'Siege Wurm')).toBe('battlefield');
  });
  it('Siege Wurm ({G}{G}) with seven lands but one Forest: a green creature is tapped for the second {G}', () => {
    let s = sc({ p1: { battlefield: ['Colossal Dreadmaw', ...lands(3, 'Island')] }, p2: { hand: ['Siege Wurm'], library: wurms, battlefield: ['Kitchen Finks', 'Grizzly Bears', 'Savannah Lions', 'Forest', ...lands(6, 'Plains')] } });
    s = run(s, 2);
    expect(cancels(s)).toBe(0);
    expect(zone(s, 'Siege Wurm')).toBe('battlefield');
  });
  it('two Mind Stones in hand: the computer still decides (they weighed each other without end before)', () => {
    let s = sc({ p2: { hand: ['Mind Stone', 'Mind Stone', 'Hill Giant'], library: wurms, battlefield: lands(2, 'Mountain') } });
    s = run(s, 2);
    expect(s.turn.number).toBe(3);
  });
});
