/**
 * The computer assembles and runs its own two-card loops (ai combos.ts): its tutors find the missing piece, and it runs the Heliod, Sun-Crowned +
 * Walking Ballista loop (lifelink for the Ballista, then one point of damage at a
 * time, each gain putting the counter back), Kiki-Jiki with Zealous Conscripts, and Thopter Foundry with Sword of the Meek. Before, Enlightened Tutor
 * took a second Heliod, Heliod's "{1}{W}: lifelink" was never used, each Conscripts copy stole a creature for the turn, and the Foundry was never used.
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
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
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
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function run(s: S, until: (s: S) => boolean): S {
  for (let i = 0; i < 3000 && !s.result && !until(s); i++) {
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); continue; }
    const k = s.pending.kind;
    s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
/** Bob (the computer) with these permanents, hand and library (a land on top for his first draw), from Alice's turn 1; Alice has only lands. */
const bob = (battlefield: unknown[], hand: string[], library: string[], p1: unknown[] = lands(3, 'Island')): S =>
  sc({ p1: { battlefield: p1, library: lands(10, 'Island') }, p2: { battlefield, hand, library } } as never);
const found = (s: GameState): string[] => s.log.map((e) => /^Bob searches their library and finds (.+), revealing it\.$/.exec(e.text)?.[1]).filter((x): x is string => !!x);
/** The counter loop's passes a turn (combos.ts LOOP_PASSES). */
const LOOP_BOUND = 100;
const lines = (s: GameState, re: RegExp): number => s.log.filter((e) => re.test(e.text)).length;

describe('the computer finds the missing piece of its loop', () => {
  it('Imperial Recruiter with Kiki-Jiki, Mirror Breaker in play finds Pestermite, not a bigger creature', () => {
    const s = run(bob(['Kiki-Jiki, Mirror Breaker', ...lands(3, 'Mountain'), ...lands(3, 'Island')], ['Imperial Recruiter'],
      ['Island', 'Imperial Recruiter', 'Pia and Kiran Nalaar', 'Pestermite', 'Goblin Rabblemaster', 'Laelia, the Blade Reforged']), (x) => found(x).length > 0);
    expect(found(s)).toEqual(['Pestermite']);
  });

  it('Enlightened Tutor with Heliod, Sun-Crowned in play finds Walking Ballista, not a second Heliod', () => {
    const s = run(bob(['Heliod, Sun-Crowned', ...lands(3, 'Plains')], ['Enlightened Tutor'],
      ['Plains', 'Heliod, Sun-Crowned', 'Sword of the Meek', 'Walking Ballista']), (x) => found(x).length > 0);
    expect(found(s)).toEqual(['Walking Ballista']);
  });

  it('with no piece in play or in hand, the tutor picks as before (no loop to finish)', () => {
    const s = run(bob(lands(6, 'Mountain'), ['Imperial Recruiter'], ['Mountain', 'Grizzly Bears', 'Pestermite']), (x) => found(x).length > 0);
    expect(found(s)).toHaveLength(1);
  });
});

