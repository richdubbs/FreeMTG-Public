/**
 * The computer's removal of noncreature permanents:
 *  - "Destroy target permanent. Its controller creates a 3/3 ... token" (Beast Within, CR 111.2) gives back a 3/3: never on a Grizzly Bears or a land, still on a
 *    Serra Angel; "its controller may search for a basic land" (Assassin's Trophy) gives back the land: never on a lone basic land;
 *  - an Equipment or a helpful Aura on an opponent's creature (CR 301.5, 303.4) goes with its boost: Naturalize takes Umezawa's Jitte or Unholy Strength over
 *    a Glorious Anthem or a Howling Mine;
 *  - a mana rock (Sol Ring, CR 605.1a) is the target over Howling Mine, which draws for both players;
 *  - a lone Treasure or Clue is not worth a Disenchant.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const CARDS = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const TOKEN_LINES = readFileSync('.cache/scryfall/tokens.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const TOKENS = new Set(['Treasure', 'Clue']);
const indexCard = (name: string): CardDef => compileCard(JSON.parse((TOKENS.has(name) ? TOKEN_LINES : CARDS).find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());
type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: NonNullable<Opts>): S {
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
function run(s: S, turn: number): S {
  for (let i = 0; i < 3000 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); continue; }
    if (k === 'declareBlockers') s = ans(s, { kind: k, blocks: [] });
    else if (k === 'declareAttackers') s = ans(s, { kind: k, attacks: [] });
    else if (k === 'priority') s = step(s, { type: 'pass', player: 'p1' });
    else s = ans(s, { kind: k, accept: false, choose: false, yes: false }); // Alice declines her "may" (the Trophy's land search)
  }
  return s;
}
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
function attach(s: S, what: string, owner: 'p1' | 'p2', to: string, toOwner: 'p1' | 'p2'): void {
  let id: string;
  try { id = find(s, what, 'battlefield', owner); } catch { id = find(s, what, 'graveyard', owner); s.zones.graveyard[owner] = s.zones.graveyard[owner]!.filter((x) => x !== id); s.zones.battlefield.push(id); }
  Object.assign(s.objects[id]!, { zone: 'battlefield', controller: owner, attachedTo: find(s, to, 'battlefield', toOwner) });
}
const bob = (s: S, re: RegExp): string[] => s.log.map((e) => e.text).filter((t) => /^Bob (casts|puts)/.test(t) && re.test(t));
function game(p1: string[], p2: string[], hand: string[], turn = 2, att?: [string, 'p1' | 'p2', string, 'p1' | 'p2']): S {
  const s = sc({ p1: { battlefield: p1 }, p2: { hand, battlefield: p2 } });
  if (att) attach(s, ...att);
  return run(s, turn);
}

describe('ui-audit 9-33: the computer\'s artifact and enchantment removal', () => {
  it('Beast Within is not traded for a Grizzly Bears (a 3/3 comes back) nor a land, but is for a Serra Angel', () => {
    expect(bob(game(['Grizzly Bears', ...L(4, 'Plains')], L(3, 'Forest'), ['Beast Within'], 4), /Beast Within/)).toEqual([]);
    expect(bob(game(['Treasure', ...L(4, 'Plains')], L(3, 'Forest'), ['Beast Within'], 4), /Beast Within/)).toEqual([]);
    expect(bob(game(['Serra Angel', ...L(4, 'Plains')], L(3, 'Forest'), ['Beast Within']), /Beast Within/)).toEqual(['Bob casts Beast Within targeting Serra Angel.']);
  });
  it("Assassin's Trophy is not spent on a basic land its controller gets back, but is on a Serra Angel", () => {
    expect(bob(game(L(4, 'Plains'), ['Swamp', 'Forest'], ["Assassin's Trophy"], 4), /Trophy/)).toEqual([]);
    expect(bob(game(['Serra Angel', 'Glorious Anthem', ...L(4, 'Plains')], ['Swamp', 'Forest'], ["Assassin's Trophy"]), /Trophy/)).toEqual(["Bob casts Assassin's Trophy targeting Serra Angel."]);
  });
  it("Naturalize: Umezawa's Jitte on their Grizzly Bears over their Glorious Anthem", () => {
    const s = game(['Grizzly Bears', "Umezawa's Jitte", 'Glorious Anthem', ...L(3, 'Plains')], L(2, 'Forest'), ['Naturalize'], 2, ["Umezawa's Jitte", 'p1', 'Grizzly Bears', 'p1']);
    expect(bob(s, /Naturalize/)).toEqual(["Bob casts Naturalize targeting Umezawa's Jitte."]);
  });
  it('Naturalize: Unholy Strength on their Serra Angel over their Howling Mine', () => {
    const s = game(['Serra Angel', 'Unholy Strength', 'Howling Mine', ...L(3, 'Plains')], L(2, 'Forest'), ['Naturalize'], 2, ['Unholy Strength', 'p1', 'Serra Angel', 'p1']);
    expect(bob(s, /Naturalize/)).toEqual(['Bob casts Naturalize targeting Unholy Strength.']);
  });
  it('Naturalize: Sol Ring over Howling Mine (which draws for both players), early or late', () => {
    expect(bob(game(['Sol Ring', 'Howling Mine', ...L(2, 'Plains')], L(2, 'Forest'), ['Naturalize']), /Naturalize/)).toEqual(['Bob casts Naturalize targeting Sol Ring.']);
    expect(bob(game(['Sol Ring', 'Howling Mine', ...L(6, 'Plains')], L(2, 'Forest'), ['Naturalize']), /Naturalize/)).toEqual(['Bob casts Naturalize targeting Sol Ring.']);
  });
  it('a lone Treasure or Clue is not worth a Disenchant or Naturalize', () => {
    expect(bob(game(['Treasure', ...L(3, 'Plains')], L(3, 'Plains'), ['Disenchant'], 4), /Disenchant/)).toEqual([]);
    expect(bob(game(['Clue', ...L(3, 'Plains')], L(3, 'Forest'), ['Naturalize'], 4), /Naturalize/)).toEqual([]);
  });
});
