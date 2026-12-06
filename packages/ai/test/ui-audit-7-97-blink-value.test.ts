/**
 * The computer blinking for value (CR 400.7, 603.6a), on top of fix-ai-blink:
 *  - Ephemerate's rebound (CR 702.88a) is not cast when the only creature it can blink is Flametongue Kavu with no other creature around: the Kavu's
 *    own "enters" trigger would have to hit the Kavu itself (CR 115.1, 603.3d);
 *  - Flicker of Fate on an opponent's creature wipes its +1/+1 counters (CR 122.2) and sends its controller's Auras to the graveyard (CR 303.4d), and
 *    is not cast on one wearing the bot's own Pacifism;
 *  - Soulherder and Brago blink the creature with the best "enters" ability.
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
  for (let i = 0; i < 600 && !s.result && !until(s); i++) {
    const k = s.pending.kind;
    s = s.pending.player !== 'p1' ? botStep(s)
      : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
function botTurn(p1: object, p2: object, label: string, mut?: (s: S) => void): S & { since: number } {
  let s = sc({ p1: p1 as never, p2: p2 as never });
  mut?.(s);
  const n0 = s.log.length;
  s = run(s, (t) => t.turn.number >= 3);
  void label;
  return Object.assign(s, { since: n0 });
}

const P = lands(5, 'Plains');
const tail = (s: S & { since: number }): string[] => s.log.slice(s.since).map((e) => e.text);
const has = (s: S & { since: number }, re: RegExp): boolean => tail(s).some((t) => re.test(t));
const count = (s: S & { since: number }, re: RegExp): number => tail(s).filter((t) => re.test(t)).length;
const tok = (name: string, owner: 'p1' | 'p2') => (s: S): void => { (s.objects[find(s, name, 'battlefield', owner)] as { kind: string }).kind = 'token'; };

const ctr = (name: string, owner: 'p1' | 'p2', kind: string, n: number) => (s: S): void => { (s.objects[find(s, name, 'battlefield', owner)] as { counters: Record<string, number> }).counters[kind] = n; };
const aura = (name: string, owner: 'p1' | 'p2', onto: string, ontoOwner: 'p1' | 'p2') => (s: S): void => {
  const id = Object.keys(s.objects).find((k) => s.defs[s.objects[k]!.defId]?.name === name && s.objects[k]!.owner === owner)!;
  const o = s.objects[id] as { zone: string; attachedTo?: string };
  if (o.zone !== 'battlefield') { for (const z of Object.values(s.zones) as unknown[]) if (Array.isArray(z)) { const i = z.indexOf(id); if (i >= 0) z.splice(i, 1); } else for (const l of Object.values(z as Record<string, string[]>)) { const i = l.indexOf(id); if (i >= 0) l.splice(i, 1); } s.zones.battlefield.push(id); o.zone = 'battlefield'; }
  o.attachedTo = find(s, onto, 'battlefield', ontoOwner);
};

describe('blink for value', () => {
  it("Ephemerate's rebound is not cast when Flametongue Kavu would have to burn itself", () => {
    const s = botTurn({ battlefield: ['Serra Angel'] }, { hand: ['Ephemerate'], battlefield: ['Flametongue Kavu', ...P] }, '');
    expect(has(s, /Flametongue Kavu(?:'s triggered ability on the stack| triggers) targeting Serra Angel/)).toBe(true);
    expect(has(s, /Flametongue Kavu(?:'s triggered ability on the stack| triggers) targeting Flametongue Kavu/)).toBe(false);
    expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]?.name === 'Flametongue Kavu')).toBe(true);
  });
  it('Restoration Angel with no opposing creature blinks Grizzly Bears, not Flametongue Kavu', () => {
    const s = botTurn({ battlefield: ['Island'] }, { hand: ['Restoration Angel'], battlefield: ['Flametongue Kavu', 'Grizzly Bears', ...P] }, '');
    expect(has(s, /Flametongue Kavu(?:'s triggered ability on the stack| triggers) targeting Flametongue Kavu/)).toBe(false);
    expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]?.name === 'Flametongue Kavu')).toBe(true);
  });
  it("Flicker of Fate resets the opponent's Grizzly Bears with four +1/+1 counters", () => {
    const s = botTurn({ battlefield: ['Grizzly Bears'] }, { hand: ['Flicker of Fate'], battlefield: ['Hill Giant', ...P] }, '', ctr('Grizzly Bears', 'p1', '+1/+1', 4));
    expect(has(s, /Bob casts Flicker of Fate targeting Grizzly Bears/)).toBe(true);
  });
  it("Flicker of Fate strips the opponent's Ethereal Armor off its Grizzly Bears", () => {
    const s = botTurn({ battlefield: ['Grizzly Bears', 'Ethereal Armor', 'Forest'] }, { hand: ['Flicker of Fate'], battlefield: ['Hill Giant', ...P] }, '', aura('Ethereal Armor', 'p1', 'Grizzly Bears', 'p1'));
    expect(has(s, /Bob casts Flicker of Fate targeting Grizzly Bears/)).toBe(true);
    expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]?.name === 'Ethereal Armor')).toBe(false);
  });
  it("Flicker of Fate is not cast on the opponent's Serra Angel under the bot's own Pacifism", () => {
    const s = botTurn({ battlefield: ['Serra Angel'] }, { hand: ['Flicker of Fate'], battlefield: ['Pacifism', 'Hill Giant', ...P] }, '', aura('Pacifism', 'p2', 'Serra Angel', 'p1'));
    expect(has(s, /casts Flicker of Fate targeting Serra Angel/)).toBe(false);
  });
  it('Soulherder blinks Mulldrifter at its end step', () => {
    const s = botTurn({ battlefield: ['Island'] }, { battlefield: ['Soulherder', 'Mulldrifter', 'Grizzly Bears', ...P] }, '');
    expect(has(s, /Soulherder(?:'s triggered ability on the stack| triggers) targeting Mulldrifter/)).toBe(true);
    expect(has(s, /Bob draws two cards/)).toBe(true);
  });
  it('Brago blinks Mulldrifter after combat damage', () => {
    const s = botTurn({ battlefield: ['Island'] }, { battlefield: ['Brago, King Eternal', 'Mulldrifter', 'Grizzly Bears', ...P] }, '');
    expect(has(s, /Brago, King Eternal(?:'s triggered ability on the stack| triggers) targeting Mulldrifter/)).toBe(true);
    expect(has(s, /Bob draws two cards/)).toBe(true);
  });
});
