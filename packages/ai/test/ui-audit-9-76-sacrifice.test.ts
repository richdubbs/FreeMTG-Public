/**
 * What the computer sacrifices and when it cashes in its tokens (CR 701.21a, 111.10): a Clue or Food an opponent's spell is about to destroy is used in
 * response (CR 111.10b, 111.10f); a Treasure or Clue goes to an "artifact or creature" cost and to an artifact edict before a creature or equipment; a
 * Food is eaten in answer to lethal burn.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const CARDS = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const TOKEN_LINES = readFileSync('.cache/scryfall/tokens.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const TOKENS = new Set(['Treasure', 'Clue', 'Food']);
const indexCard = (name: string): CardDef =>
  compileCard(JSON.parse((TOKENS.has(name) ? TOKEN_LINES : CARDS).find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());
type Opts = NonNullable<Parameters<typeof scenario>[1]>;
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: Opts): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n) && !TOKENS.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n) || TOKENS.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  for (const o of Object.values(s.objects)) if (TOKENS.has(o.defId)) o.kind = 'token';
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** The computer decides while Alice passes (blocks nothing), until `until` holds or the turn passes `turn`. */
function run(s: S, turn: number, until?: (s: S) => boolean): S {
  for (let i = 0; i < 3000 && !s.result && s.turn.number <= turn; i++) {
    if (until?.(s)) return s;
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); continue; }
    if (k === 'declareBlockers') s = ans(s, { kind: k, blocks: [] });
    else if (k === 'declareAttackers') s = ans(s, { kind: k, attacks: [] });
    else s = step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const bobHas = (s: GameState, name: string): number => s.zones.battlefield.filter((id) => s.objects[id]!.controller === 'p2' && s.objects[id]!.defId === name).length;
/** Alice casts `name` from hand in her main phase, aiming at `target` (a player id or an object id), paying automatically. */
function aliceCasts(s: S, name: string, target?: { kind: 'player' | 'object'; id: string }, modes?: number[]): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  for (let i = 0; i < 10 && s.pending.player === 'p1'; i++) {
    const k = s.pending.kind;
    if (k === 'chooseTargets') s = ans(s, { kind: k, targets: target ? [target] : [] });
    else if (k === 'payCost') s = ans(s, { kind: k, auto: true });
    else if (k === 'chooseOption' && modes) s = ans(s, { kind: k, ids: modes.map((m) => (s.pending as unknown as { options: { id: string }[] }).options[m]!.id) });
    else break;
  }
  return s;
}
const shatterResolved = (t: S): boolean => t.zones.stack.length === 0 && t.log.some((e) => /^Shatter (resolves|fizzles)/.test(e.text));
function shatter(token: string, landCount: number, land: string, life = 20): S {
  let s = sc({ p1: { hand: ['Shatter'], battlefield: lands(2, 'Mountain') }, p2: { battlefield: [token, ...lands(landCount, land)] } });
  s.players[1]!.life = life;
  s = aliceCasts(s, 'Shatter', { kind: 'object', id: find(s, token, 'battlefield', 'p2') });
  return run(s, 1, shatterResolved);
}

describe('ui-audit 9-76: what the computer sacrifices, and its tokens under fire', () => {
  it('a Clue targeted by Shatter is cracked in response with two Islands open', () => {
    const s = shatter('Clue', 2, 'Island');
    expect(s.log.some((e) => /^Bob activates Clue/.test(e.text))).toBe(true);
    expect(s.zones.hand.p2).toHaveLength(1);
    expect(s.log.some((e) => /^Shatter fizzles/.test(e.text))).toBe(true);
  });
  it('a Food targeted by Shatter is eaten in response at 8 life', () => {
    const s = shatter('Food', 2, 'Forest', 8);
    expect(s.players[1]!.life).toBe(11);
  });
  it('a Clue targeted by Shatter with only one land open is simply lost', () => {
    const s = shatter('Clue', 1, 'Island');
    expect(s.zones.hand.p2).toHaveLength(0);
    expect(s.log.some((e) => e.text === 'Shatter resolves: Clue is destroyed.')).toBe(true);
  });
  it('Deadly Dispute sacrifices the Treasure, not Grizzly Bears', () => {
    const s = run(sc({ p2: { hand: ['Deadly Dispute'], battlefield: ['Treasure', 'Grizzly Bears', ...lands(2, 'Swamp')] } }), 2);
    expect(s.log.some((e) => e.text === 'Bob sacrifices Treasure (cost of Deadly Dispute).')).toBe(true);
    expect(bobHas(s, 'Grizzly Bears')).toBe(1);
  });
  it('Pick Your Poison (artifact mode) takes the Treasure, not Bonesplitter', () => {
    let s = sc({ p1: { hand: ['Pick Your Poison'], battlefield: lands(1, 'Forest') }, p2: { battlefield: ['Treasure', 'Bonesplitter', ...lands(2, 'Swamp')] } });
    s = aliceCasts(s, 'Pick Your Poison', undefined, [0]);
    s = run(s, 1, (t) => t.zones.stack.length === 0 && t.log.some((e) => e.text === 'Pick Your Poison resolves.'));
    expect(bobHas(s, 'Bonesplitter')).toBe(1);
    expect(bobHas(s, 'Treasure')).toBe(0);
  });
  it('a Food is eaten in answer to a lethal Lightning Bolt at 3 life', () => {
    let s = sc({ p1: { hand: ['Lightning Bolt'], battlefield: lands(1, 'Mountain') }, p2: { battlefield: ['Food', ...lands(2, 'Forest')] } });
    s.players[1]!.life = 3;
    s = aliceCasts(s, 'Lightning Bolt', { kind: 'player', id: 'p2' });
    s = run(s, 1, (t) => t.zones.stack.length === 0 && t.log.some((e) => /^Lightning Bolt resolves/.test(e.text)));
    expect(s.result).toBeNull();
    expect(s.players[1]!.life).toBe(3);
  });
});
