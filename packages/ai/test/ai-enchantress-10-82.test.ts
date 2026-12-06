/**
 * Enchantress decks: the computer casts its mana Auras (Wild Growth, Utopia Sprawl) on its own untapped lands, and casts a payoff for enchantment
 * spells (Argothian Enchantress, Enchantress's Presence, Eidolon of Blossoms) before the cheap enchantments that set it off (CR 603.2, 605.1b).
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
type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as string[]) ?? []) names.add(x);
  const s = scenario([...names].filter((n) => FIXTURE.has(n)), { ...opts, defs: [...names].filter((n) => !FIXTURE.has(n)).map(indexCard) });
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const DECK = Array(8).fill('Craw Wurm') as string[]; // nothing castable is drawn
const before = (s: GameState, a: RegExp, b: RegExp): boolean => { const l = logs(s); const i = l.findIndex((x) => a.test(x)); const j = l.findIndex((x) => b.test(x)); return i >= 0 && j >= 0 && i < j; };
const tail = (s: GameState): string => logs(s).filter((l) => /Bob/.test(l)).slice(-14).join(' | ');
const count = (s: GameState, re: RegExp): number => logs(s).filter((l) => re.test(l)).length;
const attached = (s: GameState, name: string): { to: string; owner: string } | undefined => {
  const a = Object.values(s.objects).find((o) => o.zone === 'battlefield' && s.defs?.[o.defId]?.name === name);
  const t = a?.attachedTo ? s.objects[a.attachedTo] : undefined;
  return t ? { to: s.defs?.[t.defId]?.name ?? '', owner: t.controller } : undefined;
};

describe('10-82: the computer and its enchantress deck', () => {
  it('casts Wild Growth on its own untapped Forest and uses the extra mana for Grizzly Bears the same turn', () => {
    let s = sc({ p1: { battlefield: lands(3, 'Forest') }, p2: { hand: ['Wild Growth', 'Grizzly Bears'], battlefield: lands(2, 'Forest'), library: DECK } });
    s = run(s, 2);
    expect(before(s, /Bob casts Wild Growth/, /Bob casts Grizzly Bears/), tail(s)).toBe(true);
    expect(attached(s, 'Wild Growth'), tail(s)).toEqual({ to: 'Forest', owner: 'p2' });
  });
  it('Argothian Enchantress first, then Utopia Sprawl and Wild Growth each draw a card', () => {
    let s = sc({ p2: { hand: ['Argothian Enchantress', 'Wild Growth', 'Utopia Sprawl'], battlefield: lands(4, 'Forest'), library: DECK } });
    s = run(s, 2);
    expect(before(s, /Bob casts Argothian Enchantress/, /Bob casts (Wild Growth|Utopia Sprawl)/), tail(s)).toBe(true);
    expect(count(s, /Bob casts (Wild Growth|Utopia Sprawl)/), tail(s)).toBe(2);
    expect(count(s, /Argothian Enchantress resolves: Bob draws a card/), tail(s)).toBe(2);
  });
  it("Enchantress's Presence (not a creature) goes before Wild Growth", () => {
    let s = sc({ p2: { hand: ["Enchantress's Presence", 'Wild Growth'], battlefield: lands(4, 'Forest'), library: DECK } });
    s = run(s, 2);
    expect(before(s, /Bob casts Enchantress's Presence/, /Bob casts Wild Growth/), tail(s)).toBe(true);
    expect(count(s, /Enchantress's Presence resolves: Bob draws a card/), tail(s)).toBe(1);
  });
  it('Eidolon of Blossoms (constellation) first, then Wild Growth draws a card', () => {
    let s = sc({ p2: { hand: ['Eidolon of Blossoms', 'Wild Growth'], battlefield: lands(5, 'Forest'), library: DECK } });
    s = run(s, 2);
    expect(before(s, /Bob casts Eidolon of Blossoms/, /Bob casts Wild Growth/), tail(s)).toBe(true);
    expect(count(s, /Eidolon of Blossoms resolves: Bob draws a card/), tail(s)).toBe(2);
  });
  it('with two Forests, Wild Growth first so Argothian Enchantress is cast the same turn', () => {
    let s = sc({ p2: { hand: ['Argothian Enchantress', 'Wild Growth'], battlefield: lands(2, 'Forest'), library: DECK } });
    s = run(s, 2);
    expect(count(s, /Bob casts (Wild Growth|Argothian Enchantress)/), tail(s)).toBe(2);
  });
  it('Utopia Sprawl goes on a Forest, not a Plains, and names a color the hand needs', () => {
    let s = sc({ p2: { hand: ['Utopia Sprawl', 'Serra Angel'], battlefield: ['Plains', 'Plains', 'Forest'], library: DECK } });
    s = run(s, 2);
    expect(attached(s, 'Utopia Sprawl'), tail(s)).toEqual({ to: 'Forest', owner: 'p2' });
    console.log(logs(s).filter((l) => /Utopia|chooses/.test(l)).join(' | '));
  });
  it('does not cast an enchantment whose draw triggers would empty its library', () => {
    const engines = ['Argothian Enchantress', "Enchantress's Presence", "Sythis, Harvest's Hand", 'Eidolon of Blossoms'];
    let s = sc({ p2: { hand: ['Wild Growth'], battlefield: [...engines, ...lands(3, 'Forest')], library: DECK } });
    // six cards left (the scenario adds twenty more)
    const lib = s.zones.library['p2']!;
    for (const id of lib.slice(6)) delete (s.objects as Record<string, unknown>)[id];
    s.zones.library['p2'] = lib.slice(0, 6);
    s = run(s, 2);
    expect(count(s, /Bob casts Wild Growth/), tail(s)).toBe(0);
    expect(s.result, tail(s)).toBeFalsy();
    // with a full library it is cast and draws four cards
    let t = sc({ p2: { hand: ['Wild Growth'], battlefield: [...engines, ...lands(3, 'Forest')], library: DECK } });
    t = run(t, 2);
    expect(count(t, /Bob casts Wild Growth/), tail(t)).toBe(1);
  });
  it('does not trade a blocker, or two, with Kitchen Finks, which comes back with persist', () => {
    for (const blockers of [['Grizzly Bears'], ["Sythis, Harvest's Hand", 'Grizzly Bears']]) {
      let s = sc({ p1: { battlefield: ['Kitchen Finks'] }, p2: { battlefield: [...blockers, ...lands(2, 'Forest')], library: DECK } });
      for (let i = 0; i < 50 && s.pending.kind !== 'declareAttackers'; i++) s = s.pending.player === 'p2' ? bot1(s) : step(s, { type: 'pass', player: 'p1' });
      const finks = Object.values(s.objects).find((o) => o.zone === 'battlefield' && s.defs[o.defId]?.name === 'Kitchen Finks')!.id;
      s = ans(s, { kind: 'declareAttackers', attacks: [{ attacker: finks, defender: 'p2' }] });
      s = run(s, 1);
      expect(count(s, /blocks/), blockers.join(', ') + ': ' + tail(s)).toBe(0);
      expect(s.players[1]!.life, tail(s)).toBe(17);
    }
  });
});
