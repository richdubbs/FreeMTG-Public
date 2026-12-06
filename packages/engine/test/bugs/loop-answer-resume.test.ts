/**
 * Answering a question asked while an object resolves costs about the same however much happened earlier in the action: a loop of Worldgorger Dragon and
 * Animate Dead with two Dragon cards in the graveyard asks "Choose what Animate Dead enchants" (CR 303.4f) every round, all priority passed automatically,
 * so the whole loop is one action. Going on from a resume point gives the same game as re-running the action from its start with every answer.
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { applyAction, compileCard, legalActions, type Action, type CardDef, type GameState, type OracleCard } from '../../src/index';
import { resumesTaken } from '../../src/core/resume';
import { clone } from '../../src/util/clone';
import { act, find } from '../m3/scenario';
import { mpScenario } from '../m12/rules/helpers';

const WANT = new Set(['Worldgorger Dragon', 'Telling Time', 'Island']);
const indexed: CardDef[] = fs.readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n')
  .filter((l) => l !== '' && [...WANT].some((w) => l.includes(`"name":"${w}"`))).map((l) => JSON.parse(l) as OracleCard).filter((c) => WANT.has(c.name)).map((c) => compileCard(c));

/**
 * The loop's answers: pass at priority (with "Resolve all" when `all`), pay automatically, the triggers in the order offered, Animate Dead returns the first
 * Dragon card offered.
 */
function answerOf(s: GameState, all: boolean): Action {
  const d = s.pending!;
  if (d.kind === 'priority') return all && s.zones.stack.length > 0 ? { type: 'pass', player: d.player, resolveAll: true } : { type: 'pass', player: d.player };
  const a = d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: d.objects.slice(0, 1).map((id) => ({ kind: 'object', id })) }
    : d.kind === 'payCost' ? { kind: 'payCost', auto: true }
    : d.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: d.options.slice(0, 1) }
    : d.kind === 'order' ? { kind: 'order', ids: d.items.map((x) => x.id) }
    : d.kind === 'yesNo' ? { kind: 'yesNo', yes: false }
    : d.kind === 'chooseOption' ? { kind: 'chooseOption', ids: d.options.slice(0, Math.max(1, d.min)).map((o) => o.id) }
    : (() => { throw new Error(`unexpected ${d.kind}`); })();
  return { type: 'answer', player: d.player, decisionId: d.id, answer: a } as Action;
}

/**
 * Animate Dead cast on one of two Worldgorger Dragon cards, then `steps` actions of the loop (or until the game ends). Two players passed for automatically,
 * or four players with full control who press "Resolve all". `copy`: each state is copied first, so every answer re-runs the action from its start.
 * Milliseconds per answer.
 */
function loop(steps: number, copy: boolean, players: 2 | 4 = 2): { s: GameState; ms: number[] } {
  let s = mpScenario({ players, cards: ['Swamp', 'Animate Dead'], defs: indexed, ...(players === 2 ? { autoPass: ['p1', 'p2'], options: { multiplayer: undefined } } : {}),
    zones: { p1: { battlefield: ['Swamp', 'Swamp'], hand: ['Animate Dead'], graveyard: ['Worldgorger Dragon', 'Worldgorger Dragon'] }, p2: { battlefield: ['Swamp'] } } });
  s = act(s, { type: 'cast', player: 'p1', card: find(s, 'Animate Dead', 'hand', 'p1') });
  const ms: number[] = [];
  for (let i = 0; i < steps && s.result === null && s.pending !== null; i++) {
    const a = answerOf(s, players === 4);
    const t = performance.now();
    const r = applyAction(copy ? clone(s) : s, a);
    if (r.error) throw new Error(r.error.message);
    if (a.type === 'answer') ms.push(performance.now() - t);
    s = r.state;
  }
  return { s, ms };
}

