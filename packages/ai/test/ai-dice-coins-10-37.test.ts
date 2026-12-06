/**
 * The computer with coins and random targets in combination (10-37, CR 705.1, 705.2, 614.1a, 601.2c):
 *  - Squee's Revenge ("Choose a number. Flip a coin that many times or until you lose a flip") was cast choosing 0, so it could never draw a card;
 *    the bot now picks the number worth most for its chance to win each flip (1 alone, 3 with Krark's Thumb);
 *  - with Krark's Thumb it keeps the coin that wins its call;
 *  - Goblin Test Pilot ("any target chosen at random") was used when half the targets were its own and shot itself and its own creatures.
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
type Opts = NonNullable<Parameters<typeof scenario>[1]>;
type S = GameState & { pending: NonNullable<GameState['pending']> };
function sc(opts: Opts): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(typeof x === 'string' ? x : x.name);
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes, never attacks or blocks and stops every flip she decides; the computer (Bob) decides; through turn `turns`. */
function run(s: S, turns = 3): S {
  for (let i = 0; i < 4000 && !s.result && s.turn.number <= turns; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
    else s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] })
      : k === 'yesNo' ? ans(s, { kind: k, yes: false }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const show = (s: GameState): string => logs(s).filter((t) => /Bob|flip/i.test(t)).slice(-30).join('\n');
function go(p2: Record<string, string[]>, life: { bot?: number; opp?: number } = {}, seed = 'x', p1: string[] = ['Grizzly Bears', 'Island'], turns = 3): S {
  const s = sc({ seed, p1: { battlefield: p1, library: L(20, 'Island') }, p2: { library: L(20, 'Mountain'), ...p2 } } as Opts);
  if (life.bot !== undefined) s.players[1]!.life = life.bot;
  if (life.opp !== undefined) s.players[0]!.life = life.opp;
  return run(s, turns);
}

describe('ai-dice-coins-10-37', () => {
  const chosen = (s: GameState): string | undefined => logs(s).map((t) => /(?:^|: )Bob chooses (\d+)\./.exec(t)?.[1]).find((x) => x !== undefined);
  it("Squee's Revenge: the bot chooses 1, not 0", () => {
    const s = go({ hand: ["Squee's Revenge"], battlefield: ['Mountain', 'Mountain', 'Island'] });
    expect(chosen(s), show(s)).toBe('1');
  });
  it("Squee's Revenge with Krark's Thumb: three flips (each one is won three times in four)", () => {
    const s = go({ hand: ["Squee's Revenge"], battlefield: ['Mountain', 'Mountain', 'Island', "Krark's Thumb"] });
    expect(chosen(s), show(s)).toBe('3');
  });
  it("Krark's Thumb: of two different coins the bot keeps the one that wins its call", () => {
    let differ = 0;
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']) {
      const s = go({ hand: ['Stitch in Time'], battlefield: ['Mountain', 'Mountain', 'Island', "Krark's Thumb"] }, {}, seed);
      const t = logs(s);
      const i = t.findIndex((x) => /^Bob flips 2 coins \((heads, tails|tails, heads)\)/.test(x));
      if (i < 0) continue;
      differ++;
      expect(t[i + 1], show(s)).toMatch(/^Bob calls (heads|tails) and flips \1: wins the flip\.$/);
    }
    expect(differ).toBeGreaterThan(0);
  });
  it('Goblin Test Pilot is not used when half of its random targets are the bot\'s own', () => {
    const s = go({ battlefield: ['Mountain', 'Goblin Test Pilot', 'Grizzly Bears', 'Grizzly Bears'] });
    expect(logs(s).some((t) => /Bob activates Goblin Test Pilot/.test(t)), show(s)).toBe(false);
  });
  it('Goblin Test Pilot is used when most of its random targets are the opponent\'s', () => {
    const s = go({ battlefield: ['Mountain', 'Goblin Test Pilot'] }, {}, 'x', ['Grizzly Bears', 'Grizzly Bears', 'Grizzly Bears', 'Island']);
    expect(logs(s).some((t) => /Bob activates Goblin Test Pilot/.test(t)), show(s)).toBe(true);
  });
});
