/**
 * The computer blinking ("exile ..., then return it to the battlefield", CR 400.7, 603.6a):
 *  - a "you may" blink trigger (Restoration Angel, Conjurer's Closet) goes on the creature with the best "enters" ability and is taken, never on its own
 *    token (exiled for good, CR 111.7), which is declined;
 *  - Ephemerate and Flicker of Fate are cast for an "enters" ability again, Flicker of Fate also on an opponent's token (removed) or on the bot's own
 *    creature an opponent controls (it returns under its owner's control, CR 110.2), never on an opponent's card that simply comes back;
 *  - doubled triggers (Panharmonicon, CR 603.2) go to different targets instead of the second one doing nothing (CR 608.2b).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const indexCard = (name: string): CardDef => { const l = LINES.find((l) => (JSON.parse(l) as { name: string }).name === name); if (!l) throw new Error(name); return compileCard(JSON.parse(l)); };
const FIXTURE = new Set(fixtureCardNames());
type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values((p ?? {}) as object)) for (const x of (z as (string | { name: string })[]) ?? []) names.add(typeof x === 'string' ? x : x.name);
  const fixture = [...names].filter((n) => FIXTURE.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  for (const p of s.players.slice(1)) p.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function botStep(s: S): S { const v = viewFor(s, s.pending.player); return step(s, chooseAction(v, v.pending!, 'seed')); }
function run(s: S, until: (s: S) => boolean): S {
  for (let i = 0; i < 600 && !s.result && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player !== 'p1' ? botStep(s)
      : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
function botTurn(p1: object, p2: object, label: string, mut?: (s: S) => void): S & { since: number } {
  let s = sc({ p1: p1 as never, p2: p2 as never });
  mut?.(s);
  const n0 = s.log.length;
  s = run(s, (t) => t.turn.number >= 3);
  void label;
  return Object.assign(s, { since: n0 });
}

const P = lands(5, 'Plains');
const tail = (s: S & { since: number }): string[] => s.log.slice(s.since).map((e) => e.text);
const has = (s: S & { since: number }, re: RegExp): boolean => tail(s).some((t) => re.test(t));
const count = (s: S & { since: number }, re: RegExp): number => tail(s).filter((t) => re.test(t)).length;
const tok = (name: string, owner: 'p1' | 'p2') => (s: S): void => { (s.objects[find(s, name, 'battlefield', owner)] as { kind: string }).kind = 'token'; };

describe('blink triggers of its own', () => {
  it('Restoration Angel blinks Mulldrifter (two cards), not Grizzly Bears', () => {
    const s = botTurn({ battlefield: ['Grizzly Bears'] }, { hand: ['Restoration Angel'], battlefield: ['Mulldrifter', 'Grizzly Bears', ...P] }, '');
    expect(has(s, /Restoration Angel(?:'s triggered ability on the stack| triggers) targeting Mulldrifter/)).toBe(true);
    expect(has(s, /Bob chooses to: exile target non-Angel/)).toBe(true);
    expect(has(s, /Bob chooses to: exile target non-Angel creature they control, then return that card to the battlefield under their control/)).toBe(true);
    expect(has(s, /Bob draws two cards/)).toBe(true);
  });
  it("Conjurer's Closet blinks Mulldrifter at its end step", () => {
    const s = botTurn({ battlefield: ['Island'] }, { battlefield: ["Conjurer's Closet", 'Mulldrifter', 'Grizzly Bears', ...P] }, '');
    expect(has(s, /Conjurer's Closet(?:'s triggered ability on the stack| triggers) targeting Mulldrifter/)).toBe(true);
    expect(has(s, /Bob draws two cards/)).toBe(true);
  });
  it("Conjurer's Closet with only a token creature: declined (the token would be gone)", () => {
    const s = botTurn({ battlefield: ['Island'] }, { battlefield: ["Conjurer's Closet", 'Mulldrifter', ...P] }, '', tok('Mulldrifter', 'p2'));
    expect(has(s, /Bob chooses not to: exile target creature they control/)).toBe(true);
    expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]?.name === 'Mulldrifter')).toBe(true);
  });
  it('Restoration Angel with Ravenous Chupacabra: blinks it and destroys the Serra Angel', () => {
    const s = botTurn({ battlefield: ['Serra Angel'] }, { hand: ['Restoration Angel'], battlefield: ['Ravenous Chupacabra', 'Mulldrifter', ...P] }, '');
    expect(has(s, /Ravenous Chupacabra(?:'s triggered ability on the stack| triggers) targeting Serra Angel/)).toBe(true);
  });
});

describe('blink spells', () => {
  it('Ephemerate is cast on Mulldrifter at the end of the opponent\'s turn', () => {
    const s = botTurn({ battlefield: ['Island'] }, { hand: ['Ephemerate'], battlefield: ['Mulldrifter', 'Grizzly Bears', ...P] }, '');
    expect(has(s, /Bob casts Ephemerate targeting Mulldrifter/)).toBe(true);
  });
  it('Cloudshift with only its own token creature: kept', () => {
    const s = botTurn({ battlefield: ['Island'] }, { hand: ['Cloudshift'], battlefield: ['Serra Angel', ...P] }, '', tok('Serra Angel', 'p2'));
    expect(has(s, /casts Cloudshift/)).toBe(false);
  });
  it("Flicker of Fate goes on its own Mulldrifter, not on the opponent's Serra Angel (it would just come back)", () => {
    const s = botTurn({ battlefield: ['Serra Angel'] }, { hand: ['Flicker of Fate'], battlefield: ['Mulldrifter', ...P] }, '');
    expect(has(s, /Bob casts Flicker of Fate targeting Mulldrifter/)).toBe(true);
  });
  it("Flicker of Fate removes the opponent's Craw Wurm token", () => {
    const s = botTurn({ battlefield: ['Serra Angel', 'Craw Wurm'] }, { hand: ['Flicker of Fate'], battlefield: ['Grizzly Bears', ...P] }, '', tok('Craw Wurm', 'p1'));
    expect(has(s, /Bob casts Flicker of Fate targeting Craw Wurm/)).toBe(true);
  });
  it('Flicker of Fate takes back its own Serra Angel that the opponent controls', () => {
    const s = botTurn({ battlefield: ['Island'] }, { hand: ['Flicker of Fate'], battlefield: ['Serra Angel', 'Grizzly Bears', ...P] }, '',
      (t) => { (t.objects[find(t, 'Serra Angel', 'battlefield', 'p2')] as { controller: string }).controller = 'p1'; });
    expect(has(s, /Bob casts Flicker of Fate targeting Serra Angel/)).toBe(true);
    expect(has(s, /Bob attacks .*with .*Serra Angel/)).toBe(true);
  });
});

describe('doubled triggers (Panharmonicon)', () => {
  it('the two Restoration Angel triggers blink different creatures, the two Chupacabra triggers destroy different creatures', () => {
    const s = botTurn({ battlefield: ['Serra Angel', 'Craw Wurm'] }, { hand: ['Restoration Angel'], battlefield: ['Panharmonicon', 'Ravenous Chupacabra', 'Mulldrifter', ...P] }, '');
    expect(has(s, /Restoration Angel(?:'s triggered ability on the stack| triggers) targeting Mulldrifter/)).toBe(true);
    expect(has(s, /Restoration Angel(?:'s triggered ability on the stack| triggers) targeting Ravenous Chupacabra/)).toBe(true);
    expect(count(s, /Chupacabra(?:'s triggered ability on the stack| triggers) targeting Serra Angel/)).toBe(1);
    expect(count(s, /Chupacabra(?:'s triggered ability on the stack| triggers) targeting Craw Wurm/)).toBe(1);
  });
});
