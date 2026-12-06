/**
 * edh-n-6: the round's readings played through the engine with synthetic cards compiled by the game's default compiler (invented names, design 6.10, except the
 * real names that the "originally printed in the Arabian Nights expansion" list needs), in four-player games. Each test is named after the rule it checks, with
 * its negative case. CR cites from memory (unverified); Scryfall rulings of each card made full were read.
 */
import { describe, expect, it } from 'vitest';
import { compileCard, legalActions, type CardDef, type GameState, type PlayerId } from '../../../src/index';
import { act, answer, find, scenario } from '../../m3/scenario';
import { toDeclareAttackers, toDeclareBlockers, declareAttackers } from '../../m4/helpers';
import { mpScenario } from '../../m12/rules/helpers';

function card(name: string, type: string, text: string, opts: { cost?: string; pt?: [string, string] } = {}): CardDef {
  return compileCard({ name, layout: 'normal', mana_cost: opts.cost ?? '{0}', type_line: type, oracle_text: text, colors: [], keywords: [], ...(opts.pt ? { power: opts.pt[0], toughness: opts.pt[1] } : {}) } as never);
}
const full = (d: CardDef): boolean => d.automation.level === 'full' && !JSON.stringify(d.faces).includes('"op":"manual"');
const nameOf = (s: GameState, id: string): string => s.defs[s.objects[id]!.defId]!.name;
const count = (s: GameState, name: string): number => s.zones.battlefield.filter((x) => nameOf(s, x) === name).length;
const bear = (name: string): CardDef => card(name, 'Creature — Bear', '', { pt: ['2', '2'] });
const land = (name: string): CardDef => card(name, 'Land', '');
/** Settle the stack: every pending priority passes until the stack is empty. */
function settle(s0: GameState): GameState {
  let s = s0;
  for (let guard = 0; guard < 60 && s.pending && s.pending.kind === 'priority' && s.zones.stack.length > 0; guard++) s = act(s, { type: 'pass', player: s.pending.player });
  return s;
}
const offers = (s: GameState, player: PlayerId, kind: 'cast' | 'playLand', name: string): boolean => legalActions(s, player).some((l) => l.kind === kind && l.object !== undefined && nameOf(s, l.object) === name);

const CITY_STATE = card('Test Bottle Warden', 'Artifact', 'Whenever one or more other nontoken permanents with a name originally printed in the Arabian Nights expansion are on the battlefield, their controllers sacrifice them.');
const CITY_BAN = card('Test Bottle Ban', 'Artifact', "Players can't cast spells or play lands with a name originally printed in the Arabian Nights expansion.");
const CITY_BOTH = card('Test Bottle', 'Artifact', "Whenever one or more other nontoken permanents with a name originally printed in the Arabian Nights expansion are on the battlefield, their controllers sacrifice them.\nPlayers can't cast spells or play lands with a name originally printed in the Arabian Nights expansion.");

