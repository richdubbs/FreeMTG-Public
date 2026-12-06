/**
 * The computer using cards from its graveyard: unearth (CR 702.84a) only when the returned creature can attack without being blocked and killed for free
 * (it is exiled at the next end step either way); disturb (CR 702.146a), embalm and eternalize (CR 702.128a, 702.129a) and aftermath (CR 702.127a) used.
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
describe('ui-audit-9-78 graveyard plays', () => {
  it('does not unearth Dregscape Zombie into an untapped Serra Angel that would block it for free', () => {
    const s = go({ p1: { battlefield: ['Serra Angel'] }, p2: { graveyard: ['Dregscape Zombie'], battlefield: L(2, 'Swamp'), library: L(10, 'Swamp') } });
    expect(did(s, /activates Dregscape Zombie: Unearth/), show(s)).toBe(false);
    expect(zone(s, 'Dregscape Zombie'), show(s)).toBe('graveyard');
  });
  it('still unearths and attacks with nothing to block it, or into a blocker it trades with', () => {
    const a = go({ p2: { graveyard: ['Dregscape Zombie'], battlefield: L(2, 'Swamp'), library: L(10, 'Swamp') } });
    expect(did(a, /Dregscape Zombie deals 2 combat damage to Alice/), show(a)).toBe(true);
    const b = go({ p1: { battlefield: ['Grizzly Bears'] }, p2: { graveyard: ['Dregscape Zombie'], battlefield: L(2, 'Swamp'), library: L(10, 'Swamp') } });
    expect(did(b, /activates Dregscape Zombie: Unearth/), show(b)).toBe(true);
  });
  it('casts disturb, embalm, eternalize and aftermath halves from its graveyard', () => {
    expect(did(go({ p2: { graveyard: ['Beloved Beggar // Generous Soul'], battlefield: L(5, 'Plains'), library: L(10, 'Plains') } }), /casts Generous Soul from their graveyard with disturb/)).toBe(true);
    expect(did(go({ p2: { graveyard: ['Sacred Cat'], battlefield: L(2, 'Plains'), library: L(10, 'Plains') } }), /creates a token that is a copy of Sacred Cat/)).toBe(true);
    expect(did(go({ p1: { battlefield: ['Grizzly Bears'] }, p2: { graveyard: ['Earthshaker Khenra'], battlefield: L(6, 'Mountain'), library: L(10, 'Mountain') } }), /creates a token that is a copy of Earthshaker Khenra/)).toBe(true);
    expect(did(go({ p2: { graveyard: ['Dusk // Dawn', 'Grizzly Bears'], battlefield: L(5, 'Plains'), library: L(10, 'Plains') } }), /casts Dawn from their graveyard/)).toBe(true);
  });
});
describe('ui-audit-9-78 Earthshaker Khenra on an empty board', () => {
  it('casts it from hand and eternalizes it with no creature on the other side', () => {
    const a = go({ p2: { hand: ['Earthshaker Khenra'], battlefield: L(1, 'Mountain'), library: L(10, 'Mountain') } });
    expect(did(a, /casts Earthshaker Khenra/), show(a)).toBe(true);
    const b = go({ p2: { graveyard: ['Earthshaker Khenra'], battlefield: L(6, 'Mountain'), library: L(10, 'Mountain') } });
    expect(did(b, /creates a token that is a copy of Earthshaker Khenra/), show(b)).toBe(true);
  });
});