describe('the computer completes and runs its loop at once', () => {
  it('Kiki-Jiki, Mirror Breaker in play and Pestermite in hand: Pestermite is cast before combat and the loop wins that turn', () => {
    const s = run(bob(['Kiki-Jiki, Mirror Breaker', ...lands(2, 'Mountain'), ...lands(2, 'Island')], ['Pestermite'], lands(6, 'Island')), (x) => x.turn.number > 2);
    expect(lines(s, /^Bob casts Pestermite\.$/)).toBe(1);
    expect(lines(s, /^Kiki-Jiki, Mirror Breaker becomes untapped\.$/)).toBeGreaterThanOrEqual(10);
    expect(s.result?.winner).toBe('p2');
    expect(s.turn.number).toBe(2);
  });

  it('Kiki-Jiki, Mirror Breaker with Zealous Conscripts: each copy takes and untaps Kiki-Jiki, not Alice\'s Serra Angel, and the loop wins that turn', () => {
    const s = run(bob(['Kiki-Jiki, Mirror Breaker', 'Zealous Conscripts', ...lands(3, 'Mountain')], [], lands(6, 'Mountain'), ['Serra Angel', ...lands(3, 'Island')]),
      (x) => x.turn.number > 2);
    expect(lines(s, /^Kiki-Jiki, Mirror Breaker becomes untapped\.$/)).toBeGreaterThanOrEqual(10);
    expect(s.result?.winner).toBe('p2');
    expect(s.turn.number).toBe(2);
  });

  it('Heliod, Sun-Crowned and Walking Ballista with two counters: lifelink, then one damage at a time until Alice is dead', () => {
    const s = run(bob(['Heliod, Sun-Crowned', { name: 'Walking Ballista', counters: { '+1/+1': 2 } }, ...lands(2, 'Plains')], [], lands(5, 'Plains')),
      (x) => x.turn.number > 2);
    expect(lines(s, /^Bob activates Heliod, Sun-Crowned targeting Walking Ballista/)).toBe(1);
    expect(lines(s, /^Bob activates Walking Ballista targeting Alice/)).toBe(20);
    expect(s.result?.winner).toBe('p2');
    expect(s.turn.number).toBeLessThanOrEqual(2);
  });

  it('a Walking Ballista with one counter is not given lifelink to start the loop (it would die as a 0/0 before Heliod puts the counter back)', () => {
    const s = run(bob(['Heliod, Sun-Crowned', { name: 'Walking Ballista', counters: { '+1/+1': 1 } }, ...lands(2, 'Plains')], [], lands(5, 'Plains')),
      (x) => x.turn.number > 2);
    expect(lines(s, /^Bob activates Heliod, Sun-Crowned targeting Walking Ballista/)).toBe(0);
  });

  it('against an opponent who can\'t lose (Platinum Angel), the counter loop stops after a bounded number of passes', () => {
    const s = run(bob(['Heliod, Sun-Crowned', { name: 'Walking Ballista', counters: { '+1/+1': 2 } }, ...lands(2, 'Plains')], [], lands(5, 'Plains'),
      ['Platinum Angel', ...lands(3, 'Island')]), (x) => x.turn.number > 2);
    expect(s.result).toBeFalsy();
    expect(s.turn.number).toBe(3);
    expect(lines(s, /^Bob activates Walking Ballista/)).toBeGreaterThanOrEqual(50);
    expect(lines(s, /^Bob activates Walking Ballista/)).toBeLessThanOrEqual(LOOP_BOUND + 2);
  });
});

describe('the computer uses Thopter Foundry with Sword of the Meek', () => {
  it('at Alice\'s end step it spends its spare mana on Thopters, sacrificing the Sword (which comes back), never the Foundry', () => {
    const s = run(bob(['Thopter Foundry', 'Sword of the Meek', ...lands(4, 'Island')], [], lands(5, 'Island')), (x) => x.turn.number > 1);
    expect(lines(s, /^Bob sacrifices Sword of the Meek \(cost of Thopter Foundry's ability\)\.$/)).toBe(4);
    expect(lines(s, /^Bob sacrifices Thopter Foundry/)).toBe(0);
    expect(lines(s, /^Sword of the Meek is put onto the battlefield from Bob's graveyard\.$/)).toBe(4);
    expect(s.objects ? Object.values(s.objects).filter((o) => o.zone === 'battlefield' && o.kind === 'token').length : 0).toBe(4);
  });

  it('on its own turn it keeps its mana (none spent on Thopters in its main phases); the Thopters come at Alice\'s end step', () => {
    const s = run(bob(['Thopter Foundry', 'Sword of the Meek', ...lands(4, 'Island')], [], lands(5, 'Island')), (x) => x.turn.number > 2);
    const own = s.log.slice(s.log.findIndex((e) => /^Turn 2/.test(e.text)), s.log.findIndex((e) => /^Turn 3/.test(e.text)));
    expect(own.length).toBeGreaterThan(0);
    expect(own.filter((e) => /^Bob activates Thopter Foundry/.test(e.text))).toHaveLength(0);
  });
});

describe('when its combo piece is exiled', () => {
  it('Path to Exile on its Pestermite: it takes the basic land it may search for (the word "Exile" in the spell\'s name made the search look harmful)', () => {
    let s = sc({ p1: { battlefield: lands(1, 'Plains'), hand: ['Path to Exile'], library: lands(5, 'Plains') },
      p2: { battlefield: ['Pestermite', ...lands(2, 'Island')], library: ['Island', 'Mountain', 'Island'] } } as never);
    const of = (name: string): string => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)!.id;
    const pest = of('Pestermite');
    s = step(s, { type: 'cast', player: 'p1', card: of('Path to Exile') });
    while (s.pending.player === 'p1' && s.pending.kind !== 'priority') s = ans(s, s.pending.kind === 'chooseTargets' ? { kind: 'chooseTargets', targets: [{ kind: 'object', id: pest }] } : { kind: 'payCost', auto: true });
    s = run(s, (x) => x.log.some((e) => /^Path to Exile resolves|finds/.test(e.text)));
    expect(s.log.map((e) => e.text).filter((t) => /^Bob searches their library/.test(t))).toEqual(['Bob searches their library and finds a card.']);
    expect(lines(s, /^(Island|Mountain|Plains) is put onto the battlefield tapped\.$/)).toBe(1);
  });
});
