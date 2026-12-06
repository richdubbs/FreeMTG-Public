/**
 * The computer and life-total wins and lifegain payoffs: it answers an opponent's "if you have 40 or more life, you win the game" trigger with damage
 * that brings them below the number (CR 603.4: the "if" is checked again as it resolves), and it casts Soul Warden and Ajani's Pridemate before the
 * plays in hand that set them off (CR 603.2). Real card wordings from the card index.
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
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function run(s: S, turn: number, until: (s: S) => boolean = () => false, aliceAi = false): S {
  for (let i = 0; i < 3000 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2' || aliceAi) { const p = s.pending.player; const v = viewFor(s, p); s = step(s, chooseAction(v, v.pending!, 'seed')); }
    else s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const before = (s: GameState, a: RegExp, b: RegExp): boolean => { const l = logs(s); const i = l.findIndex((t) => a.test(t)); const j = l.findIndex((t) => b.test(t)); return i >= 0 && j >= 0 && i < j; };

describe('computer: stopping a life-total win (CR 603.4, 104.2b)', () => {
  for (const [win, at, need] of [['Felidar Sovereign', 42, 40], ['Test of Endurance', 52, 50]] as const) {
    it(`${win} at ${at} life: Lightning Bolt to the face in answer to the upkeep trigger stops the win`, () => {
      let s = sc({ p1: { battlefield: [win, 'Plains'] }, p2: { battlefield: ['Mountain'], hand: ['Lightning Bolt'] } });
      s.players[0]!.life = at;
      s = run(s, 3);
      expect(s.result ?? null).toBeNull();
      expect(lifeOf(s, 'p1')).toBeLessThan(need);
      expect(logs(s)).toContain('Bob casts Lightning Bolt targeting Alice.');
      expect(before(s, new RegExp(`${win} triggers`), /Bob casts Lightning Bolt/)).toBe(true);
    });
  }
  it('Felidar Sovereign at 44 life: a Bolt cannot stop it, so the Bolt is not thrown at the face for nothing', () => {
    let s = sc({ p1: { battlefield: ['Felidar Sovereign', 'Plains'] }, p2: { battlefield: ['Mountain'], hand: ['Lightning Bolt'] } });
    s.players[0]!.life = 44;
    s = run(s, 3);
    expect(logs(s)).not.toContain('Bob casts Lightning Bolt targeting Alice.');
  });
});

describe('computer: lifegain payoffs before what sets them off (CR 603.2)', () => {
  it('Soul Warden is cast before Elite Vanguard, so the Vanguard gains it 1 life', () => {
    let s = sc({ p2: { battlefield: ['Plains', 'Plains'], hand: ['Elite Vanguard', 'Soul Warden'] } });
    s = run(s, 2);
    expect(before(s, /Bob casts Soul Warden/, /Bob casts Elite Vanguard/)).toBe(true);
    expect(lifeOf(s, 'p2')).toBe(21);
  });
  it("Ajani's Pridemate comes before Healing Salve, and the Salve is not spent at the opponent's end step", () => {
    let s = sc({ p2: { battlefield: ['Plains', 'Plains', 'Plains'], hand: ['Healing Salve', "Ajani's Pridemate"] } });
    s = run(s, 2);
    expect(before(s, /Bob casts Ajani's Pridemate/, /Bob casts Healing Salve/)).toBe(true);
    expect(logs(s)).toContain("A +1/+1 counter is put on Ajani's Pridemate.");
  });
  it('Soul Warden does not go first when it would leave the other creature unpaid (one Plains and one Forest, Grizzly Bears)', () => {
    let s = sc({ p2: { battlefield: ['Plains', 'Forest'], hand: ['Grizzly Bears', 'Soul Warden'] } });
    for (const id of s.zones.library['p2']!) s.objects[id]!.defId = 'Grizzly Bears'; // no land drop this turn
    s = run(s, 2);
    expect(logs(s)).toContain('Bob casts Grizzly Bears.');
  });
  it('Sanguine Bond: Healing Salve on itself still drains the opponent from 3 to 0', () => {
    let s = sc({ p2: { battlefield: ['Sanguine Bond', 'Plains'], hand: ['Healing Salve'] } });
    s.players[0]!.life = 3;
    s = run(s, 3);
    expect(s.result?.winner).toBe('p2');
  });
});
