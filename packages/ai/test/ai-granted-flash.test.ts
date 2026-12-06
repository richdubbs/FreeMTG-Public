/**
 * The computer's creatures cast as though they had flash by a permission it controls (Leyline of Anticipation: "You may cast spells as though they had
 * flash."; Vedalken Orrery: "You may cast spells as though they had flash."; CR 702.8a, 601.3b): in the opponent's turn the engine offers the cast, and
 * the bot plays it as it plays a flash creature: a surprise blocker in their attack, or at their end step. In its own main phase it still casts it.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { compileCard, viewFor, type GameState } from '@openmtg/engine';
import { compiledDefs } from '../../engine/test/fixtures';
const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string) => compileCard(JSON.parse(LINES.find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const inFix = (n: string) => { try { compiledDefs([n]); return true; } catch { return false; } };
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { AI_STOPS, chooseAction } from '../src/index';
type S = GameState & { pending: NonNullable<GameState['pending']> };
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, player: string, answer: unknown): S => step(s, { type: 'answer', player, decisionId: s.pending.id, answer });
const bot = (s: S, p: string): S => { const v = viewFor(s, p as never); return step(s, chooseAction(v, v.pending!, 'seed')); };
function run(p1: any, p2: any, cast: [string, string] | undefined, attack = false) {
  const names = new Set<string>(); for (const z of [p1, p2]) for (const l of Object.values(z) as string[][]) for (const n of l) names.add(n);
  const fx = [...names].filter(inFix); const ex = [...names].filter((n) => !inFix(n));
  let s = scenario(fx, { defs: ex.map(indexCard) as never, stops: AI_STOPS, p1, p2 }) as S;
  let c: any = cast;
  for (let i = 0; i < 300 && !s.result && s.turn.number <= 1; i++) {
    const d = s.pending as any;
    if (d.kind === 'declareAttackers') s = ans(s, d.player, { kind: d.kind, attacks: d.player === 'p1' && attack ? d.candidates.map((x: any) => ({ attacker: x.id, defender: 'p2' })) : [] });
    else if (d.kind === 'declareBlockers' && d.player === 'p2') s = bot(s, 'p2');
    else if (d.player === 'p2') s = bot(s, 'p2');
    else if (c && d.kind === 'priority' && s.zones.stack.length === 0) {
      s = step(s, { type: 'cast', player: 'p1', card: find(s, c[0], 'hand', 'p1') });
      while (s.pending.player === 'p1' && s.pending.kind !== 'priority') {
        const k = s.pending.kind;
        s = ans(s, 'p1', k === 'chooseTargets' ? { kind: k, targets: [{ kind: 'object', id: find(s, c[1], 'battlefield', 'p2') }] } : { kind: 'payCost', auto: true });
      }
      c = undefined;
    } else s = d.kind === 'priority' ? step(s, { type: 'pass', player: 'p1' }) : bot(s, 'p1');
  }
  return s;
}
const casts = (s: GameState, name: string, turn: number): boolean => {
  let t = 0;
  for (const e of s.log) { const m = /^Turn (\d+):/.exec(e.text); if (m) t = Number(m[1]); if (t === turn && e.text === `Bob casts ${name}.`) return true; }
  return false;
};

describe('a creature the bot may cast as though it had flash', () => {
  it('Leyline of Anticipation: Centaur Courser flashed in to block the attacking Grizzly Bears', () => {
    const s = run({ battlefield: ['Grizzly Bears'], hand: [] }, { battlefield: ['Forest', 'Forest', 'Forest', 'Leyline of Anticipation'], hand: ['Centaur Courser', 'Forest'] }, undefined, true);
    expect(casts(s, 'Centaur Courser', 1)).toBe(true);
    expect(s.log.some((e) => e.text === 'Bob blocks: Centaur Courser blocks Grizzly Bears.')).toBe(true);
    expect(s.log.some((e) => e.text === 'Grizzly Bears is destroyed (lethal damage from Centaur Courser).')).toBe(true);
  });

  it("Vedalken Orrery: Centaur Courser cast in the opponent's turn (its end step), not left for its own main phase", () => {
    const s = run({ battlefield: ['Plains'], hand: [] }, { battlefield: ['Forest', 'Forest', 'Forest', 'Vedalken Orrery'], hand: ['Centaur Courser', 'Forest'] }, undefined, false);
    expect(casts(s, 'Centaur Courser', 1)).toBe(true);
  });

  it('without a permission nothing changes: no Courser in the opponent\'s turn', () => {
    const s = run({ battlefield: ['Grizzly Bears'], hand: [] }, { battlefield: ['Forest', 'Forest', 'Forest'], hand: ['Centaur Courser', 'Forest'] }, undefined, true);
    expect(casts(s, 'Centaur Courser', 1)).toBe(false);
  });
});
