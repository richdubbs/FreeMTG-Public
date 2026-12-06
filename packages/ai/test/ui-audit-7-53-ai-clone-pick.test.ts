/**
 * The computer's "choose" answers that are not targets (CR 608.2d, 707.5):
 *  - "enter as a copy of a creature ... you control, except ... it isn't legendary" (Spark Double; CR 707.9b): its own legendary creature is the best
 *    copy, the legend rule does not apply to the copy; Clone (which stays legendary) still never copies its own legendary creature (CR 704.5j);
 *  - "Choose a number. Destroy all artifacts and creatures with mana value equal to that number" (Void): the opponent's creatures' mana value, not 0;
 *  - "Choose a creature type ... destroy all creatures of that type that player controls" (Tsabo's Decree): the targeted opponent's type, not its own;
 *  - a color for Iona and for "protection from the color of your choice" (Gods Willing) against a red threat: red.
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
/** On Bob's first main phase of turn 2, Bob is made to cast `name` aiming at Alice; the computer makes every choice after that. */
function bobCasts(s: S, name: string): S {
  s = run(s, 2, (t) => t.turn.number === 2 && t.turn.step === 'main1' && t.pending.player === 'p2' && t.pending.kind === 'priority');
  s = step(s, { type: 'cast', player: 'p2', card: find(s, name, 'hand', 'p2') });
  while (s.pending?.player === 'p2' && s.pending.kind !== 'priority') {
    s = s.pending.kind === 'chooseTargets' ? ans(s, { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p1' }] }) : ans(s, { kind: 'payCost', auto: true });
  }
  return run(s, 2, stackEmpty);
}
const zoneOf = (s: GameState, name: string, owner: string): string[] => Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === name && o.owner === owner).map((o) => o.zone);

describe('ui-audit 7-53: the computer copies and names the right things', () => {
  it('Spark Double copies its own legendary Ghalta, not its Grizzly Bears', () => {
    let s = sc({ p2: { hand: ['Spark Double'], battlefield: [...lands(4), 'Ghalta, Primal Hunger', 'Grizzly Bears'] } });
    s = run(s, 2);
    expect(logs(s)).toContain('Spark Double enters as a copy of Ghalta, Primal Hunger.');
    expect(zoneOf(s, 'Ghalta, Primal Hunger', 'p2')).toEqual(['battlefield']);
  });
  it('Clone still does not copy its own legendary Ghalta: it takes the opponent\'s Serra Angel', () => {
    let s = sc({ p1: { battlefield: ['Serra Angel'] }, p2: { hand: ['Clone'], battlefield: [...lands(4), 'Ghalta, Primal Hunger'] } });
    s = run(s, 2);
    expect(logs(s)).toContain('Clone enters as a copy of Serra Angel.');
  });
  it('Void names 4 against two Hill Giants (its own Grizzly Bears survives)', () => {
    let s = sc({ p1: { battlefield: ['Hill Giant', 'Hill Giant'] }, p2: { hand: ['Void'], battlefield: ['Grizzly Bears', ...lands(3, 'Swamp'), ...lands(2, 'Mountain')] } });
    s = bobCasts(s, 'Void');
    expect(logs(s)).toContain('Bob chooses 4.');
    expect(zoneOf(s, 'Hill Giant', 'p1')).toEqual(['graveyard', 'graveyard']);
    expect(zoneOf(s, 'Grizzly Bears', 'p2')).toEqual(['battlefield']);
  });
  it('Tsabo\'s Decree aimed at Alice names her Elves, not its own Goblin', () => {
    let s = sc({ p1: { battlefield: ['Llanowar Elves', 'Elvish Visionary'] }, p2: { hand: ["Tsabo's Decree"], battlefield: ['Goblin Piker', ...lands(6, 'Swamp')] } });
    s = bobCasts(s, "Tsabo's Decree");
    expect(logs(s)).toContain('Bob chooses Elf.');
    expect(zoneOf(s, 'Llanowar Elves', 'p1')).toEqual(['graveyard']);
  });
  it('Iona names red against a red board', () => {
    let s = sc({ p1: { battlefield: ['Raging Goblin', 'Goblin Piker', ...lands(3, 'Mountain')] }, p2: { hand: ['Iona, Shield of Emeria'], battlefield: lands(9, 'Plains') } });
    s = run(s, 2);
    expect(logs(s)).toContain('Iona, Shield of Emeria enters with red chosen.');
  });
  it('Gods Willing answers a Lightning Bolt on its Hill Giant with protection from red', () => {
    let s = sc({ p1: { hand: ['Lightning Bolt'], battlefield: lands(1, 'Mountain') }, p2: { hand: ['Gods Willing'], battlefield: ['Hill Giant', ...lands(1, 'Plains')] } });
    s = cast(s, 'Lightning Bolt', { chooseTargets: (t) => ({ kind: 'chooseTargets', targets: [{ kind: 'object', id: find(t, 'Hill Giant', 'battlefield', 'p2') }] }) });
    s = pass1(s);
    s = run(s, 1, stackEmpty);
    expect(logs(s)).toContain('Bob chooses red (Gods Willing).');
    expect(zone(s, 'Hill Giant')).toBe('battlefield');
  });
});
