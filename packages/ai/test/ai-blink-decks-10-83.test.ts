/**
 * The computer's blink deck in whole games (report 10-83): Flickerwisp's own "enters" trigger, which exiles an opponent's token for good (CR 111.7),
 * counts as what blinking Flickerwisp is worth, so a blink of Flickerwisp is not turned down as worthless:
 *  - Conjurer's Closet at the bot's end step blinks Flickerwisp, which removes the opponent's token;
 *  - Ephemerate is cast on Flickerwisp to remove the opponent's token;
 *  - Charming Prince at 1 life, with the opponent's board lethal on the crack-back, gains 3 life instead of blinking Mulldrifter for two cards;
 *  - Flickerwisp's trigger in the bot's own end step takes the opponent's land until the opponent's end step (CR 603.7a), not the bot's own permanent.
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

describe('blink deck in whole games', () => {
  it("Conjurer's Closet blinks Flickerwisp at the end step and Flickerwisp exiles the opponent's token", () => {
    const s = botTurn({ battlefield: ['Grizzly Bears', 'Forest'] }, { battlefield: ["Conjurer's Closet", 'Flickerwisp', ...P] }, '', tok('Grizzly Bears', 'p1'));
    expect(has(s, /Conjurer's Closet(?:'s triggered ability on the stack| triggers) targeting Flickerwisp/)).toBe(true);
    expect(has(s, /Flickerwisp(?:'s triggered ability on the stack| triggers) targeting Grizzly Bears/)).toBe(true);
    expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]?.name === 'Grizzly Bears')).toBe(false);
  });
  it('Ephemerate is cast on Flickerwisp to exile the opponent\'s token', () => {
    const s = botTurn({ battlefield: ['Grizzly Bears', 'Forest'] }, { hand: ['Ephemerate'], battlefield: ['Flickerwisp', ...P] }, '', tok('Grizzly Bears', 'p1'));
    expect(has(s, /casts Ephemerate targeting Flickerwisp/)).toBe(true);
    expect(s.zones.battlefield.some((id) => s.defs[s.objects[id]!.defId]?.name === 'Grizzly Bears')).toBe(false);
  });
  it("Flickerwisp blinked at the bot's end step holds the opponent's land through their turn, not the bot's own Closet", () => {
    const s = botTurn({ battlefield: ['Forest'] }, { battlefield: ["Conjurer's Closet", 'Flickerwisp', ...P] }, '');
    expect(has(s, /Flickerwisp(?:'s triggered ability on the stack| triggers) targeting Conjurer's Closet/)).toBe(false);
    expect(has(s, /Flickerwisp(?:'s triggered ability on the stack| triggers) targeting Forest/)).toBe(true);
  });
  it('Charming Prince at 1 life gains 3 life when the crack-back would kill it, not blink Mulldrifter', () => {
    const s = botTurn({ battlefield: ['Elite Vanguard', 'Elite Vanguard', 'Grizzly Bears', 'Savannah Lions', 'Forest'] }, { hand: ['Charming Prince'], battlefield: ['Mulldrifter', 'Restoration Angel', ...P] }, '',
      (t) => { t.players.find((p) => p.id === 'p2')!.life = 1; });
    expect(has(s, /Charming Prince(?:'s triggered ability on the stack| triggers) \(mode: You gain 3 life\)/)).toBe(true);
  });
  it('Charming Prince with the crack-back no danger blinks Mulldrifter for two cards', () => {
    const s = botTurn({ battlefield: ['Grizzly Bears', 'Forest'] }, { hand: ['Charming Prince'], battlefield: ['Mulldrifter', 'Restoration Angel', ...P] }, '');
    expect(has(s, /Charming Prince(?:'s triggered ability on the stack| triggers) \(mode: Exile another target creature/)).toBe(true);
  });
});
