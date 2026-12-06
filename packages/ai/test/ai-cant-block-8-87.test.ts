/**
 * The computer and creatures with attack or block restrictions:
 *  - a creature that can't block (Risen Executioner, CR 509.1b) is never the one kept home to block: it attacks, the creature that can block stays;
 *  - a creature that can't attack alone (Raging Kronch, CR 506.5, 508.1c) attacks with a partner no blocker can punish (Ornithopter), not at all otherwise;
 *  - the opponent's lone creature that can't block alone (Craven Hulk) is no blocker; with a second creature it is;
 *  - its own Craven Hulk blocks with a second creature when that pays (Ornithopter beside it on a Hill Giant);
 *  - the opponent's creature that can't block (Bloodbraid Marauder) is no blocker; a creature that must attack (Goblin Brigand) attacks.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { compileCard, viewFor, type CardDef, type GameState } from '@openmtg/engine';
import { loadFixtureCards } from '../../engine/test/fixtures';
import { act, scenario } from '../../engine/test/m3/scenario';
import { chooseAction } from '../src/index';

/** A card from the card index (.cache/scryfall), for one the fixture lacks. */
const indexCard = (name: string): CardDef => {
  const line = readFileSync('.cache/scryfall/cards.jsonl', 'utf8').split('\n').find((l) => l.includes(`"name":${JSON.stringify(name)}`));
  return compileCard(JSON.parse(line!));
};
type S = GameState & { pending: NonNullable<GameState['pending']> };
type Opts = NonNullable<Parameters<typeof scenario>[1]>;
const nameOf = (x: string | { name: string }): string => (typeof x === 'string' ? x : x.name);
function sc(opts: Opts, bobLife?: number): S {
  const names = new Set<string>();
  for (const p of [opts.p1, opts.p2]) for (const z of Object.values(p ?? {})) for (const x of (z as (string | { name: string })[]) ?? []) names.add(nameOf(x));
  const fixture = loadFixtureCards();
  const s = scenario([...names].filter((n) => fixture[n]), { ...opts, defs: [...names].filter((n) => !fixture[n]).map(indexCard) }) as S;
  if (bobLife !== undefined) s.players[1]!.life = bobLife;
  return s;
}
const step = (s: GameState, a: unknown): S => act(s, a as never) as S;
const ans = (s: S, answer: unknown): S => step(s, { type: 'answer', player: s.pending.player, decisionId: s.pending.id, answer });
function bobAttacks(s: S): string[] {
  const attackers: string[] = [];
  for (let i = 0; i < 800 && !s.result && s.turn.number <= 2; i++) {
    const k = s.pending.kind;
    if (s.pending.player === 'p2') {
      const v = viewFor(s, 'p2');
      const a = chooseAction(v, v.pending!, 'seed') as { answer?: { attacks?: { attacker: string }[] } };
      if (k === 'declareAttackers') attackers.push(...(a.answer?.attacks ?? []).map((x) => s.objects[x.attacker]!.defId));
      s = step(s, a);
    } else s = k === 'declareBlockers' ? ans(s, { kind: k, blocks: [] }) : k === 'declareAttackers' ? ans(s, { kind: k, attacks: [] }) : step(s, { type: 'pass', player: 'p1' });
  }
  return attackers.sort();
}

/** Alice attacks with every creature she has on turn 1; returns the computer's blocks as "blocker->attacker" after the engine accepts them. */
function bobBlocks(atk: string[], bob: string[]): string[] {
  let s = scenario([...new Set([...atk, ...bob])], { p1: { battlefield: atk }, p2: { battlefield: bob } }) as S;
  for (let i = 0; i < 300 && !s.result && s.turn.number === 1; i++) {
    const k = s.pending.kind;
    if (k === 'declareAttackers' && s.pending.player === 'p1') {
      const ids = Object.values(s.objects).filter((o) => o.zone === 'battlefield' && o.controller === 'p1').map((o) => o.id);
      s = ans(s, { kind: k, attacks: ids.map((id) => ({ attacker: id, defender: 'p2' })) });
    } else if (k === 'declareBlockers') {
      const v = viewFor(s, 'p2');
      const a = chooseAction(v, v.pending!, 'seed') as { answer?: { blocks?: { blocker: string; attacker: string }[] } };
      step(s, a);
      return (a.answer?.blocks ?? []).map((b) => `${s.objects[b.blocker]!.defId}->${s.objects[b.attacker]!.defId}`).sort();
    } else if (s.pending.player === 'p2') { const v = viewFor(s, 'p2'); s = step(s, chooseAction(v, v.pending!, 'seed')); } else s = step(s, { type: 'pass', player: 'p1' });
  }
  return [];
}

