/**
 * edh-j-736: conspiracy cards. A Conspiracy begins the game face up in the command zone (CR 313.2 and 103.2 unverified; 113.6p) and its abilities function there. Played with synthetic
 * cards (invented names, design 6.10). CR cites are from memory, unverified.
 */
import { describe, expect, it } from 'vitest';
import type { GameState, ObjectId } from '../../../src/index';
import { act, answer, scenario } from '../../m3/scenario';
import { getChars } from '../../../src/rules/characteristics';
import { setLink } from '../../../src/statics/links';
import { applyAction } from '../../../src/index';
import { createGame, type CardDef } from '../../../src/index';
import { compiledDefs } from '../../fixtures';
import { card, full, attackWith, pt, cast, resolveAll } from '../cmd3/helpers';

/** Test setup: a conspiracy of the player, face up in the command zone (core/create.ts#setUpConspiracies does the same at the start of a game). */
export function conspire(s: GameState, defId: string, owner = 'p1'): ObjectId {
  const id = `o${s.counters.object++}`;
  s.objects[id] = {
    id, kind: 'card', cardId: `c${s.counters.card++}`, defId, owner, controller: owner, zone: 'command',
    timestamp: s.counters.timestamp++, tapped: false, flipped: false, faceDown: false, phasedOut: false, face: 0,
    controlledSinceTurn: 0, counters: {}, damage: 0, deathtouchDamaged: false,
  };
  s.zones.command.push(id);
  return id;
}

const WEIGHT = card('Test Weight', 'Conspiracy', '(Start the game with this conspiracy face up in the command zone.)\nEach creature you control assigns combat damage equal to its toughness rather than its power.');
const WALL = card('Test Wall', 'Creature — Wall', '', ['0', '4']);
const mine = (s: GameState, name: string): ObjectId => s.zones.battlefield.find((id) => s.objects[id]!.controller === 'p1' && s.defs[s.objects[id]!.defId]!.name === name)!;

describe('a conspiracy is automated', () => {
  it.each([WEIGHT])('$name is fully automated', (d) => expect(full(d), JSON.stringify(d.automation)).toBe(true));
  it('its static ability is placed in the command zone', () => {
    expect(JSON.stringify(WEIGHT.faces)).toContain('"zone":["command"]');
  });
});

const lifeOf = (s: GameState, p: string): number => s.players.find((x) => x.id === p)!.life;
const combat = (withConspiracy: boolean): GameState => {
  const s0 = scenario([], { defs: [WEIGHT, WALL], p1: { battlefield: ['Test Wall'] } });
  if (withConspiracy) conspire(s0, 'Test Weight');
  return attackWith(s0, [mine(s0, 'Test Wall')]);
};

describe('Weight Advantage reading: damage equal to toughness rather than power (CR 510.1, 613.4; unverified) while the conspiracy is in the command zone', () => {
  it('a 0/4 creature deals 4 combat damage', () => expect(lifeOf(combat(true), 'p2')).toBe(16));
  it('without the conspiracy the 0/4 creature deals none', () => expect(lifeOf(combat(false), 'p2')).toBe(20));
  it('the opponent\'s creatures are not affected (each creature YOU control)', () => {
    const s0 = scenario([], { defs: [WEIGHT, WALL], p1: { battlefield: ['Test Wall'] }, p2: { battlefield: ['Test Wall'] } });
    conspire(s0, 'Test Weight', 'p2');
    expect(pt(s0, mine(s0, 'Test Wall'))).toBe('0/4');
    expect(lifeOf(attackWith(s0, [mine(s0, 'Test Wall')]), 'p2')).toBe(20);
  });
});

const PERIMETER = card('Test Perimeter', 'Conspiracy', `(Start the game with this conspiracy face up in the command zone.)
At the beginning of your first upkeep, create a 1/2 white Soldier creature token with defender.
At the beginning of each other player's first upkeep, that player creates a 1/1 red Goblin creature token with "This token can't block."`);
const started = (conspiracies: Record<string, string[]>, defs: CardDef[]): GameState => createGame({
  seed: 'j736', defs: [...compiledDefs(['Plains']), ...defs],
  players: [
    { name: 'Alice', deck: Array(40).fill('Plains') as string[], stops: { fullControl: true }, conspiracies: conspiracies['p1'] ?? [] },
    { name: 'Bob', deck: Array(40).fill('Plains') as string[], stops: { fullControl: true }, conspiracies: conspiracies['p2'] ?? [] },
  ],
  options: { startingPlayer: 'p1', skipMulligans: true, startingHandSize: 2 },
});
const toStep = (s0: GameState, turn: number, step: string): GameState => { let s = s0; let n = 0; while (!(s.turn.number === turn && s.turn.step === step && s.pending?.kind === 'priority') && n++ < 80) s = act(s, { type: 'pass', player: s.pending!.player }); return s; };
const tokensOf = (s: GameState, p: string): string[] => s.zones.battlefield.filter((id) => s.objects[id]!.kind === 'token' && s.objects[id]!.controller === p).map((id) => s.objects[id]!.defId);

