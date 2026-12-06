/**
 * The computer and burn it can cast again from its graveyard (CR 702.34a): an instant with flashback, its own or one an effect gave it (Past in Flames:
 * "gains flashback until end of turn. The flashback cost is equal to its mana cost"; Snapcaster Mage), counts toward the damage it can still deal this
 * turn, so two Lightning Bolts in its graveyard after Past in Flames finish an opponent at 6 life.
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
function botP1(s: S): S { const v = viewFor(s, 'p1'); return step(s, chooseAction(v, v.pending!, 'seed')); }
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k !== 'priority' && k !== 'declareBlockers' && k !== 'declareAttackers' ? botP1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const logs = (s: GameState): string[] => s.log.map((e) => e.text);

/** The computer (Bob) on its turn 2 with six Mountains, Past in Flames in hand and two Lightning Bolts in its graveyard; Alice at `life`. */
function pif(life: number): S {
  const s = sc({ p2: { battlefield: L(6, 'Mountain'), hand: ['Past in Flames'], graveyard: ['Lightning Bolt', 'Lightning Bolt'], library: L(10, 'Mountain') } });
  s.players[0]!.life = life;
  return run(s, 2);
}

describe('fix-ai-graveyard-burn', () => {
  it('Past in Flames, then both Lightning Bolts with flashback at Alice (6 life): the computer wins', () => {
    const s = pif(6);
    expect(logs(s).filter((t) => /casts Lightning Bolt from their graveyard with flashback targeting Alice/.test(t))).toHaveLength(2);
    expect(s.result?.winner ?? (s.result as { winners?: string[] } | undefined)?.winners?.[0]).toBe('p2');
  });
  it('printed flashback: Geistflame in the graveyard adds its 1 damage to the Lightning Bolt in hand (Alice at 4)', () => {
    const s = sc({ p2: { battlefield: L(5, 'Mountain'), hand: ['Lightning Bolt'], graveyard: ['Geistflame'], library: L(10, 'Mountain') } });
    s.players[0]!.life = 4;
    const t = logs(run(s, 2));
    expect(t.some((x) => /casts Geistflame from their graveyard with flashback targeting Alice/.test(x))).toBe(true);
    expect(t.some((x) => /casts Lightning Bolt targeting Alice/.test(x))).toBe(true);
  });
});
