/**
 * edh-j-114: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10), in
 * four-player games. Each test is named after the rule it checks, with its negative case. CR cites were read in the rules text of 2026-09-25; Scryfall rulings of
 * each card made full were read.
 */
import { describe, expect, it } from 'vitest';
import { Game } from '../../../src/core/game';
import { compileCard, legalActions, type CardDef, type GameState, type ObjectId, type PlayerId } from '../../../src/index';
import { act, answer } from '../../m3/scenario';
import { mpScenario, passUntil } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const idOn = (s: GameState, name: string): ObjectId => s.zones.battlefield.find((x) => nameOf(s, x) === name)!;
function settle(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 60 && s.pending; guard++) {
    if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else if (s.pending.kind === 'priority' && s.zones.stack.length > 0) s = act(s, { type: 'pass', player: s.pending.player });
    else break;
  }
  return s;
}
const activate = (s: GameState, id: ObjectId, player: PlayerId = 'p1'): GameState => {
  const hit = legalActions(s, player).find((l) => l.kind === 'activate' && l.object === id);
  if (!hit) throw new Error('no ability offered');
  return settle(act(s, { type: 'activate', player, source: id, ability: (hit.action as { ability: string }).ability } as never));
};

const ENGINE = card('Test Turnabout', 'Artifact', "{T}, Exile this artifact: Reverse the game's turn order.");
const TWICE = card('Test Turnabout Twice', 'Artifact', "{T}: Reverse the game's turn order.");

describe("CR 101.4, 103.1 (Scryfall rulings of Aeon Engine): \"Reverse the game's turn order.\"", () => {
  const setup = (defs = [ENGINE], name = 'Test Turnabout'): GameState => mpScenario({ defs, zones: { p1: { battlefield: [{ name }] } } });
  it('is automated', () => expect(full(ENGINE) && full(TWICE)).toBe(true));
  it('the game goes on in the other direction: p1 is followed by p4, not p2 (the negative case: without the engine p2 follows)', () => {
    const base = passUntil(setup(), (t) => t.turn.number >= 2, 'the second turn');
    expect(base.turn.activePlayer).toBe('p2');
    const s0 = activate(setup(), idOn(setup(), 'Test Turnabout'));
    expect(s0.turn.reversed).toBe(true);
    const s = passUntil(s0, (t) => t.turn.number >= 2, 'the second turn');
    expect(s.turn.activePlayer).toBe('p4');
    const s3 = passUntil(s, (t) => t.turn.number >= 3, 'the third turn');
    expect(s3.turn.activePlayer).toBe('p3');
  });
  it('APNAP order (CR 101.4) follows the new order: p1, p4, p3, p2 (the negative case: p1, p2, p3, p4 before)', () => {
    const s0 = setup();
    expect(new Game(s0).apnap()).toEqual(['p1', 'p2', 'p3', 'p4']);
    const s = activate(s0, idOn(s0, 'Test Turnabout'));
    expect(new Game(s).apnap()).toEqual(['p1', 'p4', 'p3', 'p2']);
    expect(new Game(s).nextPlayer('p1')).toBe('p4');
    expect(new Game(s).turnOrderFrom('p3')).toEqual(['p3', 'p2', 'p1', 'p4']);
  });
  it('reversed a second time, the order returns to the default one (Scryfall ruling): p1 is followed by p2 again', () => {
    const s0 = setup([TWICE], 'Test Turnabout Twice');
    const s1 = activate(s0, idOn(s0, 'Test Turnabout Twice'));
    expect(s1.turn.reversed).toBe(true);
    const s2 = passUntil(s1, (t) => t.turn.number >= 5 && t.turn.activePlayer === 'p1', 'p1 again');
    expect(s2.turn.number).toBe(5);
    const s3 = activate(s2, idOn(s2, 'Test Turnabout Twice'));
    expect(s3.turn.reversed).toBeUndefined();
    const s4 = passUntil(s3, (t) => t.turn.number >= 6, 'the next turn');
    expect(s4.turn.activePlayer).toBe('p2');
  });
});

// ---- "creatures banded with ~" (CR 702.22c, 702.22f): Icatian Skirmishers, Urza's Engine, Camel ---------------------------------------------------------------------------------

import { getChars } from '../../../src/rules/characteristics';
import { find } from '../../m3/scenario';
import { creature, declareBlockers, toDeclareAttackers, toDeclareBlockers, scenario } from '../../m4/helpers';

