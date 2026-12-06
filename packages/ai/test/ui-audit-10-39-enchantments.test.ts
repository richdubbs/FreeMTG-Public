/**
 * The computer's enchantment removal against an opponent's helpful Aura on the computer's own creature (CR 303.4: the bonus goes to the creature, whoever
 * controls the Aura): Alice's Rancor on Bob's Llanowar Elves gives Bob +2/+0 and trample, and Rancor would only go back to Alice's hand.
 *  - Naturalize is not spent on it, and takes Alice's Glorious Anthem instead when she has one;
 *  - Aura Shards, whose trigger must target something, does not destroy it ("you may": Bob declines);
 *  - Back to Nature is not cast when that Rancor is all it would destroy;
 *  - an opponent's harmful Aura on Bob's creature (Pacifism) is still the one to destroy.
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
  // an unattached Aura put onto the battlefield by the scenario goes to the graveyard (CR 704.5m), and Rancor's trigger then returns it to its owner's hand
  const zone = (['battlefield', 'graveyard', 'hand'] as const).find((z) => { try { find(s, what, z, owner); return true; } catch { return false; } })!;
  const id = find(s, what, zone, owner);
  if (zone !== 'battlefield') { s.zones[zone][owner] = s.zones[zone][owner]!.filter((x) => x !== id); s.zones.battlefield.push(id); }
  Object.assign(s.objects[id]!, { zone: 'battlefield', controller: owner, attachedTo: find(s, to, 'battlefield', toOwner) });
}
const bob = (s: S, re: RegExp): string[] => s.log.map((e) => e.text).filter((t) => /^Bob (casts|puts)/.test(t) && re.test(t));
function game(p1: string[], p2: string[], hand: string[], turn = 2, att?: [string, 'p1' | 'p2', string, 'p1' | 'p2']): S {
  const s = sc({ p1: { battlefield: p1 }, p2: { hand, battlefield: p2 } });
  if (att) attach(s, ...att);
  return run(s, turn);
}


describe('ui-audit 10-39: an opponent\'s helpful Aura on the computer\'s own creature', () => {
  it('Naturalize is not cast on Alice\'s Rancor on Bob\'s Llanowar Elves', () => {
    const s = game(['Rancor', ...L(3, 'Forest')], ['Llanowar Elves', ...L(2, 'Forest')], ['Naturalize'], 2, ['Rancor', 'p1', 'Llanowar Elves', 'p2']);
    expect(bob(s, /Naturalize/)).toEqual([]);
  });
  it('Naturalize takes Alice\'s Glorious Anthem, not her Rancor on Bob\'s creature', () => {
    const s = game(['Glorious Anthem', 'Rancor', ...L(3, 'Plains')], ['Llanowar Elves', ...L(2, 'Forest')], ['Naturalize'], 2, ['Rancor', 'p1', 'Llanowar Elves', 'p2']);
    expect(bob(s, /Naturalize/)).toEqual(['Bob casts Naturalize targeting Glorious Anthem.']);
  });
  it('Alice\'s Pacifism on Bob\'s creature is still destroyed', () => {
    const s = game(['Pacifism', ...L(3, 'Plains')], ['Grizzly Bears', ...L(2, 'Forest')], ['Naturalize'], 2, ['Pacifism', 'p1', 'Grizzly Bears', 'p2']);
    expect(bob(s, /Naturalize/)).toEqual(['Bob casts Naturalize targeting Pacifism.']);
  });
  it('Aura Shards: Bob does not destroy Alice\'s Rancor on his Llanowar Elves when his Grizzly Bears enters', () => {
    const s = game(['Rancor', ...L(3, 'Forest')], ['Llanowar Elves', 'Aura Shards', ...L(3, 'Forest'), 'Plains'], ['Grizzly Bears'], 2, ['Rancor', 'p1', 'Llanowar Elves', 'p2']);
    const log = s.log.map((e) => e.text);
    expect(log.some((t) => /Bob casts Grizzly Bears/.test(t))).toBe(true);
    expect(log.some((t) => /^Rancor is destroyed/.test(t))).toBe(false);
  });
  it('Back to Nature is not cast when Alice\'s Rancor on Bob\'s Llanowar Elves is the only enchantment', () => {
    const s = game(['Rancor', ...L(3, 'Forest')], ['Llanowar Elves', ...L(2, 'Forest')], ['Back to Nature'], 2, ['Rancor', 'p1', 'Llanowar Elves', 'p2']);
    expect(bob(s, /Back to Nature/)).toEqual([]);
  });
});
