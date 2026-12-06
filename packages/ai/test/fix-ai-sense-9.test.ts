/**
 * The computer's choices with cards that need it to look past the first reading:
 *  - Bribery: an opponent's library is searched for a creature the bot will control, so it takes the best one;
 *  - Mindslaver: a "sacrifice this" ability worth more than the artifact is activated when the mana is spare;
 *  - Force of Will: the alternative cost is paid only when the mana cost can't be;
 *  - Council's Judgment: the bot's vote on its own permanents follows the vote already cast;
 *  - morph: a face-down creature is turned face up when the mana is spare;
 *  - Propaganda: an attack whose tax the spare mana pays is made when it is safe.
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
function bot1(s: S): S { const v = viewFor(s, 'p2'); if (process.env.DBG9) console.log("Q", JSON.stringify({ k: v.pending!.kind, p: (v.pending as any).prompt, o: (v.pending as any).options, r: (v.pending as any).rules, min: (v.pending as any).min, max: (v.pending as any).max })?.slice(0, 600)); const a = chooseAction(v, v.pending!, 'seed'); if (process.env.DBG9) console.log("A", JSON.stringify(a).slice(0, 300)); return step(s, a); }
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

describe('fix-ai-sense-9', () => {
  it('Bribery: the computer takes the best creature of the searched library', () => {
    let s = sc({ p1: { hand: ['Island', 'Island'], library: ['Grizzly Bears', 'Craw Wurm', 'Grizzly Bears'] }, p2: { hand: ['Bribery'], battlefield: lands(5) } });
    s = run(s, 2, (x) => logs(x).some((t) => /Bribery resolves/.test(t)));
    expect(logs(s).some((t) => /Bribery resolves/.test(t))).toBe(true);
    const wurm = Object.values(s.objects).find((o) => s.defs[o.defId]?.name === 'Craw Wurm')!;
    expect(wurm.zone).toBe('battlefield');
    expect(wurm.controller).toBe('p2');
  });

  it('Mindslaver: the computer activates it at the end of the opponent turn when it has the mana', () => {
    let s = sc({ p1: { battlefield: lands(2, 'Forest') }, p2: { battlefield: ['Mindslaver', ...lands(4)] } });
    s = run(s, 2, (x) => zone(x, 'Mindslaver') === 'graveyard');
    expect(zone(s, 'Mindslaver')).toBe('graveyard');
    expect(logs(s).some((t) => /activates Mindslaver/.test(t))).toBe(true);
  });

  it('Force of Will: the computer pays {3}{U}{U} with idle Islands instead of exiling a card', () => {
    let s = sc({ p1: { hand: ['Craw Wurm'], battlefield: lands(6, 'Forest') }, p2: { hand: ['Force of Will', 'Force of Will'], battlefield: lands(5) } });
    s = cast(s, 'Craw Wurm');
    s = pass1(s);
    s = run(s, 1, (x) => zone(x, 'Craw Wurm') !== 'stack');
    expect(zone(s, 'Craw Wurm')).toBe('graveyard');
    expect(Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === 'Force of Will' && o.zone === 'exile')).toHaveLength(0);
    expect(lifeOf(s, 'p2')).toBe(20);
  });

  it('Force of Will: with its Islands tapped the computer still counters by exiling a blue card', () => {
    let s = sc({ p1: { hand: ['Craw Wurm'], battlefield: lands(6, 'Forest') }, p2: { hand: ['Force of Will', 'Force of Will'], battlefield: lands(5).map((name) => ({ name, tapped: true })) } });
    s = cast(s, 'Craw Wurm');
    s = pass1(s);
    s = run(s, 1, (x) => zone(x, 'Craw Wurm') !== 'stack');
    expect(zone(s, 'Craw Wurm')).toBe('graveyard');
    expect(lifeOf(s, 'p2')).toBe(19);
  });

  it('Force of Will: with two Islands up and Counterspell in hand the computer casts Counterspell and keeps Force of Will', () => {
    let s = sc({ p1: { hand: ['Craw Wurm'], battlefield: lands(6, 'Forest') }, p2: { hand: ['Force of Will', 'Counterspell'], battlefield: lands(2) } });
    s = cast(s, 'Craw Wurm');
    s = pass1(s);
    s = run(s, 1, (x) => zone(x, 'Craw Wurm') !== 'stack');
    expect(zone(s, 'Craw Wurm')).toBe('graveyard');
    expect(zone(s, 'Counterspell')).toBe('graveyard');
    expect(zone(s, 'Force of Will')).toBe('hand');
    expect(lifeOf(s, 'p2')).toBe(20);
  });

  it("Council's Judgment: the computer votes for the permanent the caster voted for, so it loses only that one", () => {
    let s = sc({ p1: { hand: ["Council's Judgment"], battlefield: lands(3, 'Plains') }, p2: { battlefield: ['Craw Wurm', 'Grizzly Bears'] } });
    const bears = find(s, 'Grizzly Bears', 'battlefield');
    s = cast(s, "Council's Judgment");
    for (let i = 0; i < 40 && zone(s, "Council's Judgment") === 'stack'; i++) {
      if (s.pending.player === 'p2') s = bot1(s);
      else if (s.pending.kind === 'chooseObjects') s = ans(s, { kind: 'chooseObjects', ids: [bears] });
      else s = pass1(s);
    }
    expect(zone(s, 'Grizzly Bears')).toBe('exile');
    expect(zone(s, 'Craw Wurm')).toBe('battlefield');
  });

  it('morph: the computer turns its face-down Exalted Angel face up when it has the mana', () => {
    let s = sc({ p1: { battlefield: lands(2, 'Forest') }, p2: { hand: ['Exalted Angel'], battlefield: lands(3, 'Plains') } });
    s = run(s, 5);
    expect(logs(s).some((t) => /casts a face-down/.test(t))).toBe(true);
    const angel = Object.values(s.objects).find((o) => s.defs[o.defId]?.name === 'Exalted Angel')!;
    expect(angel.zone).toBe('battlefield');
    expect(angel.faceDown).toBe(false);
  });

  it('Propaganda: the computer pays {2} to attack with spare mana when nothing can block', () => {
    let s = sc({ p1: { battlefield: ['Propaganda', ...lands(2)] }, p2: { battlefield: ['Craw Wurm', ...lands(6, 'Forest')] } });
    s = run(s, 2);
    expect(lifeOf(s, 'p1')).toBe(14);
  });

  /** Alice casts Torment of Hailfire with X at Bob and both pass until it has resolved; the computer answers its own choices. */
  function torment(s: S, x: number): S {
    s = cast(s, 'Torment of Hailfire', { chooseNumber: () => ({ kind: 'chooseNumber', n: x }) });
    for (let i = 0; i < 200 && !s.result && zone(s, 'Torment of Hailfire') === 'stack'; i++) s = s.pending.player === 'p2' ? bot1(s) : pass1(s);
    for (let i = 0; i < 50 && !s.result && s.zones.stack.length > 0; i++) s = s.pending.player === 'p2' ? bot1(s) : pass1(s);
    return s;
  }

  it("Torment of Hailfire: the computer never sacrifices its Lich's Mastery (it would lose the game)", () => {
    let s = sc({ p1: { hand: ['Torment of Hailfire'], battlefield: lands(4, 'Swamp') }, p2: { hand: ['Lightning Bolt', 'Lightning Bolt', 'Swamp', 'Swamp', 'Sol Ring'], battlefield: ["Lich's Mastery", ...lands(7, 'Swamp')] }, life: 8 });
    s = torment(s, 1);
    expect(s.result ?? undefined).toBeUndefined();
    expect(zone(s, "Lich's Mastery")).toBe('battlefield');
  });

  it("Lich's Mastery: the computer exiles cards from its hand and graveyard, never the Mastery itself", () => {
    let s = sc({ p1: { hand: ['Lightning Bolt'], battlefield: lands(1, 'Mountain') }, p2: { hand: ['Swamp', 'Swamp', 'Plains'], graveyard: ['Plains'], battlefield: ["Lich's Mastery", 'Phyrexian Unlife', 'Phyrexian Unlife', ...lands(6, 'Swamp')] }, life: 11 });
    s = step(s, { type: 'cast', player: 'p1', card: find(s, 'Lightning Bolt', 'hand', 'p1') });
    for (let i = 0; i < 20 && s.pending.player === 'p1' && s.pending.kind !== 'priority'; i++) s = ans(s, s.pending.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'player', id: 'p2' }] } : { kind: 'payCost', auto: true });
    for (let i = 0; i < 80 && !s.result && (s.zones.stack.length > 0 || s.pending.player === 'p2'); i++) s = s.pending.player === 'p2' ? bot1(s) : pass1(s);
    expect(lifeOf(s, 'p2')).toBe(8);
    expect(s.result ?? undefined).toBeUndefined();
    expect(zone(s, "Lich's Mastery")).toBe('battlefield');
    expect(Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === 'Phyrexian Unlife' && o.zone === 'battlefield')).toHaveLength(2);
    expect(Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === 'Swamp' && o.owner === 'p2' && o.zone === 'battlefield')).toHaveLength(6);
  });

  it('Torment of Hailfire: at 17 life the computer pays 3 life rather than lose its Platinum Angel or its best card', () => {
    let s = sc({ p1: { hand: ['Torment of Hailfire'], battlefield: lands(4, 'Swamp') }, p2: { hand: ["Lich's Mastery"], battlefield: ['Platinum Angel', ...lands(4, 'Swamp')] }, life: 17 });
    s = torment(s, 1);
    expect(zone(s, 'Platinum Angel')).toBe('battlefield');
    expect(zone(s, "Lich's Mastery")).toBe('hand');
    expect(lifeOf(s, 'p2')).toBe(14);
  });

  it('morph: the computer does not turn face up a creature whose morph cost is more life than it has', () => {
    let s = sc({ p1: { battlefield: lands(2, 'Forest') }, p2: { hand: ['Zombie Cutthroat'], battlefield: lands(3, 'Swamp') }, life: 5 });
    s = run(s, 4);
    expect(s.result ?? undefined).toBeUndefined();
    expect(lifeOf(s, 'p2')).toBe(5);
  });
});
