/**
 * The computer with several planeswalkers and the cards that let it activate a planeswalker's loyalty abilities twice in a turn (Oath of Teferi, CR 606.3):
 * a minus that would use the planeswalker up waits for the plus that keeps it alive afterwards (+1 then -3 leaves Teferi at 1, CR 704.5i);
 * at a life total one burn spell the opponent has shown can take (CR 120.3a, 704.5a), a Food that lifts it out of that reach is eaten in the computer's own
 * main phase, before the mana goes to a planeswalker (CR 111.10b);
 * a spell is not cast when the triggers it sets off would take the computer's last life (two Eidolon of the Great Revel, 2 damage each, CR 601.2i, 704.5a);
 * a removal minus that uses a planeswalker up is kept for a target worth more than the planeswalker (CR 704.5i);
 * The Chain Veil is activated in the computer's own main phase, where its walkers can use it, not at the end of the opponent's turn (CR 606.3).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const LINES = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const TOKEN_LINES = readFileSync('.cache/scryfall/tokens.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const TOKENS = new Set(['Food']);
const indexCard = (name: string): CardDef => compileCard(JSON.parse((TOKENS.has(name) ? TOKEN_LINES : LINES).find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());

type Opts = NonNullable<Parameters<typeof scenario>[1]>;
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const walker = (name: string, loyalty: number): { name: string; counters: Record<string, number> } => ({ name, counters: { loyalty } });
function sc(opts: Opts, bobLife = 20): S {
  const o: Opts = { ...opts, p1: { library: lands(10, 'Mountain'), ...opts.p1 }, p2: { library: lands(10, 'Island'), ...opts.p2 } };
  const names = new Set<string>();
  for (const p of [o.p1, o.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const s = scenario([...names].filter((n) => FIXTURE.has(n) && !TOKENS.has(n)), { ...o, defs: [...names].filter((n) => !FIXTURE.has(n) || TOKENS.has(n)).map(indexCard) });
  for (const x of Object.values(s.objects)) if (TOKENS.has(x.defId)) x.kind = 'token';
  s.players[1]!.stops = { ...AI_STOPS };
  s.players[1]!.life = bobLife;
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bot1(s: S): S { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); }
/** Alice passes, never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const obj = (s: GameState, name: string) => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name);
const loyaltyLines = (s: GameState, name: string): string[] => logs(s).filter((l) => l.startsWith(`Bob activates ${name}`)).map((l) => l.replace(/^.*?: ([+-]\d+):.*$/, '$1'));

describe('Oath of Teferi: two loyalty abilities of one planeswalker in a turn', () => {
  it('Teferi, Hero of Dominaria at 3, Bob on 5 against Goblin Guide, Raging Goblin and Goblin Bushwhacker: +1 first, then the -3 tucks Goblin Guide and Teferi stays at 1', () => {
    const s = run(sc({ p1: { battlefield: ['Goblin Guide', 'Raging Goblin', 'Goblin Bushwhacker', 'Mountain'] }, p2: { battlefield: [walker('Teferi, Hero of Dominaria', 3), 'Oath of Teferi', 'Wall of Omens', ...lands(5, 'Plains')] } }, 5), 2);
    const used = loyaltyLines(s, 'Teferi, Hero of Dominaria');
    expect(used).toEqual(['+1', '-3']);
    expect(obj(s, 'Goblin Guide')?.zone).toBe('library');
    expect(obj(s, 'Teferi, Hero of Dominaria')?.zone).toBe('battlefield');
  }, 60000);
  it('the same board without Oath of Teferi: one ability only (no second activation to put first)', () => {
    const s = run(sc({ p1: { battlefield: ['Goblin Guide', 'Raging Goblin', 'Goblin Bushwhacker', 'Mountain'] }, p2: { battlefield: [walker('Teferi, Hero of Dominaria', 3), 'Wall of Omens', ...lands(5, 'Plains')] } }, 5), 2);
    const used = loyaltyLines(s, 'Teferi, Hero of Dominaria');
    expect(used.length).toBe(1);
  }, 60000);
});

describe('life in reach of shown burn', () => {
  const tapped = (n: number, name: string) => Array.from({ length: n }, () => ({ name, tapped: true }));
  it("Bob on 3 with a Food and four lands, Jace, the Mind Sculptor in hand; Alice has cast Lightning Bolt and Lava Spike and holds two cards: the Food first", () => {
    const s = run(sc({ p1: { hand: ['Mountain', 'Mountain'], graveyard: ['Lightning Bolt', 'Lava Spike'] }, p2: { hand: ['Jace, the Mind Sculptor'], battlefield: ['Food', ...tapped(4, 'Island')] } }, 3), 2);
    expect(logs(s).some((l) => /^Bob activates Food/.test(l))).toBe(true);
    expect(s.players[1]!.life).toBeGreaterThan(3);
  }, 60000);
  it('the same at 10 life: Jace is cast and the Food kept', () => {
    const s = run(sc({ p1: { hand: ['Mountain', 'Mountain'], graveyard: ['Lightning Bolt', 'Lava Spike'] }, p2: { hand: ['Jace, the Mind Sculptor'], battlefield: ['Food', ...tapped(4, 'Island')] } }, 10), 2);
    expect(logs(s).some((l) => /^Bob casts Jace, the Mind Sculptor/.test(l))).toBe(true);
  }, 60000);
});

describe("an opponent's \"whenever a player casts a spell\" damage", () => {
  it('Bob on 4 with Swords to Plowshares, Alice has two Eidolon of the Great Revel: no Swords (4 damage to Bob)', () => {
    const s = run(sc({ p1: { battlefield: ['Eidolon of the Great Revel', 'Eidolon of the Great Revel'] }, p2: { hand: ['Swords to Plowshares'], battlefield: lands(2, 'Plains') } }, 4), 2);
    expect(logs(s).some((l) => /^Bob casts Swords to Plowshares/.test(l))).toBe(false);
    expect(s.players[1]!.life).toBe(4);
  }, 60000);
  it('Bob on 4, one Eidolon: Swords to Plowshares on it (2 damage, Bob lives)', () => {
    const s = run(sc({ p1: { battlefield: ['Eidolon of the Great Revel'] }, p2: { hand: ['Swords to Plowshares'], battlefield: lands(2, 'Plains') } }, 4), 2);
    expect(logs(s).some((l) => /^Bob casts Swords to Plowshares/.test(l))).toBe(true);
    expect(s.players[1]!.life).toBe(2);
  }, 60000);
});

describe('a minus that uses the planeswalker up for a small creature', () => {
  it("Gideon Blackblade at 6, Teferi, Hero of Dominaria at 1 and Wall of Omens, Bob on 9, Alice's lone Raging Goblin: Gideon is not spent on the Goblin", () => {
    const s = run(sc({ p1: { battlefield: ['Raging Goblin', ...lands(3, 'Mountain')] }, p2: { battlefield: [walker('Gideon Blackblade', 6), walker('Teferi, Hero of Dominaria', 1), 'Wall of Omens', ...lands(6, 'Plains')] } }, 9), 2);
    expect(obj(s, 'Gideon Blackblade')?.zone).toBe('battlefield');
  }, 60000);
  it("Gideon Blackblade at 6 against Alice's Serra Angel: the -6 exiles the Angel (worth more than what is left of Gideon)", () => {
    const s = run(sc({ p1: { battlefield: ['Serra Angel', ...lands(3, 'Plains')] }, p2: { battlefield: [walker('Gideon Blackblade', 6), ...lands(6, 'Plains')] } }, 20), 2);
    expect(logs(s).some((l) => /^Bob activates Gideon Blackblade targeting Serra Angel: -6/.test(l))).toBe(true);
  }, 60000);
});

describe('The Chain Veil', () => {
  it('Elspeth, Sun\'s Champion at 4, The Chain Veil and four spare Plains: the Veil is activated for a second +1 (six Soldiers)', () => {
    const s = run(sc({ p2: { battlefield: [walker("Elspeth, Sun's Champion", 4), 'The Chain Veil', ...lands(4, 'Plains')] } }), 2);
    expect(loyaltyLines(s, "Elspeth, Sun's Champion")).toEqual(['+1', '+1']);
    // never at the end of Alice's turn 1, where no loyalty ability can be activated (CR 606.3)
    expect(s.log.filter((e) => /^Bob activates The Chain Veil/.test(e.text)).map((e) => (e as { turn?: number }).turn)).toEqual([2]);
  }, 60000);
});