const idOf = (s: GameState, name: string, owner: string): ObjectId => find(s, name, 'battlefield', owner);
const gameWith = (p1: string[], p2: string[], defs: CardDef[]): GameState => scenario([], { defs, p1: { battlefield: p1 }, p2: { battlefield: p2 } });
function attack(s0: GameState, attackers: string[], bands: string[][]): GameState {
  const s = toDeclareAttackers(s0);
  const id = (n: string): ObjectId => idOf(s, n, 'p1');
  return answer(s, { kind: 'declareAttackers', attacks: attackers.map((a) => ({ attacker: id(a), defender: 'p2' })), ...(bands.length > 0 ? { bands: bands.map((b) => b.map(id)) } : {}) } as never);
}
/** Resolves what the attack triggered, stopping at the declare blockers decision. */
function toBlocks(s0: GameState): GameState {
  let s = s0;
  for (let i = 0; i < 20 && s.turn.step === 'declareAttackers' && s.pending?.kind === 'priority'; i++) s = act(s, { type: 'pass', player: s.pending.player });
  return s;
}
const hasKeyword = (s: GameState, name: string, kw: string): boolean => getChars(s, idOf(s, name, 'p1'))!.keywords.some((k) => k.keyword === kw);

describe('CR 702.22c, 702.22f: "Whenever this creature attacks, all creatures banded with it gain first strike until end of turn." (Icatian Skirmishers)', () => {
  const LEAD = creature('Test Banner Lead', ['1', '1'], 'Banding\nWhenever this creature attacks, all creatures banded with it gain first strike until end of turn.');
  const OGRE = creature('Test Band Ogre', ['3', '3'], '');
  const BRUTE = creature('Test Band Brute', ['3', '3'], '');
  const g = (): GameState => gameWith(['Test Banner Lead', 'Test Band Ogre', 'Test Band Brute'], ['Test Band Guard'], [LEAD, OGRE, BRUTE, creature('Test Band Guard', ['1', '1'], '')]);
  it('is automated', () => expect(full(LEAD)).toBe(true));
  it('the creature in its band gains first strike; the creature that attacks alone, and the creature itself, do not', () => {
    const s = toBlocks(attack(g(), ['Test Banner Lead', 'Test Band Ogre', 'Test Band Brute'], [['Test Banner Lead', 'Test Band Ogre']]));
    expect(hasKeyword(s, 'Test Band Ogre', 'first strike')).toBe(true);
    expect(hasKeyword(s, 'Test Band Brute', 'first strike')).toBe(false);
    expect(hasKeyword(s, 'Test Banner Lead', 'first strike')).toBe(false);
  });
  it('negative: attacking without a band gives nobody first strike', () => {
    const s = toBlocks(attack(g(), ['Test Banner Lead', 'Test Band Ogre'], []));
    expect(hasKeyword(s, 'Test Band Ogre', 'first strike')).toBe(false);
  });
});

describe('CR 702.22c, 614.9, 615.1: "As long as this creature is attacking, prevent all damage Walls would deal to this creature and to creatures banded with this creature." (Camel)', () => {
  const CAMEL = creature('Test Camel', ['1', '2'], 'Banding\nAs long as this creature is attacking, prevent all damage Walls would deal to this creature and to creatures banded with this creature.');
  const OGRE = creature('Test Band Ogre', ['2', '6'], '');
  const WALL = creature('Test Stone Wall', ['4', '4'], '', '{1}', 'Creature — Wall');
  const GOBLIN = creature('Test Stone Goblin', ['4', '4'], '', '{1}', 'Creature — Goblin');
  const damageOf = (s: GameState, id: ObjectId): number => s.objects[id]?.damage ?? 0;
  const fight = (blocker: string, blockee: string, bands: string[][]): GameState => {
    let s = toBlocks(attack(gameWith(['Test Camel', 'Test Band Ogre'], [blocker], [CAMEL, OGRE, WALL, GOBLIN]), ['Test Camel', 'Test Band Ogre'], bands));
    s = declareBlockers(toDeclareBlockers(s), [[idOf(s, blocker, 'p2'), idOf(s, blockee, 'p1')]]);
    for (let i = 0; i < 30 && s.turn.step !== 'endCombat' && s.pending !== undefined; i++) {
      // CR 702.22k: the blocker's damage to a band is divided by the active player: all of it to the creature named by the test
      if (s.pending!.kind === 'assignDamage') s = answer(s, { kind: 'assignDamage', amounts: [{ id: idOf(s, blockee, 'p1'), amount: (s.pending as unknown as { amount?: number }).amount ?? 4 }] } as never);
      else s = act(s, { type: 'pass', player: s.pending!.player });
    }
    return s;
  };
  it('is automated', () => expect(full(CAMEL)).toBe(true));
  it('a Wall blocking the creature banded with Camel deals no damage to it; the band is blocked as a group', () => {
    const s = fight('Test Stone Wall', 'Test Band Ogre', [['Test Camel', 'Test Band Ogre']]);
    expect(damageOf(s, idOf(s, 'Test Band Ogre', 'p1'))).toBe(0);
    expect(damageOf(s, idOf(s, 'Test Camel', 'p1'))).toBe(0);
  });
  it('negative: the same Wall deals damage to an attacker that is not banded with Camel', () => {
    const s = fight('Test Stone Wall', 'Test Band Ogre', []);
    expect(damageOf(s, idOf(s, 'Test Band Ogre', 'p1'))).toBe(4);
  });
  it('negative: a creature that is not a Wall deals its damage to the banded creature', () => {
    const s = fight('Test Stone Goblin', 'Test Band Ogre', [['Test Camel', 'Test Band Ogre']]);
    expect(damageOf(s, idOf(s, 'Test Band Ogre', 'p1'))).toBe(4);
  });
});

