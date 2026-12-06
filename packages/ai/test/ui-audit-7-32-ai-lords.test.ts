/**
 * Lords before the attack (CR 505.1, 613.4c): a creature whose static ability pumps the bot's attackers is cast in the first main phase, whatever the
 * wording: "Other creatures you control" (Benalish Marshal), "Other Goblins" with no controller (Goblin King, CR 105.4), "Other Merfolk" (Lord of
 * Atlantis), "Other Elf creatures you control" (Elvish Archdruid). An anthem enchantment (Glorious Anthem) and a haste enchantment (Fervor, CR 702.10b)
 * go down before combat too. A lord whose type the bot's creatures don't share still waits for the second main phase.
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
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as string[]) ?? []) names.add(x);
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const before = (s: GameState, a: RegExp, b: RegExp): boolean => { const l = logs(s); const i = l.findIndex((x) => a.test(x)); const j = l.findIndex((x) => b.test(x)); return i >= 0 && j >= 0 && i < j; };
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];

describe('ui-audit 7-32: lords are cast before the attack', () => {
  it('Goblin King ("Other Goblins get +1/+1") before two Goblins attack', () => {
    let s = sc({ p2: { hand: ['Goblin King'], battlefield: ['Raging Goblin', 'Raging Goblin', ...lands(3, 'Mountain')], library: ['Hill Giant'] } });
    s = run(s, 2);
    expect(before(s, /Bob casts Goblin King/, /Bob attacks/)).toBe(true);
    expect(lifeOf(s, 'p1')).toBe(16);
  });
  it('Lord of Atlantis ("Other Merfolk") before two Merfolk attack', () => {
    let s = sc({ p2: { hand: ['Lord of Atlantis'], battlefield: ['Merfolk of the Pearl Trident', 'Merfolk of the Pearl Trident', ...lands(2, 'Island')], library: ['Hill Giant'] } });
    s = run(s, 2);
    expect(before(s, /Bob casts Lord of Atlantis/, /Bob attacks/)).toBe(true);
    expect(lifeOf(s, 'p1')).toBe(16);
  });
  it('Elvish Archdruid ("Other Elf creatures you control") before an Elf attacks', () => {
    let s = sc({ p2: { hand: ['Elvish Archdruid'], battlefield: ['Llanowar Elves', 'Llanowar Elves', ...lands(3, 'Forest')], library: ['Hill Giant'] } });
    s = run(s, 2);
    expect(before(s, /Bob casts Elvish Archdruid/, /Bob attacks/)).toBe(true);
  });
  it('Benalish Marshal ("Other creatures you control") before the attack', () => {
    let s = sc({ p2: { hand: ['Benalish Marshal'], battlefield: ['Grizzly Bears', 'Grizzly Bears', ...lands(3, 'Plains')], library: ['Hill Giant'] } });
    s = run(s, 2);
    expect(before(s, /Bob casts Benalish Marshal/, /Bob attacks/)).toBe(true);
    expect(lifeOf(s, 'p1')).toBe(14);
  });
  it('Glorious Anthem (an enchantment) before the attack', () => {
    let s = sc({ p2: { hand: ['Glorious Anthem'], battlefield: ['Grizzly Bears', 'Grizzly Bears', ...lands(3, 'Plains')], library: ['Hill Giant'] } });
    s = run(s, 2);
    expect(before(s, /Bob casts Glorious Anthem/, /Bob attacks/)).toBe(true);
    expect(lifeOf(s, 'p1')).toBe(14);
  });
  it('Fervor ("Creatures you control have haste") before the attack, so a creature cast this turn attacks too', () => {
    let s = sc({ p2: { hand: ['Fervor', 'Goblin Piker'], battlefield: ['Hill Giant', ...lands(5, 'Mountain')], library: ['Hill Giant'] } });
    s = run(s, 2);
    expect(before(s, /Bob casts Fervor/, /Bob attacks/)).toBe(true);
    expect(lifeOf(s, 'p1')).toBe(15);
  });
  it('Goblin King with no Goblins to pump still waits until after the attack', () => {
    let s = sc({ p2: { hand: ['Goblin King'], battlefield: ['Grizzly Bears', ...lands(3, 'Mountain')], library: ['Hill Giant'] } });
    s = run(s, 2);
    expect(before(s, /Bob attacks/, /Bob casts Goblin King/)).toBe(true);
  });
});