describe('CR 603.8, 701.21a, 206.3a: "Whenever one or more other nontoken permanents with a name originally printed in the Arabian Nights expansion are on the battlefield, their controllers sacrifice them." (City in a Bottle)', () => {
  it('is automated', () => expect(full(CITY_STATE) && full(CITY_BAN) && full(CITY_BOTH)).toBe(true));
  it('the Arabian Nights-named permanents of every player are sacrificed by their controllers while the artifact is on the battlefield; an invented name, a name of another expansion and the artifact itself stay (the negative cases)', () => {
    const defs = [CITY_STATE, bear('Desert Nomads'), bear('Kird Ape'), bear('Test Plain Bear'), bear('Abbey Matron')];
    const s1 = mpScenario({ defs, zones: { p1: { battlefield: ['Test Bottle Warden', 'Desert Nomads', 'Test Plain Bear'] }, p2: { battlefield: ['Kird Ape', 'Abbey Matron'] }, p3: { battlefield: ['Kird Ape'] } } });
    const s = settle(s1);
    expect(count(s, 'Desert Nomads')).toBe(0);
    expect(count(s, 'Kird Ape')).toBe(0);
    expect(count(s, 'Test Plain Bear')).toBe(1);
    expect(count(s, 'Abbey Matron')).toBe(1);
    expect(count(s, 'Test Bottle Warden')).toBe(1);
  });
  it('the artifact is not sacrificed by its own trigger even when its name were on the list ("other"): a permanent of the list is only sacrificed when it is another permanent', () => {
    const SELF = card('Camel', 'Artifact', 'Whenever one or more other nontoken permanents with a name originally printed in the Arabian Nights expansion are on the battlefield, their controllers sacrifice them.');
    const s = settle(mpScenario({ defs: [SELF, bear('Kird Ape')], zones: { p1: { battlefield: ['Camel'] }, p2: { battlefield: ['Kird Ape'] } } }));
    expect(count(s, 'Camel')).toBe(1);
    expect(count(s, 'Kird Ape')).toBe(0);
  });
  it('a permanent with such a name that comes later is sacrificed too, as soon as it is on the battlefield (the state is true again)', () => {
    const s0 = mpScenario({ defs: [CITY_STATE, bear('Kird Ape')], zones: { p1: { battlefield: ['Test Bottle Warden'], hand: ['Kird Ape'] } } });
    const hit = legalActions(s0, 'p1').find((l) => l.kind === 'cast' && l.object !== undefined && nameOf(s0, l.object) === 'Kird Ape');
    expect(hit).toBeDefined();
    let s = act(s0, hit!.action as never);
    for (let guard = 0; guard < 40 && s.pending && (s.pending.kind === 'priority' && s.zones.stack.length > 0); guard++) s = act(s, { type: 'pass', player: s.pending.player });
    expect(count(s, 'Kird Ape')).toBe(0);
    expect(count(s, 'Test Bottle Warden')).toBe(1);
  });
  it('with nothing on the list on the battlefield the trigger does not trigger (the negative case)', () => {
    const s = settle(mpScenario({ defs: [CITY_STATE, bear('Test Plain Bear')], zones: { p1: { battlefield: ['Test Bottle Warden', 'Test Plain Bear'] } } }));
    expect(count(s, 'Test Plain Bear')).toBe(1);
  });
});

describe('CR 101.2, 601.2, 305.1, 206.3a: "Players can\'t cast spells or play lands with a name originally printed in the Arabian Nights expansion." (City in a Bottle)', () => {
  const defs = [CITY_BAN, bear('Desert Nomads'), bear('Test Plain Bear'), land('Oasis'), land('Test Forest')];
  const setup = (): GameState => mpScenario({ defs, zones: { p1: { battlefield: ['Test Bottle Ban'], hand: ['Desert Nomads', 'Test Plain Bear', 'Oasis', 'Test Forest'] }, p2: { hand: ['Desert Nomads', 'Oasis'] } } });
  it('the controller can not cast a spell or play a land with such a name, and can cast and play others (the negative case)', () => {
    const s = setup();
    expect(offers(s, 'p1', 'cast', 'Desert Nomads')).toBe(false);
    expect(offers(s, 'p1', 'playLand', 'Oasis')).toBe(false);
    expect(offers(s, 'p1', 'cast', 'Test Plain Bear')).toBe(true);
    expect(offers(s, 'p1', 'playLand', 'Test Forest')).toBe(true);
  });
  it('the ban is for every player, the opponents too (CR 101.2): on their own turn p2 can not cast or play them either; without the artifact the same cards are offered', () => {
    const s0 = mpScenario({ defs, options: { startingPlayer: 'p2' }, zones: { p2: { hand: ['Desert Nomads', 'Oasis'] } } });
    expect(s0.turn.activePlayer).toBe('p2');
    expect(offers(s0, 'p2', 'cast', 'Desert Nomads')).toBe(true);
    expect(offers(s0, 'p2', 'playLand', 'Oasis')).toBe(true);
    const s1 = mpScenario({ defs, options: { startingPlayer: 'p2' }, zones: { p1: { battlefield: ['Test Bottle Ban'] }, p2: { hand: ['Desert Nomads', 'Oasis'] } } });
    expect(s1.turn.activePlayer).toBe('p2');
    expect(offers(s1, 'p2', 'cast', 'Desert Nomads')).toBe(false);
    expect(offers(s1, 'p2', 'playLand', 'Oasis')).toBe(false);
  });
});

