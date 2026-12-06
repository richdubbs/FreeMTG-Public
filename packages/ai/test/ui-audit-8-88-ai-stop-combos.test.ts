/**
 * The computer breaks the player's two-card loops (CR 732.2) before they run: it counters the second card of a pair (Vizier of Remedies with Devoted Druid
 * in play, Walking Ballista with Heliod, Sun-Crowned, Exquisite Blood with Sanguine Bond, Pestermite with Kiki-Jiki, Mirror Breaker) but keeps its
 * Counterspell for an ordinary creature; with removal it kills a piece of a live loop rather than a bigger creature, and does so at once when the player
 * starts the loop on their own turn. A lone piece is just a creature.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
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
function bot(s: S): S {
  for (let i = 0; i < 60 && !s.result && s.pending?.player === 'p2'; i++) { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
  return s;
}
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];
const zone = (s: GameState, name: string, owner?: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && (!owner || o.owner === owner))?.zone;
function cast(s: S, name: string, answers: Record<string, (s: S) => unknown> = {}): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') {
    const k = s.pending.kind;
    s = ans(s, answers[k] ? answers[k]!(s) : { kind: 'payCost', auto: true });
  }
  return s;
}
/** Alice passes priority once; the bot answers; back to Alice. */
function passOnce(s: S): S { s = pass1(s); return s.pending?.player === 'p2' ? bot(s) : s; }
function lib(s: S, p: 'p1' | 'p2', keep: number): S { const ids = s.zones.library[p]!; for (const id of ids.slice(0, ids.length - keep)) delete (s.objects as Record<string, unknown>)[id]; s.zones.library[p] = ids.slice(ids.length - keep); return s; }

const countered = (s: GameState, name: string): boolean => logs(s).some((l) => l.endsWith(`: ${name} is countered.`) || l === `${name} is countered.`);
const COUNTER = { battlefield: lands(2), hand: ['Counterspell'] };
/** Alice casts `name`, then passes until the stack is empty (the computer answers each time). */
function castAll(s: S, name: string): S {
  s = cast(s, name);
  for (let i = 0; i < 10 && !s.result && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); i++) {
    s = s.pending.kind === 'priority' ? passOnce(s) : ans(s, { kind: s.pending.kind, ids: [] });
  }
  return s;
}
function castWith(s: S, name: string, answers: Record<string, (s: S) => unknown>): S {
  s = cast(s, name, answers);
  for (let i = 0; i < 10 && !s.result && (s.zones.stack.length > 0 || s.pending.kind !== 'priority'); i++) {
    s = s.pending.kind === 'priority' ? passOnce(s) : ans(s, { kind: s.pending.kind, ids: [] });
  }
  return s;
}
const main = (battlefield: string[], hand: string[]): S => sc({ turn: { active: 'p1', step: 'main1' }, p1: { battlefield, hand }, p2: COUNTER } as never);
const bobsTurn = (battlefield: string[]): S => sc({ turn: { active: 'p2', step: 'main1' }, p1: { battlefield }, p2: { battlefield: lands(3, 'Swamp'), hand: ['Murder'], library: lands(5, 'Swamp') } } as never);

