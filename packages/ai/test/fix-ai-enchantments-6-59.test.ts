/**
 * The computer's choices with enchantments:
 *  - removing an opponent's Aura that holds down the computer's creature (Pacifism, CR 303.4, 704.5m) frees that creature: Disenchant and Oblivion Ring
 *    take the Pacifism on its Serra Angel over a lesser permanent of the opponent's;
 *  - "each creature you control deals 1 damage to that creature" (Case of the Gateway Express, CR 120.3) is one damage per creature: with two creatures the
 *    computer kills the 2/2, not the 1/1;
 *  - its own permanents are never the target: with only its own Wild Growth or creature to hit, Disenchant and Oblivion Ring stay in hand.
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
const pass1 = (s: S): S => step(s, { type: 'pass', player: 'p1' });
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
const bot1 = (s: S): S => { const v = viewFor(s, 'p2'); return step(s, chooseAction(v, v.pending!, 'seed')); };
/** Alice passes and never attacks or blocks; the computer decides; until turn `turn` ends. */
function run(s: S, turn: number): S {
  for (let i = 0; i < 1500 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    s = s.pending.player === 'p2' ? bot1(s) : k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : pass1(s);
  }
  return s;
}
const logs = (s: GameState): string[] => s.log.map((e) => e.text);
const lands = (n: number, name: string): string[] => Array(n).fill(name) as string[];
const zone = (s: GameState, name: string): string | undefined => Object.values(s.objects).find((o) => s.defs[o.defId]?.name === name)?.zone;
/** An Aura the scenario put into its owner's graveyard (unattached, CR 704.5m) is put back onto the battlefield attached to `to`. */
function attach(s: S, aura: string, auraOwner: 'p1' | 'p2', to: string, toOwner: 'p1' | 'p2'): void {
  const id = find(s, aura, 'graveyard', auraOwner);
  s.zones.graveyard[auraOwner] = s.zones.graveyard[auraOwner]!.filter((x) => x !== id);
  s.zones.battlefield.push(id);
  Object.assign(s.objects[id]!, { zone: 'battlefield', controller: auraOwner, attachedTo: find(s, to, 'battlefield', toOwner) });
}

describe('fix-ai-enchantments-6-59', () => {
  it("Disenchant: the opponent's Pacifism on the computer's Serra Angel, not their Howling Mine", () => {
    let s = sc({ p1: { battlefield: ['Pacifism', 'Howling Mine', ...lands(2, 'Plains')] }, p2: { hand: ['Disenchant'], battlefield: ['Serra Angel', ...lands(3, 'Plains')] } });
    attach(s, 'Pacifism', 'p1', 'Serra Angel', 'p2');
    s = run(s, 2);
    expect(logs(s)).toContain('Bob casts Disenchant targeting Pacifism.');
    expect(zone(s, 'Howling Mine')).toBe('battlefield');
  });
  it("Disenchant: the Pacifism over the opponent's Glorious Anthem, never its own Wild Growth", () => {
    let s = sc({ p1: { battlefield: ['Pacifism', 'Glorious Anthem', 'Grizzly Bears', ...lands(2, 'Plains')] }, p2: { hand: ['Disenchant'], battlefield: ['Serra Angel', 'Wild Growth', ...lands(3, 'Plains')] } });
    attach(s, 'Pacifism', 'p1', 'Serra Angel', 'p2');
    attach(s, 'Wild Growth', 'p2', 'Plains', 'p2');
    s = run(s, 2);
    expect(logs(s)).toContain('Bob casts Disenchant targeting Pacifism.');
  });
  it('the opposite case still holds: with no Aura on its creatures, Disenchant hits the Glorious Anthem, not its own Wild Growth', () => {
    let s = sc({ p1: { battlefield: ['Glorious Anthem', 'Grizzly Bears', ...lands(2, 'Plains')] }, p2: { hand: ['Disenchant'], battlefield: ['Serra Angel', 'Wild Growth', ...lands(3, 'Plains')] } });
    attach(s, 'Wild Growth', 'p2', 'Plains', 'p2');
    s = run(s, 2);
    expect(logs(s)).toContain('Bob casts Disenchant targeting Glorious Anthem.');
    expect(zone(s, 'Wild Growth')).toBe('battlefield');
  });
  it("Oblivion Ring: the Pacifism on the computer's Serra Angel, not the opponent's Grizzly Bears", () => {
    let s = sc({ p1: { battlefield: ['Pacifism', 'Grizzly Bears', ...lands(2, 'Plains')] }, p2: { hand: ['Oblivion Ring'], battlefield: ['Serra Angel', ...lands(3, 'Plains')] } });
    attach(s, 'Pacifism', 'p1', 'Serra Angel', 'p2');
    s = run(s, 2);
    expect(logs(s)).toContain("Bob's Oblivion Ring triggers targeting Pacifism: When Oblivion Ring enters, exile another target nonland permanent.");
    expect(zone(s, 'Grizzly Bears')).toBe('battlefield');
  });
  it("the opposite case still holds: Oblivion Ring takes the opponent's Serra Angel over their Grizzly Bears", () => {
    let s = sc({ p1: { battlefield: ['Grizzly Bears', 'Serra Angel', ...lands(2, 'Plains')] }, p2: { hand: ['Oblivion Ring'], battlefield: ['Llanowar Elves', ...lands(3, 'Plains')] } });
    s = run(s, 2);
    expect(zone(s, 'Serra Angel')).toBe('exile');
  });
  it('with only its own permanents to hit, Disenchant and Oblivion Ring stay in hand', () => {
    let s = sc({ p1: { battlefield: [...lands(2, 'Plains')] }, p2: { hand: ['Disenchant', 'Oblivion Ring'], battlefield: ['Llanowar Elves', 'Wild Growth', ...lands(3, 'Plains')] } });
    attach(s, 'Wild Growth', 'p2', 'Plains', 'p2');
    s = run(s, 4);
    expect(zone(s, 'Disenchant')).toBe('hand');
    expect(zone(s, 'Oblivion Ring')).toBe('hand');
  });
  it('Case of the Gateway Express with two Grizzly Bears: the 2 damage kills their Grizzly Bears, not the Llanowar Elves', () => {
    let s = sc({ p1: { battlefield: ['Serra Angel', 'Grizzly Bears', 'Llanowar Elves', ...lands(2, 'Plains')] }, p2: { hand: ['Case of the Gateway Express'], battlefield: ['Grizzly Bears', 'Grizzly Bears', ...lands(2, 'Plains')] } });
    s = run(s, 2);
    expect(logs(s).some((t) => /^Bob's Case of the Gateway Express triggers targeting Grizzly Bears \(Alice's\): /.test(t))).toBe(true);
    expect(zone(s, 'Llanowar Elves')).toBe('battlefield');
  });
});
