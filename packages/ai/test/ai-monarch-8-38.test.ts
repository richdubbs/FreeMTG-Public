/**
 * The computer and the monarch (CR 724) or the initiative (CR 725) in a two-player game, when it attacks:
 *  - holding it, it keeps home a creature that can block the opponent's crack-back cheaply, so combat damage does not take it (CR 724.2, 725.2);
 *  - when the opponent holds it, cheap creatures join the attack so one gets past the opponent's blockers and takes it.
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
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];

/** Runs to Bob's declare-attackers on turn 2 (Alice passes, never attacks or blocks) and returns the names of the creatures the computer attacks with. */
function bobAttacks(s: S): string[] {
  for (let i = 0; i < 400 && !(s.pending.kind === 'declareAttackers' && s.pending.player === 'p2'); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : pass1(s);
  }
  const v = viewFor(s, 'p2');
  const a = chooseAction(v, v.pending!, 'seed') as { answer: { attacks: { attacker: string }[] } };
  return a.answer.attacks.map((x) => s.defs[s.objects[x.attacker]!.defId]!.name).sort();
}
const game = (p1: (string | { name: string; tapped?: boolean })[], p2: string[], holder: 'p1' | 'p2' | null, kind: 'monarch' | 'initiative' = 'monarch'): S => {
  const s = sc({ p1: { battlefield: [...p1, ...lands(3)] }, p2: { battlefield: [...p2, ...lands(2)] } });
  if (holder) s.designations[kind] = holder;
  return s;
};
const tappedDrake = { name: 'Wind Drake', tapped: true };

describe('the computer, as the monarch, keeps a blocker home for the crack-back (CR 724.2, 502.3)', () => {
  it('its only Wind Drake stays home when the opponent\'s Wind Drake would attack it next turn', () => {
    expect(bobAttacks(game([tappedDrake], ['Wind Drake'], 'p2'))).toEqual([]);
  });
  it('the same with the initiative (CR 725.2)', () => {
    expect(bobAttacks(game([tappedDrake], ['Wind Drake'], 'p2', 'initiative'))).toEqual([]);
  });
  it('with a Hill Giant beside the Wind Drake, the Giant attacks and the Drake stays home', () => {
    expect(bobAttacks(game([tappedDrake], ['Wind Drake', 'Hill Giant'], 'p2'))).toEqual(['Hill Giant']);
  });
  it('two Grizzly Bears against one: one attacks, one stays home', () => {
    expect(bobAttacks(game([{ name: 'Grizzly Bears', tapped: true }], ['Grizzly Bears', 'Grizzly Bears'], 'p2'))).toEqual(['Grizzly Bears']);
  });
  it('a Grizzly Bears that could not block the flier anyway still attacks', () => {
    expect(bobAttacks(game([tappedDrake], ['Grizzly Bears'], 'p2'))).toEqual(['Grizzly Bears']);
  });
  it('not the monarch: its Wind Drake attacks as before', () => {
    expect(bobAttacks(game([tappedDrake], ['Wind Drake'], null))).toEqual(['Wind Drake']);
  });
});

describe('the computer attacks to take the monarch or the initiative from the opponent (CR 724.2, 725.2)', () => {
  it('two of three Llanowar Elves attack past one Hill Giant, and the one not blocked makes the computer the monarch', () => {
    let s = game(['Hill Giant'], ['Llanowar Elves', 'Llanowar Elves', 'Llanowar Elves'], 'p1');
    expect(bobAttacks(s)).toEqual(['Llanowar Elves', 'Llanowar Elves']);
    for (let i = 0; i < 400 && s.turn.number <= 2 && !s.result; i++) {
      const k = s.pending.kind;
      if (s.pending.player === 'p2') s = bot1(s);
      else if (k === 'declareBlockers') {
        const elf = s.combat!.attackers[0]!.id;
        s = ans(s, { kind: k, blocks: [{ blocker: find(s, 'Hill Giant', 'battlefield', 'p1'), attacker: elf }] });
      } else s = k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
    }
    expect(s.designations.monarch).toBe('p2');
  });
  it('with nobody the monarch, the Elves stay home in front of the Hill Giant', () => {
    expect(bobAttacks(game(['Hill Giant'], ['Llanowar Elves', 'Llanowar Elves', 'Llanowar Elves'], null))).toEqual([]);
  });
  it('the initiative: two Llanowar Elves attack past one Grizzly Bears', () => {
    expect(bobAttacks(game(['Grizzly Bears'], ['Llanowar Elves', 'Llanowar Elves'], 'p1', 'initiative'))).toEqual(['Llanowar Elves', 'Llanowar Elves']);
  });
  it('two Grizzly Bears are not thrown past a Hill Giant: one would die for the monarch, more than a 1/1 is worth', () => {
    expect(bobAttacks(game(['Hill Giant'], ['Grizzly Bears', 'Grizzly Bears'], 'p1'))).toEqual([]);
  });
});