describe('a conspiracy starts the game face up in the command zone (PlayerConfig.conspiracies)', () => {
  it('Hold the Perimeter is automated and starts in the command zone', () => {
    expect(full(PERIMETER), JSON.stringify(PERIMETER.automation)).toBe(true);
    const s = started({ p1: ['Test Perimeter'] }, [PERIMETER]);
    expect(s.zones.command.map((id) => s.objects[id]!.defId)).toEqual(['Test Perimeter']);
    expect(s.objects[s.zones.command[0]!]!.controller).toBe('p1');
  });
  it('the controller gets a Soldier at their first upkeep, the opponent a Goblin at theirs, and no second token on the next turns (CR 503.1)', () => {
    let s = toStep(started({ p1: ['Test Perimeter'] }, [PERIMETER]), 1, 'upkeep');
    s = toStep(s, 1, 'main1');
    expect(tokensOf(s, 'p1').length).toBe(1);
    expect(tokensOf(s, 'p2').length).toBe(0);
    s = toStep(s, 2, 'main1');
    expect(tokensOf(s, 'p2').length).toBe(1); // the Goblin is p2's: "that player creates"
    expect(tokensOf(s, 'p1').length).toBe(1);
    s = toStep(s, 3, 'main1');
    expect(tokensOf(s, 'p1').length).toBe(1); // not the second upkeep
    expect(tokensOf(s, 'p2').length).toBe(1);
  });
  it('a conspiracy that is not in the command zone does nothing', () => {
    const s = toStep(started({}, [PERIMETER]), 1, 'main1');
    expect(tokensOf(s, 'p1').length).toBe(0);
  });
});

const POWER = card('Test Power', 'Conspiracy', `(Start the game with this conspiracy face up in the command zone.)
You are the starting player. If multiple players would be the starting player, one of those players is chosen at random.`);
const startedFirst = (conspiracies: Record<string, string[]>, seed: string): string => createGame({
  seed, defs: [...compiledDefs(['Plains']), POWER],
  players: [
    { name: 'Alice', deck: Array(40).fill('Plains') as string[], stops: { fullControl: true }, conspiracies: conspiracies['p1'] ?? [] },
    { name: 'Bob', deck: Array(40).fill('Plains') as string[], stops: { fullControl: true }, conspiracies: conspiracies['p2'] ?? [] },
  ],
  options: { skipMulligans: true, startingHandSize: 2, ...(conspiracies['pick'] ? { startingPlayer: 'p2' } : {}) },
}).turn.activePlayer;

describe('Power Play: you are the starting player (CR 103.1; unverified)', () => {
  it('is automated', () => expect(full(POWER), JSON.stringify(POWER.automation)).toBe(true));
  it('its controller takes the first turn whatever the seed', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      expect(startedFirst({ p1: ['Test Power'] }, seed)).toBe('p1');
      expect(startedFirst({ p2: ['Test Power'] }, seed)).toBe('p2');
    }
  });
  it('with a conspiracy for each of two players, either may be chosen at random: both come up over several seeds', () => {
    const firsts = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].map((seed) => startedFirst({ p1: ['Test Power'], p2: ['Test Power'] }, seed)));
    expect([...firsts].sort()).toEqual(['p1', 'p2']);
  });
});

// ---- hidden agenda: the conspiracy's owner chooses a card name as the game begins (CR 702.106, unverified) ----
const HASTE = card('Test Immediate', 'Conspiracy', 'Hidden agenda\nCreatures you control with the chosen name have haste.');
const FAVOR = card('Test Favor', 'Conspiracy', 'Hidden agenda\nSpells with the chosen name you cast cost {1} less to cast.');
const ANALYSIS = card('Test Analysis', 'Conspiracy', 'Hidden agenda\nWhenever you cast an instant or sorcery spell with the chosen name, you may draw a card.');
const SUMMON = card('Test Summoning', 'Conspiracy', 'Hidden agenda\nWhenever a creature you control with the chosen name enters, you may search your library for any number of cards with that name, reveal them, put them into your hand, then shuffle.');
const BEAR = card('Test Bear', 'Creature — Bear', '', ['2', '2'], '{1}');
const ELK = card('Test Elk', 'Creature — Elk', '', ['2', '2'], '{1}');
const BOLT = card('Test Bolt', 'Sorcery', 'You gain 1 life.');
const nameOf = (s: GameState, id: ObjectId): string => s.defs[s.objects[id]!.defId]!.name;
const agenda = (s: GameState, def: string, names: string[], owner = 'p1'): ObjectId => { const id = conspire(s, def, owner); setLink(s.objects[id]!, 'cardName', { values: names }); return id; };
const hasHaste = (s: GameState, id: ObjectId): boolean => getChars(s, id)!.keywords.map((k) => (typeof k === 'string' ? k : (k as { keyword: string }).keyword)).includes('haste');
const canCast = (s: GameState, name: string): boolean => { const id = s.zones.hand['p1']!.find((x) => nameOf(s, x) === name)!; return applyAction(s, { type: 'cast', player: 'p1', card: id }).error === undefined; };

