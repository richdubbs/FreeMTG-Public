/**
 * The computer's one-shot protection spells (CR 702.16b protection, 702.11b hexproof, 702.26d phasing; CR 608.2b: a spell whose only target is illegal
 * does nothing):
 *  - Brave the Elements ("White creatures you control gain protection from the chosen color") saves a white creature from a spell aimed at it, naming
 *    that spell's color, and is kept at the end of the opponent's turn when nothing is threatened;
 *  - Apostle's Blessing ("protection from artifacts or from the color of your choice") names the threat's color, not "artifacts";
 *  - Snakeskin Veil (a +1/+1 counter and hexproof) saves a creature from a Bolt;
 *  - Teferi's Protection answers a sweep that would take two creatures, and is kept against one Murder;
 *  - the log names the protection that stopped the spell and the card a color was chosen for.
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
function run(s: S, until: (s: S) => boolean, p1Attacks = false): S {
  for (let i = 0; i < 400 && !s.result && !until(s); i++) {
    const k = s.pending.kind;
    const d = s.pending as unknown as { candidates: { id: string }[] };
    s = s.pending.player !== 'p1' ? botStep(s)
      : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: p1Attacks ? d.candidates.map((c) => ({ attacker: c.id, defender: 'p2' })) : [] })
      : k === 'priority' ? step(s, { type: 'pass', player: 'p1' }) : botStep(s);
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const onField = (s: GameState, name: string, owner: string): number =>
  Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === name && o.owner === owner && o.zone === 'battlefield').length;
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
function aim(s: S, spell: string, target: string | null): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') });
  for (let i = 0; i < 20 && s.pending?.player === 'p1' && s.pending.kind !== 'priority'; i++) {
    const p = s.pending as { kind: string };
    if (p.kind === 'chooseTargets' || p.kind === 'targets') {
      const tid = target ? find(s, target, 'battlefield', 'p2') : null;
      s = ans(s, { kind: p.kind, targets: tid ? [{ kind: 'object', id: tid }] : [] } as never);
    } else s = ans(s, { kind: 'payCost', auto: true });
  }
  return step(s, { type: 'pass', player: 'p1' });
}
const P1 = [...lands(4, 'Swamp'), ...lands(2, 'Plains'), ...lands(3, 'Mountain'), ...lands(2, 'Island')];
function respond(bf: string[], hand: string[], spell: string, target: string | null): S {
  let s = sc({ p1: { hand: [spell], battlefield: P1 }, p2: { hand, battlefield: bf } });
  s = aim(s, spell, target);
  return run(s, (t) => t.zones.stack.length === 0 && t.pending.player === 'p1');
}
const bobCasts = (s: GameState, name: string): boolean => logs(s).some((t) => t.startsWith(`Bob casts ${name}`));
const W = ['Savannah Lions', 'Serra Angel', ...lands(3, 'Plains')];

describe('Brave the Elements', () => {
  it('Lightning Bolt on Savannah Lions: Brave the Elements names red, the Bolt fizzles and the log says why', () => {
    const s = respond(W, ['Brave the Elements'], 'Lightning Bolt', 'Savannah Lions');
    expect(bobCasts(s, 'Brave the Elements')).toBe(true);
    expect(logs(s)).toContain('Bob chooses red (Brave the Elements).');
    expect(logs(s).some((t) => /Lightning Bolt fizzles.*protection from red/.test(t))).toBe(true);
    expect(onField(s, 'Savannah Lions', 'p2')).toBe(1);
  });
  it('Murder on Serra Angel: Brave the Elements names black and the Angel lives', () => {
    const s = respond(W, ['Brave the Elements'], 'Murder', 'Serra Angel');
    expect(logs(s)).toContain('Bob chooses black (Brave the Elements).');
    expect(onField(s, 'Serra Angel', 'p2')).toBe(1);
  });
  it('a quiet turn: Brave the Elements is kept through the end of the opponent\'s turn', () => {
    let s = sc({ p1: { battlefield: P1 }, p2: { hand: ['Brave the Elements'], battlefield: W } });
    s = run(s, (t) => t.turn.number === 2 && t.turn.step === 'main1');
    expect(bobCasts(s, 'Brave the Elements')).toBe(false);
  });
  it('Divination (no threat): kept', () => {
    const s = respond(W, ['Brave the Elements'], 'Divination', null);
    expect(bobCasts(s, 'Brave the Elements')).toBe(false);
  });
});

describe("Apostle's Blessing", () => {
  it('Murder on Serra Angel: protection from black, not from artifacts', () => {
    const s = respond(W, ["Apostle's Blessing"], 'Murder', 'Serra Angel');
    expect(logs(s)).toContain('Bob chooses black.');
    expect(onField(s, 'Serra Angel', 'p2')).toBe(1);
  });
  it('Lightning Bolt on Savannah Lions: protection from red', () => {
    const s = respond(W, ["Apostle's Blessing"], 'Lightning Bolt', 'Savannah Lions');
    expect(logs(s)).toContain('Bob chooses red.');
    expect(onField(s, 'Savannah Lions', 'p2')).toBe(1);
  });
});

describe('Snakeskin Veil', () => {
  it('Lightning Bolt on Grizzly Bears: Snakeskin Veil gives hexproof and the Bolt fizzles', () => {
    const s = respond(['Grizzly Bears', ...lands(3, 'Forest')], ['Snakeskin Veil'], 'Lightning Bolt', 'Grizzly Bears');
    expect(logs(s).some((t) => t.startsWith('Bob casts Snakeskin Veil targeting Grizzly Bears'))).toBe(true);
    expect(onField(s, 'Grizzly Bears', 'p2')).toBe(1);
  });
});

describe("Teferi's Protection", () => {
  it('Wrath of God: the computer phases out its board and keeps both creatures', () => {
    const s = respond(W, ["Teferi's Protection"], 'Wrath of God', null);
    expect(bobCasts(s, "Teferi's Protection")).toBe(true);
    expect(logs(s).some((t) => /Savannah Lions is destroyed|Serra Angel is destroyed/.test(t))).toBe(false);
  });
  it('one Murder on Serra Angel: kept for a bigger threat', () => {
    const s = respond(W, ["Teferi's Protection"], 'Murder', 'Serra Angel');
    expect(bobCasts(s, "Teferi's Protection")).toBe(false);
  });
});
