/**
 * The computer and the creature cards in its own graveyard:
 *  - an ability of a card in the graveyard whose only other cost is exiling that card (embalm CR 702.128a, eternalize 702.129a, encore 702.141a, scavenge
 *    702.97a) is used: the card in the graveyard is the whole price;
 *  - a creature that is back only until the end of the turn (unearth CR 702.84a, encore) is brought back before combat, never after it;
 *  - "you may cast target card from your graveyard" (Conduit of Worlds) is aimed at a card the computer can pay for, and not used once a spell was cast this
 *    turn (its effect then does nothing).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';
import { legalActions } from '@openmtg/engine';
import { makeCtx } from '../src/context';
import { scoreAction } from '../src/plays';
import { windowOf } from '../src/windows';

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
function bot(s: S): S {
  for (let i = 0; i < 60 && !s.result && s.pending?.player === 'p2'; i++) { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
  return s;
}
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Alice passes and never attacks or blocks; the computer decides; until `until` holds or turn `turn` ends. */
function run(s: S, turn: number, until: (s: S) => boolean = () => false): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name = 'Island'): string[] => Array(n).fill(name) as string[];

const zone = (s: GameState, name: string, owner?: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name && (!owner || o.owner === owner))?.zone;
const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
/** Alice casts, paying automatically, and answers her other decisions with `answers` (by kind). */
function cast(s: S, name: string, answers: Record<string, (s: S) => unknown> = {}): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, name, 'hand', 'p1') });
  while (s.pending?.player === 'p1' && s.pending.kind !== 'priority') {
    const k = s.pending.kind;
    s = ans(s, answers[k] ? answers[k]!(s) : { kind: 'payCost', auto: true });
  }
  return s;
}


const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const bf = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => s.defs[s.objects[id]!.defId]!.name);
/** The computer's turn 2 in full; Alice does nothing. */
const turn2 = (opts: NonNullable<Opts>): S => run(sc(opts), 2);
/** The scores of the computer's actions at the start of its postcombat main phase, after it passed its first main phase and declared no attack. */
function scoresAtMain2(opts: NonNullable<Opts>, as?: ReturnType<typeof windowOf>): Map<string, number> {
  let s = run(sc(opts), 2, (x) => x.turn.number === 2 && x.turn.step === 'main1' && x.pending.player === 'p2');
  for (let i = 0; i < 30 && !(s.turn.step === 'main2' && s.pending.player === 'p2' && s.pending.kind === 'priority'); i++) {
    const k = s.pending.kind;
    s = k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : step(s, { type: 'pass', player: s.pending.player });
  }
  expect(s.turn.step).toBe('main2');
  const v = viewFor(s, 'p2');
  const ctx = makeCtx(v, v.pending!, 'seed');
  const w = as ?? windowOf(ctx);
  return new Map(legalActions(s, 'p2').filter((la) => la.kind !== 'pass' && !la.isMana).map((la) => [la.label, scoreAction(ctx, la, w)]));
}