describe('the computer counters the card that completes a loop', () => {
  it('Vizier of Remedies with Devoted Druid in play (endless mana): countered', () => {
    const s = castAll(main(['Devoted Druid', ...lands(2, 'Plains')], ['Vizier of Remedies']), 'Vizier of Remedies');
    expect(countered(s, 'Vizier of Remedies')).toBe(true);
  });
  it('Walking Ballista with Heliod, Sun-Crowned in play (endless damage): countered', () => {
    const s = castWith(main(['Heliod, Sun-Crowned', ...lands(4, 'Plains')], ['Walking Ballista']), 'Walking Ballista', { chooseNumber: () => ({ kind: 'chooseNumber', n: 2 }) });
    expect(countered(s, 'Walking Ballista')).toBe(true);
  });
  it('Exquisite Blood with Sanguine Bond in play: countered', () => {
    const s = castAll(main(['Sanguine Bond', ...lands(5, 'Swamp')], ['Exquisite Blood']), 'Exquisite Blood');
    expect(countered(s, 'Exquisite Blood')).toBe(true);
  });
  it('Pestermite with Kiki-Jiki, Mirror Breaker in play: countered', () => {
    const s = castAll(main(['Kiki-Jiki, Mirror Breaker', ...lands(3)], ['Pestermite']), 'Pestermite');
    expect(countered(s, 'Pestermite')).toBe(true);
  });
  it('Splinter Twin cast on Deceiver Exarch: countered', () => {
    const s = castWith(main(['Deceiver Exarch', ...lands(4, 'Mountain')], ['Splinter Twin']), 'Splinter Twin',
      { chooseTargets: (s) => ({ kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Deceiver Exarch', 'battlefield', 'p1') }] }) });
    expect(countered(s, 'Splinter Twin')).toBe(true);
  });
  it('an ordinary creature next to Kiki-Jiki: let through, Counterspell kept', () => {
    const s = castAll(main(['Kiki-Jiki, Mirror Breaker', ...lands(2)], ['Coral Merfolk']), 'Coral Merfolk');
    expect(countered(s, 'Coral Merfolk')).toBe(false);
    expect(zone(s, 'Counterspell')).toBe('hand');
  });
});

describe('the computer kills a piece of a live loop', () => {
  it('Kiki-Jiki and Pestermite with Serra Angel: Murder on a piece, not the Angel', () => {
    const s = run(bobsTurn(['Kiki-Jiki, Mirror Breaker', 'Pestermite', 'Serra Angel']), 3);
    expect(zone(s, 'Murder')).toBe('graveyard');
    expect(zone(s, 'Serra Angel')).toBe('battlefield');
  });
  it('Devoted Druid and Vizier of Remedies with Serra Angel: Murder on a piece, not the Angel', () => {
    const s = run(bobsTurn(['Devoted Druid', 'Vizier of Remedies', 'Serra Angel']), 3);
    expect(zone(s, 'Murder')).toBe('graveyard');
    expect(zone(s, 'Serra Angel')).toBe('battlefield');
  });
  it('a lone Kiki-Jiki is no loop: Murder on Serra Angel as before', () => {
    const s = run(bobsTurn(['Kiki-Jiki, Mirror Breaker', 'Serra Angel']), 3);
    expect(zone(s, 'Serra Angel')).toBe('graveyard');
  });
  it('Alice activates Kiki-Jiki on Pestermite on her own turn: Murder in answer, at once', () => {
    let s = sc({ turn: { active: 'p1', step: 'main1' }, p1: { battlefield: ['Kiki-Jiki, Mirror Breaker', 'Pestermite', 'Serra Angel'] }, p2: { battlefield: lands(3, 'Swamp'), hand: ['Murder'] } } as never);
    const kiki = find(s, 'Kiki-Jiki, Mirror Breaker', 'battlefield', 'p1');
    const act1 = (legalActions(s, 'p1') as { action: { type: string; source?: string } }[]).find((a) => a.action.type === 'activate' && a.action.source === kiki)!.action;
    s = step(s, act1);
    while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') s = ans(s, { kind: 'chooseTargets', targets: [{ kind: 'object', id: find(s, 'Pestermite', 'battlefield', 'p1') }] });
    s = passOnce(s);
    expect(logs(s).some((l) => /^Bob casts Murder targeting (Kiki-Jiki, Mirror Breaker|Pestermite)\.$/.test(l))).toBe(true);
  });
});

describe('loops that need mana each time round are not read', () => {
  it('Sword of the Meek with Thopter Foundry: let through', () => {
    const s = castAll(main(['Thopter Foundry', ...lands(2, 'Plains')], ['Sword of the Meek']), 'Sword of the Meek');
    expect(countered(s, 'Sword of the Meek')).toBe(false);
  });
});
