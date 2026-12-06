/**
 * The computer and planeswalker ultimates (CR 606.3, 606.4: one loyalty ability a turn, a minus needs that many loyalty counters):
 *  - an emblem's lasting boost is read (CR 114.4): Elspeth, Sun's Champion's -7 ("Creatures you control get +2/+2 and have flying") before combat when it
 *    makes the attack on an opponent with no blockers lethal;
 *  - an opponent's planeswalker one or two turns from its ultimate takes an attacker the bot does not need at the player, when that attack puts the
 *    ultimate a turn further off; not one far from it;
 *  - the bot's own planeswalker that can use its ultimate next turn is kept at that loyalty by a chump block worth clearly less than it.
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

/** Alice attacks the computer's planeswalker `target` with `attacker` on turn 1; the computer blocks. */
function attackWalker(o: NonNullable<Opts>, attacker: string, target: string): S {
  let s = sc(library(o));
  for (let i = 0; i < 50 && s.pending.kind !== 'declareAttackers'; i++) s = s.pending.player === 'p2' ? bot1(s) : pass1(s);
  s = ans(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, attacker, 'battlefield', 'p1'), defender: find(s, target, 'battlefield', 'p2') }] });
  return run(s, 1);
}

const acts = (s: GameState): string[] => logs(s).filter((l) => /activates|attacks with|blocks:/.test(l));

describe("the computer's own ultimate", () => {
  it("Elspeth, Sun's Champion at 7 with four Grizzly Bears, Alice on 16 with no creatures: the -7 emblem, and the attack wins", () => {
    const s = run(sc(library({ life: 16, p2: { battlefield: [walker("Elspeth, Sun's Champion", 7), 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', ...lands(3, 'Plains')] } })), 2);
    expect(acts(s).some((l) => /activates Elspeth, Sun's Champion: -7/.test(l))).toBe(true);
    expect(s.result?.winner).toBe('p2');
  }, 60000);
  it("Elspeth at 7 with one Grizzly Bears, Alice on 20: no -7 (it would not win), three Soldiers instead", () => {
    const s = run(sc(library({ p2: { battlefield: [walker("Elspeth, Sun's Champion", 7), 'Grizzly Bears', ...lands(3, 'Plains')] } })), 2);
    expect(acts(s).some((l) => /activates Elspeth, Sun's Champion: \+1/.test(l))).toBe(true);
  }, 60000);
  it("Hill Giant attacks Elspeth at 7 (her -7 is ready next turn): Llanowar Elves chump-blocks", () => {
    const s = attackWalker({ p1: { battlefield: ['Hill Giant'] }, p2: { battlefield: [walker("Elspeth, Sun's Champion", 7), 'Llanowar Elves'] } }, 'Hill Giant', "Elspeth, Sun's Champion");
    expect(acts(s).some((l) => /Llanowar Elves blocks Hill Giant/.test(l))).toBe(true);
  }, 60000);
  it("Hill Giant attacks Elspeth at 6 (no ultimate next turn either way): no chump block", () => {
    const s = attackWalker({ p1: { battlefield: ['Hill Giant'] }, p2: { battlefield: [walker("Elspeth, Sun's Champion", 6), 'Llanowar Elves'] } }, 'Hill Giant', "Elspeth, Sun's Champion");
    expect(acts(s).some((l) => /blocks:/.test(l))).toBe(false);
  }, 60000);
});

describe("the human's planeswalker near its ultimate", () => {
  it("Alice's Elspeth at 6 (+1 then -7): the computer's Hill Giant attacks Elspeth, not Alice", () => {
    const s = run(sc(library({ p1: { battlefield: [walker("Elspeth, Sun's Champion", 6)] }, p2: { battlefield: ['Hill Giant', ...lands(3, 'Mountain')] } })), 2);
    expect(acts(s)).toContain("Bob attacks with Hill Giant (attacking Elspeth, Sun's Champion).");
    expect(lifeOf(s, 'p1')).toBe(20);
  }, 60000);
  it("Alice's Jace, the Mind Sculptor at 11 (+2 then -12): the Hill Giant attacks Jace", () => {
    const s = run(sc(library({ p1: { battlefield: [walker('Jace, the Mind Sculptor', 11)] }, p2: { battlefield: ['Hill Giant', ...lands(3, 'Mountain')] } })), 2);
    expect(acts(s)).toContain('Bob attacks with Hill Giant (attacking Jace, the Mind Sculptor).');
  }, 60000);
  it("Alice's Elspeth at 5 (her -7 is three turns off, the Giant can't kill her): the Hill Giant attacks Alice", () => {
    const s = run(sc(library({ p1: { battlefield: [walker("Elspeth, Sun's Champion", 5)] }, p2: { battlefield: ['Hill Giant', ...lands(3, 'Mountain')] } })), 2);
    expect(acts(s)).toContain('Bob attacks with Hill Giant (attacking Alice).');
  }, 60000);
});