describe('creatures with attack and block restrictions', () => {
  it("Risen Executioner (can't block) + Grizzly Bears at 5 life, Alice's Hill Giant and Gray Ogre tapped: the Executioner attacks, the Bears stay home", () => {
    expect(bobAttacks(sc({ p2: { battlefield: ['Risen Executioner', 'Grizzly Bears'] }, p1: { battlefield: [{ name: 'Hill Giant', tapped: true }, { name: 'Gray Ogre', tapped: true }] } }, 5))).toEqual(['Risen Executioner']);
  });
  it("Grizzly Bears facing only Bloodbraid Marauder (can't block): attacks", () => {
    expect(bobAttacks(sc({ p2: { battlefield: ['Grizzly Bears'] }, p1: { battlefield: ['Bloodbraid Marauder'] } }))).toEqual(['Grizzly Bears']);
  });
  it("Raging Kronch (can't attack alone) + Ornithopter facing an empty board: both attack", () => {
    expect(bobAttacks(sc({ p2: { battlefield: ['Raging Kronch', 'Ornithopter'] }, p1: {} }))).toEqual(['Ornithopter', 'Raging Kronch']);
  });
  it('Raging Kronch + Raging Goblin facing Hill Giant (kills the Goblin for free): no attack', () => {
    expect(bobAttacks(sc({ p2: { battlefield: ['Raging Kronch', 'Raging Goblin'] }, p1: { battlefield: ['Hill Giant'] } }))).toEqual([]);
  });
  it("Grizzly Bears facing only Craven Hulk (can't block alone): attacks", () => {
    expect(bobAttacks(sc({ p2: { battlefield: ['Grizzly Bears'] }, p1: { battlefield: ['Craven Hulk'] } }))).toEqual(['Grizzly Bears']);
  });
  it('Grizzly Bears facing Craven Hulk and Ornithopter (the Hulk can block with it): stays home', () => {
    expect(bobAttacks(sc({ p2: { battlefield: ['Grizzly Bears'] }, p1: { battlefield: ['Craven Hulk', 'Ornithopter'] } }))).toEqual([]);
  });
  it('Goblin Brigand (attacks each combat) facing Hill Giant: attacks', () => {
    expect(bobAttacks(sc({ p2: { battlefield: ['Goblin Brigand'] }, p1: { battlefield: ['Hill Giant'] } }))).toEqual(['Goblin Brigand']);
  });
  it("Craven Hulk (can't block alone) and Ornithopter against Hill Giant: both block, the Hulk kills it", () => {
    expect(bobBlocks(['Hill Giant'], ['Craven Hulk', 'Ornithopter'])).toEqual(['Craven Hulk->Hill Giant', 'Ornithopter->Hill Giant']);
  });
  it('Craven Hulk alone against Hill Giant: no block', () => {
    expect(bobBlocks(['Hill Giant'], ['Craven Hulk'])).toEqual([]);
  });
  it('Canopy Stalker (must be blocked if able) against Raging Goblin: the Goblin blocks it', () => {
    expect(bobBlocks(['Canopy Stalker'], ['Raging Goblin'])).toEqual(['Raging Goblin->Canopy Stalker']);
  });
  it("Mogg Flunkies (can't attack or block alone) + Ornithopter facing an empty board: both attack", () => {
    expect(bobAttacks(sc({ p2: { battlefield: ['Mogg Flunkies', 'Ornithopter'] }, p1: {} }))).toEqual(['Mogg Flunkies', 'Ornithopter']);
  });
  it("Goblin Raider (can't block) + Grizzly Bears at 5 life, Alice's Hill Giant and Gray Ogre tapped: the Raider attacks, the Bears stay home", () => {
    expect(bobAttacks(sc({ p2: { battlefield: ['Goblin Raider', 'Grizzly Bears'] }, p1: { battlefield: [{ name: 'Hill Giant', tapped: true }, { name: 'Gray Ogre', tapped: true }] } }, 5))).toEqual(['Goblin Raider']);
  });
});
