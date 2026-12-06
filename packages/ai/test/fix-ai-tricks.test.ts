/**
 * The computer's tricks:
 *  - goad (CR 701.15a-b): a goaded creature attacks a player other than the goading player if able; with no other player in the game it attacks the
 *    goader itself, so "goad all creatures" is cast only when the goaded creature has another player to attack, or the computer has a blocker that wins
 *    the block;
 *  - "Permanents you control gain indestructible until end of turn" (Boros Charm, CR 702.12b) in answer to an opponent's "destroy all creatures" or
 *    damage sweep on the stack, chosen over the charm's other modes.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { mpScenario } from '../../engine/test/m12/rules/helpers';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
/** Every player but p1 is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2, (opts as { p3?: unknown }).p3]) for (const z of Object.values((p ?? {}) as object)) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const p3 = (opts as { p3?: NonNullable<Opts>['p1'] }).p3;
  const s = p3 ? mpScenario({ players: 3, cards: fixture, defs: index, zones: { p1: opts.p1, p2: opts.p2, p3 } })
    : scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  for (const p of s.players.slice(1)) p.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function botStep(s: S): S { const v = viewFor(s, s.pending.player); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** p1 passes and never attacks or blocks; the computers decide; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player !== 'p1' ? botStep(s)
      : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const count = (s: GameState, re: RegExp): number => logs(s).filter((t) => re.test(t)).length;
const onField = (s: GameState, name: string, owner: string): number =>
  Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === name && o.owner === owner && o.zone === 'battlefield').length;
function cast(s: S, name: string): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') s = ans(s, { kind: 'payCost', auto: true });
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];

describe('goad in a two-player game (CR 701.15b)', () => {
  it('the opponent has Gladecover Scouts and the computer no creature: Disrupt Decorum is not cast (they could only attack the computer)', () => {
    let s = sc({ p1: { battlefield: ['Gladecover Scout', 'Gladecover Scout', ...lands(4, 'Forest')] }, p2: { hand: ['Disrupt Decorum'], battlefield: lands(5, 'Mountain') } });
    s = run(s, 2);
    expect(count(s, /casts Disrupt Decorum/)).toBe(0);
  });
  it("the computer's only creature is a Grizzly Bears, which would only trade with a goaded 2/2: not cast", () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears', ...lands(4, 'Forest')] }, p2: { hand: ['Disrupt Decorum'], battlefield: ['Grizzly Bears', ...lands(5, 'Mountain')] } });
    s = run(s, 2);
    expect(count(s, /casts Disrupt Decorum/)).toBe(0);
  });
  it('the computer has a Serra Angel (vigilance) that blocks and kills a goaded Gladecover Scout and survives: cast after its attack, the Angel still untapped', () => {
    let s = sc({ p1: { battlefield: ['Gladecover Scout', ...lands(4, 'Forest')] }, p2: { hand: ['Disrupt Decorum'], battlefield: ['Serra Angel', ...lands(5, 'Mountain')] } });
    s = run(s, 2, (t) => count(t, /casts Disrupt Decorum/) > 0);
    expect(count(s, /casts Disrupt Decorum/)).toBe(1);
    expect(s.turn.step).toBe('main2');
  });
  it('a Hill Giant that would win the block but attacks (tapped afterwards): not cast, the goaded Scout would meet no blocker', () => {
    let s = sc({ p1: { battlefield: ['Gladecover Scout', ...lands(4, 'Forest')] }, p2: { hand: ['Disrupt Decorum'], battlefield: ['Hill Giant', ...lands(5, 'Mountain')] } });
    s = run(s, 2);
    expect(count(s, /Bob attacks with Hill Giant/)).toBeGreaterThan(0);
    expect(count(s, /casts Disrupt Decorum/)).toBe(0);
  });
  it('one Serra Angel against four Grizzly Bears: not cast, three goaded Bears would come through', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', ...lands(4, 'Forest')] }, p2: { hand: ['Disrupt Decorum'], battlefield: ['Serra Angel', ...lands(5, 'Mountain')] } });
    s = run(s, 2);
    expect(count(s, /casts Disrupt Decorum/)).toBe(0);
  });
  it('three players: the goaded creatures have another player to attack: cast', () => {
    let s = sc({ p1: { battlefield: ['Gladecover Scout', 'Gladecover Scout', ...lands(4, 'Forest')] }, p2: { hand: ['Disrupt Decorum'], battlefield: lands(5, 'Mountain') }, p3: { battlefield: lands(3, 'Forest') } } as never);
    s = run(s, 2, (t) => count(t, /casts Disrupt Decorum/) > 0);
    expect(count(s, /casts Disrupt Decorum/)).toBe(1);
  });
});

describe('Boros Charm against a sweeper on the stack (CR 702.12b)', () => {
  const BC = { hand: ['Boros Charm'], battlefield: ['Grizzly Bears', 'Grizzly Bears', 'Mountain', 'Plains'] };
  it('Wrath of God: the computer answers with "permanents you control gain indestructible" and keeps both Bears', () => {
    let s = sc({ p1: { hand: ['Wrath of God'], battlefield: lands(4, 'Plains') }, p2: BC });
    s = cast(s, 'Wrath of God');
    s = run(s, 1, (t) => t.zones.stack.length === 0);
    expect(count(s, /casts Boros Charm \(mode: Permanents you control gain indestructible/)).toBe(1);
    expect(onField(s, 'Grizzly Bears', 'p2')).toBe(2);
  });
  it('Pyroclasm: the same, the 2 damage does not destroy the indestructible Bears', () => {
    let s = sc({ p1: { hand: ['Pyroclasm'], battlefield: lands(2, 'Mountain') }, p2: BC });
    s = cast(s, 'Pyroclasm');
    s = run(s, 1, (t) => t.zones.stack.length === 0);
    expect(count(s, /casts Boros Charm \(mode: Permanents you control gain indestructible/)).toBe(1);
    expect(onField(s, 'Grizzly Bears', 'p2')).toBe(2);
  });
  it('one Grizzly Bears (the reported game): the Charm saves it', () => {
    let s = sc({ p1: { hand: ['Wrath of God'], battlefield: lands(4, 'Plains') }, p2: { hand: ['Boros Charm'], battlefield: ['Grizzly Bears', 'Mountain', 'Plains'] } });
    s = cast(s, 'Wrath of God');
    s = run(s, 1, (t) => t.zones.stack.length === 0);
    expect(count(s, /casts Boros Charm \(mode: Permanents you control gain indestructible/)).toBe(1);
    expect(onField(s, 'Grizzly Bears', 'p2')).toBe(1);
  });
  it('nothing on the stack: the Charm is still held and fired at the opponent in the end step', () => {
    let s = sc({ p1: { battlefield: lands(4, 'Plains') }, p2: BC });
    s = run(s, 1);
    expect(count(s, /casts Boros Charm \(mode: Boros Charm deals 4 damage/)).toBe(1);
  });
  it('a wide board (21 Grizzly Bears) with nothing on the stack: the Charm still goes to the opponent in the end step', () => {
    let s = sc({ p1: { battlefield: lands(4, 'Plains') }, p2: { hand: ['Boros Charm'], battlefield: [...Array(21).fill('Grizzly Bears') as string[], 'Mountain', 'Plains'] } });
    s = run(s, 1);
    expect(count(s, /casts Boros Charm \(mode: Boros Charm deals 4 damage/)).toBe(1);
  });
  it('Pyroclasm and then Doom Blade on a Hill Giant: Blossoming Defense (hexproof) still saves it, the 2 damage alone does not kill it', () => {
    let s = sc({ p1: { hand: ['Pyroclasm', 'Doom Blade'], battlefield: [...lands(2, 'Mountain'), ...lands(2, 'Swamp')] }, p2: { hand: ['Blossoming Defense'], battlefield: ['Hill Giant', 'Forest'] } });
    s = cast(s, 'Pyroclasm');
    s = step(s, { type: 'cast', player: 'p1', card: find(s, 'Doom Blade', 'hand', 'p1') });
    while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') {
      s = ans(s, s.pending.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Hill Giant', 'battlefield', 'p2') }] } : { kind: 'payCost', auto: true });
    }
    s = run(s, 1, (t) => t.zones.stack.length === 0);
    expect(count(s, /casts Blossoming Defense/)).toBe(1);
    expect(onField(s, 'Hill Giant', 'p2')).toBe(1);
  });
  it('no creature of its own: the Charm is not spent on Wrath of God', () => {
    let s = sc({ p1: { hand: ['Wrath of God'], battlefield: ['Grizzly Bears', ...lands(4, 'Plains')] }, p2: { hand: ['Boros Charm'], battlefield: ['Mountain', 'Plains'] } });
    s = cast(s, 'Wrath of God');
    s = run(s, 1, (t) => t.zones.stack.length === 0);
    expect(count(s, /casts Boros Charm/)).toBe(0);
  });
});
