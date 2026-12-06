/**
 * The computer getting cards back from its graveyard:
 *  - a return-to-hand (Regrowth, Eternal Witness; CR 400.7) takes the removal spell it needs while an opponent controls a creature that spell can deal with,
 *    and the stronger card otherwise;
 *  - flashback (CR 702.34a) and escape (CR 702.138a) are used from the graveyard; Sun Titan, Disentomb and Entomb pick well.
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
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const bf = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.controller === p).map((id) => s.defs[s.objects[id]!.defId]!.name);
function go(opts: NonNullable<Opts>, life?: number, turn = 2): S {
  let s = sc(opts);
  if (life !== undefined) s.players[1]!.life = life;
  s = run(s, turn);
  return s;
}
const show = (s: S): string => logs(s).slice(-30).join('\n');
const did = (s: S, re: RegExp): boolean => logs(s).some((t) => re.test(t));
describe('ai-recursion-7-55', () => {
  it('Regrowth takes Murder, not Grizzly Bears, while facing a Serra Angel, and kills it', () => {
    const s = go({ p1: { battlefield: ['Serra Angel'] }, p2: { hand: ['Regrowth'], graveyard: ['Forest', 'Murder', 'Grizzly Bears'], battlefield: [...L(3, 'Swamp'), 'Forest'], library: L(10, 'Swamp') } });
    expect(did(s, /casts Regrowth targeting Murder/), show(s)).toBe(true);
    expect(did(s, /casts Murder targeting Serra Angel/), show(s)).toBe(true);
  });
  it('Eternal Witness takes Murder back while facing a Serra Angel', () => {
    const s = go({ p1: { battlefield: ['Serra Angel'] }, p2: { hand: ['Eternal Witness'], graveyard: ['Forest', 'Murder', 'Grizzly Bears'], battlefield: [...L(3, 'Swamp'), 'Forest', 'Forest'], library: L(10, 'Swamp') } });
    expect(did(s, /Eternal Witness(?:'s triggered ability on the stack| triggers) targeting Murder/), show(s)).toBe(true);
  });
  it('Regrowth still takes the creature with no threat, or when the burn spell cannot kill the threat', () => {
    const a = go({ p2: { hand: ['Regrowth'], graveyard: ['Murder', 'Hill Giant'], battlefield: [...L(2, 'Forest'), ...L(3, 'Swamp')], library: L(10, 'Swamp') } });
    expect(did(a, /casts Regrowth targeting Hill Giant/), show(a)).toBe(true);
    const b = go({ p1: { battlefield: ['Serra Angel'] }, p2: { hand: ['Regrowth'], graveyard: ['Lightning Bolt', 'Grizzly Bears'], battlefield: [...L(2, 'Forest'), 'Mountain', 'Mountain'], library: L(10, 'Mountain') } });
    expect(did(b, /casts Regrowth targeting Grizzly Bears/), show(b)).toBe(true);
  });
  it('Unburial Rites is cast from the graveyard with flashback, on the Shivan Dragon', () => {
    const s = go({ p2: { graveyard: ['Unburial Rites', 'Shivan Dragon', 'Grizzly Bears'], battlefield: L(4, 'Plains'), library: L(10, 'Plains') } });
    expect(did(s, /casts Unburial Rites from their graveyard with flashback targeting Shivan Dragon/), show(s)).toBe(true);
  });
  it('Woe Strider is cast with escape', () => {
    const s = go({ p2: { graveyard: ['Woe Strider', 'Grizzly Bears', 'Hill Giant', 'Swamp', 'Swamp', 'Murder'], battlefield: L(5, 'Swamp'), library: L(10, 'Swamp') } });
    expect(bf(s, 'p2'), show(s)).toContain('Woe Strider');
  });
  it('Sun Titan returns Kitchen Finks; Disentomb takes the Shivan Dragon; Entomb puts the Dragon in for Reanimate', () => {
    const t = go({ p2: { hand: ['Sun Titan'], graveyard: ['Plains', 'Grizzly Bears', 'Kitchen Finks', 'Shivan Dragon'], battlefield: L(6, 'Plains'), library: L(10, 'Plains') } });
    expect(bf(t, 'p2'), show(t)).toContain('Kitchen Finks');
    const d = go({ p2: { hand: ['Disentomb'], graveyard: ['Grizzly Bears', 'Shivan Dragon'], battlefield: L(1, 'Swamp'), library: L(10, 'Swamp') } });
    expect(did(d, /casts Disentomb targeting Shivan Dragon/), show(d)).toBe(true);
    const e = go({ p2: { hand: ['Entomb', 'Reanimate'], battlefield: L(2, 'Swamp'), library: ['Grizzly Bears', 'Swamp', 'Shivan Dragon', 'Swamp', 'Hill Giant', ...L(6, 'Swamp')] } });
    expect(bf(e, 'p2'), show(e)).toContain('Shivan Dragon');
  });
});