describe('hidden agenda cards are automated', () => {
  it.each([HASTE, FAVOR, ANALYSIS, SUMMON])('$name is fully automated', (d) => expect(full(d), JSON.stringify(d.automation)).toBe(true));
});

describe('hidden agenda: the chosen name is read from the conspiracy in the command zone (CR 702.106, 607.2d; unverified)', () => {
  const field = (names: string[]): GameState => { const s = scenario([], { defs: [HASTE, BEAR, ELK], p1: { battlefield: [{ name: 'Test Bear', since: 5 }, { name: 'Test Elk', since: 5 }] }, p2: { battlefield: [{ name: 'Test Bear', since: 5 }] } }); agenda(s, 'Test Immediate', names); return s; };
  it('creatures you control with the chosen name have haste; others, and the opponent\'s creature of that name, do not', () => {
    const s = field(['Test Bear']);
    const bears = s.zones.battlefield.filter((id) => nameOf(s, id) === 'Test Bear');
    const mineBear = bears.find((id) => s.objects[id]!.controller === 'p1')!;
    const theirBear = bears.find((id) => s.objects[id]!.controller === 'p2')!;
    expect(hasHaste(s, mineBear)).toBe(true);
    expect(hasHaste(s, theirBear)).toBe(false);
    expect(hasHaste(s, s.zones.battlefield.find((id) => nameOf(s, id) === 'Test Elk')!)).toBe(false);
  });
  it('with no name chosen it gives nothing', () => {
    const s = scenario([], { defs: [HASTE, BEAR], p1: { battlefield: [{ name: 'Test Bear', since: 5 }] } });
    conspire(s, 'Test Immediate');
    expect(hasHaste(s, s.zones.battlefield.find((id) => nameOf(s, id) === 'Test Bear')!)).toBe(false);
  });
  it('Brago\'s Favor reading: spells with the chosen name cost {1} less, others do not', () => {
    const mk = (withConspiracy: boolean): GameState => { const s = scenario([], { defs: [FAVOR, BEAR, ELK], p1: { hand: ['Test Bear', 'Test Elk'] } }); if (withConspiracy) agenda(s, 'Test Favor', ['Test Bear']); return s; };
    const s = mk(true);
    expect(canCast(s, 'Test Bear')).toBe(true);
    expect(canCast(s, 'Test Elk')).toBe(false);
    expect(canCast(mk(false), 'Test Bear')).toBe(false);
  });
  it('casting an instant or sorcery with the chosen name draws a card; another sorcery does not', () => {
    const mk = (spell: string): GameState => { const s = scenario([], { defs: [ANALYSIS, BOLT, card('Test Other', 'Sorcery', 'You gain 2 life.')], p1: { hand: [spell] } }); agenda(s, 'Test Analysis', ['Test Bolt']); return s; };
    const drawn = (s: GameState): number => s.zones.hand['p1']!.length;
    const s1 = mk('Test Bolt');
    expect(drawn(resolveAll(cast(s1, 'Test Bolt')))).toBe(drawn(s1));
    const s2 = mk('Test Other');
    expect(drawn(resolveAll(cast(s2, 'Test Other')))).toBe(drawn(s2) - 1);
  });
  it('a creature entering with the chosen name fetches every card of that name from the library', () => {
    const s = scenario(['Forest'], { defs: [SUMMON, BEAR, ELK], p1: { hand: ['Test Bear'], battlefield: ['Forest'], library: ['Test Bear', 'Test Bear', 'Test Elk'] } });
    agenda(s, 'Test Summoning', ['Test Bear']);
    const bearsInLibrary = s.zones.library['p1']!.filter((id) => nameOf(s, id) === 'Test Bear');
    const after = resolveAll(cast(s, 'Test Bear'), { yes: true, objects: bearsInLibrary });
    expect(after.zones.hand['p1']!.filter((id) => nameOf(after, id) === 'Test Bear').length).toBe(2);
    expect(after.zones.hand['p1']!.filter((id) => nameOf(after, id) === 'Test Elk').length).toBe(0);
  });
});