const logText = (s: GameState): string[] => s.log.map((e) => `${e.turn} ${e.level ?? ''} ${e.text}`);
/** The paths at which two states differ (at most 20). */
function diff(a: unknown, b: unknown, at = '', out: string[] = []): string[] {
  if (out.length >= 20) return out;
  if (a === b) return out;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) { out.push(`${at}: ${JSON.stringify(a)?.slice(0, 80)} / ${JSON.stringify(b)?.slice(0, 80)}`); return out; }
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.join() !== kb.join() && !Array.isArray(a)) out.push(`${at}: keys ${ka.filter((k) => !kb.includes(k)).join()} / ${kb.filter((k) => !ka.includes(k)).join()}${ka.length === kb.length ? ' (order)' : ''}`);
  for (const k of new Set([...ka, ...kb])) diff((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${at}.${k}`, out);
  return out;
}
const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);

describe('answers asked while objects resolve go on from where the run stopped (Worldgorger Dragon loop, CR 303.4f, 104.4b)', () => {
  it('two players: every answer costs about the same however long the loop has run, up to the draw', () => {
    const before = resumesTaken();
    const { s, ms } = loop(400, false);
    const early = sum(ms.slice(5, 25));
    const late = sum(ms.slice(-20));
    console.log(`${ms.length} answers: ${sum(ms).toFixed(0)} ms; answers 6-25 ${early.toFixed(0)} ms, last 20 ${late.toFixed(0)} ms`);
    expect(ms.length).toBeGreaterThan(100);
    expect(resumesTaken() - before).toBeGreaterThan(ms.length - 5);
    expect(sum(ms)).toBeLessThan(40_000); // every answer re-ran the whole loop: about 24 s for the first 40 answers, quadratic
    expect(late).toBeLessThan(early * 4 + 1000);
    // CR 104.4b: the repeating loop is a draw
    expect(s.result).not.toBeNull();
    expect(s.result?.winner ?? null).toBeNull();
  }, 600_000);

  it('two players: the same game, log and state as when every answer re-runs the action', () => {
    const fast = loop(30, false).s;
    const full = loop(30, true).s;
    expect(fast.pending?.kind).toBe('chooseObjects');
    expect(logText(fast)).toEqual(logText(full));
    expect(diff(fast, full)).toEqual([]);
  }, 600_000);

  it('four players on "Resolve all": the same game as with full re-runs, and the answers stay fast (CR 733.4)', () => {
    const before = resumesTaken();
    const fast = loop(60, false, 4);
    expect(resumesTaken() - before).toBeGreaterThan(10);
    const full = loop(60, true, 4);
    expect(logText(fast.s)).toEqual(logText(full.s));
    expect(diff(fast.s, full.s)).toEqual([]);
    console.log(`four players, ${fast.ms.length} answers: ${sum(fast.ms).toFixed(0)} ms resumed, ${sum(full.ms).toFixed(0)} ms re-run`);
    expect(sum(fast.ms)).toBeLessThan(sum(full.ms));
    // CR 104.4b, 733.4: every player chose "Resolve all" and the position repeats: the game is a draw, reached in a few seconds
    const t = performance.now();
    const end = loop(400, false, 4).s;
    expect(end.result).not.toBeNull();
    expect(end.result?.winner ?? null).toBeNull();
    expect(performance.now() - t).toBeLessThan(60_000);
  }, 600_000);

  it('two questions in one resolution (Telling Time): each answer goes on from a resume point, the same game as with full re-runs', () => {
    const N = 10;
    let s = mpScenario({ players: 2, cards: [], defs: indexed, autoPass: ['p2'], options: { multiplayer: undefined },
      zones: { p1: { hand: Array<string>(N).fill('Telling Time'), battlefield: Array<string>(3 * N).fill('Island'), library: Array<string>(4 * N).fill('Island') } } });
    for (let i = 0; i < N; i++) {
      const c = legalActions(s, 'p1').find((x) => x.kind === 'cast');
      if (c === undefined) throw new Error(`no cast: ${s.pending?.kind} ${s.pending?.player} ${legalActions(s, 'p1').map((x) => x.kind + ':' + x.label).join(' | ').slice(0, 400)}`);
      s = act(s, c.action);
      while (s.pending && s.pending.kind !== 'priority') s = act(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer: { kind: 'payCost', auto: true } } as Action);
    }
    expect(s.zones.stack.length).toBe(N);
    s = act(s, { type: 'pass', player: 'p1', resolveAll: true });
    let answers = 0;
    let resumed = 0;
    for (; answers < 4 * N && s.pending && s.pending.kind !== 'priority'; answers++) {
      const d = s.pending;
      const ans = d.kind === 'chooseObjects' ? { kind: 'chooseObjects', ids: d.options.slice(0, Math.min(d.max, Math.max(1, d.min))) }
        : d.kind === 'chooseOption' ? { kind: 'chooseOption', ids: d.options.slice(0, Math.max(1, d.min)).map((o) => o.id) }
        : d.kind === 'order' ? { kind: 'order', ids: d.items.map((x) => x.id) } : d.kind === 'yesNo' ? { kind: 'yesNo', yes: true } : { kind: 'payCost', auto: true };
      const a = { type: 'answer', player: d.player, decisionId: d.id, answer: ans } as Action;
      const full = applyAction(clone(s), a);
      const before = resumesTaken();
      const fast = applyAction(s, a);
      if (resumesTaken() > before) resumed++;
      expect(diff(fast.state, full.state)).toEqual([]);
      expect(JSON.stringify(fast.events)).toBe(JSON.stringify(full.events));
      s = fast.state;
    }
    expect(answers).toBeGreaterThan(2 * N - 2);
    expect(resumed).toBeGreaterThan(answers - 3);
  }, 600_000);
});
