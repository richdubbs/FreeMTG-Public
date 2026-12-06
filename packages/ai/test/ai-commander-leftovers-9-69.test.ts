/**
 * Riku of Two Reflections ("Whenever you cast an instant or sorcery spell, you may pay {U}{R}. If you do, copy that spell. You may choose new targets
 * for the copy."): the payment question quotes the card text, so it was answered as if it were "Choose new targets for the copy?" (no for anything
 * but damage). And a copy of removal kept the original's target, so it took the object first and the spell itself did nothing (CR 707.10, 707.10c,
 * 608.2b: Ray of Command, its copy on the same creature). Now the computer pays when the copy can take another object of an opponent's, gives the
 * copy that other object, and does not pay when there is none.
 *
 * Genesis Wave ("Reveal the top X cards of your library. You may put any number of permanent cards with mana value X or less from among them onto the
 * battlefield ..."): its worth is unread, so it was cast whenever nothing else was, X = 2 on turn four and even X = 0. Now it waits for X = 4 or more.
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
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];

const LANDS = ['Riku of Two Reflections', ...lands(5, 'Mountain'), ...lands(4), 'Swamp', 'Swamp'];
const castBy = (s: GameState, spell: string): string[] => logs(s).filter((t) => t.startsWith(`Bob casts ${spell}`) || t.startsWith(`Bob puts a copy of ${spell}`) || /^Bob pays \{U\}\{R\}/.test(t));

describe('Riku of Two Reflections copies removal onto another target', () => {
  it('Ray of Command on Serra Angel: Riku is paid and the copy takes Grizzly Bears, so both creatures are borrowed', () => {
    const s = run(sc({ p1: { battlefield: ['Serra Angel', 'Grizzly Bears'] }, p2: { hand: ['Ray of Command'], battlefield: LANDS } }), 1);
    expect(castBy(s, 'Ray of Command')).toEqual([
      'Bob casts Ray of Command targeting Serra Angel.',
      'Bob pays {U}{R} by tapping Mountain and Island.',
      'Bob puts a copy of Ray of Command onto the stack targeting Grizzly Bears.',
    ]);
    expect(logs(s).some((t) => /^Ray of Command fizzles/.test(t))).toBe(false);
  });

  it('Murder on Serra Angel: the copy destroys Grizzly Bears, both die', () => {
    const s = run(sc({ p1: { battlefield: ['Serra Angel', 'Grizzly Bears'] }, p2: { hand: ['Murder'], battlefield: LANDS } }), 1);
    expect(logs(s)).toContain('Bob puts a copy of Murder onto the stack targeting Grizzly Bears.');
    expect(logs(s)).toContain('Murder resolves: Serra Angel is destroyed.');
    expect(logs(s)).toContain('The copy of Murder resolves: Grizzly Bears is destroyed.');
  });

  it('Murder with a single creature to kill: Riku is not paid (the copy would only spoil Murder)', () => {
    const s = run(sc({ p1: { battlefield: ['Serra Angel'] }, p2: { hand: ['Murder'], battlefield: LANDS } }), 1);
    expect(logs(s)).toContain("The ability of Riku of Two Reflections resolves: Bob doesn't pay {U}{R}.");
    expect(logs(s)).toContain('Murder resolves: Serra Angel is destroyed.');
  });

  it('Lightning Bolt killing Grizzly Bears: the copy goes elsewhere, never on the same Bears', () => {
    const s = run(sc({ p1: { battlefield: ['Serra Angel', 'Grizzly Bears'] }, p2: { hand: ['Lightning Bolt'], battlefield: LANDS } }), 1);
    const copy = logs(s).find((t) => t.startsWith('Bob puts a copy of Lightning Bolt'));
    expect(copy).toBeDefined();
    expect(copy).not.toMatch(/Grizzly Bears/);
  });
});

describe('Genesis Wave waits for a real X', () => {
  const LIB = [...lands(10, 'Forest'), 'Grizzly Bears', 'Craw Wurm', 'Forest', 'Llanowar Elves', 'Forest', 'Forest'];
  const wave = (n: number, extra: string[] = []): S => run(sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { hand: ['Genesis Wave', ...extra], battlefield: lands(n - 1, 'Forest'), library: LIB } }), 2);
  const waves = (s: GameState): string[] => logs(s).filter((t) => t.startsWith('Bob casts Genesis Wave'));

  it('5 mana (X = 2): kept in hand', () => expect(waves(wave(5))).toEqual([]));
  it('6 mana (X = 3): kept in hand', () => expect(waves(wave(6))).toEqual([]));
  it('7 mana: cast with X = 4', () => expect(waves(wave(7))).toEqual(['Bob casts Genesis Wave with X = 4.']));
  it('9 mana and Craw Wurm: the Wurm, and no Genesis Wave for X = 0 with the three lands left', () => {
    const s = wave(9, ['Craw Wurm']);
    expect(logs(s)).toContain('Bob casts Craw Wurm.');
    expect(waves(s)).toEqual([]);
  });
});
