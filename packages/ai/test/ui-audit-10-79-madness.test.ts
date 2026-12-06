/**
 * The computer's madness and discard deck (CR 702.35a madness, 702.34a flashback, 701.9a discard): an optional "you may discard a card. If you do, draw
 * a card" (Keldon Raider, Haggle) is taken when a card in hand loses little by being discarded, such as a madness card whose madness cost it can pay;
 * a "Discard a card: ..." ability (Wild Mongrel, Anje Falkenrath, Merchant of the Vale) is used to cast a madness card for its madness cost; two cards
 * discarded together count the mana for madness once (the second madness card is not thrown away when only one madness cost can be paid); its own
 * discards count what its "whenever you discard" permanents give back (Archfiend of Ifnir, Bone Miser).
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
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
/** Until turn 2 ends: Alice passes, attacks and blocks with nothing; the computer (Bob) decides everything. */
function run(s: S): S {
  for (let i = 0; i < 3000 && !s.result && s.turn.number <= 2; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); continue; }
    if (k === 'declareBlockers') s = ans(s, { kind: k, blocks: [] });
    else if (k === 'declareAttackers') s = ans(s, { kind: k, attacks: [] });
    else s = step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const names = (s: GameState, zone: 'battlefield' | 'hand' | 'graveyard', p = 'p2'): string[] => {
  const ids = zone === 'battlefield' ? s.zones.battlefield.filter((id) => s.objects[id]!.controller === p) : s.zones[zone][p]!;
  return ids.map((id) => s.defs[s.objects[id]!.defId]!.name);
};
const logText = (s: GameState): string => s.log.map((e) => e.text).join('\n');

describe('10-79: the computer rummages away a card that is good to discard', () => {
  it('Keldon Raider with Basking Rootwalla in hand (madness {0}) and no green mana: discards it, casts it for madness, draws', () => {
    let s = sc({ p2: { battlefield: lands(6, 'Mountain'), hand: ['Keldon Raider', 'Basking Rootwalla'] } });
    s = run(s);
    expect(names(s, 'battlefield')).toContain('Keldon Raider');
    expect(logText(s)).toMatch(/Bob chooses to: discard a card \(Keldon Raider\)/);
    expect(names(s, 'battlefield')).toContain('Basking Rootwalla');
  });
  it('Keldon Raider with only Lightning Bolt in hand: keeps the Bolt (unchanged)', () => {
    let s = sc({ p2: { battlefield: lands(6, 'Mountain'), hand: ['Keldon Raider', 'Lightning Bolt'] } });
    s = run(s);
    expect(names(s, 'battlefield')).toContain('Keldon Raider');
    expect(logText(s)).toMatch(/Bob chooses not to: discard a card \(Keldon Raider\)/);
  });
});

const discardsOf = (s: GameState): number => s.log.filter((e) => /^Bob discards /.test(e.text)).length;

