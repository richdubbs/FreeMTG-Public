/**
 * The computer with creature-type decks (CR 205.3m, 613.4c, 702.73a):
 *  - "choose a creature type" for its own tribal cards names its main type (Cavern of Souls, Door of Destinies, Kindred Discovery);
 *  - for a card that shrinks the chosen type it names the opponent's type, not its own (Engineered Plague);
 *  - Coat of Arms is held when it would make the opponent's creatures bigger than its own, and cast when it helps the computer;
 *  - removal aims at the lord that makes the opponent's other creatures bigger (Lord of Atlantis) over a lone bigger creature;
 *  - its own lord is not the one it chump-blocks with; "for each Goblin you control" damage counts a changeling and wins.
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

const zone = (s: GameState, name: string, owner?: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && (!owner || o.owner === owner))?.zone;
const chosen = (s: GameState, card: string): string | undefined => new RegExp(`^${card} enters with (\\w+) chosen`).exec(logs(s).find((x) => x.startsWith(`${card} enters with`)) ?? '')?.[1];

describe('ui-audit 7-09: the computer with creature-type decks', () => {
  it('Cavern of Souls names Elf with Elves in hand', () => {
    let s = sc({ p2: { hand: ['Cavern of Souls', 'Llanowar Elves', 'Elvish Visionary', 'Elvish Archdruid'], battlefield: ['Forest'] } });
    s = run(s, 2);
    expect(chosen(s, 'Cavern of Souls')).toBe('Elf');
  });
  it('Door of Destinies names Goblin; Kindred Discovery names Merfolk', () => {
    let s = sc({ p2: { hand: ['Door of Destinies'], battlefield: ['Raging Goblin', 'Goblin Piker', ...lands(4, 'Mountain')] } });
    s = run(s, 2);
    expect(chosen(s, 'Door of Destinies')).toBe('Goblin');
    let t = sc({ p2: { hand: ['Kindred Discovery'], battlefield: ['Merfolk of the Pearl Trident', 'Lord of Atlantis', ...lands(5, 'Island')] } });
    t = run(t, 2);
    expect(chosen(t, 'Kindred Discovery')).toBe('Merfolk');
  });
  it('Engineered Plague names the opponent\'s Elves, not its own Goblins', () => {
    let s = sc({ p2: { hand: ['Engineered Plague'], battlefield: ['Goblin Piker', ...lands(3, 'Swamp')] }, p1: { battlefield: ['Llanowar Elves', 'Elvish Visionary'] } });
    s = run(s, 2);
    expect(chosen(s, 'Engineered Plague')).toBe('Elf');
    expect(zone(s, 'Goblin Piker', 'p2')).toBe('battlefield');
  });
  it('Coat of Arms is held against four Elves with only a Wurm of its own', () => {
    let s = sc({ p2: { hand: ['Coat of Arms'], battlefield: ['Craw Wurm', ...lands(5, 'Mountain')] }, p1: { battlefield: ['Llanowar Elves', 'Llanowar Elves', 'Elvish Visionary', 'Elvish Visionary'] } });
    s = run(s, 2);
    expect(zone(s, 'Coat of Arms', 'p2')).toBe('hand');
  });
  it('Coat of Arms is cast with three Goblins against a lone Wurm', () => {
    let s = sc({ p2: { hand: ['Coat of Arms'], battlefield: ['Goblin Piker', 'Goblin Piker', 'Raging Goblin', ...lands(5, 'Mountain')] }, p1: { battlefield: ['Craw Wurm'] } });
    s = run(s, 2);
    expect(zone(s, 'Coat of Arms', 'p2')).toBe('battlefield');
  });
  it('Doom Blade kills Lord of Atlantis (three Merfolk behind it), not Hill Giant', () => {
    let s = sc({ p2: { hand: ['Doom Blade'], battlefield: lands(2, 'Swamp') }, p1: { battlefield: ['Lord of Atlantis', 'Merfolk of the Pearl Trident', 'Merfolk of the Pearl Trident', 'Merfolk of the Pearl Trident', 'Hill Giant'] } });
    s = run(s, 2);
    expect(logs(s).some((x) => /Bob casts Doom Blade targeting Lord of Atlantis/.test(x))).toBe(true);
  });
  it('blocks the Wurms with plain Merfolk and keeps its lord (the two 2/2s under the lord kill one Wurm)', () => {
    let s = sc({ p1: { battlefield: ['Craw Wurm', 'Craw Wurm', ...lands(2, 'Forest')] }, p2: { battlefield: ['Lord of Atlantis', 'Merfolk of the Pearl Trident', 'Merfolk of the Pearl Trident', ...lands(2, 'Island')] } });
    s.players[1]!.life = 7;
    for (let i = 0; i < 400 && !s.result && s.pending.kind !== 'declareAttackers'; i++) s = s.pending.player === 'p2' ? bot1(s) : pass1(s);
    const ids = Object.values(s.objects).filter((o) => o.controller === 'p1' && s.defs[o.defId]!.name === 'Craw Wurm').map((o) => o.id);
    s = ans(s, { kind: 'declareAttackers', attacks: ids.map((id) => ({ attacker: id, defender: 'p2' })) });
    for (let i = 0; i < 50 && s.pending.kind !== 'declareBlockers'; i++) s = s.pending.player === 'p2' ? bot1(s) : pass1(s);
    s = bot1(s);
    const line = logs(s).find((x) => x.startsWith('Bob blocks')) ?? '';
    expect(line.match(/Merfolk of the Pearl Trident[^;]*? blocks Craw Wurm/g)).toHaveLength(2);
    expect(line).not.toMatch(/Lord of Atlantis/);
  });
  it('Goblin War Strike counts a changeling and wins', () => {
    let s = sc({ p2: { hand: ['Goblin War Strike'], battlefield: ['Goblin Piker', 'Goblin Piker', 'Woodland Changeling', 'Mountain'] }, p1: { battlefield: ['Craw Wurm', 'Craw Wurm', 'Craw Wurm'] } });
    s.players[0]!.life = 3;
    s = run(s, 2);
    expect(s.result?.winner).toBe('p2');
  });
  it('Elvish Archdruid counts its Elves (a changeling too) for Craw Wurm', () => {
    let s = sc({ p2: { hand: ['Craw Wurm'], battlefield: ['Elvish Archdruid', 'Llanowar Elves', 'Woodland Changeling', 'Forest'] } });
    s = run(s, 2);
    expect(zone(s, 'Craw Wurm', 'p2')).toBe('battlefield');
  });
});
