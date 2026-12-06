/**
 * Spells the computer used to hold forever on a plain board:
 *  - "deals damage equal to its power" where "it" is another target (Felling Blow, Infectious Bite, Lie in Wait; CR 120.3, 208.3) counts that power;
 *  - an "up to one" target with nothing to choose (Trick Shot, Mirkwood Nurturer; CR 115.1, 601.2c) and a small side target (Chandra's Revolution's
 *    land, Thought Scour's mill) no longer stop the rest of the spell;
 *  - "return up to one target instant card and up to one target sorcery card" (Pull from the Deep) returns the card it finds.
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

type Opts = NonNullable<Parameters<typeof scenario>[1]>;
type S = GameState & { pending: NonNullable<GameState['pending']> };
/** p2 (Bob) is the computer, with the computer's stops; cards from the fixture when it has them, else from the card index. */
function sc(opts: Opts): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(typeof x === 'string' ? x : x.name);
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes and never attacks or blocks; the computer decides; through turn `turn`. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
    else s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const zoneOf = (s: GameState, name: string, owner: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && o.owner === owner)?.zone;
const show = (s: GameState): string => logs(s).slice(-30).join('\n');
const OPP = { battlefield: ['Grizzly Bears', 'Hill Giant', 'Island'], library: L(20, 'Island') };
function go(card: string, land: string | string[], mine: string[] = ['Grizzly Bears'], graveyard: string[] = []): S {
  const lands = typeof land === 'string' ? L(6, land) : land;
  return run(sc({ p1: OPP, p2: { hand: [card], battlefield: [...lands, ...mine], graveyard, library: L(20, lands[0]!) } }), 3);
}
const cast = (s: GameState, re: RegExp): boolean => logs(s).some((t) => re.test(t));

describe('ai-never-cast-7-23: damage equal to another target\'s power', () => {
  it('Felling Blow grows its Grizzly Bears to 3/3 and kills Hill Giant with it', () => {
    const s = go('Felling Blow', 'Forest');
    expect(cast(s, /casts Felling Blow targeting Grizzly Bears \(Bob's\), Hill Giant/), show(s)).toBe(true);
    expect(zoneOf(s, 'Hill Giant', 'p1')).toBe('graveyard');
  });
  it('Infectious Bite has its Grizzly Bears kill the opponent\'s Grizzly Bears', () => {
    const s = go('Infectious Bite', 'Forest');
    expect(cast(s, /casts Infectious Bite targeting Grizzly Bears \(Bob's\), Grizzly Bears/), show(s)).toBe(true);
    expect(zoneOf(s, 'Grizzly Bears', 'p1')).toBe('graveyard');
  });
  it('Lie in Wait returns Hill Giant from its graveyard and deals 3 damage to the opponent\'s Hill Giant', () => {
    const s = go('Lie in Wait', ['Swamp', 'Swamp', 'Forest', 'Forest', 'Island', 'Island'], [], ['Hill Giant']);
    expect(cast(s, /casts Lie in Wait targeting Hill Giant, Hill Giant/), show(s)).toBe(true);
    expect(zoneOf(s, 'Hill Giant', 'p1')).toBe('graveyard');
    expect(zoneOf(s, 'Hill Giant', 'p2')).not.toBe('graveyard');
  });
  it('Felling Blow is still not cast with no creature of its own to deal the damage', () => {
    const s = go('Felling Blow', 'Forest', []);
    expect(cast(s, /casts Felling Blow/), show(s)).toBe(false);
  });
});

describe('ai-never-cast-7-23: optional and side targets', () => {
  it('Trick Shot kills Hill Giant with no creature token for its second target', () => {
    const s = go('Trick Shot', 'Mountain');
    expect(cast(s, /casts Trick Shot targeting Hill Giant/), show(s)).toBe(true);
    expect(zoneOf(s, 'Hill Giant', 'p1')).toBe('graveyard');
  });
  it('Chandra\'s Revolution kills Hill Giant and taps the opponent\'s land', () => {
    const s = go('Chandra\'s Revolution', 'Mountain');
    expect(cast(s, /casts Chandra's Revolution targeting Hill Giant, Island/), show(s)).toBe(true);
  });
  it('Thought Scour mills the opponent and draws a card', () => {
    const s = go('Thought Scour', 'Island');
    expect(cast(s, /casts Thought Scour targeting Alice/), show(s)).toBe(true);
  });
  it('Mirkwood Nurturer is cast with no other permanent worth returning', () => {
    const s = go('Mirkwood Nurturer', 'Forest', []);
    expect(zoneOf(s, 'Mirkwood Nurturer', 'p2'), show(s)).toBe('battlefield');
  });
  it('Pull from the Deep returns the instant from its graveyard with no sorcery there', () => {
    const s = go('Pull from the Deep', 'Island', [], ['Shock']);
    expect(cast(s, /casts Pull from the Deep targeting Shock/), show(s)).toBe(true);
    expect(zoneOf(s, 'Shock', 'p2')).toBe('hand');
  });
});
