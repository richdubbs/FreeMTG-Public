/**
 * The computer saves its Kessig Prowler (2/1, "{4}{G}: Transform this creature" into Sinuous Predator, 4/4) from Lightning Bolt by transforming it in
 * response (CR 712.18: the same object, its back face's toughness, CR 712.8e). With less mana, or against a destroy spell, nothing to gain.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, answer, find, scenario } from '../../engine/test/m3/scenario';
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
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const lib = { library: lands(10, 'Wastes') };
const casts = (s: GameState): string[] => logs(s).filter((t) => /^Bob casts/.test(t));

const PROWLER = 'Kessig Prowler // Sinuous Predator';
/** Alice casts `spell` at Bob's Kessig Prowler on her turn; then both play on until the stack is empty. */
function aimAtProwler(spell: string, forests: number, aliceLands: string[]): S {
  const s = sc({ p1: { hand: [spell], battlefield: aliceLands, ...lib }, p2: { battlefield: [PROWLER, ...lands(forests, 'Forest')], ...lib } });
  const prowler = find(s, PROWLER, 'battlefield', 'p2');
  let t = act(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') }) as S;
  for (let i = 0; i < 6 && t.pending.kind !== 'priority'; i++) {
    if (t.pending.kind === 'chooseTargets') t = answer(t, { kind: 'chooseTargets', targets: [{ kind: 'object', id: prowler }] }) as S;
    else if (t.pending.kind === 'payCost') t = answer(t, { kind: 'payCost', auto: true }) as S;
    else break;
  }
  if (t.pending.player === 'p1') t = pass1(t);
  for (let i = 0; i < 10 && !t.result && t.zones.stack.length > 0; i++) t = t.pending.player === 'p2' ? bot1(t) : pass1(t);
  return t;
}

describe('ui-audit 10-14: the computer transforms Kessig Prowler to survive', () => {
  it('Lightning Bolt with five Forests open: transforms in response, Sinuous Predator survives with 3 damage', () => {
    const t = aimAtProwler('Lightning Bolt', 5, ['Mountain']);
    expect(logs(t)).toContain('Kessig Prowler transforms into Sinuous Predator.');
    expect(zone(t, PROWLER)).toBe('battlefield');
  });
  it('Lightning Bolt with four Forests: it can not pay, the Prowler dies', () => {
    const t = aimAtProwler('Lightning Bolt', 4, ['Mountain']);
    expect(zone(t, PROWLER)).toBe('graveyard');
  });
  it('Murder (destroy): transforming saves nothing, it does not spend the mana', () => {
    const t = aimAtProwler('Murder', 5, ['Swamp', 'Swamp', 'Swamp']);
    expect(logs(t).some((l) => /transforms into Sinuous Predator/.test(l))).toBe(false);
    expect(zone(t, PROWLER)).toBe('graveyard');
  });
});