// ---- "a name originally printed in the X expansion" (CR 206.3): Apocalypse Chime, Golgothian Sylex ----------------------------------------------------------------------------------

const CHIME = card('Test Chime', 'Artifact', "{T}, Sacrifice this artifact: Destroy all nontoken permanents with a name originally printed in the Homelands expansion. They can't be regenerated.");
const SYLEX = card('Test Sylex', 'Artifact', '{T}: Each nontoken permanent with a name originally printed in the Antiquities expansion is sacrificed by its controller.');
const named = (name: string): CardDef => creature(name, ['2', '2'], '');
const onBattlefield = (s: GameState, name: string): number => s.zones.battlefield.filter((x) => nameOf(s, x) === name).length;

describe('CR 206.3c: "Destroy all nontoken permanents with a name originally printed in the Homelands expansion." (Apocalypse Chime)', () => {
  const setup = (): GameState => gameWith(['Test Chime', 'Abbey Matron', 'Test Plain Bear'], ['Aether Storm', 'Mishra\'s Factory'], [CHIME, named('Abbey Matron'), named('Test Plain Bear'), named('Aether Storm'), named("Mishra's Factory")]);
  it('is automated', () => expect(full(CHIME) && full(SYLEX)).toBe(true));
  it('destroys the Homelands-named permanents of every player and nothing else (a name of another expansion, an invented name, are left)', () => {
    const s0 = setup();
    const s = activate(s0, idOf(s0, 'Test Chime', 'p1'));
    expect(onBattlefield(s, 'Abbey Matron')).toBe(0);
    expect(onBattlefield(s, 'Aether Storm')).toBe(0);
    expect(onBattlefield(s, 'Test Plain Bear')).toBe(1);
    expect(onBattlefield(s, "Mishra's Factory")).toBe(1);
  });
});

describe('CR 206.3b: "Each nontoken permanent with a name originally printed in the Antiquities expansion is sacrificed by its controller." (Golgothian Sylex)', () => {
  it("every controller sacrifices theirs: the Antiquities-named permanents go, a Homelands-named one stays", () => {
    const s0 = gameWith(['Test Sylex', "Mishra's Factory", 'Abbey Matron'], ['Triskelion'], [SYLEX, named("Mishra's Factory"), named('Abbey Matron'), named('Triskelion')]);
    const s = activate(s0, idOf(s0, 'Test Sylex', 'p1'));
    expect(onBattlefield(s, "Mishra's Factory")).toBe(0);
    expect(onBattlefield(s, 'Triskelion')).toBe(0);
    expect(onBattlefield(s, 'Abbey Matron')).toBe(1);
  });
});

describe('CR 101.4: every walk in turn order follows the reversed order (review of Aeon Engine)', () => {
  it('the state helpers list the players p1 p2 p3 p4, and p1 p4 p3 p2 once reversed; "left" stays on the seats', async () => {
    const { seatsInTurnOrder, seatNeighbor } = await import('../../../src/statics/seats');
    const { playersInGame } = await import('../../../src/core/multiplayer');
    const s0 = mpScenario({ defs: [ENGINE], zones: { p1: { battlefield: [{ name: 'Test Turnabout' }] } } });
    expect(seatsInTurnOrder(s0)).toEqual(['p1', 'p2', 'p3', 'p4']);
    const s = activate(s0, idOn(s0, 'Test Turnabout'));
    expect(seatsInTurnOrder(s)).toEqual(['p4', 'p3', 'p2', 'p1']);
    expect(playersInGame(s)).toEqual(['p1', 'p4', 'p3', 'p2']);
    expect(seatNeighbor(s, 'p1', 'left')).toBe('p2');
  });
});
