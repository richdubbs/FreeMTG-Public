/**
 * The computer's land drop (CR 305.1, 305.2) with lands that enter tapped only "unless [condition]" (CR 614.1c): a check land with no Island or Swamp out
 * and a fast land with three other lands out enter tapped, so a basic that enters untapped is played when a card in hand needs the mana this turn.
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

const zone = (s: GameState, name: string, owner?: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && (!owner || o.owner === owner))?.zone;

const NO_LAND_DRAW = { library: ['Darksteel Colossus'] };
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;

describe('fix-ai-land-drops-9-95', () => {
  it('check land (CR 614.1c) with no Island or Swamp out: the Island is played, so Coral Merfolk is cast this turn', () => {
    let s = sc({ p2: { ...NO_LAND_DRAW, hand: ['Drowned Catacomb', 'Island', 'Coral Merfolk'], battlefield: ['Plains'] } });
    s = run(s, 2);
    expect(logs(s)).toContain('Bob plays Island.');
    expect(zone(s, 'Coral Merfolk')).toBe('battlefield');
  });
  it('check land with an Island out: it enters untapped and is played before the basic', () => {
    let s = sc({ p2: { ...NO_LAND_DRAW, hand: ['Drowned Catacomb', 'Island', 'Coral Merfolk'], battlefield: ['Island'] } });
    s = run(s, 2);
    expect(logs(s)).toContain('Bob plays Drowned Catacomb.');
    expect(zone(s, 'Coral Merfolk')).toBe('battlefield');
  });
  it('fast land with three other lands out: the Island is played, so Air Elemental is cast this turn', () => {
    let s = sc({ p2: { ...NO_LAND_DRAW, hand: ['Darkslick Shores', 'Island', 'Air Elemental'], battlefield: ['Plains', 'Plains', 'Plains', 'Island'] } });
    s = run(s, 2);
    expect(logs(s)).toContain('Bob plays Island.');
    expect(zone(s, 'Air Elemental')).toBe('battlefield');
  });
  it('fetch land with no Island or Swamp left in the library: still cracked (known gap, recorded)', () => {
    let s = sc({ p2: { library: ['Darksteel Colossus', 'Darksteel Colossus', 'Darksteel Colossus'], hand: ['Polluted Delta'], battlefield: ['Forest'] } });
    s = run(s, 3);
    // the computer can't see its own library, so it still cracks the land and pays 1 life for nothing (left open)
    expect(logs(s)).toContain('Bob searches their library and finds nothing.');
    expect(lifeOf(s, 'p2')).toBe(19);
  });
});
