/**
 * The computer and miracle (CR 702.94a):
 *  - {X}{X} is paid twice (CR 107.3): Entreat the Angels is not hard cast with X = 0 (four lands), and is with X = 1 (five);
 *  - a miracle whose effect is worth nothing now is not cast (Terminus with no creature on the battlefield);
 *  - the card its reveal trigger waits to cast is not put back with Brainstorm;
 *  - Scroll Rack is activated only to put a miracle card on top, at the end of the turn before the computer's own; the miracle is then cast in its draw step;
 *  - Sensei's Divining Top looks at the top three cards at that end step and puts the miracle on top, and does not draw blind on another player's turn.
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
function bot(s: S): S {
  for (let i = 0; i < 60 && !s.result && s.pending?.player === 'p2'; i++) { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
  return s;
}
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

const angels = (s: GameState): number => Object.values(s.objects).filter((o) => o.zone === 'battlefield' && s.defs[o.defId]?.name === 'Angel').length
  || Object.values(s.objects).filter((o) => o.zone === 'battlefield' && o.kind === 'token' && o.controller === 'p2').length;
const has = (s: GameState, re: RegExp): boolean => logs(s).some((t) => re.test(t));
const NONLANDS = ['Brainstorm', 'Brainstorm', 'Brainstorm'];

describe('fix-ai-miracles', () => {
  it('Entreat the Angels: with four lands ({X}{X}{W}{W}{W}: X = 0) the computer keeps it', () => {
    let s = sc({ p2: { hand: ['Entreat the Angels'], library: NONLANDS, battlefield: lands(4, 'Plains') } });
    s = run(s, 2);
    expect(has(s, /Bob casts Entreat the Angels/)).toBe(false);
    expect(zone(s, 'Entreat the Angels')).toBe('hand');
  });
  it('Entreat the Angels: with five lands it is cast with X = 1', () => {
    let s = sc({ p2: { hand: ['Entreat the Angels'], library: NONLANDS, battlefield: lands(5, 'Plains') } });
    s = run(s, 2);
    expect(has(s, /Bob casts Entreat the Angels with X = 1/)).toBe(true);
  });
  it('Terminus: revealed with no creature on the battlefield, it is kept in hand', () => {
    let s = sc({ p2: { library: ['Terminus', ...NONLANDS], battlefield: lands(3, 'Plains') } });
    s = run(s, 2);
    expect(has(s, /Bob reveals Terminus/)).toBe(true);
    expect(has(s, /casts Terminus/)).toBe(false);
    expect(zone(s, 'Terminus')).toBe('hand');
  });
  it('Terminus: revealed with an opposing creature, it is cast for its miracle cost', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { library: ['Terminus', ...NONLANDS], battlefield: lands(3, 'Plains') } });
    s = run(s, 2);
    expect(has(s, /Bob casts Terminus with miracle/)).toBe(true);
    expect(zone(s, 'Grizzly Bears')).toBe('library');
  });
  it('Brainstorm in response to its own miracle trigger: the revealed card stays in hand and is cast', () => {
    let s = sc({ p2: { hand: ['Brainstorm', 'Island'], library: ['Entreat the Angels', ...NONLANDS], battlefield: [...lands(4, 'Plains'), 'Island'] } });
    // the computer may cast Brainstorm on its own at the end of Alice's turn and reveal the miracle as it draws; else it is cast in response to the trigger
    s = run(s, 2, (s) => has(s, /Bob casts Brainstorm/) || (s.zones.stack.length > 0 && s.pending.player === 'p2' && s.pending.kind === 'priority'));
    if (!has(s, /Bob casts Brainstorm/)) {
      expect(has(s, /Bob reveals Entreat the Angels/)).toBe(true);
      s = step(s, { type: 'cast', player: 'p2', card: find(s, 'Brainstorm', 'hand', 'p2') });
    }
    s = run(s, 2, (s) => s.zones.stack.length === 0 && has(s, /Bob reveals Entreat the Angels/));
    expect(has(s, /Bob reveals Entreat the Angels/)).toBe(true);
    expect(zone(s, 'Entreat the Angels')).not.toBe('library');
    expect(has(s, /Bob casts Entreat the Angels with miracle/)).toBe(true);
  });
  it('Scroll Rack: holding a miracle card, the computer puts it on top at the end of the turn before its own and casts it in its draw step', () => {
    let s = sc({ p2: { hand: ['Entreat the Angels', 'Island'], library: NONLANDS, battlefield: [...lands(3, 'Plains'), 'Scroll Rack'] } });
    s = run(s, 2);
    expect(has(s, /Bob activates Scroll Rack/)).toBe(true);
    expect(has(s, /Bob chooses nothing/)).toBe(false);
    expect(has(s, /Bob casts Entreat the Angels with miracle/)).toBe(true);
    expect(angels(s)).toBeGreaterThan(0);
  });
  it('Scroll Rack: with no miracle card in hand it is not activated', () => {
    let s = sc({ p2: { hand: ['Island', 'Brainstorm'], library: NONLANDS, battlefield: [...lands(3, 'Plains'), 'Scroll Rack'] } });
    s = run(s, 3);
    expect(has(s, /Bob activates Scroll Rack/)).toBe(false);
  });
  it("Sensei's Divining Top: the computer looks at the end of the turn before its own, puts the miracle on top and casts it in its draw step", () => {
    let s = sc({ p2: { library: ['Island', 'Island', 'Entreat the Angels', ...NONLANDS], battlefield: [...lands(3, 'Plains'), "Sensei's Divining Top"] } });
    s = run(s, 2);
    expect(has(s, /Bob activates Sensei's Divining Top: \{1\}: Look/)).toBe(true);
    expect(has(s, /Bob reveals Entreat the Angels/)).toBe(true);
    expect(has(s, /Bob casts Entreat the Angels with miracle/)).toBe(true);
  });
  it("Sensei's Divining Top: no blind draw as the computer's first draw of another player's turn", () => {
    let s = sc({ p2: { library: ['Island', 'Terminus', ...NONLANDS], battlefield: [...lands(3, 'Plains', ).map((n) => ({ name: n, tapped: true })), "Sensei's Divining Top"] } });
    s = run(s, 1);
    expect(has(s, /Bob activates Sensei's Divining Top: \{T\}/)).toBe(false);
  });
});