// ---- Hollow Warrior: "~ can't attack or block unless you tap an untapped creature you control not declared as an attacking or blocking creature this combat" ----------------------------

const WARRIOR = card('Test Hollow Golem', 'Artifact Creature — Golem', "This creature can't attack or block unless you tap an untapped creature you control not declared as an attacking or blocking creature this combat.", { pt: ['4', '4'] });
const BEAR = card('Test Bear', 'Creature — Bear', '', { pt: ['2', '2'] });
const HUNTER = card('Test Hunter', 'Creature — Hunter', '', { pt: ['3', '3'] });
const tapped = (s: GameState, name: string, owner: PlayerId = 'p1'): boolean => s.objects[find(s, name, 'battlefield', owner)]!.tapped;
/** Declare attackers, say yes to the cost and let it be paid; a rejected declaration throws. */
function attackWith(s0: GameState, names: string[]): GameState {
  let s = toDeclareAttackers(s0);
  s = answer(s, { kind: 'declareAttackers', attacks: names.map((n) => ({ attacker: find(s, n, 'battlefield', 'p1'), defender: 'p2' })) } as never);
  for (let guard = 0; guard < 8 && s.pending && s.pending.kind !== 'priority'; guard++) {
    if (s.pending.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true } as never);
    else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
    else throw new Error(`unexpected decision ${s.pending.kind}`);
  }
  return s;
}
const attackers = (s: GameState): string[] => (s.combat?.attackers ?? []).map((a) => nameOf(s, a.id));

describe('CR 508.1h, 509.1d, 508.1k (Hollow Warrior): attacking taps an untapped creature that is not itself declared as an attacker', () => {
  it('is automated', () => expect(full(WARRIOR)).toBe(true));
  it('the warrior attacks and the bear is tapped for it', () => {
    const s = attackWith(scenario([], { defs: [WARRIOR, BEAR], p1: { battlefield: ['Test Hollow Golem', 'Test Bear'] } }), ['Test Hollow Golem']);
    expect(attackers(s)).toEqual(['Test Hollow Golem']);
    expect(tapped(s, 'Test Bear')).toBe(true);
  });
  it('negative: the warrior alone (no other untapped creature) can not attack', () => {
    expect(() => attackWith(scenario([], { defs: [WARRIOR], p1: { battlefield: ['Test Hollow Golem'] } }), ['Test Hollow Golem'])).toThrow(/costs|Tap|pay|can.t/i);
  });
  it('negative: a creature that is itself declared as an attacker can not pay (the warrior and the only other creature attack together)', () => {
    expect(() => attackWith(scenario([], { defs: [WARRIOR, BEAR], p1: { battlefield: ['Test Hollow Golem', 'Test Bear'] } }), ['Test Hollow Golem', 'Test Bear'])).toThrow(/costs|Tap|pay|can.t/i);
  });
  it('with a third creature, the one that is not attacking is the one tapped', () => {
    const s = attackWith(scenario([], { defs: [WARRIOR, BEAR, HUNTER], p1: { battlefield: ['Test Hollow Golem', 'Test Bear', 'Test Hunter'] } }), ['Test Hollow Golem', 'Test Bear']);
    expect(attackers(s).sort()).toEqual(['Test Bear', 'Test Hollow Golem']);
    expect(tapped(s, 'Test Hunter')).toBe(true);
  });
  it('negative: a tapped creature does not pay: the warrior with only a tapped bear can not attack', () => {
    const s0 = scenario([], { defs: [WARRIOR, BEAR], p1: { battlefield: ['Test Hollow Golem', { name: 'Test Bear', tapped: true }] } });
    expect(() => attackWith(s0, ['Test Hollow Golem'])).toThrow(/costs|Tap|pay|can.t/i);
  });
  it('declining the cost means declaring again: nobody is tapped and the warrior has not attacked', () => {
    let s = toDeclareAttackers(scenario([], { defs: [WARRIOR, BEAR], p1: { battlefield: ['Test Hollow Golem', 'Test Bear'] } }));
    s = answer(s, { kind: 'declareAttackers', attacks: [{ attacker: find(s, 'Test Hollow Golem', 'battlefield', 'p1'), defender: 'p2' }] } as never);
    expect(s.pending?.kind).toBe('yesNo');
    s = answer(s, { kind: 'yesNo', yes: false } as never);
    expect(s.pending?.kind).toBe('declareAttackers');
    expect(tapped(s, 'Test Bear')).toBe(false);
  });
  it('a creature without the restriction attacks for free', () => {
    const s = attackWith(scenario([], { defs: [WARRIOR, BEAR], p1: { battlefield: ['Test Hollow Golem', 'Test Bear'] } }), ['Test Bear']);
    expect(attackers(s)).toEqual(['Test Bear']);
    expect(tapped(s, 'Test Hollow Golem')).toBe(false);
  });
});