const PREP = card('Test Prep', 'Conspiracy', 'Hidden agenda\nEach creature you control with the chosen name enters with an additional +1/+1 counter on it.');
describe('Muzzio\'s Preparations reading: a creature with the chosen name enters with an additional +1/+1 counter (CR 614.1c, 122.6; unverified)', () => {
  it('is automated', () => expect(full(PREP), JSON.stringify(PREP.automation)).toBe(true));
  it('the chosen name gets the counter, another creature does not', () => {
    const mk = (): GameState => { const s = scenario(['Forest'], { defs: [PREP, BEAR, ELK], p1: { hand: ['Test Bear', 'Test Elk'], battlefield: ['Forest', 'Forest'] } }); agenda(s, 'Test Prep', ['Test Bear']); return s; };
    const a = resolveAll(cast(mk(), 'Test Bear'));
    expect(pt(a, a.zones.battlefield.find((id) => nameOf(a, id) === 'Test Bear')!)).toBe('3/3');
    const b = resolveAll(cast(mk(), 'Test Elk'));
    expect(pt(b, b.zones.battlefield.find((id) => nameOf(b, id) === 'Test Elk')!)).toBe('2/2');
  });
});

describe('the owner of a hidden agenda chooses the name as the game begins (core/pregame.ts#conspiracyNameChoices)', () => {
  it('the chosen name is stored as the link cardName of the conspiracy and read by its ability', () => {
    let s = createGame({
      seed: 'j736', defs: [...compiledDefs(['Plains']), HASTE, BEAR],
      players: [
        { name: 'Alice', deck: Array(40).fill('Plains') as string[], stops: { fullControl: true }, conspiracies: ['Test Immediate'] },
        { name: 'Bob', deck: Array(40).fill('Plains') as string[], stops: { fullControl: true } },
      ],
      options: { startingPlayer: 'p1', skipMulligans: true },
    });
    expect(s.pending?.kind).toBe('chooseName');
    expect(s.pending?.player).toBe('p1');
    s = answer(s, { kind: 'chooseName', name: 'Test Bear' });
    const id = s.zones.command[0]!;
    expect(s.objects[id]!.links?.['cardName']?.values).toEqual(['Test Bear']);
  });
});

const SENTINEL = card('Test Sentinel', 'Conspiracy', '(Start the game with this conspiracy face up in the command zone.)\nAt the beginning of the first upkeep, create a 1/1 colorless Construct artifact creature token with defender.');
describe('Sentinel Dispatch reading: only the first upkeep of the game (CR 503.1, unverified)', () => {
  it('is automated', () => expect(full(SENTINEL), JSON.stringify(SENTINEL.automation)).toBe(true));
  it('one token for its controller at the first upkeep, none at any later upkeep (the opponent\'s turn 2 included)', () => {
    let s = toStep(started({ p1: ['Test Sentinel'] }, [SENTINEL]), 1, 'main1');
    expect(tokensOf(s, 'p1').length).toBe(1);
    s = toStep(s, 3, 'main1');
    expect(tokensOf(s, 'p1').length).toBe(1);
    expect(tokensOf(s, 'p2').length).toBe(0);
  });
  it('an opponent\'s conspiracy of the same name makes the token for its own controller', () => {
    const s = toStep(started({ p2: ['Test Sentinel'] }, [SENTINEL]), 2, 'main1');
    expect(tokensOf(s, 'p2').length).toBe(1);
    expect(tokensOf(s, 'p1').length).toBe(0);
  });
});

const BOON = card('Test Boon', 'Conspiracy', 'Hidden agenda\nWhenever you cast an instant or sorcery spell, if it targets a creature you control with the chosen name, you may copy that spell and may choose new targets for the copy.');
const PUMP = card('Test Pump', 'Instant', 'Target creature gets +2/+2 until end of turn.');
describe('Echoing Boon reading: copy a spell that targets a creature you control with the chosen name (CR 603.4, 707.10; unverified)', () => {
  const mk = (): GameState => { const s = scenario([], { defs: [BOON, PUMP, BEAR, ELK], p1: { hand: ['Test Pump'], battlefield: ['Test Bear', 'Test Elk'] } }); agenda(s, 'Test Boon', ['Test Bear']); return s; };
  const pumped = (target: string): string => {
    const s0 = mk();
    const t = s0.zones.battlefield.find((id) => nameOf(s0, id) === target)!;
    const s = resolveAll(cast(s0, 'Test Pump', { targets: [{ kind: 'object', id: t } as never] }), { yes: true, targets: [{ kind: 'object', id: t } as never] });
    return pt(s, t);
  };
  it('is automated', () => expect(full(BOON), JSON.stringify(BOON.automation)).toBe(true));
  it('a pump that targets the creature with the chosen name is copied: +4/+4 in all', () => expect(pumped('Test Bear')).toBe('6/6'));
  it('a pump that targets another creature is not copied: +2/+2', () => expect(pumped('Test Elk')).toBe('4/4'));
});
