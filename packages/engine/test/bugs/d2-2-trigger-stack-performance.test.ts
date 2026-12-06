import { describe, expect, it } from 'vitest';
import { applyAction, createGame, type Action, type DecisionAnswer, type GameConfig, type GameState } from '../../src/index';
import { resumesTaken } from '../../src/core/resume';
import { clone } from '../../src/util/clone';
import { compiledDefs } from '../fixtures';
import { Bot } from '../m3/bot';
import { act, find, put, scenario } from '../m3/scenario';
import { FREE_FOR_ALL } from '../m12/skeleton/helpers';

/** The answer the Wrath loop gives: auto payment, p2 as every target, the triggers in the order offered. */
function wrathAnswer(s: GameState): Action {
  const d = s.pending!;
  if (d.kind === 'priority') return { type: 'pass', player: d.player };
  const answer: DecisionAnswer = d.kind === 'payCost' ? { kind: 'payCost', auto: true }
    : d.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] }
    : d.kind === 'order' ? { kind: 'order', ids: d.items.map((x) => x.id) }
    : (() => { throw new Error(`unexpected ${d.kind}`); })();
  return { type: 'answer', player: d.player, decisionId: d.id, answer };
}

/**
 * p1 controls `artists` Blood Artists and `bears` Grizzly Bears and casts Wrath of God: each Artist triggers for each creature that dies, every trigger
 * targeting a player (CR 603.3d). `copy`: each state is copied before the next action, so every answer re-runs the action from the state it started from.
 */
function wrath(artists: number, bears: number, copy: boolean): { s: GameState; ms: number; steps: number } {
  let s = scenario(['Blood Artist', 'Wrath of God', 'Plains', 'Grizzly Bears'], { p1: { hand: ['Wrath of God'], battlefield: [...Array(4).fill('Plains'), ...Array(artists).fill('Blood Artist'), ...Array(bears).fill('Grizzly Bears')] } });
  s = step(s, { type: 'cast', player: 'p1', card: find(s, 'Wrath of God', 'hand') }, copy);
  let ms = 0;
  let steps = 0;
  while (s.pending && !s.result && (s.zones.stack.length > 0 || s.pending.kind !== 'priority')) {
    const t = performance.now();
    s = step(s, wrathAnswer(s), copy);
    ms += performance.now() - t;
    steps++;
  }
  return { s, ms, steps };
}

function step(s: GameState, a: Action, copy: boolean): GameState {
  const r = applyAction(copy ? clone(s) : s, a);
  if (r.error) throw new Error(`${JSON.stringify(a)}: ${r.error.message}`);
  return r.state;
}

/**
 * Four players, each with Blood Artists and creatures; p1 casts Wrath of God. Each player puts their own triggers on the stack in APNAP order (CR 603.3b),
 * in the order they choose (here the reverse of the offered one), each targeting a player chosen in turn among the others.
 */
function fourPlayerWrath(copy: boolean): GameState {
  const names = ['Blood Artist', 'Wrath of God', 'Plains', 'Grizzly Bears', 'Zulaport Cutthroat'];
  let s = createGame({
    seed: 'd22-four',
    players: ['Alice', 'Bob', 'Carol', 'Dan'].map((name) => ({ name, deck: Array<string>(40).fill('Plains'), stops: { fullControl: true } })),
    defs: compiledDefs(names),
    options: { multiplayer: FREE_FOR_ALL, startingPlayer: 'p1', skipMulligans: true, startingLife: 200 },
  });
  s = clone(s);
  const boards: Record<string, string[]> = {
    p1: [...Array(4).fill('Plains'), 'Blood Artist', 'Blood Artist', 'Blood Artist', 'Grizzly Bears', 'Grizzly Bears'],
    p2: ['Blood Artist', 'Blood Artist', 'Grizzly Bears'],
    p3: ['Blood Artist', 'Blood Artist'],
    p4: ['Zulaport Cutthroat', 'Grizzly Bears', 'Blood Artist'],
  };
  for (const p of s.players) {
    for (const z of ['hand', 'library'] as const) {
      for (const id of s.zones[z][p.id]!) delete s.objects[id];
      s.zones[z][p.id] = [];
    }
    for (const n of boards[p.id]!) put(s, p.id, 'battlefield', n);
    if (p.id === 'p1') put(s, p.id, 'hand', 'Wrath of God');
    for (let i = 0; i < 20; i++) put(s, p.id, 'library', 'Plains');
  }
  while (s.turn.step !== 'main1') s = act(s, { type: 'pass', player: s.pending!.player });
  s = step(s, { type: 'cast', player: 'p1', card: find(s, 'Wrath of God', 'hand') }, copy);
  let n = 0;
  while (s.pending && !s.result && (s.zones.stack.length > 0 || s.pending.kind !== 'priority')) {
    const d = s.pending;
    let a: Action;
    if (d.kind === 'chooseTargets') {
      const others = s.players.filter((p) => p.id !== d.player);
      a = { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'chooseTargets', targets: [{ kind: 'player', id: others[n++ % others.length]!.id }] } };
    } else if (d.kind === 'order') a = { type: 'answer', player: d.player, decisionId: d.id, answer: { kind: 'order', ids: d.items.map((x) => x.id).reverse() } };
    else a = wrathAnswer(s);
    s = step(s, a, copy);
  }
  return s;
}

