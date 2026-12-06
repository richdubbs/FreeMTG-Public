/**
 * The computer answering removal aimed at its creature (CR 608.2b: a spell whose only target is illegal does nothing):
 *  - "Target permanent you control gains hexproof and indestructible" (Tamiyo's Safekeeping) goes on the creature about to die, not on a land: the
 *    target is chosen with the keywords the spell grants;
 *  - "Exile target creature you control, then return it to the battlefield" (Ephemerate, Cloudshift) saves it from targeted removal, the creature
 *    coming back as a new object (CR 400.7), and is kept when the creature survives anyway or a sweep would destroy it after it returns.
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
function run(s: S, until: (s: S) => boolean): S {
  for (let i = 0; i < 400 && !s.result && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player !== 'p1' ? botStep(s)
      : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const onField = (s: GameState, name: string, owner: string): number =>
  Object.values(s.objects).filter((o) => s.defs[o.defId]?.name === name && o.owner === owner && o.zone === 'battlefield').length;
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const has = (s: GameState, re: RegExp): boolean => logs(s).some((t) => re.test(t));
/** p1 casts `spell` at the bot's `target` (first one on the field) in p1's main phase. */
function aim(s: S, spell: string, target: string | null): S {
  s = step(s, { type: 'cast', player: 'p1', card: find(s, spell, 'hand', 'p1') });
  for (let i = 0; i < 20 && s.pending?.player === 'p1' && s.pending.kind !== 'priority'; i++) {
    const p = s.pending as { kind: string };
    if (p.kind === 'chooseTargets' || p.kind === 'targets') {
      const tid = target ? find(s, target, 'battlefield', 'p2') : null;
      s = ans(s, { kind: p.kind, targets: tid ? [{ kind: 'object', id: tid }] : [] } as never);
    } else s = ans(s, { kind: 'payCost', auto: true });
  }
  s = step(s, { type: 'pass', player: 'p1' });
  return s;
}
const P1 = [...lands(4, 'Swamp'), ...lands(2, 'Plains'), ...lands(2, 'Mountain'), ...lands(2, 'Island')];
function respond(bf: string[], hand: string[], spell: string, target: string | null): S {
  let s = sc({ p1: { hand: [spell], battlefield: P1 }, p2: { hand, battlefield: bf } });
  s = aim(s, spell, target);
  return run(s, (t) => t.zones.stack.length === 0 && t.pending.player === 'p1');
}

describe("a grant aimed at the bot's own permanent", () => {
  it("Murder on its Serra Angel: Tamiyo's Safekeeping targets the Angel, and Murder fizzles", () => {
    const s = respond(['Grizzly Bears', 'Serra Angel', ...lands(3, 'Forest')], ["Tamiyo's Safekeeping"], 'Murder', 'Serra Angel');
    expect(has(s, /Bob casts Tamiyo's Safekeeping targeting Serra Angel/)).toBe(true);
    expect(onField(s, 'Serra Angel', 'p2')).toBe(1);
  });
  it("Grasp of Darkness (-4/-4) on the Angel: Tamiyo's Safekeeping's hexproof makes it fizzle", () => {
    const s = respond(['Serra Angel', ...lands(3, 'Forest')], ["Tamiyo's Safekeeping"], 'Grasp of Darkness', 'Serra Angel');
    expect(has(s, /Bob casts Tamiyo's Safekeeping targeting Serra Angel/)).toBe(true);
    expect(onField(s, 'Serra Angel', 'p2')).toBe(1);
  });
});

describe('exile and return at once (Ephemerate, Cloudshift)', () => {
  it('Swords to Plowshares on the Angel: Ephemerate blinks it and the Angel stays', () => {
    const s = respond(['Serra Angel', ...lands(3, 'Plains')], ['Ephemerate'], 'Swords to Plowshares', 'Serra Angel');
    expect(has(s, /Bob casts Ephemerate targeting Serra Angel/)).toBe(true);
    expect(onField(s, 'Serra Angel', 'p2')).toBe(1);
  });
  it('Murder on the Angel: Cloudshift blinks it', () => {
    const s = respond(['Serra Angel', ...lands(3, 'Plains')], ['Cloudshift'], 'Murder', 'Serra Angel');
    expect(has(s, /Bob casts Cloudshift targeting Serra Angel/)).toBe(true);
    expect(onField(s, 'Serra Angel', 'p2')).toBe(1);
  });
  it('Lightning Bolt on the 4/4 Angel, which survives it: Ephemerate is kept', () => {
    const s = respond(['Serra Angel', ...lands(3, 'Plains')], ['Ephemerate'], 'Lightning Bolt', 'Serra Angel');
    expect(has(s, /casts Ephemerate/)).toBe(false);
  });
  it('Wrath of God: Ephemerate is kept (the Angel would come back and be destroyed)', () => {
    const s = respond(['Serra Angel', ...lands(3, 'Plains')], ['Ephemerate'], 'Wrath of God', null);
    expect(has(s, /casts Ephemerate/)).toBe(false);
  });
});