describe('CR 509.1d, 509.1g (Hollow Warrior): blocking taps an untapped creature that is not itself declared as a blocker', () => {
  const setup = (p2: string[]): GameState => {
    const s0 = scenario([], { defs: [WARRIOR, BEAR, HUNTER], p1: { battlefield: ['Test Hunter'] }, p2: { battlefield: p2 } });
    return toDeclareBlockers(declareAttackers(toDeclareAttackers(s0), [[find(s0, 'Test Hunter', 'battlefield', 'p1')]]));
  };
  const block = (s0: GameState, blockers: string[]): GameState => {
    let s = answer(s0, { kind: 'declareBlockers', blocks: blockers.map((n) => ({ blocker: find(s0, n, 'battlefield', 'p2'), attacker: find(s0, 'Test Hunter', 'battlefield', 'p1') })) } as never);
    for (let guard = 0; guard < 8 && s.pending && s.pending.kind !== 'priority' && s.pending.kind !== 'declareBlockers'; guard++) {
      if (s.pending.kind === 'yesNo') s = answer(s, { kind: 'yesNo', yes: true } as never);
      else if (s.pending.kind === 'payCost') s = answer(s, { kind: 'payCost', auto: true });
      else throw new Error(`unexpected decision ${s.pending.kind}`);
    }
    return s;
  };
  it('the warrior blocks and the bear is tapped for it', () => {
    const s = block(setup(['Test Hollow Golem', 'Test Bear']), ['Test Hollow Golem']);
    expect((s.combat?.blockers ?? []).map((b) => nameOf(s, b.id))).toEqual(['Test Hollow Golem']);
    expect(tapped(s, 'Test Bear', 'p2')).toBe(true);
  });
  it('negative: the warrior and the only other creature can not both block (the bear is declared as a blocker, so it can not pay)', () => {
    expect(() => block(setup(['Test Hollow Golem', 'Test Bear']), ['Test Hollow Golem', 'Test Bear'])).toThrow(/costs|Tap|pay|can.t/i);
  });
  it('negative: the warrior alone can not block', () => {
    expect(() => block(setup(['Test Hollow Golem']), ['Test Hollow Golem'])).toThrow(/costs|Tap|pay|can.t/i);
  });
});
