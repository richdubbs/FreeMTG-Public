/**
 * The computer playing a reanimator deck (10-66, found in browser games against it):
 *  - an opponent's Rest in Peace exiles whatever would go to its graveyard (CR 614.1a): Entomb is not cast into it, and Faithless Looting keeps the big
 *    creature and lets the dead reanimation spell go instead (CR 701.9a);
 *  - Faithless Looting keeps Reanimate and Entomb together (the plan) and lets a spare artifact and land go; after a mulligan the card put on the bottom
 *    (CR 103.5) is not Entomb either;
 *  - Animate Dead waits while the only creature card to bring back is small and a card that fills its graveyard can be cast first (Faithless Looting),
 *    then brings back what that found;
 *  - a creature Animate Dead brought back is not read as one an enemy Aura holds down (its -1/-0): Lightning Greaves goes on Archon of Cruelty.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';
import { makeCtx } from '../src/context';
import { cardsToShed } from '../src/hand';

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
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const names = (s: GameState, z: 'hand' | 'graveyard', p = 'p2'): string[] => s.zones[z][p]!.map((id) => s.defs[s.objects[id]!.defId]!.name);
const show = (s: S): string => logs(s).slice(-30).join('\n');
const did = (s: S, re: RegExp): boolean => logs(s).some((t) => re.test(t));
const LIB = [...L(10, 'Swamp'), ...L(10, 'Grizzly Bears')];
/** The scenario with Bob's library cut to `lib` cards (the scenario adds 20 Plains), run to `until` or the end of turn 2. */
function go(opts: NonNullable<Opts>, lib?: number, until?: (s: S) => boolean): S {
  const s = sc(opts);
  if (lib !== undefined) {
    for (const id of s.zones.library['p2']!.slice(lib)) delete s.objects[id];
    s.zones.library['p2'] = s.zones.library['p2']!.slice(0, lib);
  }
  return run(s, 2, until);
}
const drawStep = (t: S): boolean => t.turn.number === 2 && t.turn.step === 'main1';

const LIB2 = [...L(5, 'Swamp'), 'Griselbrand', ...L(5, 'Swamp'), 'Archon of Cruelty', ...L(10, 'Swamp')];

describe('ai-reanimator-10-66', () => {
  it('Alice has Rest in Peace: Entomb is not cast (the card would be exiled)', () => {
    const s = go({ p1: { battlefield: ['Rest in Peace'] }, p2: { hand: ['Entomb', 'Reanimate', 'Swamp'], battlefield: ['Swamp', 'Swamp'], library: LIB2 } });
    expect(did(s, /casts Entomb/), show(s)).toBe(false);
  });
  it('without Rest in Peace: Entomb then Reanimate on Griselbrand', () => {
    const s = go({ p2: { hand: ['Entomb', 'Reanimate', 'Swamp'], battlefield: ['Swamp', 'Swamp'], library: LIB2 } });
    expect(did(s, /casts Reanimate targeting Griselbrand/), show(s)).toBe(true);
  });
  it('Alice has Rest in Peace: Faithless Looting keeps Griselbrand and discards the dead Reanimate', () => {
    const s = go({ p1: { battlefield: ['Rest in Peace'] }, p2: { hand: ['Faithless Looting', 'Griselbrand', 'Reanimate', 'Swamp', 'Lightning Greaves'], battlefield: ['Mountain', 'Swamp'], library: LIB2 } });
    expect(did(s, /Bob discards [^.]*Reanimate/), show(s)).toBe(true);
    expect(did(s, /Bob discards [^.]*Griselbrand/), show(s)).toBe(false);
  });
  it('Faithless Looting on one land keeps Reanimate and Entomb together', () => {
    const s = go({ p2: { hand: ['Faithless Looting', 'Reanimate', 'Entomb', 'Lightning Greaves', 'Swamp'], battlefield: ['Mountain'], library: LIB2 } });
    expect(did(s, /casts Faithless Looting/), show(s)).toBe(true);
    expect(did(s, /Bob discards [^.]*(Reanimate|Entomb)/), show(s)).toBe(false);
  });
  it('Animate Dead with only Alice\'s Elite Vanguard to bring back and Faithless Looting in hand: loots first', () => {
    const s = go({ p1: { graveyard: ['Elite Vanguard'] }, p2: { hand: ['Faithless Looting', 'Animate Dead', 'Swamp'], battlefield: ['Mountain', 'Swamp', 'Swamp'], library: LIB2 } });
    const loot = logs(s).findIndex((t) => /casts Faithless Looting/.test(t));
    const anim = logs(s).findIndex((t) => /casts Animate Dead/.test(t));
    expect(loot, show(s)).toBeGreaterThanOrEqual(0);
    expect(anim < 0 || anim > loot, show(s)).toBe(true);
  });
  it('... and when the loot finds Griselbrand, Animate Dead brings Griselbrand back, not the 2/1', () => {
    const s = go({ p1: { graveyard: ['Elite Vanguard'] }, p2: { hand: ['Faithless Looting', 'Animate Dead', 'Swamp'], battlefield: ['Mountain', 'Swamp', 'Swamp'], library: ['Griselbrand', ...LIB2] } });
    expect(did(s, /Bob discards [^.]*Griselbrand/), show(s)).toBe(true);
    expect(did(s, /casts Animate Dead targeting Griselbrand/), show(s)).toBe(true);
  });
  it('Animate Dead with nothing else to cast: still brings back the Elite Vanguard', () => {
    const s = go({ p1: { graveyard: ['Elite Vanguard'] }, p2: { hand: ['Animate Dead', 'Swamp'], battlefield: ['Swamp', 'Swamp'], library: LIB2 } });
    expect(did(s, /casts Animate Dead targeting Elite Vanguard/), show(s)).toBe(true);
  });
  it('Animate Dead on Archon of Cruelty, then Lightning Greaves: equipped to the Archon', () => {
    let s = sc({ p1: { battlefield: ['Vampire Nighthawk', 'Elite Vanguard'] }, p2: { hand: ['Animate Dead', 'Lightning Greaves'], graveyard: ['Archon of Cruelty'], battlefield: [...L(3, 'Swamp'), ...L(3, 'Mountain')], library: LIB2 } });
    // Alice answers the Archon's trigger with the computer's own choices; otherwise she passes and does not block
    for (let i = 0; i < 1500 && !s.result && s.turn.number <= 2; i++) {
      const k = s.pending.kind;
      if (s.pending.player === 'p2') s = bot1(s);
      else if (k === 'declareBlockers') s = ans(s, { kind: k, blocks: [] });
      else if (k === 'priority') s = pass1(s);
      else { const v = viewFor(s, 'p1'); s = step(s, chooseAction(v, v.pending!, 'seed')); }
    }
    expect(did(s, /activates Lightning Greaves targeting Archon of Cruelty/), show(s)).toBe(true);
  });
  it('after a mulligan to six, the card put on the bottom is not Entomb (kept beside Reanimate)', () => {
    const s = sc({ p2: { hand: ['Bloodstained Mire', 'Lightning Greaves', 'Entomb', 'Faithless Looting', 'Faithless Looting', 'Reanimate', 'Faithless Looting'], library: LIB2 } });
    const v = viewFor(s, 'p2');
    const ctx = makeCtx(v, { kind: 'priority', player: 'p2', id: 'x' } as never, 'seed');
    const bottom = cardsToShed(ctx, s.zones.hand['p2']!, 1).map((id) => s.defs[s.objects[id]!.defId]!.name);
    expect(bottom).not.toContain('Entomb');
    expect(bottom).not.toContain('Reanimate');
  });
});
