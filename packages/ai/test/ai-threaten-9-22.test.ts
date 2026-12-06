/**
 * The computer and "until end of turn" control changes (Act of Treason, Threaten; CR 611.2a, 613.1b, 514.2):
 *  - a creature that can't attack (defender, CR 702.3b) is not worth borrowing, unless a sacrifice outlet makes something of it;
 *  - a borrowed creature, its combat over, pays a spell's sacrifice cost (Village Rites, CR 601.2b) or a mana outlet (Ashnod's Altar, CR 605.1a);
 *  - its own creature an opponent borrowed is not destroyed to stop a hit it survives (it comes back at the cleanup), only to stay in the game.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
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
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
function cast(s: S, name: string, answers: Record<string, (s: S) => unknown> = {}): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') {
    const k = s.pending.kind;
    s = ans(s, answers[k] ? answers[k]!(s) : { kind: 'payCost', auto: true });
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const zone = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.kind === 'card')?.zone;
const handOf = (s: GameState, p: string): string[] => s.zones.hand[p as 'p1']!.map((id) => s.defs[s.objects[id]!.defId]!.name);
const stackEmpty = (s: S): boolean => s.zones.stack.length === 0;

function aliceSteals(lifeTotal: number, bobBoard: string[], bobHand: string[]): S {
  let s = sc({ p1: { hand: ['Act of Treason'], battlefield: lands(3, 'Mountain') }, p2: { hand: bobHand, battlefield: ['Craw Wurm', ...bobBoard] } });
  s.players[1]!.life = lifeTotal;
  const wurm = find(s, 'Craw Wurm', 'battlefield', 'p2');
  s = cast(s, 'Act of Treason', { chooseTargets: () => ({ kind: 'chooseTargets', targets: [{ kind: 'object', id: wurm }] }) });
  for (let i = 0; i < 200 && !s.result && s.pending.kind !== 'declareAttackers'; i++) s = s.pending.player === 'p2' ? bot1(s) : pass1(s);
  s = ans(s, { kind: 'declareAttackers', attacks: [{ attacker: wurm, defender: 'p2' }] });
  return run(s, 1);
}

describe('the computer and creatures borrowed until end of turn', () => {
  it('Act of Treason takes Grizzly Bears, not the Wall of Swords that can\'t attack', () => {
    const s = run(sc({ p1: { battlefield: ['Grizzly Bears', 'Wall of Swords'] }, p2: { hand: ['Act of Treason'], battlefield: lands(3, 'Mountain') } }), 2);
    expect(logs(s)).toContain('Bob casts Act of Treason targeting Grizzly Bears.');
  });
  it('Act of Treason is kept when the only creature to take is a wall and nothing would sacrifice it', () => {
    const s = run(sc({ p1: { battlefield: ['Wall of Swords'] }, p2: { hand: ['Act of Treason'], battlefield: lands(3, 'Mountain') } }), 2);
    expect(handOf(s, 'p2')).toContain('Act of Treason');
  });
  it('with Carrion Feeder, the wall is taken and sacrificed', () => {
    const s = run(sc({ p1: { battlefield: ['Wall of Swords'] }, p2: { hand: ['Act of Treason'], battlefield: [...lands(3, 'Mountain'), 'Swamp', 'Carrion Feeder'] } }), 2);
    expect(zone(s, 'Wall of Swords')).toBe('graveyard');
  });
  it('Threaten, attack, then Village Rites sacrifices the borrowed Craw Wurm', () => {
    const s = run(sc({ p1: { battlefield: ['Grizzly Bears', 'Craw Wurm'] }, p2: { hand: ['Threaten', 'Village Rites'], battlefield: [...lands(3, 'Mountain'), 'Swamp'] } }), 2);
    expect(lifeOf(s, 'p1')).toBe(14);
    expect(logs(s)).toContain("Bob sacrifices Craw Wurm (cost of Village Rites). It goes to its owner's graveyard (Alice).");
    expect(zone(s, 'Craw Wurm')).toBe('graveyard');
  });
  it('Act of Treason, attack, then Ashnod\'s Altar takes the borrowed Craw Wurm', () => {
    const s = run(sc({ p1: { battlefield: ['Craw Wurm'] }, p2: { hand: ['Act of Treason', 'Giant Growth'], battlefield: [...lands(3, 'Mountain'), 'Forest', "Ashnod's Altar"] } }), 2);
    expect(zone(s, 'Craw Wurm')).toBe('graveyard');
  });
  it('at 20 life it takes the hit from its own borrowed Craw Wurm rather than Murder it', () => {
    const s = aliceSteals(20, lands(3, 'Swamp'), ['Murder']);
    expect(lifeOf(s, 'p2')).toBe(14);
    expect(zone(s, 'Craw Wurm')).toBe('battlefield');
    expect(handOf(s, 'p2')).toContain('Murder');
  });
  it('at 6 life it Murders its own borrowed Craw Wurm to stay in the game', () => {
    const s = aliceSteals(6, lands(3, 'Swamp'), ['Murder']);
    expect(s.result).toBeFalsy();
    expect(zone(s, 'Craw Wurm')).toBe('graveyard');
  });
});