describe('10-79: the computer uses its discard outlets for madness', () => {
  it('Wild Mongrel with Arrogant Wurm in hand and three Forests (short of {3}{G}{G}): discards it and casts it for madness {2}{G}', () => {
    let s = sc({ p2: { battlefield: ['Wild Mongrel', ...lands(3, 'Forest')], hand: ['Arrogant Wurm'] } });
    s = run(s);
    expect(logText(s)).toMatch(/Bob discards Arrogant Wurm \(cost of Wild Mongrel's ability\)/);
    expect(names(s, 'battlefield')).toContain('Arrogant Wurm');
  });
  it('Anje Falkenrath with Bloodhall Priest in hand and four lands: discards it to Anje, casts it for {1}{B}{R} and draws', () => {
    let s = sc({ p2: { battlefield: ['Anje Falkenrath', ...lands(2, 'Mountain'), ...lands(2, 'Swamp')], hand: ['Bloodhall Priest'] } });
    s = run(s);
    expect(logText(s)).toMatch(/Bob discards Bloodhall Priest \(cost of Anje Falkenrath's ability\)/);
    expect(names(s, 'battlefield')).toContain('Bloodhall Priest');
    expect(logText(s)).not.toMatch(/Bob casts Bloodhall Priest\.\n/);
  });
  it('Merchant of the Vale with Fiery Temper in hand, four Mountains, Alice has Grizzly Bears: pays {2}{R}, discards Temper, casts it for {R}', () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears'] }, p2: { battlefield: ['Merchant of the Vale // Haggle', ...lands(4, 'Mountain')], hand: ['Fiery Temper'] } });
    s = run(s);
    expect(logText(s)).toMatch(/Bob discards Fiery Temper \(cost of Merchant of the Vale's ability\)/);
    expect(names(s, 'battlefield', 'p1')).not.toContain('Grizzly Bears');
  });
  it('Wild Mongrel with only Grizzly Bears in hand: nothing is discarded (unchanged)', () => {
    let s = sc({ p2: { battlefield: ['Wild Mongrel', ...lands(3, 'Forest')], hand: ['Grizzly Bears'] } });
    s = run(s);
    expect(discardsOf(s)).toBe(0);
    expect(names(s, 'battlefield')).toContain('Grizzly Bears');
  });
});

describe('10-79: madness cards discarded together share the mana', () => {
  it('Mind Rot with one Swamp untapped and Alms of the Vein, Big Game Hunter (madness {B} each), Grizzly Bears with no green: one madness card and the Bears go', () => {
    let s = sc({ p1: { hand: ['Mind Rot'], battlefield: lands(3, 'Swamp') }, p2: { hand: ['Alms of the Vein', 'Big Game Hunter', 'Grizzly Bears'], battlefield: ['Swamp', 'Mountain'] } });
    s = step(s, { type: 'cast', player: 'p1', card: find(s, 'Mind Rot', 'hand', 'p1') });
    while (s.pending.player === 'p1' && s.pending.kind === 'payCost') s = ans(s, { kind: 'payCost', auto: true });
    for (let i = 0; i < 200 && !s.result && s.turn.number === 1 && s.log.every((e) => !/^Bob discards /.test(e.text)); i++) {
      if (s.pending.player === 'p2' || s.pending.kind !== 'priority') { const v = viewFor(s, s.pending.player); s = step(s, chooseAction(v, v.pending!, 'seed')); } else s = step(s, { type: 'pass', player: 'p1' });
    }
    const line = s.log.map((e) => e.text).find((t) => /^Bob discards /.test(t)) ?? '';
    expect(line).toMatch(/Grizzly Bears/);
    expect(line).toMatch(/Alms of the Vein|Big Game Hunter/);
  });
});

describe('10-79: discards that set off the computer\'s own payoff', () => {
  const hand = ['Faithless Looting', 'Street Wraith', 'Bone Miser', 'Big Game Hunter'];
  const opp = { battlefield: ['Loxodon Smiter', 'Savannah Lions', 'Savannah Lions'] };
  it('Archfiend of Ifnir out, Alice has Loxodon Smiter and two Savannah Lions: casts Faithless Looting, the discards kill both Lions', () => {
    let s = sc({ p1: opp, p2: { battlefield: ['Archfiend of Ifnir', ...lands(3, 'Swamp'), ...lands(3, 'Mountain')], hand, library: lands(6, 'Swamp') } });
    s = run(s);
    expect(logText(s)).toMatch(/Bob casts Faithless Looting/);
    expect(names(s, 'battlefield', 'p1')).not.toContain('Savannah Lions');
  });
  it('the same hand with no discard payoff out: Faithless Looting stays in hand (unchanged)', () => {
    // without Bone Miser: with it in hand the bot casts it after combat and then loots into its mana (Big Game Hunter on the Smiter)
    let s = sc({ p1: opp, p2: { battlefield: ['Hill Giant', ...lands(3, 'Swamp'), ...lands(3, 'Mountain')], hand: hand.filter((c) => c !== 'Bone Miser'), library: lands(6, 'Swamp') } });
    s = run(s);
    expect(logText(s)).not.toMatch(/Bob casts Faithless Looting/);
  });
});

describe('10-79: a discard outlet with a discard payoff out', () => {
  it('Anje Falkenrath and Archfiend of Ifnir out, Alice has two Savannah Lions, no madness card in hand: Anje rummages and the Lions die', () => {
    let s = sc({ p1: { battlefield: ['Savannah Lions', 'Savannah Lions'] }, p2: { battlefield: ['Anje Falkenrath', 'Archfiend of Ifnir', ...lands(2, 'Swamp'), ...lands(2, 'Mountain')], hand: ['Hill Giant', 'Swamp'] } });
    s = run(s);
    expect(logText(s)).toMatch(/Bob activates Anje Falkenrath/);
    expect(names(s, 'battlefield', 'p1')).not.toContain('Savannah Lions');
  });
  it('Anje Falkenrath alone with the same hand: no rummage for nothing (unchanged)', () => {
    let s = sc({ p1: { battlefield: ['Savannah Lions', 'Savannah Lions'] }, p2: { battlefield: ['Anje Falkenrath', ...lands(2, 'Swamp'), ...lands(2, 'Mountain')], hand: ['Hill Giant', 'Swamp'] } });
    s = run(s);
    expect(logText(s)).not.toMatch(/Bob activates Anje Falkenrath/);
  });
});
