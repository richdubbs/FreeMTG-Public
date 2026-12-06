/**
 * The computer's stealing and copying:
 *  - "Untap target creature and gain control of it until end of turn" (Threaten; CR 701.26b, 613.1b): aimed at the opponent's best creature, not at the
 *    computer's own (the untap before the control change does not make it a help);
 *  - a creature it controls only until end of turn, after its combat: sacrificed to its own sacrifice outlet before it goes back (CR 514.2, 701.21a);
 *  - "You may have ~ enter as a copy of any creature" (Clone, Phantasmal Image; CR 707.5, 614.12a): the best creature on either side;
 *  - "Copy target instant or sorcery spell" (Twincast; CR 707.10): a copy of an opponent's untargeted draw spell, never of a spell aimed at the computer.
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

describe('the computer steals and copies the right things', () => {
  it('Threaten: with a creature of its own on the board, the computer still takes the opponent\'s Craw Wurm and attacks with it', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', 'Craw Wurm'] }, p2: { hand: ['Threaten'], battlefield: [...lands(3, 'Mountain'), 'Swamp', 'Viscera Seer'] } });
    s = run(s, 2);
    expect(logs(s)).toContain('Bob casts Threaten targeting Craw Wurm.');
    expect(lifeOf(s, 'p1')).toBe(14);
  });
  it('Threaten: with no creature of its own, the computer casts it on Craw Wurm rather than keeping it', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', 'Craw Wurm'] }, p2: { hand: ['Threaten'], battlefield: lands(3, 'Mountain') } });
    s = run(s, 2);
    expect(logs(s)).toContain('Bob casts Threaten targeting Craw Wurm.');
    expect(lifeOf(s, 'p1')).toBe(14);
  });
  it('Threaten with Viscera Seer: after the attack the borrowed Craw Wurm is sacrificed, not given back', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', 'Craw Wurm'] }, p2: { hand: ['Threaten'], battlefield: [...lands(3, 'Mountain'), 'Swamp', 'Viscera Seer'] } });
    s = run(s, 2);
    expect(zone(s, 'Craw Wurm')).toBe('graveyard');
    expect(zone(s, 'Viscera Seer')).toBe('battlefield');
  });
  it('Clone: the computer copies the opponent\'s Serra Angel, not its own Grizzly Bears', () => {
    let s = sc({ p1: { battlefield: ['Serra Angel'] }, p2: { hand: ['Clone'], battlefield: [...lands(4), 'Grizzly Bears'] } });
    s = run(s, 2);
    expect(logs(s)).toContain('Clone enters as a copy of Serra Angel.');
  });
  it('Phantasmal Image: the computer copies the opponent\'s Serra Angel', () => {
    let s = sc({ p1: { battlefield: ['Serra Angel'] }, p2: { hand: ['Phantasmal Image'], battlefield: [...lands(2), 'Grizzly Bears'] } });
    s = run(s, 2);
    expect(logs(s)).toContain('Phantasmal Image enters as a copy of Serra Angel.');
  });
  it('Twincast: the computer copies the opponent\'s Divination and draws the two cards', () => {
    let s = sc({ p1: { hand: ['Divination'], battlefield: lands(3) }, p2: { hand: ['Twincast'], battlefield: lands(2) } });
    s = cast(s, 'Divination');
    s = pass1(s);
    s = run(s, 1, stackEmpty);
    expect(logs(s)).toContain('Bob casts Twincast targeting Divination.');
    expect(handOf(s, 'p2')).toHaveLength(2);
  });
  it('Twincast: the computer does not copy a Shock aimed at itself', () => {
    let s = sc({ p1: { hand: ['Shock'], battlefield: lands(1, 'Mountain') }, p2: { hand: ['Twincast'], battlefield: lands(2) } });
    s = cast(s, 'Shock', { chooseTargets: () => ({ kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }) });
    s = pass1(s);
    s = run(s, 1, stackEmpty);
    expect(handOf(s, 'p2')).toEqual(['Twincast']);
    expect(lifeOf(s, 'p2')).toBe(18);
  });
});
