/**
 * Spells where the opponent makes the choice (CR 608.2d), cast by the computer: Do or Die ("Separate all creatures target player controls into two piles.
 * Destroy all creatures in the pile of that player's choice.") does nothing at a player with no creatures. Browbeat's "any player may have Browbeat deal 5
 * damage to them" is not taken when it leaves the computer within reach of the burn its opponent has already cast.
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

type Opts = NonNullable<Parameters<typeof scenario>[1]>;
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: Opts): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
function run(s: S, turn = 2): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : k === 'chooseOption' ? ans(s, { kind: k, ids: [(s.pending as unknown as { options: { id: string }[] }).options[0]!.id] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const show = (s: S): string => logs(s).slice(-12).join(' | ');
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const cast = (s: GameState, name: string): boolean => logs(s).some((t) => new RegExp(`Bob casts ${name}`).test(t));

describe('Do or Die', () => {
  it('not at an opponent with no creatures', () => {
    const s = run(sc({ p1: { battlefield: L(5, 'Swamp'), hand: ['Hill Giant'], library: L(10, 'Swamp') }, p2: { hand: ['Do or Die'], battlefield: [...L(4, 'Swamp'), 'Grizzly Bears'], library: L(10, 'Swamp') } }));
    expect(cast(s, 'Do or Die'), show(s)).toBe(false);
  });
  it('at an opponent with two creatures', () => {
    const s = run(sc({ p1: { battlefield: [...L(5, 'Swamp'), 'Hill Giant', 'Craw Wurm'], library: L(10, 'Swamp') }, p2: { hand: ['Do or Die'], battlefield: L(4, 'Swamp'), library: L(10, 'Swamp') } }));
    expect(cast(s, 'Do or Die'), show(s)).toBe(true);
  });
});

describe('Browbeat at 7 life', () => {
  const browbeat = (graveyard: string[]): S => {
    let s = sc({ p1: { hand: ['Browbeat', 'Mountain'], battlefield: L(3, 'Mountain'), graveyard, library: L(10, 'Mountain') }, p2: { battlefield: L(2, 'Forest'), library: L(10, 'Forest') } });
    s.players[1]!.life = 7;
    s = step(s, { type: 'cast', player: 'p1', card: s.zones.hand.p1!.find((id) => s.objects[id]!.defId === 'Browbeat')! }) as S;
    s = ans(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] });
    for (let i = 0; i < 30 && s.zones.stack.length > 0; i++) {
      if (s.pending.player === 'p2') { s = bot1(s); continue; }
      s = s.pending.kind === 'payCost' ? ans(s, { kind: 'payCost', auto: true }) : s.pending.kind === 'yesNo' ? ans(s, { kind: 'yesNo', yes: false }) : pass1(s);
    }
    return s;
  };
  it('the opponent has cast Lightning Bolts and holds a card: the computer lets them draw rather than go to 2', () => {
    const s = browbeat(['Lightning Bolt', 'Lightning Bolt']);
    expect(s.players[1]!.life, show(s)).toBe(7);
  });
  it('no burn shown: it takes the 5', () => {
    const s = browbeat([]);
    expect(s.players[1]!.life, show(s)).toBe(2);
  });
});
