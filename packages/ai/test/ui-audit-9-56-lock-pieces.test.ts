/**
 * The computer's removal aimed at a lock piece by what it stops the computer doing now (locks.ts):
 *  - Cursed Totem with its Llanowar Elves and Prodigal Pyromancer out (CR 602.5), Torpor Orb with "enters" creatures in its hand (CR 603.2g), Chalice of the
 *    Void on one with its one-drops in hand, Grafdigger's Cage with flashback cards in its graveyard: each is taken over a Glorious Anthem;
 *  - the same pieces with nothing of the computer's to stop lose to an Anthem that pumps the human's creature;
 *  - a Moat that holds back the human's creature but not the computer's flier is left alone;
 *  - Linvala, Keeper of Silence, over a Serra Angel when it holds down the computer's creature abilities; Meddling Mage when it names a card in hand;
 *  - Naturalize on Ensnaring Bridge comes before the attack the Bridge would stop (CR 508.1c).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { act, find, scenario } from '../../engine/test/m3/scenario';
import { fixtureCardNames } from '../../engine/test/fixtures';
import { AI_STOPS, chooseAction } from '../src/index';

const CARDS = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const TOKEN_LINES = readFileSync('.cache/scryfall/tokens.jsonl', 'utf8').split('\n').filter((l) => l.length > 0);
const TOKENS = new Set(['Treasure', 'Clue']);
const indexCard = (name: string): CardDef => compileCard(JSON.parse((TOKENS.has(name) ? TOKEN_LINES : CARDS).find((l) => (JSON.parse(l) as { name: string }).name === name)!));
const FIXTURE = new Set(fixtureCardNames());
type Opts = Parameters<typeof scenario>[1];
type S = GameState & { pending: NonNullable<GameState['pending']> };
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: NonNullable<Opts>): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = [...names].filter((n) => FIXTURE.has(n) && !TOKENS.has(n));
  const index = [...names].filter((n) => !FIXTURE.has(n) || TOKENS.has(n)).map(indexCard);
  const s = scenario(fixture, { ...opts, defs: [...index, ...(opts.defs ?? [])] });
  for (const o of Object.values(s.objects)) if (TOKENS.has(o.defId)) o.kind = 'token';
  s.players[1]!.stops = { ...AI_STOPS };
  return s as S;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function run(s: S, turn: number): S {
  for (let i = 0; i < 3000 && !s.result && s.turn.number <= turn; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); continue; }
    if (k === 'declareBlockers') s = ans(s, { kind: k, blocks: [] });
    else if (k === 'declareAttackers') s = ans(s, { kind: k, attacks: [] });
    else if (k === 'priority') s = step(s, { type: 'pass', player: 'p1' });
    else s = ans(s, { kind: k, accept: false, choose: false, yes: false }); // Alice declines her "may" (the Trophy's land search)
  }
  return s;
}
const L = (n: number, name: string): string[] => Array(n).fill(name) as string[];
function attach(s: S, what: string, owner: 'p1' | 'p2', to: string, toOwner: 'p1' | 'p2'): void {
  let id: string;
  try { id = find(s, what, 'battlefield', owner); } catch { id = find(s, what, 'graveyard', owner); s.zones.graveyard[owner] = s.zones.graveyard[owner]!.filter((x) => x !== id); s.zones.battlefield.push(id); }
  Object.assign(s.objects[id]!, { zone: 'battlefield', controller: owner, attachedTo: find(s, to, 'battlefield', toOwner) });
}
const bob = (s: S, re: RegExp): string[] => s.log.map((e) => e.text).filter((t) => /^Bob (casts|puts)/.test(t) && re.test(t));
function game(p1: string[], p2: string[], hand: string[], turn = 2, att?: [string, 'p1' | 'p2', string, 'p1' | 'p2']): S {
  const s = sc({ p1: { battlefield: p1 }, p2: { hand, battlefield: p2 } });
  if (att) attach(s, ...att);
  return run(s, turn);
}
const bobPlays = (s: S): string[] => s.log.map((e) => e.text).filter((t) => /^Bob (casts|attacks)/.test(t));
const W3 = L(3, 'Plains');

describe('ui-audit 9-56: the computer removes the lock piece that stops it', () => {
  it('Disenchant takes Cursed Totem over Glorious Anthem while its Elves and Pyromancer are out; the Anthem when its creatures have no abilities', () => {
    expect(bob(game(['Cursed Totem', 'Glorious Anthem', ...W3], ['Llanowar Elves', 'Llanowar Elves', 'Prodigal Pyromancer', ...L(2, 'Plains')], ['Disenchant']), /Disenchant/)).toEqual(['Bob casts Disenchant targeting Cursed Totem.']);
    expect(bob(game(['Cursed Totem', 'Glorious Anthem', 'Grizzly Bears', ...W3], ['Hill Giant', ...L(2, 'Plains')], ['Disenchant']), /Disenchant/)).toEqual(['Bob casts Disenchant targeting Glorious Anthem.']);
  });
  it('Torpor Orb is taken while "enters" creatures wait in hand; not when the hand holds plain creatures', () => {
    expect(bob(game(['Torpor Orb', 'Glorious Anthem', ...W3], L(4, 'Plains'), ['Disenchant', 'Mulldrifter', 'Flametongue Kavu', 'Ravenous Chupacabra']), /Disenchant/)).toEqual(['Bob casts Disenchant targeting Torpor Orb.']);
    expect(bob(game(['Torpor Orb', 'Glorious Anthem', 'Grizzly Bears', ...W3], L(2, 'Plains'), ['Disenchant', 'Hill Giant', 'Serra Angel']), /Disenchant/)).toEqual(['Bob casts Disenchant targeting Glorious Anthem.']);
  });
  it('Chalice of the Void on one is taken when one-drops wait in hand; not when the hand holds bigger spells', () => {
    const chalice = { name: 'Chalice of the Void', counters: { charge: 1 } } as unknown as string;
    expect(bob(game([chalice, 'Glorious Anthem', ...W3], L(2, 'Plains'), ['Disenchant', 'Swords to Plowshares', 'Savannah Lions', 'Path to Exile']), /Disenchant/)).toEqual(['Bob casts Disenchant targeting Chalice of the Void.']);
    expect(bob(game([chalice, 'Glorious Anthem', 'Grizzly Bears', ...W3], L(2, 'Plains'), ['Disenchant', 'Hill Giant', 'Serra Angel']), /Disenchant/)).toEqual(['Bob casts Disenchant targeting Glorious Anthem.']);
  });
  it("Grafdigger's Cage is taken while flashback cards sit in its graveyard, and the flashback follows", () => {
    const s = run(sc({ p1: { battlefield: ["Grafdigger's Cage", 'Glorious Anthem', ...W3] }, p2: { hand: ['Disenchant'], graveyard: ['Lingering Souls', 'Unburial Rites', 'Serra Angel'], battlefield: L(4, 'Plains') } }), 2);
    expect(bob(s, /Disenchant/)).toEqual(["Bob casts Disenchant targeting Grafdigger's Cage."]);
    expect(bob(s, /flashback/).length).toBeGreaterThan(0);
    expect(bob(game(["Grafdigger's Cage", 'Glorious Anthem', 'Grizzly Bears', ...W3], L(2, 'Plains'), ['Disenchant']), /Disenchant/)).toEqual(['Bob casts Disenchant targeting Glorious Anthem.']);
  });
  it('a Moat that holds back only the human\'s Bears is left; the Anthem on those Bears goes', () => {
    expect(bob(game(['Moat', 'Glorious Anthem', 'Grizzly Bears', ...L(3, 'Island')], ['Serra Angel', ...L(5, 'Plains')], ['Disenchant']), /Disenchant/)).toEqual(['Bob casts Disenchant targeting Glorious Anthem.']);
  });
  it('Naturalize on Ensnaring Bridge comes before the attack', () => {
    const plays = bobPlays(game(['Ensnaring Bridge', ...W3], ['Grizzly Bears', 'Hill Giant', 'Forest', 'Forest'], ['Naturalize']));
    expect(plays[0]).toBe('Bob casts Naturalize targeting Ensnaring Bridge.');
    expect(plays[1]).toMatch(/^Bob attacks with Grizzly Bears .*Hill Giant/);
  });
  it('Murder takes Linvala, Keeper of Silence over Serra Angel while it stops its Elves and Pyromancer', () => {
    expect(bob(game(['Linvala, Keeper of Silence', 'Serra Angel', ...W3], ['Llanowar Elves', 'Prodigal Pyromancer', ...L(4, 'Swamp')], ['Murder']), /Murder/)).toEqual(['Bob casts Murder targeting Linvala, Keeper of Silence.']);
  });
  it('Murder takes a Meddling Mage that names a card in its hand; a Hill Giant when the Mage names something else', () => {
    const mage = (name: string, other: string): S => {
      const s = sc({ p1: { battlefield: ['Meddling Mage', other, 'Plains', 'Plains', 'Island'] }, p2: { hand: ['Murder', 'Wrath of God'], battlefield: [...L(4, 'Swamp'), 'Plains', 'Plains'] } });
      Object.assign(s.objects[find(s, 'Meddling Mage', 'battlefield', 'p1')]!, { links: { cardName: { values: [name] } } });
      return run(s, 2);
    };
    expect(bob(mage('Wrath of God', 'Hill Giant'), /Murder/)).toEqual(['Bob casts Murder targeting Meddling Mage.']);
    expect(bob(mage('Lightning Bolt', 'Hill Giant'), /Murder/)).toEqual(['Bob casts Murder targeting Hill Giant.']);
  });
});
