/**
 * The computer and its planeswalkers:
 *  - a loyalty ability that wins the game is chosen over every other one (CR 104.3a, 606.3): Nicol Bolas, Planeswalker's -9 at an opponent on 7 life,
 *    not his +3 on the opponent's planeswalker; Garruk Wildspeaker's -4 ("creatures you control get +3/+3 and gain trample") before combat when it makes
 *    the attack on an opponent with no blockers lethal (CR 510.1, 704.5a);
 *  - a cheap creature chump-blocks an attacker that would kill one of its planeswalkers (CR 506.4c, 704.5i), but a creature worth more is not thrown away.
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
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];
const zone = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const walker = (name: string, loyalty: number): { name: string; counters: Record<string, number> } => ({ name, counters: { loyalty } });
const library = (o: NonNullable<Opts>): NonNullable<Opts> => ({ ...o, p1: { library: lands(10, 'Plains'), ...o.p1 }, p2: { library: lands(10, 'Island'), ...o.p2 } });

describe('a loyalty ability that wins the game', () => {
  it("Nicol Bolas, Planeswalker at 9: the -9 at Alice on 7 life, not the +3 on her Jace, the Mind Sculptor", () => {
    const s = run(sc(library({ life: 7, p1: { battlefield: [walker('Jace, the Mind Sculptor', 3), 'Plains'] }, p2: { battlefield: [walker('Nicol Bolas, Planeswalker', 9), ...lands(3)] } })), 2);
    expect(logs(s).some((l) => /activates Nicol Bolas, Planeswalker targeting Alice: -9/.test(l))).toBe(true);
    expect(s.result).toBeDefined();
  }, 60000);
  it('Garruk Wildspeaker at 4 with three Grizzly Bears, Alice on 10 with no creatures: the -4 before combat, and the attack wins', () => {
    const s = run(sc(library({ life: 10, p2: { battlefield: [walker('Garruk Wildspeaker', 4), 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', ...lands(3, 'Forest')] } })), 2);
    expect(logs(s).some((l) => /activates Garruk Wildspeaker: -4/.test(l))).toBe(true);
    expect(lifeOf(s, 'p1')).toBeLessThanOrEqual(0);
  }, 60000);
  it('Garruk Wildspeaker at 4 with one Grizzly Bears, Alice on 20: no -4 (it would not win), a Beast instead', () => {
    const s = run(sc(library({ p2: { battlefield: [walker('Garruk Wildspeaker', 4), 'Grizzly Bears', ...lands(3, 'Forest')] } })), 2);
    expect(logs(s).some((l) => /activates Garruk Wildspeaker: -4/.test(l))).toBe(false);
    expect(logs(s).some((l) => /activates Garruk Wildspeaker: -1/.test(l))).toBe(true);
  }, 60000);
});

/** Alice attacks the computer's planeswalker `target` with `attacker` on turn 1; the computer blocks. */
function attackWalker(o: NonNullable<Opts>, attacker: string, target: string): S {
  let s = sc(library(o));
  for (let i = 0; i < 50 && s.pending.kind !== 'declareAttackers'; i++) s = s.pending.player === 'p2' ? bot1(s) : pass1(s);
  s = ans(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, attacker, 'battlefield', 'p1'), defender: find(s, target, 'battlefield', 'p2') }] });
  return run(s, 1);
}

describe("blocking to save the computer's planeswalker", () => {
  it('Craw Wurm attacks Chandra, Torch of Defiance at 4: Llanowar Elves chump-blocks and Chandra stays', () => {
    const s = attackWalker({ p1: { battlefield: ['Craw Wurm'] }, p2: { battlefield: [walker('Chandra, Torch of Defiance', 4), 'Llanowar Elves'] } }, 'Craw Wurm', 'Chandra, Torch of Defiance');
    expect(logs(s).some((l) => /Llanowar Elves blocks Craw Wurm/.test(l))).toBe(true);
    expect(zone(s, 'Chandra, Torch of Defiance')).toBe('battlefield');
  }, 60000);
  it('Craw Wurm attacks Jace Beleren at 1: Grizzly Bears (worth more than Jace) is not thrown in front of it', () => {
    const s = attackWalker({ p1: { battlefield: ['Craw Wurm'] }, p2: { battlefield: [walker('Jace Beleren', 1), 'Grizzly Bears'] } }, 'Craw Wurm', 'Jace Beleren');
    expect(logs(s).some((l) => /Grizzly Bears blocks/.test(l))).toBe(false);
  }, 60000);
});
