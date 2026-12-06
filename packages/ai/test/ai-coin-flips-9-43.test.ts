/**
 * Coin-flip cards the computer misplayed (CR 705.2):
 *  - Frenetic Efreet's "{0}: Flip a coin. If you win the flip, this creature phases out. If you lose the flip, sacrifice this creature." was flipped at
 *    the end of every opponent's turn for nothing, until the creature was lost;
 *  - Fiery Gambit was flipped on after every win, so a lost flip always came and the spell never did anything;
 *  - Game of Chaos and Bottle of Suleiman are not used when losing the flip loses the game;
 *  - Game of Chaos's "you decide whether to flip again" is an even bet: the bot flips on only to win the game.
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
/** Alice passes, never attacks or blocks and stops every flip she decides; the computer (Bob) decides; through turn 3. */
function run(s: S): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= 3; i++) {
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
function go(p2: Record<string, string[]>, life: { bot?: number; opp?: number } = {}, seed = 'x'): S {
  const s = sc({ seed, p1: { battlefield: ['Grizzly Bears', 'Island'], library: L(20, 'Island') }, p2: { library: L(20, 'Mountain'), ...p2 } } as Opts);
  if (life.bot !== undefined) s.players[1]!.life = life.bot;
  if (life.opp !== undefined) s.players[0]!.life = life.opp;
  return run(s);
}

describe('ai-coin-flips-9-43', () => {
  it('Frenetic Efreet is not flipped for nothing at the end of the opponent\'s turn', () => {
    const s = go({ battlefield: [...L(3, 'Mountain'), 'Frenetic Efreet'] });
    expect(logs(s).some((t) => /Bob activates Frenetic Efreet/.test(t)), show(s)).toBe(false);
    expect(Object.values(s.objects).find((o) => s.defs[o.defId]?.name === 'Frenetic Efreet')?.zone).toBe('battlefield');
  });
  it('Fiery Gambit stops after a won flip, so the 3 damage is dealt', () => {
    const s = go({ hand: ['Fiery Gambit'], battlefield: L(3, 'Mountain') });
    expect(logs(s).some((t) => /casts Fiery Gambit targeting Grizzly Bears/.test(t)), show(s)).toBe(true);
    expect(logs(s).filter((t) => /Bob calls .* flips/.test(t)).length, show(s)).toBe(1);
    expect(logs(s).some((t) => /Fiery Gambit deals 3 damage to Grizzly Bears/.test(t)), show(s)).toBe(true);
  });
  it('Game of Chaos is not cast when losing the flips can kill the bot', () => {
    const s = go({ hand: ['Game of Chaos'], battlefield: L(3, 'Mountain') }, { bot: 3 });
    expect(logs(s).some((t) => /casts Game of Chaos/.test(t)), show(s)).toBe(false);
  });
  it('Game of Chaos: after a win the bot stops while the opponent is far from dead', () => {
    const s = go({ hand: ['Game of Chaos'], battlefield: L(3, 'Mountain') });
    expect(logs(s).some((t) => /casts Game of Chaos/.test(t)), show(s)).toBe(true);
    expect(logs(s).filter((t) => /Bob calls .* flips/.test(t)).length, show(s)).toBe(1);
  });
  it('Game of Chaos: the bot flips again when the doubled stake wins the game', () => {
    const s = go({ hand: ['Game of Chaos'], battlefield: L(3, 'Mountain') }, { opp: 2 });
    expect(logs(s).filter((t) => /Bob calls .* flips/.test(t)).length, show(s)).toBeGreaterThan(1);
  });
  it('Bottle of Suleiman is not cracked at 5 life', () => {
    const s = go({ battlefield: [...L(3, 'Mountain'), 'Bottle of Suleiman'] }, { bot: 5 });
    expect(logs(s).some((t) => /Bob activates Bottle of Suleiman/.test(t)), show(s)).toBe(false);
  });
});

describe('ai-coin-flips-9-43: the row of a die table is named in the log (CR 706.3a)', () => {
  it('Delina, Wild Mage: each roll names its row; Pixie Guide adds a die and the lowest is ignored', () => {
    let s = sc({ seed: 'b', p1: { battlefield: ['Island'], library: L(20, 'Island') }, p2: { library: L(20, 'Mountain'), battlefield: [...L(3, 'Mountain'), 'Delina, Wild Mage', 'Hill Giant', 'Pixie Guide'] } } as Opts);
    s = run(s);
    const rolls = logs(s).filter((t) => /^Bob rolls 2 d20 \(\d+, \d+\) and ignores the lowest roll: \d+\.$/.test(t));
    const rows = logs(s).filter((t) => /^Delina, Wild Mage: the result is \d+, so the (1—14|15—20) row happens\.$/.test(t));
    expect(rolls.length, show(s)).toBeGreaterThan(1); // a 15-20 was rolled again
    expect(rows.length, show(s)).toBe(rolls.length);
    for (const r of rows) { const n = Number(/is (\d+)/.exec(r)![1]); expect(r).toContain(n >= 15 ? '15—20' : '1—14'); }
  });
});
