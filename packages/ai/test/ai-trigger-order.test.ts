/**
 * The computer's order for its own simultaneous triggered abilities (CR 603.3b): the ones that only build up its side (life gain, +1/+1 counters, tokens)
 * resolve first, so the others see the result. And its answers to "you may" triggers that would hurt it.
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
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
    else s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const logs = (s: GameState): string[] => s.log.map((e) => e.text);

describe('computer: order of its own simultaneous triggers (CR 603.3b)', () => {
  // the battlefield order decides the engine's own order: both orders are tried
  for (const field of [['Fountain of Renewal', 'Phyrexian Arena'], ['Phyrexian Arena', 'Fountain of Renewal']]) {
    it(`at 1 life, Fountain of Renewal's life gain resolves before Phyrexian Arena's life loss (${field[0]} first)`, () => {
      let s = sc({ p2: { battlefield: [...field, 'Swamp'] } });
      s.players[1]!.life = 1;
      s = run(s, 2, (x) => x.turn.number === 2 && x.turn.step === 'main1');
      expect(s.result ?? null).toBeNull();
      expect(lifeOf(s, 'p2')).toBe(1);
      const l = logs(s);
      expect(l.findIndex((t) => /Fountain of Renewal resolves|\(Fountain of Renewal\)/.test(t))).toBeLessThan(l.findIndex((t) => /Phyrexian Arena resolves|\(Phyrexian Arena\)/.test(t)));
    });
  }
  for (const field of [["Cathars' Crusade", 'Warstorm Surge'], ['Warstorm Surge', "Cathars' Crusade"]]) {
    it(`Cathars' Crusade's +1/+1 counter lands before Warstorm Surge deals damage equal to the power (${field[0]} first)`, () => {
      let s = sc({ p2: { battlefield: [...field, 'Plains'], hand: ['Elite Vanguard'] } });
      s = run(s, 2, (x) => x.log.some((e) => /Warstorm Surge resolves/.test(e.text)));
      expect(lifeOf(s, 'p1')).toBe(17); // Elite Vanguard is 3/2 by then
    });
  }
});

describe('computer: "you may" triggers that would hurt it', () => {
  it('Primordial Sage: with no card left in its library it does not draw (CR 704.5b)', () => {
    let s = sc({ p2: { battlefield: ['Primordial Sage', 'Plains'], hand: ['Elite Vanguard'] } });
    s.zones.library['p2'] = s.zones.library['p2']!.slice(0, 1); // its draw step takes the last card
    s = run(s, 2, (x) => x.log.some((e) => /Primordial Sage resolves/.test(e.text)));
    expect(logs(s)).not.toContain('Bob chooses to: draw a card (Primordial Sage).');
    expect(s.result ?? null).toBeNull();
  });
  for (const [start, pays] of [[2, false], [10, true]] as const) {
    it(`Erebos, Bleak-Hearted at ${start} life: ${pays ? 'pays' : 'does not pay'} 2 life to draw`, () => {
      let s = sc({ p1: { battlefield: ['Mountain'], hand: ['Lightning Bolt'] }, p2: { battlefield: ['Erebos, Bleak-Hearted', 'Grizzly Bears'] } });
      s.players[1]!.life = start;
      s = step(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand', 'p1') });
      while (s.pending.player === 'p1' && s.pending.kind !== 'priority') {
        const k = s.pending.kind;
        s = ans(s, k === 'chooseTargets' ? { kind: k, targets: [{ kind: 'object', id: find(s, 'Grizzly Bears', 'battlefield', 'p2') }] } : { kind: 'payCost', auto: true });
      }
      s = run(s, 1, (x) => x.log.some((e) => /Erebos, Bleak-Hearted resolves/.test(e.text)));
      expect(lifeOf(s, 'p2')).toBe(pays ? start - 2 : start);
      expect(s.result ?? null).toBeNull();
    });
  }
});
