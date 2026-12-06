/**
 * The computer spending its mana in its own main phase (CR 601.2f-h, 603.6a):
 *  - cards that fit its mana together and use more of it go before one card that leaves mana unused (5 Mountains: Goblin Piker and Gray Ogre, not Hill
 *    Giant alone), but a card that uses the mana as well, or is worth more, stays first;
 *  - a creature whose enter trigger loots or rummages ("draw two cards, then discard a card", "discard a card, then draw a card") is cast.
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

const casts = (s: GameState): string[] => logs(s).filter((x) => x.startsWith('Bob casts')).map((x) => x.replace(/^Bob casts |\.$| targeting.*/g, ''));
const LIB = Array(25).fill('Colossal Dreadmaw') as string[];



const mainPhase = (hand: string[], battlefield: string[]): string[] => casts(run(sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { hand, battlefield, library: LIB } }), 2));

describe('ui-audit 8-76: the computer uses its mana', () => {
  it('5 Mountains: Goblin Piker and Gray Ogre (all five mana) rather than Hill Giant alone', () => {
    expect(mainPhase(['Goblin Piker', 'Gray Ogre', 'Hill Giant'], lands(5, 'Mountain')).sort()).toEqual(['Goblin Piker', 'Gray Ogre']);
  });
  it('4 Forests: two Grizzly Bears rather than Centaur Courser and a Forest left over', () => {
    expect(mainPhase(['Grizzly Bears', 'Grizzly Bears', 'Centaur Courser'], lands(4, 'Forest'))).toEqual(['Grizzly Bears', 'Grizzly Bears']);
  });
  it('4 Mountains: Hill Giant still, when the cheaper cards use no more mana', () => {
    expect(mainPhase(['Goblin Piker', 'Goblin Piker', 'Hill Giant'], lands(4, 'Mountain'))).toEqual(['Hill Giant']);
  });
  it('the colors count: Grizzly Bears paid so that Savannah Lions is cast too, a red card it cannot cast left out', () => {
    expect(mainPhase(['Savannah Lions', 'Grizzly Bears', 'Hill Giant'], [...lands(3, 'Forest'), ...lands(2, 'Plains')]).sort()).toEqual(['Grizzly Bears', 'Savannah Lions']);
  });
  it('mana for Counterspell is still kept open (Wind Drake only, with five Islands)', () => {
    expect(mainPhase(['Counterspell', 'Divination', 'Wind Drake'], lands(5, 'Island'))).toEqual(['Wind Drake']);
  });
  it('Overlord of the Floodpits ("draw two cards, then discard a card") is cast with five Islands', () => {
    expect(mainPhase(['Overlord of the Floodpits'], lands(5, 'Island'))).toEqual([expect.stringMatching(/^Overlord of the Floodpits/)]);
  });
  it('Overlord of the Floodpits is cast for its impending cost with three Islands', () => {
    expect(mainPhase(['Overlord of the Floodpits'], lands(3, 'Island'))).toEqual(['Overlord of the Floodpits with impending']);
  });
  it('Fear of Missing Out ("discard a card, then draw a card") is cast, with a Colossal Dreadmaw it cannot cast in hand', () => {
    expect(mainPhase(['Fear of Missing Out', 'Colossal Dreadmaw'], lands(4, 'Mountain'))).toEqual(['Fear of Missing Out']);
  });
  it('Tersa Lightshatter ("discard up to two cards, then draw that many") is cast', () => {
    expect(mainPhase(['Tersa Lightshatter', 'Colossal Dreadmaw'], lands(3, 'Mountain'))).toEqual(['Tersa Lightshatter']);
  });
});