describe('fix-ai-graveyard-creatures', () => {
  it('embalm (CR 702.128a): Sacred Cat in the graveyard is embalmed for {W}', () => {
    const s = turn2({ p2: { battlefield: L(4, 'Plains'), graveyard: ['Sacred Cat'], library: L(10, 'Plains') } });
    expect(logs(s).some((t) => /activates Sacred Cat: Embalm/.test(t))).toBe(true);
    expect(bf(s, 'p2')).toContain('Sacred Cat');
  });
  it('eternalize (CR 702.129a): Champion of Wits is eternalized with seven Islands', () => {
    const s = turn2({ p2: { battlefield: L(6, 'Island'), graveyard: ['Champion of Wits'], library: L(10, 'Island') } });
    expect(logs(s).some((t) => /activates Champion of Wits: Eternalize/.test(t))).toBe(true);
    expect(bf(s, 'p2')).toContain('Champion of Wits');
  });
  it('scavenge (CR 702.97a): Deadbridge Goliath\'s counters go on the computer\'s creature', () => {
    const s = turn2({ p2: { battlefield: [...L(7, 'Forest'), 'Grizzly Bears'], graveyard: ['Deadbridge Goliath'], library: L(10, 'Forest') } });
    expect(logs(s).some((t) => /5 \+1\/\+1 counters are put on Grizzly Bears/.test(t))).toBe(true);
    expect(zone(s, 'Deadbridge Goliath')).toBe('exile');
  });
  it('encore (CR 702.141a): Impulsive Pilferer\'s encore is used before combat and its copy attacks', () => {
    const s = turn2({ p2: { battlefield: L(4, 'Mountain'), graveyard: ['Impulsive Pilferer'], library: L(10, 'Mountain') } });
    const t = logs(s);
    const used = t.findIndex((x) => /activates Impulsive Pilferer: Encore/.test(x));
    expect(used).toBeGreaterThanOrEqual(0);
    expect(t.findIndex((x) => /attacks with Impulsive Pilferer/.test(x))).toBeGreaterThan(used);
  });
  it('unearth and encore (CR 702.84a, 702.141a) are not used after combat: the creature would only be exiled or sacrificed at the end step', () => {
    expect(scoresAtMain2({ p2: { battlefield: L(5, 'Swamp'), graveyard: ['Dregscape Zombie'], library: L(10, 'Swamp') } }).get('Dregscape Zombie: Unearth {B}')).toBe(0);
    expect(scoresAtMain2({ p2: { battlefield: L(5, 'Mountain'), graveyard: ['Impulsive Pilferer'], library: L(10, 'Mountain') } }).get('Impulsive Pilferer: Encore {3}{R}')).toBe(0);
  });
  it('unearth is still used before combat', () => {
    const s = turn2({ p2: { battlefield: L(3, 'Swamp'), graveyard: ['Dregscape Zombie'], library: L(10, 'Swamp') } });
    expect(logs(s).some((t) => /attacks with Dregscape Zombie/.test(t))).toBe(true);
  });
  it('Conduit of Worlds: the computer casts Hill Giant from its graveyard', () => {
    const s = turn2({ p2: { battlefield: [...L(5, 'Mountain'), 'Conduit of Worlds'], graveyard: ['Hill Giant'], library: L(10, 'Mountain') } });
    expect(logs(s).some((t) => /casts Hill Giant from their graveyard/.test(t))).toBe(true);
    expect(bf(s, 'p2')).toContain('Hill Giant');
  });
  it('Conduit of Worlds: no target the computer can\'t pay for (Hill Giant with only Swamps)', () => {
    const s = turn2({ p2: { battlefield: [...L(5, 'Swamp'), 'Conduit of Worlds'], graveyard: ['Hill Giant'], library: L(10, 'Swamp') } });
    expect(logs(s).some((t) => /activates Conduit of Worlds/.test(t))).toBe(false);
  });
  it('Conduit of Worlds: not activated once the computer cast a spell this turn', () => {
    const s = turn2({ p2: { battlefield: [...L(3, 'Mountain'), 'Conduit of Worlds'], graveyard: ['Grizzly Bears'], hand: ['Hill Giant'], library: L(10, 'Forest') } });
    expect(logs(s).some((t) => /casts Hill Giant\./.test(t))).toBe(true);
    expect(logs(s).some((t) => /activates Conduit of Worlds/.test(t))).toBe(false);
  });
  it('Conduit of Worlds: of two cards, the one the computer can pay for (Hill Giant, not Serra Angel with only Mountains)', () => {
    const s = turn2({ p2: { battlefield: [...L(5, 'Mountain'), 'Conduit of Worlds'], graveyard: ['Hill Giant', 'Serra Angel'], library: L(10, 'Mountain') } });
    expect(logs(s).some((t) => /activates Conduit of Worlds targeting Hill Giant/.test(t))).toBe(true);
    expect(bf(s, 'p2')).toContain('Hill Giant');
  });
  it('a battlefield ability that copies its own creature is not taken for a graveyard one: Myr Propagator keeps its score for the end of the opponent\'s turn', () => {
    const scores = scoresAtMain2({ p2: { battlefield: [...L(5, 'Island'), 'Myr Propagator'], library: L(10, 'Island') } }, 'oppEnd');
    const key = [...scores.keys()].find((k) => /^Myr Propagator/.test(k))!;
    expect(scores.get(key)).toBeGreaterThan(0);
  });
  it('Memory Plunder: a card cast from an opponent\'s graveyard is the better one (Concentrate, not Opt)', () => {
    const s = run(sc({ p1: { graveyard: ['Opt', 'Concentrate'] }, p2: { hand: ['Memory Plunder'], battlefield: L(4, 'Island'), library: L(10, 'Island') } }), 3);
    const t = logs(s);
    if (t.some((x) => /casts Memory Plunder/.test(x))) expect(t.some((x) => /Memory Plunder targeting Concentrate/.test(x))).toBe(true);
    else expect.fail('Memory Plunder was not cast:\n' + t.slice(-30).join('\n'));
  });
});