const logText = (s: GameState): string[] => s.log.map((e) => `${e.turn} ${e.level ?? ''} ${e.text}`);

describe('D2-2: putting many triggered abilities with targets on the stack', () => {
  it('800 Blood Artist triggers (20 Artists, 20 Bears, Wrath of God) are put on the stack in a few seconds', () => {
    const before = resumesTaken();
    const { s, ms, steps } = wrath(20, 20, false);
    expect(steps).toBeGreaterThan(800);
    expect(resumesTaken() - before).toBeGreaterThan(700);
    expect(s.players.find((p) => p.id === 'p2')!.life).toBe(0);
    expect(ms).toBeLessThan(8000); // was about 17-20 s: each target answer put every trigger before it on the stack again
  }, 120_000);

  it('the same game, log and state as when every answer re-runs the action (trigger order and targets, CR 603.3b-d)', () => {
    for (const [artists, bears] of [[3, 5], [6, 4]] as const) {
      const fast = wrath(artists, bears, false).s;
      const full = wrath(artists, bears, true).s;
      expect(logText(fast)).toEqual(logText(full));
      expect(JSON.stringify(fast)).toBe(JSON.stringify(full));
    }
  }, 120_000);

  it('four players: the same APNAP order, chosen order, targets, log and state as with full re-runs (CR 101.4, 603.3b)', () => {
    const before = resumesTaken();
    const fast = fourPlayerWrath(false);
    expect(resumesTaken() - before).toBeGreaterThan(50);
    const full = fourPlayerWrath(true);
    expect(logText(fast)).toEqual(logText(full));
    expect(JSON.stringify(fast)).toBe(JSON.stringify(full));
    // APNAP: the active player's triggers went on the stack first, the last player's last (CR 603.3b)
    const puts = logText(fast).filter((l) => l.includes("triggered ability on the stack")).map((l) => l.split(' ')[2]);
    expect(puts[0]).toBe('Alice');
    expect(puts.at(-1)).toBe('Dan');
    expect(fast.players.every((p) => p.life !== 200)).toBe(true);
  }, 120_000);
});

const DECK: [string, number][] = [
  ['Plains', 6], ['Swamp', 6], ['Mountain', 4], ['Forest', 3],
  ['Blood Artist', 4], ['Zulaport Cutthroat', 2], ['Soul Warden', 2], ['Doomed Traveler', 2], ['Grizzly Bears', 3], ['Raise the Alarm', 2],
  ['Gravedigger', 2], ['Fiend Hunter', 1], ['Kitchen Finks', 1], ['Golgari Thug', 1], ['Grave Pact', 1], ['Dictate of Erebos', 1],
  ['Wrath of God', 3], ['Pyroclasm', 2], ['Lightning Bolt', 2], ['Murder', 1],
];

function config(seed: string, players: number): GameConfig {
  const deck = DECK.flatMap(([n, c]) => Array<string>(c).fill(n));
  const names = ['Alice', 'Bob', 'Carol', 'Dan'].slice(0, players);
  return {
    seed,
    players: names.map((name) => ({ name, deck, stops: { ownTurn: ['main1', 'main2'], opponentTurn: ['end'], fullControl: true } })),
    defs: compiledDefs([...new Set(DECK.map(([n]) => n))]),
    options: players > 2 ? { multiplayer: FREE_FOR_ALL } : {},
  };
}

/** A seeded random game; `copy` as in `wrath`. The bots see the same states either way, so they take the same actions. */
function botGame(seed: string, players: number, budget: number, copy: boolean): GameState {
  const bot = new Bot(seed);
  let s = createGame(config(seed, players));
  for (let i = 0; i < budget && !s.result; i++) s = step(s, bot.next(s), copy);
  return s;
}

describe('D2-2: recorded games play the same with resume points', () => {
  it('random 2- and 4-player games of a deck of death triggers: same log and state as with full re-runs', () => {
    const before = resumesTaken();
    for (const [seed, players] of [['d22-a', 2], ['d22-b', 4], ['d22-c', 4], ['d22-d', 2]] as const) {
      const fast = botGame(seed, players, 1200, false);
      const full = botGame(seed, players, 1200, true);
      expect(logText(fast)).toEqual(logText(full));
      expect(JSON.stringify(fast)).toBe(JSON.stringify(full));
    }
    expect(resumesTaken() - before).toBeGreaterThan(0);
  }, 300_000);
});
